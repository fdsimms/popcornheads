import { type DB, newId } from "./db.ts";
import { type Ctx, askedNights, contextFor, thereOn } from "./context.ts";
import { optionIds, votesIn, whoVoted } from "./actions.ts";
import { DEMO_COOKIE } from "./app.ts";
import { type On, placesIn, whoIsDone } from "./places.ts";
import { type NightRow, type TitleRow, answersTo, getPeople, getTitle, getRound, guestsOf, hitsOn } from "./rows.ts";
import { ASKED, BACK, type Beat, CHATTER, LIKES, NO_IDEA, type Night, ON, STUCK, TONIGHT, VERDICTS, WATCHED, WONDERS, WRITES, type Who } from "./script.ts";
import { questionsFor } from "./questions.ts";
import { stickersOn } from "./stickers.ts";
import { lately, linesIn } from "./talk.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import { savedOutfit } from "../../shared/outfit.ts";
import { LIST_PICKS } from "../../shared/questions.ts";
import { countVotes } from "../../shared/rules.ts";
import { AFTER, BEFORE, MOST_PIECES, tvAt } from "../../shared/talk.ts";
import { type Tooled, type Volley, tapped, toolOf } from "../../shared/thrown.ts";
import { type Play, waitingFor } from "../../shared/together.ts";
import type { Live, Question } from "../../shared/types.ts";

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

/** How long each of them takes to open Start together after the first, who's always there, and then to be ready. The second shares the first's TV, and the guest shares the third's. */
const COMES = [0, 1500, 4000, 5000];
const READY = [5000, null, 8000, null];
/** How long one of them waits to count down, once everyone is ready and when it isn't the app that does. */
const COUNTS = 12_000;
/** How long anything takes the first of them. The others follow. */
const SOON = 3000;
const inTurn = (i: number) => SOON + i * 1800;
/** How long after you each of them, and the guest, has finished it too. */
const ENDS = [3000, 4000, 7000, 8000];
/** How long one of them takes to throw popcorn back. */
const DUCKS = 1000;

export function createCast({ db, app, groupId, you, them, guest, now, random = Math.random }: { db: DB; app: Answers; groupId: string; you: string; them: Phone[]; guest: Phone; now: () => Date; random?: () => number }): Cast {
  const head = (p: Phone) => ({ Cookie: `${DEMO_COOKIE}=${p.key}`, "Content-Type": "application/json" });
  // Being refused is part of it: you may have changed something in between.
  const post = async (p: Phone, path: string, body: Record<string, unknown> = {}) => void (await app.request(`/api${path}`, { method: "POST", headers: head(p), body: JSON.stringify(body) }));
  const idOf = (who: Who) => (who === "you" ? you : them[who].id);
  const any = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

  /** Who's there tonight. You can remove the guest. */
  const crewOf = (ctx: Ctx, n: NightRow) => (guestsOf(ctx.db, n.id).some((g) => g.id === guest.id) ? [...them, guest] : them);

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
  /** What you last did to each of them with a tool on Now. It isn't saved, so they only know because one of them has it open. */
  const tooled = new Map<string, Tooled>();
  /** They do the same back to you. */
  async function toolBack() {
    if (!open.has("tools")) open.set("tools", await connect<Volley | null>(them[0], "/popcorn/live", (x) => void (x?.tooled && x.by === you && tooled.set(x.tooled.to, x.tooled))));
    for (const p of them) {
      const t = tooled.get(p.id);
      if (!t || !held(`tool:${p.id}`, DUCKS)) continue;
      tooled.delete(p.id);
      await post(p, "/popcorn/tool", { to: you, row: t.row, tool: toolOf(t), hit: t.hit && { x: 60, y: 50, vx: 900, vy: -100 } });
    }
  }
  /** Once you've put a sticker on the show's picture, one of them does too. */
  async function stick(ctx: Ctx) {
    if (did.has("stick") || !stickersOn(ctx)[ON.wide!]?.some((s) => s.by === you) || !held("stick", SOON)) return;
    did.add("stick");
    const { by, is } = STUCK[1], { id } = db.prepare("SELECT id FROM titles WHERE group_id = ? AND wide = ?").get(groupId, ON.wide) as { id: string };
    await post(them[by], "/stickers", { title: id, add: { id: newId(), ...is } });
  }
  /** Opens Start together, and leaves it open. */
  async function look(p: Phone) {
    const ends = [await connect<Live>(p, "/together/live", (x) => (here = x.together?.here ?? []))];
    if (p === guest) ends.push(await connect<Volley | null>(p, "/popcorn/live", (x) => (atGuest += x?.thrown.filter((t) => t.to === p.id && !t.blocked).length ?? 0)));
    open.set(p.id, () => ends.forEach((end) => end()));
  }
  /** One connection that stays open. Answers with what closes it. */
  async function connect<T>(p: Phone, path: string, take: (x: T) => void): Promise<() => void> {
    const reader = (await app.request(`/api${path}`, { headers: head(p) })).body!.getReader();
    void (async () => {
      const text = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        const parts = (rest + text.decode(value, { stream: true })).split("\n\n");
        rest = parts.pop()!;
        for (const x of parts) if (x.startsWith("data: ")) take(JSON.parse(x.slice(6)) as T);
      }
    })().catch(() => {});
    return () => void reader.cancel().catch(() => {});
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
      const t = db.prepare("SELECT id, name FROM titles t WHERE group_id = ? AND status = 'done' AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.title_id = t.id AND r.person_id = ?)").get(groupId, p.id) as { id: string; name: string } | undefined;
      if (!t || !held(`rate:${t.id}:${p.id}`, inTurn(i))) continue;
      const [stars, line, hearts] = VERDICTS[i];
      await post(p, `/titles/${t.id}/rate`, { stars });
      if (t.name !== ON.name) continue;
      await post(p, `/titles/${t.id}/line`, { line });
      for (const episode of hearts) await post(p, `/titles/${t.id}/heart`, { episode, on: true });
    }
  }
  /** A guess of the kind it takes, from whoever is the `i`th. */
  function guessOn(q: Question, i: number): { picks: number[] } | { wrote: string } {
    if (q.kind === "own") return { wrote: WRITES[i % WRITES.length] };
    if (q.kind === "many") return { picks: [Math.floor(random() * 12)] };
    if (q.kind === "when") return { picks: random() < 0.15 ? [] : [1 + Math.floor(random() * (q.minutes ?? 40))] };
    const all = [...q.choices.keys()].filter((n) => !q.weekly?.gone.includes(n));
    if (!q.kind && !q.one && !q.weekly) return { picks: all.filter(() => random() < 0.5) };
    const most = q.kind === "two" ? 2 : q.kind === "list" ? LIST_PICKS : 1;
    // With only one name left there aren't two to pick, so it's nobody.
    return { picks: all.length < most ? [] : Array.from({ length: most }, () => all.splice(Math.floor(random() * all.length), 1)[0]) };
  }
  /** They guess on whatever you ask, and one of them says what happened in what they'd asked themselves. In yours, that's up to you. Then they vote, when there's a tie for the prize or it was in everyone's own words. */
  async function guess() {
    const people = getPeople(db, groupId);
    for (const [i, p] of them.entries()) {
      for (const q of questionsFor(contextFor(db, groupId, people.find((x) => x.id === p.id)!, now())).questions) {
        if (!q.locked && !q.mine && held(`ask:${q.id}:${p.id}`, inTurn(i))) await post(p, `/questions/${q.id}/guess`, guessOn(q, i));
        if ((q.prize || q.kind === "own") && q.answered && !q.answer && held(`look:${q.id}:${p.id}`, inTurn(i))) await post(p, `/questions/${q.id}/look`);
        if (q.vote?.voters.includes(p.id) && !q.vote.mine && held(`tie:${q.id}:${p.id}`, inTurn(i))) await post(p, `/questions/${q.id}/vote`, { person: any(q.tied!.filter((x) => x !== p.id)) });
        const known = q.by === p.id && ASKED.find((x) => x.words === q.words);
        if (!known || q.locked !== "all" || q.answered) continue;
        const { status, watched } = db.prepare("SELECT status, watched FROM titles WHERE id = ?").get(q.title) as Pick<TitleRow, "status" | "watched">;
        if ((status === "done" || (!q.prize && watched >= q.locks)) && held(`happened:${q.id}`, SOON)) await post(p, `/questions/${q.id}/answer`, typeof known.happened === "string" ? { wrote: known.happened } : { picks: known.happened });
      }
    }
  }
  let thrown = 0;
  /** How much has hit the guest since they last threw back. It isn't saved for them, so they only know because they were there. */
  let atGuest = 0;
  /**
   * Popcorn thrown at them on Now, or while everyone is getting ready, comes back. Until they're ready it's kernels. On Now they use what
   * they're holding first, so a flare goes off, or what you throw next stops at a blade or an umbrella.
   */
  async function throwBack(ctx: Ctx) {
    const night = tonight(ctx);
    const there = thereOn(ctx, night?.night.id);
    const play = night && here.includes(you) ? playOf(ctx, night) : null;
    const kernels = play && play.startsAt === null && !play.position ? waitingFor(there, [], play.ready).map((x) => x.id) : [];
    for (const p of night ? crewOf(ctx, night.night) : them) {
      const hits = hitsOn(db, p.id);
      if (!(p === guest ? atGuest : hits.length) || !held(`hits:${p.id}`, DUCKS)) continue;
      const row = there.find((x) => x.id === p.id)!;
      const { flavor, hand } = savedOutfit(row.outfit, row.box);
      if (p === guest) atGuest = 0;
      else await post(p, "/hits/seen", { ids: hits.map((h) => h.id) });
      if (p !== guest && !play && hand !== "none") await post(p, "/popcorn/use", { of: p.id, row: "front", on: true });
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
    const crew = crewOf(ctx, night.night);
    const play = playOf(ctx, night);
    const what: On = { title: night.title, episode: play.episode };
    const script = night.title.kind === "show" ? TONIGHT[(play.episode ?? 0) - WATCHED - 1] : undefined;
    const key = `${night.title.id}:${play.episode}`;
    if (key !== on) {
      on = key;
      played = chatted = 0;
      left = [...them, guest].map((_, i) => script?.beats.filter((b) => b.by === i) ?? []);
    }
    if (play.startsAt === null) await getReady(crew, play, night, script);
    else if (play.startsAt <= at) {
      played += at - Math.max(last, play.startsAt);
      await perform(ctx, crew, what);
    }
    if (!whoIsDone(ctx, what).includes(you)) await answerYou(ctx, crew, what);
  }

  /** What each of them still has to say about what you've finished, and when you did. */
  const about = new Map<string, { from: number; left: Night["since"] }>();
  /** Once you've finished something, they do too, and talk about it with you, until you all go on to the next one. */
  async function talkAbout(ctx: Ctx) {
    const last = lately(contextFor(db, groupId, getPeople(db, groupId).find((p) => p.id === you)!, now()));
    const title = last && getTitle(db, groupId, last.title);
    if (!title) return;
    const on: On = { title, episode: last.episode }, what = { title: title.id, episode: last.episode };
    const night = tonight(ctx), crew = night ? crewOf(ctx, night.night) : them;
    const places = placesIn(db, on), done = whoIsDone(ctx, on, places), key = `${title.id}:${last.episode}`;
    // One tap speaks for whoever shares a TV, so the second and the guest only do it themselves when it hadn't started for them.
    for (const [i, p] of crew.entries()) if (!done.includes(p.id) && held(`end:${key}:${p.id}`, ENDS[i])) await post(p, "/talk/seen", what);
    if (!about.has(key)) about.set(key, { from: at, left: title.kind === "show" ? [...(TONIGHT[(last.episode ?? 0) - WATCHED - 1]?.since ?? [])] : [] });
    const { from, left } = about.get(key)!, next = left[0];
    if (next && at - from >= next.after * 1000) {
      left.shift();
      const p = [...them, guest][next.by];
      if (done.includes(p.id)) await post(p, "/talk/say", { ...what, words: next.say, re: linesIn(ctx, on).findLast((l) => l.words === next.re)?.id });
    }
    await answerYou(ctx, crew, on);
  }

  /** They wait for you to be there, so you see them come. */
  async function getReady(crew: Phone[], { episode, position, ready }: Play, { night, title }: { night: NightRow; title: TitleRow }, script: (typeof TONIGHT)[number] | undefined) {
    if (!here.includes(you)) return;
    const what = { title: title.id, episode };
    const once = (id: string, ms: number) => held(id, ms) && !did.has(`${on}:${id}`) && !!did.add(`${on}:${id}`);
    for (const [i, p] of crew.entries()) {
      if (!open.has(p.id) && held(`here:${p.id}`, COMES[i])) await look(p);
      if (!position) {
        for (const b of script?.before ?? []) if (b.by === i && once(`before:${i}`, COMES[i] + 1500)) await post(p, "/talk/say", { ...what, words: b.say });
        if (script?.guesses[i] && once(`guess:${i}`, COMES[i] + 2500)) await post(p, "/talk/guess", { ...what, words: script.guesses[i] });
      }
      const takes = READY[i];
      if (takes !== null && !ready.includes(p.id) && held(`ready:${episode}:${position}:${p.id}`, takes)) await post(p, "/together/ready", { ready: true, episode, position });
    }
    // If you've set it so someone counts down, one of them does, and leaves you time to do it first.
    const ctx = contextFor(db, groupId, null, now());
    if (ctx.group.own_countdown && !waitingFor(thereOn(ctx, night.id), cantMakeIt(ctx, night), ready).length && held(`count:${episode}:${position}`, COUNTS)) await post(them[0], "/together/start");
  }

  async function perform(ctx: Ctx, crew: Phone[], on: On) {
    const what = { title: on.title.id, episode: on.episode };
    const places = placesIn(db, on), done = whoIsDone(ctx, on, places);
    // Once you've finished, there's nothing left of it for you to hear.
    if (done.includes(you)) return;
    for (const [i, p] of crew.entries()) {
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
      const lineOf = (words: string) => linesIn(ctx, on).findLast((l) => l.words === words)?.id;
      if ("say" in b) await post(p, "/talk/say", { ...what, words: b.say, re: b.re && lineOf(b.re) });
      else if ("edits" in b) await post(p, "/talk/edit", { ...what, id: lineOf(b.edits), words: b.to });
      else if ("throws" in b) await post(p, "/talk/throw", { ...what, pieces: b.throws, to: b.at === undefined ? null : idOf(b.at) });
      else if ("uses" in b) await post(p, "/talk/use", what);
      else if ("reacts" in b) await post(p, "/talk/react", { ...what, id: lineOf(b.to), what: b.reacts });
      else if ("ads" in b) await post(p, "/talk/place", { ...what, going: !b.ads });
      else {
        await post(p, "/together/pause");
        await post(p, "/talk/say", { ...what, words: b.pause });
      }
    }
    if (crew.some((_, i) => left[i].length)) chatted = played;
    else if (played - chatted > 20_000) {
      const talker = any(them.filter((p) => places.get(p.id)?.startsAt));
      chatted = played;
      if (talker) await post(talker, "/talk/say", { ...what, words: any(CHATTER) });
    }
  }

  /** Someone whose TV has got that far reacts to what you say and answers it, throws back what you throw, and uses what they're holding when you use yours. Only the last of several things. */
  async function answerYou(ctx: Ctx, crew: Phone[], on: On) {
    const lines = linesIn(ctx, on);
    const yours = lines.filter((l) => l.by === you && !did.has(l.id));
    const l = yours.pop();
    for (const x of yours) did.add(x.id);
    if (!l) return;
    const places = placesIn(db, on), done = whoIsDone(ctx, on, places);
    const heard = crew.filter((p) => l.at === BEFORE || done.includes(p.id) || (l.at !== AFTER && places.has(p.id) && tvAt(places.get(p.id)!, at) >= l.at));
    // A guest has only what they came with, which can be nothing.
    const able = l.used ? heard.filter((x) => x !== guest) : heard;
    // Whoever you're answering is the one who says something back.
    const to = l.re ? lines.find((x) => x.id === l.re)?.by : undefined;
    const p = l.to && !l.used ? heard.find((x) => x.id === l.to) : able.find((x) => x.id === to) ?? (able.length ? any(able) : undefined);
    if (!p) return;
    const what = { title: on.title.id, episode: on.episode };
    const asks = l.words.endsWith("?");
    if (l.words && held(`react:${l.id}`, 1000) && !did.has(`react:${l.id}`)) {
      did.add(`react:${l.id}`);
      await post(any(heard), "/talk/react", { ...what, id: l.id, what: any(asks ? WONDERS : LIKES) });
    }
    if (!held(`answer:${l.id}`, 2000)) return;
    did.add(l.id);
    if (l.used) await post(p, "/talk/use", what);
    else if (l.pieces) await post(p, "/talk/throw", { ...what, pieces: Math.min(MOST_PIECES, l.pieces + 2), to: l.to && you });
    else await post(p, "/talk/say", { ...what, words: any(asks ? NO_IDEA : BACK), ...((asks || to) && { re: l.id }) });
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
        await guess();
        await throwBack(ctx);
        await toolBack();
        await stick(ctx);
        await watch(ctx);
        await talkAbout(ctx);
        for (const k of since.keys()) if (!asked.has(k)) since.delete(k);
        last = at;
      } finally {
        busy = false;
      }
    },
    stop: () => open.forEach((close) => close()),
  };
}
