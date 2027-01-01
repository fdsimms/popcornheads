import { readFileSync } from "node:fs";
import { createApp } from "../src/app.ts";
import type { CardAddress, CardSender } from "../src/apple.ts";
import { createCards } from "../src/cards.ts";
import { openDb } from "../src/db.ts";
import type { Files } from "../src/files.ts";
import type { LookAt } from "../src/previews.ts";
import { LogMailer } from "../src/mail.ts";
import { remind, sendNotices } from "../src/notices.ts";
import type { Device, Push, PushSender } from "../src/push.ts";
import { sweepVotes } from "../src/questions.ts";
import { type GameFacts, type ShowFacts, type Similar, type Sources, gameFacts, showFacts } from "../src/sources.ts";
import { lookUp } from "../src/track.ts";
import { KNOWS_KINDS } from "../../shared/kinds.ts";
import type { Volley } from "../../shared/thrown.ts";
import type { State, MoreAbout } from "../../shared/types.ts";

// The real app over an in-memory database, with a clock the test moves and lookups that answer from saved ones.

const read = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), "utf8"));
/** Real answers from TVmaze and Wikidata, cut down to the fields that are read (December 2026). */
export const SHOWS: Record<string, any> = read("shows");
export const GAMES: Record<string, any> = read("games");
export const show = (name: string): ShowFacts => showFacts(SHOWS[name]);
export const game = (id: string): GameFacts => gameFacts(GAMES[id]);

export class FakeSources implements Sources {
  shows = new Map<string, ShowFacts>(Object.keys(SHOWS).map((k) => [String(SHOWS[k].id), show(k)]));
  all = new Map<string, GameFacts>(Object.keys(GAMES).map((k) => [k, game(k)]));
  pictures = new Map<string, Uint8Array>();
  down = false;
  private up() {
    if (this.down) throw new Error("down");
  }
  async picture(url: string) {
    this.up();
    return this.pictures.get(url) ?? null;
  }
  /** What's like each thing, by its id, and what each of those turns out to be. */
  likes = new Map<string, string[]>();
  similar = new Map<string, Similar>();
  async like(_kind: string, sourceId: string) {
    this.up();
    return [...(this.likes.get(sourceId) ?? [])];
  }
  async lookLike(_kind: string, ref: string) {
    this.up();
    return this.similar.get(ref) ?? null;
  }
  async findShows() {
    return [];
  }
  async findGames() {
    return [];
  }
  async findMovies() {
    return [];
  }
  known = new Map<string, { art: string | null; hours: number | null }>();
  async details(_kind: "game" | "movie", ids: string[]) {
    this.up();
    return new Map(ids.flatMap((id) => (this.known.has(id) ? [[id, this.known.get(id)!] as const] : [])));
  }
  abouts = new Map<string, string>();
  async about(id: string) {
    this.up();
    return this.abouts.get(id) ?? "";
  }
  async more(_kind: string, sourceId: string, season: number | null): Promise<MoreAbout> {
    this.up();
    const s = this.shows.get(sourceId);
    return { show: s?.about ?? this.abouts.get(sourceId) ?? "", season: s?.seasons.find((x) => x.number === season)?.about ?? "", genres: [], year: null, seasons: null, minutes: null, cast: [], trailer: null };
  }
  async show(id: string) {
    this.up();
    return this.shows.get(id) ?? null;
  }
  async games(ids: string[]) {
    this.up();
    return ids.map((id) => this.all.get(id)).filter((g) => g !== undefined);
  }
  async inSeries(series: string[]) {
    this.up();
    return [...this.all.values()].filter((g) => g.series.some((s) => series.includes(s))).map((g) => g.id);
  }
}

class FakePush implements PushSender {
  publicKey = "key";
  /** An iPhone's address is in `to` as well. */
  iphones: PushSender["iphones"] = {
    notify: async (to, push) => {
      if (this.gone.has(to.token)) return null;
      this.sent.push({ to: to.token, push });
      return { ...to, test: true };
    },
  };
  sent: { to: string; push: Push }[] = [];
  gone = new Set<string>();
  async send(to: Device, push: Push) {
    if (this.gone.has(to.endpoint)) return false;
    this.sent.push({ to: to.endpoint, push });
    return true;
  }
}

/** Apple, as far as the cards on Lock Screens go. */
class FakeApple implements CardSender {
  ready = true;
  sent: { to: string; aps: any }[] = [];
  gone = new Set<string>();
  down = false;
  async send(to: CardAddress, aps: Record<string, unknown>) {
    if (this.down) throw new Error("down");
    if (this.gone.has(to.token)) return null;
    this.sent.push({ to: to.token, aps });
    return { ...to, test: true };
  }
}

export const WEB = "https://popcornheads.example";
export const NAMES = ["Ana", "Ben", "Cam", "Dee"];

export async function setup(start = "2026-12-01T17:00:00Z", { files, lookAt }: { files?: Files; lookAt?: LookAt } = {}) {
  const db = openDb(":memory:");
  let at = new Date(start);
  const now = () => at;
  const mailer = new LogMailer(false);
  const push = new FakePush();
  const sources = new FakeSources();
  const apple = new FakeApple();
  const cards = createCards(db, apple, now);
  /** What's at each calendar link. */
  const links = new Map<string, string>();
  const readLink = async (url: string) => {
    const text = links.get(url);
    if (text === undefined) throw new Error("nothing there");
    return text;
  };
  const app = createApp({ db, sources, mailer, push, cards, readLink, files, lookAt, webUrl: WEB, setupCode: "letmein", appleTeam: "TEAM123456", now, deliver: () => {} });

  const device = () => {
    let cookie = "";
    const raw = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      const res = await app.request(path, { method, headers: { [KNOWS_KINDS]: "1", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      const set = res.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      return res;
    };
    const call = async (method: string, path: string, body?: unknown) => {
      const res = await raw(method, path, body);
      return { status: res.status, body: (await res.json()) as any };
    };
    /** Does something that has to work, and answers with everything as it is now. */
    const post = async (path: string, body: unknown = {}): Promise<State> => {
      const r = await call("POST", path, body);
      if (r.status !== 200) throw new Error(`${path}: ${r.status} ${r.body.error}`);
      return r.body;
    };
    /** Does something that has to be refused, and answers with why. */
    const no = async (path: string, body: unknown = {}): Promise<string> => {
      const r = await call("POST", path, body);
      if (r.status < 400) throw new Error(`${path} was allowed`);
      return r.body.error;
    };
    return { raw, call, post, no, cookie: () => cookie, state: async () => (await call("GET", "/api/state")).body as State };
  };

  type Device = ReturnType<typeof device>;
  /** Asks for a code and reads it out of the email. `ask` says why: an invite, the setup code, or a new address. */
  const codeFor = async (d: Device, email: string, ask: Record<string, unknown> = {}): Promise<string> => {
    await d.post("/api/code", { email, ...ask });
    const mail = mailer.sent.at(-1)!;
    if (mail.to !== email.trim().toLowerCase()) throw new Error(`The code for ${email} went to ${mail.to}`);
    return /^\d{6}/.exec(mail.subject)![0];
  };
  const emailFor = (name: string) => `${name.trim().toLowerCase()}@example.com`;
  /** Everything it takes to join from the invite: a checked email, then who they are. */
  const joinAs = async (invite: string, b: { name: string } & Record<string, unknown>): Promise<Device> => {
    const d = device();
    const email = emailFor(b.name);
    await d.post(`/api/join/${invite}`, { email, emailCode: await codeFor(d, email, { invite }), with: null, ...b });
    return d;
  };

  const first = device();
  await first.post("/api/groups", { setup: "letmein", email: emailFor("Ana"), emailCode: await codeFor(first, emailFor("Ana"), { setup: "letmein" }), name: "Ana", box: 0, tz: "America/New_York" });
  const code = (await first.state()).group.inviteUrl.split("/").pop()!;
  const all: Record<string, ReturnType<typeof device>> = { Ana: first };
  const ids: Record<string, string> = { Ana: (await first.state()).me.id };
  for (const [n, name] of NAMES.entries()) {
    if (!n) continue;
    // Ana and Ben watch together, and so do Cam and Dee.
    all[name] = await joinAs(code, { name, with: { Ben: ids.Ana, Dee: ids.Cam }[name] ?? null, box: n });
    ids[name] = (await all[name].state()).me.id;
  }
  // Everyone was told about everyone else. The tests start after that, with nobody getting messages by email until they turn it on.
  db.exec("DELETE FROM notices; UPDATE people SET emails = 0");
  mailer.sent = [];
  const group = (db.prepare("SELECT id FROM groups").get() as { id: string }).id;
  /** Sets a night everyone has agreed on. Thursday, December 3, unless told otherwise. */
  const agree = (on = "2026-12-03", at = "20:30") => first.post("/api/nights", { nights: [{ on, at }], agreed: true });
  return {
    agree, links, readLink, db, app, mailer, push, apple, cards, sources, device, codeFor, joinAs, ids, code, group, ...(all as Record<"Ana" | "Ben" | "Cam" | "Dee", ReturnType<typeof device>>), everyone: NAMES.map((n) => all[n]),
    go: (iso: string) => void (at = new Date(iso)),
    deliver: () => sendNotices(db, mailer, push, WEB, at),
    remind: () => remind(db, at),
    sweep: () => sweepVotes(db, at),
    lookUp: () => lookUp(db, sources, group, now),
    now,
    /** Subjects of the messages lined up for someone, oldest first. */
    told: (name: string) => (db.prepare("SELECT subject FROM notices WHERE person_id = ? ORDER BY rowid").all(ids[name]) as { subject: string }[]).map((n) => n.subject),
  };
}

/** Opens a connection that a phone keeps open. `sent` is what has come since the last time. */
export async function listen<T>(d: Awaited<ReturnType<typeof setup>>["Ana"], path: string) {
  const res = await d.raw("GET", path);
  if (res.headers.get("content-type") !== "text/event-stream") throw new Error(`${res.status}`);
  const reader = res.body!.getReader();
  let text = "";
  void (async () => {
    for (let r = await reader.read(); !r.done; r = await reader.read()) text += new TextDecoder().decode(r.value);
  })();
  const sent = async (): Promise<T[]> => {
    await new Promise((done) => setTimeout(done, 5));
    const all = text.split("\n\n").filter((x) => x.startsWith("data: ")).map((x) => JSON.parse(x.slice(6)) as T);
    text = "";
    return all;
  };
  return { sent, close: () => reader.cancel() };
}
/** The one a phone on Now has. */
export const onNow = (d: Awaited<ReturnType<typeof setup>>["Ana"]) => listen<Volley | null>(d, "/api/popcorn/live");
