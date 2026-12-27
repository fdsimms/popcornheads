import type { DB } from "./db.ts";
import { type Ctx, askedNights, contextFor, everyone } from "./context.ts";
import { optionIds, votesIn, whoVoted } from "./actions.ts";
import { DEMO_COOKIE } from "./app.ts";
import { type On, placesIn } from "./places.ts";
import { type NightRow, type TitleRow, answersTo, getPeople, getRound, hitsOn } from "./rows.ts";
import { BACK, type Beat, CHATTER, LIKES, NO_IDEA, TONIGHT, WATCHED, WONDERS, type Who } from "./script.ts";
import { linesIn } from "./talk.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import { savedOutfit } from "../../shared/outfit.ts";
import { countVotes } from "../../shared/rules.ts";
import { BEFORE, MOST_PIECES, tvAt } from "../../shared/talk.ts";
import { tapped } from "../../shared/thrown.ts";
import { type Play, waitingFor } from "../../shared/together.ts";
import type { Live } from "../../shared/types.ts";

// The pretend people in the demo (demo.ts). Each has a phone, and everything they do is sent from it to the same addresses as anyone's, so
// the server holds them to the same rules: they can't say anything before it starts, or answer something their TV hasn't got to.
//
// A feature that takes more than one person needs them to do their part here, or it can't be tried.

export interface Phone {
  id: string;
  key: string;
}
interface Answers {
  request: (path: string, init?: RequestInit) => Response | Promise<Response>;
}
export interface Cast {
  /** Has everyone do whatever they're due to. Called a couple of times a second. */
  tick(): Promise<void>;
  stop(): void;
}

/** How long each of them takes to open Start together after the first, who's always there, and then to be ready. The second shares the first's TV. */
const COMES = [0, 1500, 4000];
const READY = [5000, null, 8000];
/** How long one of them waits to count down, once everyone is ready and when it isn't the app that does. */
const COUNTS = 12_000;
/** How long anything takes the first of them. The others follow. */
const SOON = 3000;
const inTurn = (i: number) => SOON + i * 1800;
/** How long one of them takes to throw popcorn back. */
const DUCKS = 1000;

export function createCast({ db, app, groupId, you, them, now, random = Math.random }: { db: DB; app: Answers; groupId: string; you: string; them: Phone[]; now: () => Date; random?: () => number }): Cast {
  const head = (p: Phone) => ({ Cookie: `${DEMO_COOKIE}=${p.key}`, "Content-Type": "application/json" });
  // Being refused is part of it: you may have changed something in between.
  const post = async (p: Phone, path: string, body: Record<string, unknown> = {}) => void (await app.request(`/api${path}`, { method: "POST", headers: head(p), body: JSON.stringify(body) }));
  const idOf = (who: Who) => (who === "you" ? you : them[who].id);
  const any = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

  // ===== Taking their time =====

  let at = 0;
  const since = new Map<string, number>();
  const asked = new Set<string>();
  /** Whether something has been so for a while. It starts over once a tick goes by without asking. */
  const held = (what: string, ms: number) => {
    asked.add(what);
    if (!since.has(what)) since.set(what, at);
    return at - since.get(what)! >= ms;
  };

  // ===== Their phones =====

  const open = new Map<string, () => void>();
  /** Who has Start together open, as the server last told them. */
  let here: string[] = [];
  /** Opens Start together, and leaves it open. */
  async function look(p: Phone) {
    const reader = (await app.request("/api/together/live", { headers: head(p) })).body!.getReader();
    open.set(p.id, () => void reader.cancel().catch(() => {}));
    void (async () => {
      const text = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        const parts = (rest + text.decode(value, { stream: true })).split("\n\n");
        rest = parts.pop()!;
        for (const x of parts) if (x.startsWith("data: ")) here = (JSON.parse(x.slice(6)) as Live).together?.here ?? [];
      }
    })().catch(() => {});
  }

  // ===== What the group does between nights =====

  async function vote(ctx: Ctx) {
    const r = getRound(db, groupId);
    if (r?.state === "voting") {
      const voted = whoVoted(ctx, r.id);
      for (const [i, p] of them.entries()) {
        if (voted.includes(p.id) || !held(`vote:${r.id}:${p.id}`, inTurn(i))) continue;
        for (const [n, title] of optionIds(ctx, r.id).entries()) await post(p, "/round/vote", { title, vote: ["want", "fine", "fine", "no"][(n + i) % 4] });
      }
    }
    const picker = r?.state === "picking" && them.find((p) => p.id === r.picker_id);
    if (r && picker && held(`pick:${r.id}:${picker.id}`, SOON)) {
      const { left } = countVotes(optionIds(ctx, r.id), votesIn(ctx, r.id));
      await post(picker, left.length ? "/round/pick" : "/round/again", { title: left[0]?.id });
    }
  }
  async function answerNights(ctx: Ctx) {
    const nights = askedNights(ctx);
    for (const [i, p] of them.entries()) {
      if (nights.some((n) => !(p.id in answersTo(db, n.id))) && held(`nights:${nights.map((n) => n.id).join()}:${p.id}`, inTurn(i))) await post(p, "/nights/answers", { answers: Object.fromEntries(nights.map((n) => [n.id, true])) });
    }
  }
  async function rate() {
    for (const [i, p] of them.entries()) {
      const t = db.prepare("SELECT id FROM titles t WHERE group_id = ? AND status = 'done' AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.title_id = t.id AND r.person_id = ?)").get(groupId, p.id) as { id: string } | undefined;
      if (t && held(`rate:${t.id}:${p.id}`, inTurn(i))) await post(p, `/titles/${t.id}/rate`, { stars: [5, 4, 4][i] });
    }
  }
  let thrown = 0;
  /** Popcorn thrown at them on Now, or while everyone is getting ready, comes back. Until they're ready it's kernels. */
  async function throwBack(ctx: Ctx) {
    const night = tonight(ctx);
    const play = night && here.includes(you) ? playOf(ctx, night) : null;
    const kernels = play && play.startsAt === null && !play.position ? waitingFor(everyone(ctx), [], play.ready).map((x) => x.id) : [];
    for (const p of them) {
      const hits = hitsOn(db, p.id);
      if (!hits.length || !held(`hits:${p.id}`, DUCKS)) continue;
      const row = getPeople(db, groupId).find((x) => x.id === p.id)!;
      const { flavor } = savedOutfit(row.outfit, row.box);
      await post(p, "/hits/seen", { ids: hits.map((h) => h.id) });
      await post(p, "/popcorn/throw", { thrown: [0, 1, 2].map(() => tapped({ id: p.id, flavor }, you, !kernels.includes(p.id), thrown++)) });
    }
  }

  // ===== Tonight =====

  /** What's on, how long it has been playing for, and what each of them has left to do. */
  let on = "";
  let played = 0;
  let left: Beat[][] = [];
  let chatted = 0;
  let last = 0;
  /** What doesn't need doing again: what they've said to get ready, and what you've been answered. */
  const did = new Set<string>();

  async function watch(ctx: Ctx) {
    if (!open.has(them[0].id)) await look(them[0]);
    const night = tonight(ctx);
    if (!night) return;
    const play = playOf(ctx, night);
    const what: On = { title: night.title, episode: play.episode };
    const script = night.title.kind === "show" ? TONIGHT[(play.episode ?? 0) - WATCHED - 1] : undefined;
    const key = `${night.title.id}:${play.episode}`;
    if (key !== on) {
      on = key;
      played = chatted = 0;
      left = them.map((_, i) => script?.beats.filter((b) => b.by === i) ?? []);
    }
    if (play.startsAt === null) await getReady(play, night, script);
    else if (play.startsAt <= at) {
      played += at - Math.max(last, play.startsAt);
      await perform(ctx, what);
    }
    await answerYou(ctx, what);
  }

  /** They wait for you to be there, so you see them come. */
  async function getReady({ episode, position, ready }: Play, { night, title }: { night: NightRow; title: TitleRow }, script: (typeof TONIGHT)[number] | undefined) {
    if (!here.includes(you)) return;
    const what = { title: title.id, episode };
    const once = (id: string, ms: number) => held(id, ms) && !did.has(`${on}:${id}`) && !!did.add(`${on}:${id}`);
    for (const [i, p] of them.entries()) {
      if (!open.has(p.id) && held(`here:${p.id}`, COMES[i])) await look(p);
      if (!position) {
        for (const b of script?.before ?? []) if (b.by === i && once(`before:${i}`, COMES[i] + 1500)) await post(p, "/talk/say", { ...what, words: b.say });
        if (script && once(`guess:${i}`, COMES[i] + 2500)) await post(p, "/talk/guess", { ...what, words: script.guesses[i] });
      }
      const takes = READY[i];
      if (takes !== null && !ready.includes(p.id) && held(`ready:${episode}:${position}:${p.id}`, takes)) await post(p, "/together/ready", { ready: true, episode, position });
    }
    // If you've set it so someone counts down, one of them does, and leaves you time to do it first.
    const ctx = contextFor(db, groupId, null, now());
    if (ctx.group.own_countdown && !waitingFor(everyone(ctx), cantMakeIt(ctx, night), ready).length && held(`count:${episode}:${position}`, COUNTS)) await post(them[0], "/together/start");
  }

  async function perform(ctx: Ctx, on: On) {
    const what = { title: on.title.id, episode: on.episode };
    const places = placesIn(db, on);
    for (const [i, p] of them.entries()) {
      const place = places.get(p.id);
      // Everyone started without them.
      if (!place) {
        if (held(`late:${p.id}`, SOON)) await post(p, "/talk/place", { ...what, same: true });
        continue;
      }
      const going = place.startsAt !== null && place.startsAt <= at;
      const b = left[i][0];
      if (!b || b.after * 1000 > played || (!going && !("ads" in b))) continue;
      left[i].shift();
      if ("say" in b) await post(p, "/talk/say", { ...what, words: b.say });
      else if ("throws" in b) await post(p, "/talk/throw", { ...what, pieces: b.throws, to: b.at === undefined ? null : idOf(b.at) });
      else if ("reacts" in b) await post(p, "/talk/react", { ...what, id: linesIn(ctx, on).findLast((l) => l.words === b.to)?.id, what: b.reacts });
      else if ("ads" in b) await post(p, "/talk/place", { ...what, going: !b.ads });
      else {
        await post(p, "/together/pause");
        await post(p, "/talk/say", { ...what, words: b.pause });
      }
    }
    if (left.some((x) => x.length)) chatted = played;
    else if (played - chatted > 20_000) {
      const talker = any(them.filter((p) => places.get(p.id)?.startsAt));
      chatted = played;
      if (talker) await post(talker, "/talk/say", { ...what, words: any(CHATTER) });
    }
  }

  /** Someone whose TV has got that far reacts to what you say and answers it, and throws back what you throw. Only the last of several things. */
  async function answerYou(ctx: Ctx, on: On) {
    const yours = linesIn(ctx, on).filter((l) => l.by === you && !did.has(l.id));
    const l = yours.pop();
    for (const x of yours) did.add(x.id);
    if (!l) return;
    const places = placesIn(db, on);
    const heard = them.filter((p) => l.at === BEFORE || (places.has(p.id) && tvAt(places.get(p.id)!, at) >= l.at));
    const p = l.to ? heard.find((x) => x.id === l.to) : heard.length ? any(heard) : undefined;
    if (!p) return;
    const what = { title: on.title.id, episode: on.episode };
    const asks = l.words.endsWith("?");
    if (l.words && held(`react:${l.id}`, 1000) && !did.has(`react:${l.id}`)) {
      did.add(`react:${l.id}`);
      await post(any(heard), "/talk/react", { ...what, id: l.id, what: any(asks ? WONDERS : LIKES) });
    }
    if (!held(`answer:${l.id}`, 2000)) return;
    did.add(l.id);
    if (l.pieces) await post(p, "/talk/throw", { ...what, pieces: Math.min(MOST_PIECES, l.pieces + 2), to: l.to && you });
    else await post(p, "/talk/say", { ...what, words: any(asks ? NO_IDEA : BACK) });
  }

  let busy = false;
  return {
    async tick() {
      if (busy) return;
      busy = true;
      try {
        at = now().getTime();
        asked.clear();
        const ctx = contextFor(db, groupId, null, now());
        await vote(ctx);
        await answerNights(ctx);
        await rate();
        await throwBack(ctx);
        await watch(ctx);
        for (const k of since.keys()) if (!asked.has(k)) since.delete(k);
        last = at;
      } finally {
        busy = false;
      }
    },
    stop: () => open.forEach((close) => close()),
  };
}
