import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import { RELOAD } from "../../shared/reload.ts";
import { changeTest, testingOn } from "./testing.ts";
import type { ReadableStream } from "node:stream/web";
import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { streamSSE } from "hono/streaming";
import { type DB, hash } from "./db.ts";
import { HttpError } from "./errors.ts";
import * as act from "./actions.ts";
import { APP_ID } from "./apple.ts";
import * as busy from "./busy.ts";
import { CODE_MINUTES, emailOf, newCode } from "./codes.ts";
import { type Ctx, contextFor } from "./context.ts";
import { feed } from "./calendar.ts";
import { type Cards, oops } from "./cards.ts";
import type { Demos } from "./demo.ts";
import { voteOff } from "./exile.ts";
import * as guests from "./guests.ts";
import { createHearing } from "./hearing.ts";
import * as keys from "./keys.ts";
import { createLive } from "./live.ts";
import { DAY, type Limiter, clientOf, createLimiter } from "./limits.ts";
import { BadAddress, type Mailer, NoneLeft, codeEmail } from "./mail.ts";
import * as members from "./members.ts";
import { readPictures } from "./pictures.ts";
import { pushNow } from "./notices.ts";
import { createPings } from "./pings.ts";
import type { On } from "./places.ts";
import { type PushSender, subscribe, unsubscribe } from "./push.ts";
import { type PersonRow, type ReleaseRow, type SuggestionRow, type TitleRow, getGroup, getNow, getPeople, getTitle } from "./rows.ts";
import { PICTURE_HOSTS, type Sources, isPicture, seasonChoices } from "./sources.ts";
import * as questions from "./questions.ts";
import * as weekly from "./weekly.ts";
import * as talk from "./talk.ts";
import type { Gifs } from "./klipy.ts";
import { type Files, linkName, memoryFiles, photoName, videoName } from "./files.ts";
import { type LookAt, measure, preview } from "./previews.ts";
import { VideoCleaner } from "./videos.ts";
import { KNOWS_KINDS } from "../../shared/kinds.ts";
import { GIF_HOSTS, MOST_PHOTO, MOST_VIDEO } from "../../shared/pics.ts";
import { ID } from "../../shared/talk.ts";
import * as together from "./together.ts";
import { BEAT, BEAT_EVERY } from "../../shared/together.ts";
import { lookUp, shelve, shelveIfReady } from "./track.ts";
import { checkOut } from "./released.ts";
import { checkBack } from "./back.ts";
import { getSuggestion, hideSuggestion, shelveSuggestion } from "./suggest.ts";
import { loudIn, addSeason, kindsOf, moreOf, whichSeason } from "./titles.ts";
import { createRaces, mustRace, racers } from "./race.ts";
import { changeScenery, touchScenery, whoKnows } from "./scenery.ts";
import { changeStickers } from "./stickers.ts";
import { putThere, sawUnveiled } from "./unveil.ts";
import { createTossing, tapHand, tellChanged, throwPopcorn, useTool } from "./tossing.ts";
import { guestView, liveFor, stateFor, talkFor } from "./views.ts";
import * as wanted from "./wanted.ts";
import type { Volley } from "../../shared/thrown.ts";
import type { About, FoundShow, Kind, OtherGroup, SignedIn } from "../../shared/types.ts";

/** The one script written into the page itself. */
const RELOAD_HASH = `'sha256-${createHash("sha256").update(RELOAD).digest("base64")}'`;

export interface Deps {
  db: DB;
  sources: Sources;
  mailer: Mailer;
  push: PushSender;
  /** The cards on iPhones' Lock Screens. */
  cards: Cards;
  /** Whose the iPhone app is, as Apple knows them. Without it links open in the browser. */
  appleTeam?: string;
  /** Where people open the app, with no slash at the end. */
  webUrl: string;
  /** Needed to start a group, so strangers who find the address can't. Null leaves it open, for development. */
  setupCode: string | null;
  now: () => Date;
  /** Sends whatever is waiting. Called after every change, without holding up the answer. */
  deliver: () => void;
  /** Where someone can try it with pretend people. A demo has none of its own. */
  demos?: Demos;
  /** This is the developer's demo, which has a Test panel (testing.ts). */
  testing?: boolean;
  /** Whoever signs in with this email is the developer. Unset, nobody is. */
  developer?: string;
  /** Reads a calendar link (busy.ts). A demo has none. */
  readLink?: busy.ReadLink;
  /** GIFs for the chat. Without it there are none. */
  gifs?: Gifs;
  /** Looks at the page a link in the chat goes to. A demo has none. */
  lookAt?: LookAt;
  /** Where photos and videos from the chat are kept. In memory when there's nowhere else, as in a demo, and then there are no videos. */
  files?: Files;
  /** The cookie that says who's asking. A demo has its own. */
  cookie?: string;
}

/** Only ever sent to the demo's own addresses, so neither can open the other. */
export const DEMO_COOKIE = "popcornheads-demo";
/** The connection's own address. Missing in tests, which don't open one. */
const socketOf = (c: Context): string | undefined => (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress;
type Env = { Variables: { ctx: Ctx } };

/** Everything a guest can ask for. Whatever isn't here is refused, so something new is only for the group until it's added. */
export const FOR_GUESTS = new Set([
  ..."/state /together/live /talk/live /popcorn/live /gifs /photo/:id /video/:id /link/:id".split(" ").map((x) => `GET /api${x}`),
  "PUT /api/video/:id",
  ..."/together/ready /together/start /together/pause /together/time /talk/say /talk/gif /talk/photo /talk/video /talk/react /talk/throw /talk/use /talk/guess /talk/place /talk/alone /talk/seen /talk/unsay /talk/edit /talk/caught-up /popcorn/throw /popcorn/use /me /cant-come".split(" ").map((x) => `POST /api${x}`),
]);

export function createApp(deps: Deps) {
  const { db, sources, webUrl, gifs, lookAt, files = memoryFiles(), cookie: COOKIE = "popcornheads" } = deps;
  const app = new Hono<Env>();
  const secure = webUrl.startsWith("https:");
  const guesses = createLimiter(20, deps.now);
  const starts = createLimiter(20, deps.now);
  const breaks = createLimiter(20, deps.now);
  const looks = createLimiter(600, deps.now);
  const talkers = createLimiter(90, deps.now, 60_000);
  const senders = createLimiter(10, deps.now, 60_000);
  const lookers = createLimiter(20, deps.now, 60_000);
  const filmers = createLimiter(20, deps.now);
  const searchers = createLimiter(60, deps.now, 60_000);
  // A phone sends what's thrown a few times a second at the most.
  const throwers = createLimiter(400, deps.now, 60_000);
  const tries = createLimiter(30, deps.now);
  // Enough codes for a full group joining from one home, with a few tries each. One caller only gets some of what an address can
  // be sent, so they can't use up the codes of whoever it belongs to.
  const codes = { caller: createLimiter(40, deps.now), pair: createLimiter(5, deps.now), address: createLimiter(30, deps.now, DAY) };
  const live = createLive((groupId) => (getGroup(db, groupId) ? liveFor(contextFor(db, groupId, null, deps.now()), live.here(groupId)) : { sentAt: deps.now().getTime(), together: null }));
  const tossing = createTossing();
  // A phone says where its canoe is a few times a second.
  const paddlers = createLimiter(700, deps.now, 60_000);
  /** Whoever has Now open asks again when somebody is waiting at the beach for a race, or has left. */
  const races = createRaces(deps.now, (groupId) => {
    if (!getGroup(db, groupId)) return;
    const there = racers(contextFor(db, groupId, null, deps.now()));
    tossing.tell(groupId, "", (id): Volley | null => (there.includes(id) ? { by: "", thrown: [], dressed: true, saved: null } : null));
  });
  const hearing = createHearing((who) => {
    const p = db.prepare("SELECT * FROM people WHERE id = ?").get(who.personId) as unknown as PersonRow | undefined;
    if (!p) return null;
    try {
      const ctx = contextFor(db, who.groupId, p, deps.now());
      return talkFor(ctx, talk.find(ctx, who));
    } catch (e) {
      if (e instanceof HttpError) return null;
      throw e;
    }
  });
  const pings = createPings(db, deps.push, webUrl, deps.now, hearing.open);
  // Whoever has a chat open is given time to connect again after a restart.
  if (db.prepare("SELECT 1 FROM pings LIMIT 1").get()) setTimeout(pings.sweep, 15_000).unref();
  /** What was said, or where somebody's TV is, has changed. */
  const tellTalk = (groupId: string) => {
    hearing.tell(groupId);
    pings.tell(groupId);
  };
  /** Anything can change what's on tonight or who's coming, so every phone hears about every change. */
  const tellAll = (groupId: string) => {
    live.tell(groupId);
    tellTalk(groupId);
    void deps.cards.tell(groupId).catch(oops);
  };
  const caller = (c: Context) => clientOf(c.req.header("fly-client-ip"), socketOf(c), !!process.env.FLY_APP_NAME);
  const guard = (c: Context, l: Limiter, who = caller(c), why = "Too many tries. Wait an hour, then try again.") => {
    if (!l.take(who)) throw new HttpError(429, why);
  };

  app.onError((e, c) => {
    if (e instanceof HttpError) return c.json({ error: e.message }, e.status);
    console.error(e);
    return c.json({ error: "Something went wrong here. Try again in a minute." }, 500);
  });
  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("X-Frame-Options", "DENY");
    c.header("Content-Security-Policy", `default-src 'self'; script-src 'self' ${RELOAD_HASH}; img-src 'self' ${[...PICTURE_HOSTS, ...GIF_HOSTS].join(" ")} data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`);
    if (secure) c.header("Strict-Transport-Security", "max-age=31536000");
  });
  const upTo = (maxSize: number) => bodyLimit({ maxSize, onError: (c) => c.json({ error: "That's too much to send at once." }, 400) });
  // Photos and videos are the only things that are big. Base64 is a third longer than what it holds.
  const small = upTo(64 * 1024), photo = upTo(MOST_PHOTO * 1.4);
  const isVideo = (c: Context) => c.req.method === "PUT" && c.req.path.startsWith("/api/video/") && !!files.big;
  app.use("/api/*", (c, next) => {
    const film = isVideo(c), big = film || /\/talk\/(photo|video)$/.test(c.req.path);
    // Before any of it is read.
    if (big && !known(c)) throw new HttpError(401, "Sign in first.");
    // A video is counted as it goes by (`VideoCleaner`), because one that doesn't say how big it is would be read into memory here to find out.
    return film ? next() : (big ? photo : small)(c, next);
  });
  app.use("/api/*", async (c, next) => {
    // A change has to come from this app's own pages, not a form on another site using someone's cookie.
    if (c.req.method !== "GET") {
      const origin = c.req.header("origin");
      if (origin && origin !== new URL(webUrl).origin) return c.json({ error: "Open the app from its own address." }, 403);
      if (!(c.req.header("content-type") ?? "").startsWith(isVideo(c) ? "video/" : "application/json")) return c.json({ error: "Open the app from its own address." }, 403);
    }
    c.header("Cache-Control", "no-store");
    await next();
  });

  const keep = (c: Context, cookie: string) =>
    setCookie(c, COOKIE, cookie, { httpOnly: true, sameSite: "Lax", secure, path: "/", maxAge: members.DEVICE_DAYS * 86_400 });
  const keepIn = (c: Context, ...added: string[]) => keep(c, keys.withKeys(db, getCookie(c, COOKIE), added));
  const known = (c: Context) => keys.openOn(db, getCookie(c, COOKIE))?.person;
  /** Whoever is asking, when they're in the group. */
  const member = (c: Context): PersonRow => {
    const p = known(c);
    if (!p || p.guest) throw new HttpError(401, "Sign in first.");
    return p;
  };
  const body = async (c: Context): Promise<Record<string, unknown>> => {
    const b = await c.req.json().catch(() => null);
    return b && typeof b === "object" && !Array.isArray(b) ? b : {};
  };

  // ===== Getting in =====

  app.get("/api/health", (c) => c.json({ ok: true }));
  // Apple reads this, and then a link to this address opens in the iPhone app for whoever has it (`associatedDomains`, phone/app.json).
  app.get("/.well-known/apple-app-site-association", (c) => {
    if (!deps.appleTeam) return c.json({ applinks: { details: [] } });
    const not = (path: string) => ({ "/": path, exclude: true });
    return c.json({ applinks: { details: [{ appIDs: [`${deps.appleTeam}.${APP_ID}`], components: [not("/api/*"), not("/demo"), not("/demo/*"), { "/": "/*" }] }] } });
  });
  // For a phone to work out how far off its own clock is (offsetFrom, shared/together.ts), so it does as little as it can.
  app.get("/api/clock", (c) => c.json({ now: deps.now().getTime() }));
  // A page that couldn't be drawn says why (web/src/broken.tsx). It goes in the log and nowhere else. Quoted, so nothing in it can look like another line of that.
  app.post("/api/broken", async (c) => {
    if (!breaks.take(caller(c))) return c.json({ ok: true });
    const b = await body(c), text = (x: unknown, most: number) => (typeof x === "string" ? x.slice(0, most) : "");
    console.error("A page couldn't be drawn:", JSON.stringify({ page: text(b.page, 200), words: text(b.words, 2000), where: text(b.where, 1000) }));
    return c.json({ ok: true });
  });
  app.get("/api/start", (c) => c.json({ needsCode: deps.setupCode !== null }));
  const canStart = (c: Context, setup: unknown) => {
    guard(c, starts);
    if (deps.setupCode !== null && (typeof setup !== "string" || hash(setup.trim()) !== hash(deps.setupCode))) throw new HttpError(403, "That setup code isn't right.");
  };
  // Emails a code, to someone who's already in a group, or who has an invite or the setup code. `change` is for someone who's
  // signed in and giving a new address. Anyone else is told why not, since they'd wait for an email that never comes.
  app.post("/api/code", async (c) => {
    const b = await body(c);
    const email = emailOf(b.email);
    if (!deps.mailer.ready) throw new HttpError(503, "This app can't send email yet, so nobody can sign in. Whoever set it up needs to add an email key on the server.");
    guard(c, codes.caller);
    if (b.change === true) members.emailIsFree(db, member(c), email);
    else if ("setup" in b) canStart(c, b.setup);
    else members.mayGetCode(db, email, b.invite);
    const sent = "Several codes were sent to this address already. Use the newest one, or try again later.";
    guard(c, codes.pair, `${caller(c)} ${email}`, sent);
    guard(c, codes.address, email, sent);
    try {
      await deps.mailer.send(codeEmail(webUrl, email, newCode(db, email, deps.now()), CODE_MINUTES));
    } catch (e) {
      console.error("Couldn't email a code:", e instanceof Error ? e.message : e);
      if (e instanceof BadAddress) throw new HttpError(502, "Couldn't send an email there. Check the address, then try again.");
      if (!(e instanceof NoneLeft)) throw new HttpError(502, "Couldn't send the email right now. Try again in a minute.");
      const hours = e.until && Math.ceil((e.until.getTime() - Date.now()) / 3_600_000);
      throw new HttpError(503, `This app has sent all the emails it can for now. ${hours ? `Try again in ${hours === 1 ? "an hour" : `${hours} hours`}.` : "Try again tomorrow."}`);
    }
    return c.json({ ok: true });
  });
  app.post("/api/sign-in", async (c) => {
    const r = members.signIn(db, await body(c), deps.now(), caller(c));
    if (!("keys" in r)) return c.json(r satisfies SignedIn);
    keepIn(c, ...r.keys);
    return c.json({ ok: true } satisfies SignedIn);
  });
  app.post("/api/groups", async (c) => {
    const b = await body(c);
    canStart(c, b.setup);
    keepIn(c, members.createGroup(db, b, deps.now(), caller(c)));
    return c.json({ ok: true });
  });
  app.get("/api/join/:code", (c) => c.json(members.joinView(db, c.req.param("code"))));
  app.post("/api/join/:code", async (c) => {
    guard(c, guesses);
    keepIn(c, members.join(db, c.req.param("code"), await body(c), deps.now(), caller(c)));
    deps.deliver();
    return c.json({ ok: true });
  });
  // One night, for someone who isn't in the group.
  app.get("/api/guest/:code", (c) => c.json(guestView(db, c.req.param("code"), known(c), deps.now())));
  app.post("/api/guest/:code", async (c) => {
    guard(c, guesses);
    const { groupId, key } = guests.joinNight(db, c.req.param("code"), known(c), await body(c), deps.now());
    if (key) keepIn(c, key);
    deps.deliver();
    tellAll(groupId);
    return c.json({ ok: true });
  });
  // The page asks first and signs in with a POST, so an email app that opens links to check them doesn't use one up.
  app.post("/api/in", async (c) => {
    guard(c, guesses);
    keepIn(c, members.useLink(db, (await body(c)).token, deps.now()));
    return c.json({ ok: true });
  });

  app.get("/calendar/:file", (c) => {
    const text = feed(db, c.req.param("file").replace(/\.ics$/, ""), deps.now(), webUrl);
    if (!text) return c.text("That calendar isn't here.", 404);
    return c.body(text, 200, { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-cache" });
  });

  // The card on an iPhone's Lock Screen. Its button works while the app is closed, so it has a key of its own instead of the cookie, which can
  // do this much and nothing else.
  const pauseAll = (ctx: Ctx) => {
    const paused = together.pause(ctx);
    if (paused) void pushNow(db, deps.push, paused.to, { title: paused.title, body: paused.body, url: `${webUrl}/together` });
  };
  app.post("/api/card/token", async (c) => {
    const b = await body(c);
    deps.cards.keepToken(b.key, b.token);
    // It may have changed since it was put up.
    void deps.cards.tell(deps.cards.holder(b.key).group.id).catch(oops);
    return c.json({ ok: true });
  });
  app.post("/api/card/tap", async (c) => {
    const b = await body(c);
    const ctx = deps.cards.holder(b.key);
    if (b.does === "pause") pauseAll(ctx);
    else if (b.does === "ready" || b.does === "unready") together.ready(ctx, { ...b, ready: b.does === "ready" });
    else throw new HttpError(400, "Open Popcornheads to do that.");
    const now = deps.cards.answer(ctx, b.key);
    deps.deliver();
    tellAll(ctx.group.id);
    return c.json(now);
  });

  // ===== The demo: all of this again, for a group that isn't real =====

  const { demos } = deps;
  if (demos) {
    app.post("/api/demo", (c) => {
      const p = member(c);
      guard(c, tries, p.id);
      setCookie(c, DEMO_COOKIE, demos.start(p, getGroup(db, p.group_id), !!p.email && p.email === deps.developer?.trim().toLowerCase()), { httpOnly: true, sameSite: "Lax", secure, path: "/api/demo" });
      return c.json({ ok: true });
    });
    app.all("/api/demo/*", (c) => {
      const demo = demos.find(getCookie(c, DEMO_COOKIE));
      if (!demo) throw new HttpError(401, "The demo is over. Start it again.");
      const url = new URL(c.req.url);
      url.pathname = url.pathname.replace("/api/demo", "/api");
      return demo.app.fetch(new Request(url, c.req.raw), c.env);
    });
  }

  // ===== Everything else needs to know who's asking =====

  const me = new Hono<Env>();
  const asking = (c: Context<Env>, groupId: string, p: PersonRow): Ctx => ({ ...contextFor(db, groupId, p, deps.now()), before: !c.req.header(KNOWS_KINDS) });
  me.use("*", async (c, next) => {
    const p = known(c);
    if (!p) throw new HttpError(401, "Sign in first.");
    // A photo's address has its id in it, and so does a video's, and whether they can see that one is checked when it's asked for.
    if (p.guest && !FOR_GUESTS.has(`${c.req.method} ${c.req.path}`) && !/^\/api\/(photo|video|link)\//.test(c.req.path)) throw new HttpError(403, "That's only for people in the group.");
    c.set("ctx", asking(c, p.group_id, p));
    await next();
  });
  const can = { gifs: !!gifs, videos: !!files.big, pushKey: deps.push.publicKey, pushApp: !!deps.push.iphones };
  const state = (c: Context<Env>) => {
    const old = c.get("ctx");
    const p = known(c)!;
    const ctx = asking(c, old.group.id, p);
    const s = stateFor(ctx, webUrl, live.here(old.group.id), deps.cards.due(ctx), races.waiting(old.group.id), can);
    return c.json(deps.testing ? { ...s, testing: testingOn(ctx) } : s);
  };
  /** Does something, sends any messages it lined up, and answers with everything as it is now. */
  const change = (path: string, fn: (ctx: Ctx, b: Record<string, unknown>, id: string) => unknown) =>
    me.post(path, async (c) => {
      const b = await body(c);
      await fn(c.get("ctx"), b, c.req.param("id") ?? "");
      deps.deliver();
      tellAll(c.get("ctx").group.id);
      return state(c);
    });

  me.get("/state", state);
  if (deps.testing) change("/test", changeTest);

  const lookSoon = (ctx: Ctx, ids: string[]) =>
    void lookUp(db, sources, ctx.group.id, deps.now, ids)
      .then(() => readPictures(db, sources, deps.now))
      .catch((e) => console.error("Couldn't look up what's next:", e));
  /** So its page is in its own colors the first time it's opened. Not worth waiting long for: it's read later if this doesn't work. */
  const colorSoon = (art: string | null) => art && Promise.race([readPictures(db, sources, deps.now, [art]), new Promise((done) => setTimeout(done, 2500).unref())]);

  // Adding things
  me.get("/find", async (c) => {
    const q = (c.req.query("q") ?? "").trim().slice(0, 80);
    if (q.length < 2) return c.json([]);
    guard(c, looks, c.get("ctx").me!.id);
    const kind = c.req.query("kind");
    return c.json(await (kind === "game" ? sources.findGames(q) : kind === "movie" ? sources.findMovies(q) : sources.findShows(q)));
  });
  me.get("/seasons/:id", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    const s = await sources.show(c.req.param("id"));
    if (!s) throw new HttpError(404, "Couldn't find that show anymore. Search again.");
    return c.json({ about: s.about, seasons: seasonChoices(s, c.get("ctx").today), wide: s.wide } satisfies FoundShow);
  });
  const read = (id: string) =>
    sources.about(id).catch(() => {
      throw new HttpError(502, "Couldn't look that up right now. Try again in a minute.");
    });
  const more = (x: ReleaseRow | SuggestionRow, season: number | null) =>
    sources.more(x.kind as "show" | "game" | "movie", x.source_id, season).catch(() => {
      throw new HttpError(502, "Couldn't look that up right now. Try again in a minute.");
    });
  // A game or a movie that's being added. A show's comes with its seasons.
  me.get("/about/:id", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    return c.json({ show: await read(c.req.param("id")), season: "" } satisfies About);
  });
  me.get("/titles/:id/about", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    const t = getTitle(db, c.get("ctx").group.id, c.req.param("id"));
    if (!t || !t.source_id) throw new HttpError(404, "There's nothing to read about that.");
    if (t.source !== "tvmaze") return c.json({ show: await read(t.source_id), season: "" } satisfies About);
    const s = await sources.show(t.source_id);
    return c.json({ show: s?.about ?? "", season: s?.seasons.find((x) => x.number === t.season)?.about ?? "" } satisfies About);
  });
  me.get("/titles/:id/more", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    return c.json(await moreOf(c.get("ctx"), sources, c.req.param("id")));
  });
  me.get("/titles/:id/kinds", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    return c.json(await kindsOf(c.get("ctx"), sources, c.req.param("id")));
  });
  me.get("/titles/:id/loud", (c) => c.json(loudIn(c.get("ctx"), c.req.param("id"))));
  const ASK: Record<Kind, string> = { show: "the show's name", game: "the game's name", movie: "the movie's name", other: "what it is" };
  /** Something to add, checked. Only the shelf takes movies and other things, which are one night each. */
  const newTitle = (b: Record<string, unknown>, shelf: boolean): act.NewTitle => {
    const kind = b.kind as Kind;
    if (!(shelf ? ["show", "game", "movie", "other"] : ["show", "game"]).includes(kind)) throw new HttpError(400, shelf ? "Pick a show, a game, a movie or something else." : "Pick a show or a game.");
    // Anything looked up is sent back as the search gave it, so a picture can only be from where searches get them.
    const from = kind === "game" || kind === "movie" ? "wikidata" : kind === "show" ? "tvmaze" : null;
    const known = from !== null && b.source === from && typeof b.sourceId === "string" && /^Q?\d{1,12}$/.test(b.sourceId);
    return {
      kind,
      name: act.words(b.name, ASK[kind] ?? "a name"),
      season: kind === "show" ? (act.count(b.season, 1, 100) ?? 1) : null,
      episodes: kind === "show" ? act.count(b.episodes, 1, 200) : null,
      nights: kind === "movie" || kind === "other" ? 1 : act.count(b.nights, 1, 100),
      whereOn: typeof b.whereOn === "string" ? b.whereOn.trim().slice(0, 40) : "",
      art: known && isPicture(b.art) ? b.art : null,
      wide: known && isPicture(b.wide) ? b.wide : null,
      source: known ? from : null,
      sourceId: known ? (b.sourceId as string) : null,
    };
  };
  /** So an idea that isn't out never shows as one that is. If this is slow, it finishes on its own. */
  const outSoon = (id: string) => {
    const checked = checkOut(db, sources, deps.now, id).catch((e) => console.error("Couldn't look up whether it's out:", e));
    return Promise.race([checked, new Promise((done) => setTimeout(done, 2500).unref())]);
  };
  /** So what was just set aside says when it's back. If this is slow, it finishes on its own. */
  const backSoon = (ctx: Ctx) => {
    const checked = checkBack(db, sources, deps.now, ctx.group.id).catch((e) => console.error("Couldn't look up when it's back:", e));
    return Promise.race([checked, new Promise((done) => setTimeout(done, 2500).unref())]);
  };
  change("/titles", async (ctx, b) => {
    const t = newTitle(b, b.to !== "past" && b.to !== "now");
    if (b.why !== undefined) t.why = act.line(b.why);
    // Asked here and not taken from the page. Searching just asked too, so it's quick, and it's fine without.
    if (t.sourceId && (t.kind === "game" || t.kind === "movie")) {
      const d = (await Promise.race([sources.details(t.kind, [t.sourceId]).catch(() => null), new Promise<null>((done) => setTimeout(done, 5000, null).unref())]))?.get(t.sourceId);
      if (d) Object.assign(t, { art: t.art ?? d.art, hours: t.kind === "game" ? d.hours : null });
    }
    await colorSoon(t.art);
    if (b.to === "now") {
      act.addToNow(ctx, t, act.count(b.watched, 0, 200) ?? 0);
      return backSoon(ctx);
    }
    const id = act.addTitle(ctx, t, b.to === "past" ? "done" : "shelf");
    if (b.to !== "past" && t.sourceId) await outSoon(id);
    // What's next for something they've finished, without waiting for tonight's lookup or holding this up.
    if (b.to === "past" && t.sourceId) lookSoon(ctx, [t.sourceId]);
  });
  // A whole list of what they'd already finished.
  change("/past", (ctx, b) => {
    const lines = (Array.isArray(b.titles) ? b.titles : []).map((raw) => {
      const t = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      // A show can come with several seasons. The latest goes first, so the show's card in History is on it.
      const seasons = t.kind === "show" && Array.isArray(t.seasons) ? t.seasons.slice(0, 60) : null;
      if (!seasons) return [newTitle(t, false)];
      return seasons.map((s) => newTitle({ ...t, ...(s && typeof s === "object" ? s : {}) }, false)).sort((x, y) => (y.season ?? 0) - (x.season ?? 0));
    });
    const ids = act.addPast(ctx, lines);
    if (ids.length) lookSoon(ctx, [...new Set(ids)]);
  });
  change("/titles/:id/copy", (ctx, b, id) => act.sayCopy(ctx, id, b));
  change("/titles/:id/out", (ctx, b, id) => act.sayOut(ctx, id, b.out));
  change("/titles/:id/edit", (ctx, b, id) => act.editTitle(ctx, id, b));
  change("/titles/:id/remove", (ctx, _b, id) => act.removeIdea(ctx, id));
  change("/titles/:id/start", async (ctx, _b, id) => {
    act.startWatching(ctx, id);
    await backSoon(ctx);
  });
  change("/titles/:id/stop", (ctx, _b, id) => {
    act.stopAside(ctx, id);
  });
  change("/titles/:id/back", (ctx, b, id) => act.sayBack(ctx, id, b.month));
  change("/titles/:id/rate", (ctx, b, id) => act.rate(ctx, id, b.stars));
  change("/titles/:id/line", (ctx, b, id) => act.sayLine(ctx, id, b.line));
  change("/titles/:id/heart", (ctx, b, id) => act.heartEpisode(ctx, id, b.episode, b.on));
  change("/titles/:id/favorite", (ctx, b, id) => act.pickFavorite(ctx, id, b.episode));
  change("/titles/:id/why", (ctx, b, id) => act.sayWhy(ctx, id, b.why));
  change("/titles/:id/season", async (ctx, b, id) => {
    if (!looks.take(ctx.me!.id)) throw new HttpError(429, "Too many tries. Wait an hour, then try again.");
    const watched = b.watched === true;
    const added = await addSeason(ctx, sources, id, b.season, watched);
    if (!watched) await outSoon(added.id);
    // What's listed with the new seasons should match, and there may be something after one they've watched.
    lookSoon(ctx, [added.sourceId]);
  });
  change("/titles/:id/which", async (ctx, b, id) => {
    if (!looks.take(ctx.me!.id)) throw new HttpError(429, "Too many tries. Wait an hour, then try again.");
    await whichSeason(ctx, sources, id, b.season);
    // Whether it's out, or when it's back, was looked up for the other season.
    await Promise.all([outSoon(id), backSoon(ctx)]);
  });
  change("/past/:id/remove", (ctx, _b, id) => act.removePast(ctx, id));
  change("/past/:id/back", (ctx, _b, id) => act.putBack(ctx, id));

  // What's on now
  /** After finishing something: looks up what follows it, without holding up the answer. */
  const lookPast = (ctx: Ctx, t: TitleRow | undefined) => {
    const done = t && getTitle(db, ctx.group.id, t.id);
    if (done?.status === "done" && done.source_id) lookSoon(ctx, [done.source_id]);
  };
  /** Which of what's on it's about. A page from before says nothing, and means the pinned one. */
  const about = (b: Record<string, unknown>) => (typeof b.title === "string" ? b.title : undefined);
  change("/progress", (ctx, b) => {
    const t = about(b) === undefined ? getNow(db, ctx.group.id) : getTitle(db, ctx.group.id, about(b));
    act.logProgress(ctx, b.watched, about(b));
    lookPast(ctx, t);
  });
  change("/break", async (ctx, b) => {
    act.takeBreak(ctx, about(b));
    await backSoon(ctx);
  });
  change("/finish", (ctx, b) => {
    const t = about(b) === undefined ? getNow(db, ctx.group.id) : getTitle(db, ctx.group.id, about(b));
    act.finish(ctx, b.quit === true, about(b));
    lookPast(ctx, t);
  });

  // The vote
  change("/round", (ctx) => act.startRound(ctx));
  change("/round/vote", (ctx, b) => act.castVote(ctx, b.title, b.vote));
  change("/round/close", (ctx) => act.closeVote(ctx));
  change("/round/pick", (ctx, b) => act.pick(ctx, b.title));
  change("/round/pass", (ctx, b) => act.passTurn(ctx, b.of));
  change("/round/again", (ctx) => act.voteAgain(ctx));
  change("/round/off", (ctx) => act.callOffVote(ctx));

  // Nights
  change("/nights", (ctx, b) => act.suggest(ctx, b.nights, b.agreed, typeof b.title === "string" ? b.title : undefined));
  // What you have on (busy.ts).
  change("/calendar/link", (ctx, b) => {
    if (!looks.take(ctx.me!.id)) throw new HttpError(429, "Too many tries. Wait an hour, then try again.");
    return busy.connectLink(ctx, deps.readLink, b.url, webUrl);
  });
  change("/calendar/phone", (ctx, b) => busy.keepPhone(ctx, b.events));
  change("/calendar/off", (ctx, b) => busy.disconnect(ctx, b.source));
  change("/nights/answers", (ctx, b) => act.answerNights(ctx, b.answers));
  change("/nights/:id/answer", (ctx, b, id) => act.answerNight(ctx, id, b.can));
  change("/nights/:id/episodes", (ctx, b, id) => act.planEpisodes(ctx, id, b.episodes));
  change("/nights/:id/remove", (ctx, _b, id) => act.removeNight(ctx, id));
  change("/nights/:id/set", (ctx, _b, id) => act.setNight(ctx, id));
  change("/nights/:id/rsvp", (ctx, b, id) => {
    act.rsvp(ctx, id, b.can);
    if (b.can !== true) talk.leave(ctx, id, ctx.me!.id);
  });
  change("/nights/:id/cancel", (ctx, _b, id) => act.cancelNight(ctx, id));

  change("/nights/:id/guests/remove", (ctx, b, id) => guests.removeGuest(ctx, id, b.person));
  change("/nights/:id/instead", (ctx, b, id) => act.doInstead(ctx, id, b.title));
  change("/nights/:id/done", (ctx, b, id) => lookPast(ctx, act.insteadDone(ctx, id, b.did) ?? undefined));

  // Pressing play at the same time
  /** Who has a key now, or null once they're out of the group, or a guest whose night is over. */
  const still = (key: string | undefined): Ctx | null => {
    const p = members.personWith(db, key);
    try {
      return p ? contextFor(db, p.group_id, p, deps.now()) : null;
    } catch (e) {
      if (e instanceof HttpError) return null;
      throw e;
    }
  };
  /** A connection that stays open. `join` starts sending and answers with what stops it. */
  const stream = (c: Context<Env>, join: (send: (data: string) => void) => () => void) => {
    // Only the one it was opened with, so somebody who's removed isn't kept on because they're in another group.
    const key = keys.openOn(db, getCookie(c, COOKIE))?.key;
    return streamSSE(c, async (s) => {
      const leave = join((data) => void s.writeSSE({ data }));
      s.onAbort(leave);
      // Something every so often keeps the connection from being closed for being quiet, and ends it for someone who isn't in the group anymore.
      // It's an event of its own, so a page can tell a quiet connection from one that's gone without saying so (`useStream`, web/src/live.ts).
      while (!s.aborted && still(key)) {
        await s.sleep(BEAT_EVERY);
        await s.writeSSE({ event: BEAT, data: "1" });
      }
      leave();
    });
  };
  me.get("/together/live", (c) => {
    const { group, me: p } = c.get("ctx");
    if (!p!.guest) return stream(c, (send) => live.join(group.id, p!.id, send));
    // What everyone is sent is about tonight, which a guest can only have when it's their night.
    const key = keys.openOn(db, getCookie(c, COOKIE))?.key;
    const theirs = () => {
      const ctx = still(key);
      return JSON.stringify(ctx ? liveFor(ctx, live.here(group.id)) : { sentAt: deps.now().getTime(), together: null });
    };
    return stream(c, (send) => live.join(group.id, p!.id, () => send(theirs())));
  });
  change("/together/ready", (ctx, b) => together.ready(ctx, b));
  change("/together/start", (ctx) => together.startAnyway(ctx));
  change("/together/pause", pauseAll);
  change("/together/time", (ctx, b) => together.setTime(ctx, b.position));
  change("/together/episode", (ctx, b) => together.setEpisode(ctx, b.episode));
  // For the iPhone app, which puts it up (web/src/phone.ts).
  me.post("/cards", (c) => c.json(deps.cards.start(c.get("ctx"), hash(keys.openOn(db, getCookie(c, COOKIE))!.key))));

  // Popcorn
  me.get("/popcorn/live", (c) => {
    const { group, me: p } = c.get("ctx");
    return stream(c, (send) => tossing.join(group.id, p!.id, send));
  });
  me.post("/popcorn/throw", async (c) => {
    const b = await body(c);
    const ctx = c.get("ctx");
    const by = ctx.me!.id;
    guard(c, throwers, by, "That's a lot at once. Wait a minute, then try again.");
    const { thrown, saved, there } = throwPopcorn(ctx, b.thrown);
    tossing.tell(ctx.group.id, by, (id): Volley | null => (there.includes(id) ? { by, thrown, saved: saved.get(id) ?? null } : null));
    return c.json({ ok: true });
  });
  me.post("/popcorn/use", async (c) => {
    const b = await body(c);
    const ctx = c.get("ctx"), by = ctx.me!.id;
    guard(c, throwers, by, "That's a lot at once. Wait a minute, then try again.");
    const seen = tapHand(ctx, b);
    tossing.tell(ctx.group.id, by, (id): Volley | null => { const used = seen.get(id); return used ? { by, thrown: [], used, saved: null } : null; });
    return c.json({ ok: true });
  });
  me.post("/popcorn/tool", async (c) => {
    const b = await body(c);
    const ctx = c.get("ctx"), by = ctx.me!.id;
    guard(c, throwers, by, "That's a lot at once. Wait a minute, then try again.");
    const tooled = useTool(ctx, b), there = getPeople(db, ctx.group.id).map((p) => p.id);
    tossing.tell(ctx.group.id, by, (id): Volley | null => (there.includes(id) ? { by, thrown: [], tooled, saved: null } : null));
    return c.json({ ok: true });
  });
  me.post("/popcorn/touch", async (c) => {
    const b = await body(c);
    const ctx = c.get("ctx"), by = ctx.me!.id;
    guard(c, throwers, by, "That's a lot at once. Wait a minute, then try again.");
    const touched = touchScenery(ctx, b), there = touched ? whoKnows(ctx, touched) : [];
    if (touched) tossing.tell(ctx.group.id, by, (id): Volley | null => (there.includes(id) ? { by, thrown: [], touched, saved: null } : null));
    return c.json({ ok: true });
  });
  change("/scenery", (ctx, b) => {
    changeScenery(ctx, b);
    putThere(ctx, b);
    tellChanged(ctx, tossing);
  });
  change("/stickers", (ctx, b) => {
    changeStickers(ctx, b);
    tellChanged(ctx, tossing);
  });
  change("/exile", (ctx, b) => {
    voteOff(ctx, b.who);
    tellChanged(ctx, tossing);
  });
  // Nobody else hears about it, so it goes past everyone's cards.
  me.post("/unveiled", async (c) => {
    sawUnveiled(c.get("ctx"), await body(c));
    return state(c);
  });

  // Racing out to sea (race.ts)
  me.get("/race/live", (c) => {
    const ctx = c.get("ctx");
    mustRace(ctx);
    return stream(c, (send) => races.join(ctx.group.id, ctx.me!.id, send));
  });
  const race = (path: string, fn: (groupId: string, personId: string, b: Record<string, unknown>) => void) =>
    me.post(path, async (c) => {
      const b = await body(c), ctx = c.get("ctx");
      guard(c, paddlers, ctx.me!.id, "That's a lot at once. Wait a minute, then try again.");
      mustRace(ctx);
      fn(ctx.group.id, ctx.me!.id, b);
      return c.json({ ok: true });
    });
  race("/race/again", races.again);
  race("/race/start", races.start);
  race("/race/move", races.move);
  race("/race/got", races.got);
  change("/hits/seen", (ctx, b) => act.sawHits(ctx, b.ids));

  // Talking during it
  me.get("/talk/live", (c) => {
    const { group, me: p } = c.get("ctx");
    // One that isn't there is answered like one that's gone since, because a connection that's refused only says that it failed.
    const what = { title: c.req.query("title") ?? "", episode: Number(c.req.query("episode")) || null, after: c.req.query("after") === "1" };
    return stream(c, (send) => hearing.join({ groupId: group.id, personId: p!.id, ...what }, send));
  });
  /** For what's done over and over while something is on. It only answers that it worked, because phones hear the rest from `/talk/live`. */
  const speak = (path: string, fn: (ctx: Ctx, on: On, b: Record<string, unknown>) => void | Promise<void>) =>
    me.post(path, async (c) => {
      const b = await body(c);
      const ctx = c.get("ctx");
      guard(c, talkers, ctx.me!.id, "That's a lot at once. Wait a minute, then try again.");
      await fn(ctx, talk.find(ctx, b), b);
      tellTalk(ctx.group.id);
      // Where their own TV is can be on their card. Nothing they say ever is.
      void deps.cards.tell(ctx.group.id).catch(oops);
      return c.json({ ok: true });
    });
  speak("/talk/say", (ctx, on, b) => {
    const id = talk.say(ctx, on, b.words, b.id, b.re);
    // It's said right away, and what's at the link comes along once that's known. When it can't be read, it stays a link.
    if (id && lookAt && lookers.take(ctx.me!.id)) void preview(ctx, id, lookAt, files, webUrl).then((found) => found && hearing.tell(ctx.group.id), () => {});
  });
  speak("/talk/edit", (ctx, on, b) => talk.edit(ctx, on, b.id, b.words));
  speak("/talk/react", (ctx, on, b) => talk.react(ctx, on, b.id, b.what));
  speak("/talk/throw", (ctx, on, b) => talk.throwPopcorn(ctx, on, b.pieces, b.to, b.id));
  speak("/talk/use", (ctx, on, b) => talk.useHand(ctx, on, b.to));
  speak("/talk/guess", (ctx, on, b) => talk.guess(ctx, on, b.words));
  speak("/talk/place", (ctx, on, b) => talk.setPlace(ctx, on, b));
  speak("/talk/alone", (ctx, on, b) => talk.startAlone(ctx, on, b.position));
  change("/talk/seen", (ctx, b) => talk.sawIt(ctx, talk.find(ctx, b)));
  change("/talk/unsay", (ctx, b) => talk.unsay(ctx, b.id, files));
  // Nobody else's phone changes with this one.
  me.post("/talk/caught-up", async (c) => {
    const b = await body(c), ctx = c.get("ctx");
    talk.caughtUp(ctx, talk.find(ctx, b));
    return state(c);
  });
  speak("/talk/gif", (ctx, on, b) => talk.sayGif(ctx, on, b.gif, b.id, b.re));
  speak("/talk/photo", (ctx, on, b) => {
    if (!senders.take(ctx.me!.id)) throw new HttpError(429, "That's a lot of photos at once. Wait a minute, then try again.");
    return talk.sayPhoto(ctx, on, b.data, b.id, files, b.re);
  });
  me.get("/gifs", async (c) => {
    if (!gifs) throw new HttpError(404, "There are no GIFs here.");
    guard(c, searchers, c.get("ctx").me!.id, "That's a lot of searching. Wait a minute, then try again.");
    return c.json({ gifs: await gifs.search((c.req.query("q") ?? "").trim().slice(0, 50)) });
  });
  // The video itself comes first, by itself, because it's too big for anything else to be with it. Nobody knows about it until it's said.
  me.put("/video/:id", async (c) => {
    const id = c.req.param("id"), size = act.count(Number(c.req.query("size")), 1, MOST_VIDEO), sent = c.req.raw.body;
    if (!files.big) throw new HttpError(404, "There are no videos here.");
    if (!ID.test(id) || talk.isSaid(db, id) || size === null || !sent) throw new HttpError(400, "Couldn't send that video. Try again.");
    if (!filmers.take(c.get("ctx").me!.id)) throw new HttpError(429, "That's a lot of videos in an hour. Try again later.");
    await files.big.put(videoName(id), size, Readable.fromWeb(sent as ReadableStream), "video/mp4", new VideoCleaner(size)).catch((e) => {
      if (e instanceof HttpError) throw e;
      // Unless they changed their mind.
      if (!c.req.raw.signal.aborted) oops(e);
      throw new HttpError(502, "Couldn't send that video. Try again in a minute.");
    });
    return c.json({ ok: true });
  });
  speak("/talk/video", (ctx, on, b) => talk.sayVideo(ctx, on, b, files));
  /** Only to somebody whose TV has got as far as it, or who's finished it, as with anything said (talkFor). */
  const mayOpen = (ctx: Ctx, id: string) => talkFor(ctx, talk.pictureIn(ctx, id)).talk.lines.some((l) => l.id === id);
  const notHere = () => new HttpError(404, "That isn't here anymore.");
  me.get("/photo/:id", async (c) => {
    const ctx = c.get("ctx"), id = c.req.param("id");
    const bytes = mayOpen(ctx, id) ? await files.get(photoName(id)) : null;
    if (!bytes) throw notHere();
    return c.body(new Uint8Array(bytes), 200, { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" });
  });
  me.get("/link/:id", async (c) => {
    const ctx = c.get("ctx"), id = c.req.param("id");
    const bytes = mayOpen(ctx, id) ? await files.get(linkName(id)) : null, is = bytes && measure(bytes);
    if (!is) throw notHere();
    return c.body(new Uint8Array(bytes), 200, { "Content-Type": is.type, "Cache-Control": "private, max-age=86400" });
  });
  me.get("/video/:id", async (c) => {
    const ctx = c.get("ctx"), id = c.req.param("id"), range = c.req.header("range");
    const found = mayOpen(ctx, id) ? await files.big?.open(videoName(id), range && /^bytes=\d*-\d*$/.test(range) ? range : undefined) : null;
    if (!found) throw notHere();
    return new Response(Readable.toWeb(found.body) as unknown as BodyInit, { status: found.status, headers: { ...found.headers, "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400" } });
  });

  // Questions about it
  change("/titles/:id/ask", (ctx, b, id) => questions.ask(ctx, id, b));
  change("/titles/:id/caught-up", (ctx, b, id) => questions.caughtUp(ctx, id, b.episode));
  change("/questions/:id/guess", (ctx, b, id) => questions.guess(ctx, id, b));
  change("/questions/:id/answer", (ctx, b, id) => questions.answer(ctx, id, b));
  change("/questions/:id/mark", (ctx, b, id) => questions.mark(ctx, id, b));
  change("/questions/:id/vote", (ctx, b, id) => questions.voteFor(ctx, id, b.person));
  change("/questions/:id/look", (ctx, _b, id) => questions.look(ctx, id));
  change("/questions/:id/remove", (ctx, _b, id) => questions.removeQuestion(ctx, id));
  change("/titles/:id/weekly", (ctx, b, id) => weekly.setUp(ctx, id, b));
  change("/titles/:id/no-drawings", (ctx, b, id) => weekly.noDrawings(ctx, id, b.back));

  // Things to wear that people would like drawn
  change("/wanted", (ctx, b) => wanted.suggestWear(ctx, b));
  change("/wanted/:id/too", (ctx, b, id) => wanted.wantToo(ctx, id, b.want));
  change("/wanted/:id/ready", (ctx, _b, id) => wanted.wantedReady(ctx, id));
  change("/wanted/:id/remove", (ctx, _b, id) => wanted.removeWanted(ctx, id));

  // New seasons and sequels
  const release = (ctx: Ctx, id: string) => {
    const r = db.prepare("SELECT * FROM releases WHERE id = ? AND group_id = ? AND hidden = 0").get(id, ctx.group.id) as unknown as ReleaseRow | undefined;
    if (!r) throw new HttpError(404, "That isn't on the list anymore.");
    return r;
  };
  change("/releases/:id/when", (ctx, b, id) => {
    const r = release(ctx, id);
    db.prepare("UPDATE releases SET ready_when = ? WHERE id = ?").run(b.when === "start" ? "start" : "all", r.id);
    shelveIfReady(ctx, r.id);
  });
  change("/releases/:id/shelve", (ctx, _b, id) => shelve(ctx, release(ctx, id)));
  change("/releases/:id/watched", (ctx, _b, id) => {
    const r = release(ctx, id);
    if (!["out", "airing", "early"].includes(r.state)) throw new HttpError(409, "That isn't out yet.");
    act.addTitle(ctx, { kind: r.kind, name: r.name, season: r.season, episodes: r.episodes, nights: null, whereOn: r.where_on, art: r.art, wide: r.wide, source: r.source, sourceId: r.source_id }, "done");
    db.prepare("DELETE FROM releases WHERE id = ?").run(r.id);
    // There may be something after it.
    lookSoon(ctx, [r.source_id]);
  });
  change("/releases/:id/keep", (ctx, _b, id) => {
    db.prepare("UPDATE releases SET maybe = 0 WHERE id = ?").run(release(ctx, id).id);
  });
  change("/releases/:id/hide", (ctx, _b, id) => {
    db.prepare("UPDATE releases SET hidden = 1 WHERE id = ?").run(release(ctx, id).id);
  });

  me.get("/releases/:id/about", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    const r = release(c.get("ctx"), c.req.param("id"));
    return c.json(await more(r, r.season));
  });

  // Suggestions
  change("/suggestions/:id/shelve", async (ctx, _b, id) => {
    await shelveSuggestion(ctx, sources, id);
  });
  change("/suggestions/:id/hide", (ctx, _b, id) => hideSuggestion(ctx, id));
  me.get("/suggestions/:id/about", async (c) => {
    guard(c, looks, c.get("ctx").me!.id);
    const s = getSuggestion(c.get("ctx"), c.req.param("id"));
    // A show goes on the shelf at its first season.
    return c.json(await more(s, s.kind === "show" ? 1 : null));
  });

  // Settings
  change("/me", (ctx, b) => {
    ctx.visit ? guests.dress(ctx, b) : members.editMe(db, ctx.me!, b);
    if ("outfit" in b || "box" in b) tellChanged(ctx, tossing);
  });
  change("/me/outfits", (ctx, b) => members.saveOutfit(db, ctx.me!, b.outfit));
  change("/me/outfits/:id/remove", (ctx, _b, id) => members.removeOutfit(db, ctx.me!, id));
  change("/me/email", (ctx, b) => members.setEmail(db, ctx.me!, b, ctx.now, ctx.me!.id));
  change("/group", (ctx, b) => members.editGroup(db, ctx.group, b));
  change("/people/:id/remove", (ctx, _b, id) => members.removePerson(ctx, id));
  change("/services", (ctx, b) => members.setServices(db, ctx.group, ctx.me!, b.services));
  change("/plays-on", (ctx, b) => members.setPlaysOn(db, ctx.group, ctx.me!, b.playsOn));
  change("/group/invite", (ctx) => members.newInvite(db, ctx.group.id));
  change("/group/calendar", (ctx) => members.newCalendar(db, ctx.group.id));
  change("/push/on", (ctx, b) => subscribe(db, ctx.me!.id, b));
  change("/push/off", (ctx, b) => unsubscribe(db, ctx.me!.id, b));
  // For somebody who joined before signing in took an email, and is locked out. Everyone else signs in with theirs.
  me.post("/link", async (c) => {
    const b = await body(c);
    const p = getPeople(db, c.get("ctx").group.id).find((x) => x.id === b.person);
    if (!p) throw new HttpError(404, "That person isn't in the group anymore.");
    if (p.email) throw new HttpError(409, `${p.name} can sign in with their email.`);
    return c.json({ url: `${webUrl}/in/${members.addLink(db, p.id, deps.now(), 2, true)}` });
  });
  me.post("/cant-come", (c) => {
    const ctx = c.get("ctx");
    if (!ctx.visit) throw new HttpError(409, "You're in the group. Say you can't make it on the ticket for that day.");
    guests.cantCome(ctx);
    deps.deliver();
    tellAll(ctx.group.id);
    return c.json({ ok: true });
  });
  // Your other groups, the ones this device is signed in to first, and opening one of those.
  me.get("/groups", (c) => {
    const here = keys.signedInAs(db, getCookie(c, COOKIE)).map(({ person }) => person);
    const away = members.elsewhere(db, here).map((p) => ({ ...members.membership(db, p), email: p.email }));
    return c.json([...here.slice(1).map((p) => members.membership(db, p)), ...away] satisfies OtherGroup[]);
  });
  me.post("/switch", async (c) => {
    const cookie = keys.opening(db, getCookie(c, COOKIE), (await body(c)).person);
    if (!cookie) throw new HttpError(404, "This device isn't signed in to that group. Sign in to it first.");
    keep(c, cookie);
    return c.json({ ok: true });
  });
  me.post("/group/delete", (c) => {
    members.deleteGroup(c.get("ctx"));
    return c.json({ ok: true });
  });
  me.post("/sign-out", async (c) => {
    // Out of every group, so a card that's up for any of them goes, and its notifications stop, whoever they were for.
    const were = keys.signedInAs(db, getCookie(c, COOKIE)).map(({ person }) => person);
    const device = await body(c);
    for (const p of were) unsubscribe(db, p.id, device);
    keys.signOut(db, getCookie(c, COOKIE));
    for (const id of new Set(were.map((p) => p.group_id))) void deps.cards.tell(id).catch(oops);
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.route("/api", me);
  app.all("/api/*", (c) => c.json({ error: "There's nothing at that address." }, 404));
  return app;
}
