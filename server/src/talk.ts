import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, everyone, thereOn } from "./context.ts";
import { count, target, words } from "./actions.ts";
import { type On, forget, homeOf, placesIn, savePlace } from "./places.ts";
import { getTitle, pastGuests } from "./rows.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import { type Photos, cleanJpeg } from "./photos.ts";
import { MOST_SENT, tooLong } from "../../shared/links.ts";
import { type Pic, isGifAddress } from "../../shared/pics.ts";
import { worksHere } from "../../shared/acting.ts";
import { type Outfit, savedOutfit } from "../../shared/outfit.ts";
import { BEFORE, ID, type Line, MOST_GUESS, MOST_PIECES, MOST_WORDS, type Place, REACTIONS, type Reacted, type Reaction, endOf, finished, holding, lostTrack, placedAt, tvAt } from "../../shared/talk.ts";
import { COUNTDOWN, LONGEST } from "../../shared/together.ts";
import type { Talked } from "../../shared/types.ts";

// Talking during a show. What each person is sent is decided in views.ts (`talkFor`), and phones hear about it from hearing.ts.

/** Which episode someone means, checked. */
export function find(ctx: Ctx, b: Record<string, unknown>): On {
  const title = getTitle(ctx.db, ctx.group.id, b.title);
  if (!title || title.kind === "game") throw new HttpError(404, "That isn't here anymore.");
  const episode = title.kind === "show" ? count(b.episode, 1, title.episodes ?? 999) : null;
  if (title.kind === "show" && episode === null) throw new HttpError(404, "That episode isn't in this season.");
  const on = { title, episode };
  if (!isMine(ctx, on)) throw new HttpError(404, "That isn't here anymore.");
  return on;
}
/** Everything is for someone in the group. A guest only has what's on the night they're here for, and what they've watched with everyone. */
const isMine = (ctx: Ctx, on: On) => !ctx.visit || (on.title.id === (ctx.visit.instead_id ?? ctx.visit.title_id) && (!!tonights(ctx, on) || !!mine(ctx, on)));

/** Where everyone is tonight, when it's this that's on, and who that is. */
function tonights(ctx: Ctx, on: On) {
  const now = tonight(ctx);
  if (now?.title.id !== on.title.id) return null;
  const play = playOf(ctx, now);
  return play.episode === on.episode ? { play, there: thereOn(ctx, now.night.id), out: cantMakeIt(ctx, now.night) } : null;
}

/** Whether the group is through with something: they've logged it, stopped watching it, or gone on to the next one that night. */
const isPast = (ctx: Ctx, { title, episode }: On) =>
  title.status === "done" || title.status === "quit" || (episode !== null && (episode <= title.watched || !!ctx.db.prepare("SELECT 1 FROM plays WHERE title_id = ? AND episode > ?").get(title.id, episode)));
/** Whether there's nothing left of it to give away to me. `places` is everyone's. */
export const doneWith = (ctx: Ctx, on: On, places = placesIn(ctx.db, on)): boolean =>
  finished(places.get(ctx.me!.id) ?? null, isPast(ctx, on), endOf([...places.values()]), ctx.now.getTime());

/** Everything that was said, whoever can hear it. Only views.ts sends any of it to anyone. What somebody used is saved where words are, by its id. */
export const linesIn = (ctx: Ctx, { title, episode }: On): Line[] =>
  (ctx.db.prepare("SELECT id, person_id, to_id, at, kind, words, pieces FROM said WHERE title_id = ? AND episode = ? AND kind <> 'guess' ORDER BY at, rowid").all(title.id, episode ?? 0) as { id: string; person_id: string; to_id: string | null; at: number; kind: string; words: string; pieces: number }[]).map(
    ({ person_id, to_id, kind, words, ...l }) => ({
      ...l,
      words: kind === "words" || kind === "popcorn" ? words : "",
      by: person_id,
      to: to_id,
      ...(kind === "used" && { used: words as Outfit["hand"] }),
      // Saved where words are, as JSON.
      ...((kind === "gif" || kind === "photo") && { pic: { kind, ...(JSON.parse(words) as object) } as Pic }),
    }),
  );
/** Every reaction to any of it, in the same way. */
export const reactionsIn = (ctx: Ctx, { title, episode }: On): Reacted[] =>
  ctx.db
    .prepare("SELECT r.id, r.said_id AS line, r.person_id AS by, r.at, r.what FROM reactions r JOIN said s ON s.id = r.said_id WHERE s.title_id = ? AND s.episode = ? ORDER BY r.at, r.rowid")
    .all(title.id, episode ?? 0) as unknown as Reacted[];
export const guessesIn = (ctx: Ctx, { title, episode }: On): Record<string, string> =>
  Object.fromEntries((ctx.db.prepare("SELECT person_id, words FROM said WHERE title_id = ? AND episode = ? AND kind = 'guess'").all(title.id, episode ?? 0) as { person_id: string; words: string }[]).map((g) => [g.person_id, g.words]));

const mine = (ctx: Ctx, on: On) => placesIn(ctx.db, on).get(ctx.me!.id) ?? null;
/** Their TV has got going, now or before a pause. */
export const begun = (p: Place, now: number) => tvAt(p, now) > 0 || (p.startsAt !== null && p.startsAt <= now);

/** How far in I am, for something I'm saying now. While everyone is getting ready, it's BEFORE. */
function speaking(ctx: Ctx, on: On): number {
  const now = ctx.now.getTime();
  const p = mine(ctx, on);
  if (doneWith(ctx, on)) throw new HttpError(409, "You've finished this one, so you can read it back but not add to it.");
  const night = tonights(ctx, on);
  const early = !!night && !night.out.includes(ctx.me!.id) && !night.play.position && (night.play.startsAt === null || night.play.startsAt > now);
  if (early && !(p && (p.alone || begun(p, now)))) return BEFORE;
  if (!p || lostTrack(p, now)) throw new HttpError(409, "Say where your TV is first.");
  if (!begun(p, now)) throw new HttpError(409, "It hasn't started yet.");
  return Math.floor(tvAt(p, now));
}
const add = (ctx: Ctx, { title, episode }: On, kind: "words" | "popcorn" | "used" | "guess" | "gif" | "photo", text: string, pieces: number, at: number, to: string | null = null, id = newId()) =>
  ctx.db
    .prepare(
      `INSERT INTO said (id, title_id, episode, person_id, kind, words, pieces, at, said_on, to_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (title_id, episode, person_id) WHERE kind = 'guess' DO UPDATE SET words = excluded.words`,
    )
    .run(id, title.id, episode ?? 0, ctx.me!.id, kind, text, pieces, at, ctx.today, to);

/**
 * `id` is made up by the phone, which shows what someone says before it gets here. It's how the phone knows its own words when they come back,
 * and why saying them again after a lost answer only says them once. One that isn't usable is replaced without a word, because an error would
 * tell someone that it's taken.
 */
export function say(ctx: Ctx, on: On, text: unknown, id: unknown) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const at = speaking(ctx, on);
  const said = words(text, "something to say", MOST_SENT);
  if (tooLong(said)) throw new HttpError(400, `That's too long. Keep it under ${MOST_WORDS} characters.`);
  add(ctx, on, "words", said, 0, at, null, own?.id);
}
/** A GIF, as it was picked from what the search found (klipy.ts). Only KLIPY's own addresses are taken. */
export function sayGif(ctx: Ctx, on: On, gif: unknown, id: unknown) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const at = speaking(ctx, on);
  const { url, preview, w, h, title } = (gif ?? {}) as Record<string, unknown>;
  const width = count(w, 1, 4000), height = count(h, 1, 4000);
  if (!isGifAddress(url) || !isGifAddress(preview) || width === null || height === null) throw new HttpError(400, "Pick a GIF.");
  add(ctx, on, "gif", JSON.stringify({ url, preview, w: width, h: height, title: typeof title === "string" ? title.slice(0, 80) : "" }), 0, at, null, own?.id);
}
/** A photo, as the phone made it smaller: a JPEG in base64. */
export function sayPhoto(ctx: Ctx, on: On, data: unknown, id: unknown, photos: Photos) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const at = speaking(ctx, on);
  const jpeg = typeof data === "string" ? cleanJpeg(Buffer.from(data, "base64")) : null;
  if (!jpeg) throw new HttpError(400, "Couldn't send that photo. Try another one.");
  const as = own?.id ?? newId();
  photos.put(as, jpeg.bytes);
  add(ctx, on, "photo", JSON.stringify({ w: jpeg.w, h: jpeg.h }), 0, at, null, as);
}
/** Which episode a photo was sent during, for checking that whoever asks for it can see it. */
export function photoIn(ctx: Ctx, id: string) {
  const row = ctx.db.prepare("SELECT s.title_id, s.episode FROM said s JOIN titles t ON t.id = s.title_id WHERE s.id = ? AND s.kind = 'photo' AND t.group_id = ?").get(id, ctx.group.id) as { title_id: string; episode: number } | undefined;
  if (!row) throw new HttpError(404, "That isn't here anymore.");
  return find(ctx, { title: row.title_id, episode: row.episode || null });
}
/** Every photo there's still a line for. The others' files can go (photos.ts). */
export const photoIds = (db: Ctx["db"]) => new Set((db.prepare("SELECT id FROM said WHERE kind = 'photo'").all() as { id: string }[]).map((x) => x.id));

/** What to save something as, when a phone has said: `id`, one of our own when that can't be used, or "sent" when it's there already. */
function newOr(ctx: Ctx, id: unknown): { id: string } | undefined | "sent" {
  if (typeof id !== "string" || !ID.test(id)) return undefined;
  const taken = ctx.db.prepare("SELECT person_id FROM said WHERE id = ?").get(id) as { person_id: string } | undefined;
  return !taken ? { id } : taken.person_id === ctx.me!.id ? "sent" : undefined;
}
/** Puts a reaction on something that was said, in place of the one I had there. Null takes it back. Only someone who's been sent it knows its id. */
export function react(ctx: Ctx, on: On, id: unknown, what: unknown) {
  if (what !== null && !REACTIONS.includes(what as Reaction)) throw new HttpError(400, "Pick one of the six reactions.");
  const line = linesIn(ctx, on).find((l) => l.id === id && (l.words || l.pic));
  if (!line) throw new HttpError(404, "That isn't here anymore.");
  // Never before what it's on, for someone who has moved their TV's time back since.
  const at = Math.max(line.at, speaking(ctx, on));
  const me = ctx.me!.id;
  const now = () => (ctx.db.prepare("SELECT what FROM reactions WHERE said_id = ? AND person_id = ? ORDER BY at DESC LIMIT 1").get(line.id, me) as { what: Reaction | null } | undefined)?.what ?? null;
  tx(ctx.db, () => {
    if (now() === what) return;
    // Whoever gets as far as one of these gets to this first, so they'd never see it.
    ctx.db.prepare("DELETE FROM reactions WHERE said_id = ? AND person_id = ? AND at >= ?").run(line.id, me, at);
    if (now() !== what) ctx.db.prepare("INSERT INTO reactions (id, said_id, person_id, at, what) VALUES (?, ?, ?, ?, ?)").run(newId(), line.id, me, at, what as Reaction | null);
  });
}
/** `to` is who it's thrown at, or nobody when it's thrown up in the air. `id` is as for `say`, so the phone knows which of what sticks to words is what it threw. */
export function throwPopcorn(ctx: Ctx, on: On, pieces: unknown, to: unknown, id?: unknown) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const at = speaking(ctx, on);
  if (at === BEFORE) throw new HttpError(409, "It hasn't started yet.");
  const n = count(pieces, 1, MOST_PIECES);
  if (n === null) throw new HttpError(400, `Throw from 1 to ${MOST_PIECES} pieces at once.`);
  add(ctx, on, "popcorn", "", n, at, to === undefined || to === null ? null : target(ctx, to, [...everyone(ctx), ...pastGuests(ctx.db, ctx.group.id)]), own?.id);
}
/** I've tapped my own box, which uses what I'm holding. `to` is whose head a bow has brought a seagull to. */
export function useHand(ctx: Ctx, on: On, to: unknown) {
  const at = speaking(ctx, on), me = ctx.me!;
  if (at === BEFORE) throw new HttpError(409, "It hasn't started yet.");
  const { hand } = savedOutfit(me.outfit, me.box);
  if (!worksHere(hand)) throw new HttpError(409, "You aren't holding anything that does something here.");
  const there = [...everyone(ctx), ...pastGuests(ctx.db, ctx.group.id)].some((p) => p.id === to);
  add(ctx, on, "used", hand, 0, at, there ? (to as string) : null);
}
/** Sealed until the episode is over. It can be changed until it starts. */
export function guess(ctx: Ctx, on: On, text: unknown) {
  const p = mine(ctx, on);
  if (p && (doneWith(ctx, on) || begun(p, ctx.now.getTime()))) throw new HttpError(409, "It has started, so guesses are closed.");
  add(ctx, on, "guess", words(text, "your guess", MOST_GUESS), 0, 0);
}
/** Takes back something of mine. */
export function unsay(ctx: Ctx, id: unknown, photos: Photos) {
  const gone = typeof id === "string" && ctx.db.prepare("DELETE FROM said WHERE id = ? AND person_id = ?").run(id, ctx.me!.id).changes;
  if (!gone) throw new HttpError(404, "That's already gone.");
  photos.remove(id as string);
}

/**
 * Where my TV is: `position` is what it says, `by` moves it a little, and `going` stops it for ads or starts it again. `same` is where everyone
 * is, for a home that wasn't ready when it started. On the night it's the whole home's, since that's one TV.
 */
export function setPlace(ctx: Ctx, on: On, b: Record<string, unknown>) {
  return tx(ctx.db, () => {
    const now = ctx.now.getTime();
    const p = mine(ctx, on);
    const night = tonights(ctx, on);
    if (doneWith(ctx, on)) return;
    const everyones: Place | null = night && !night.out.includes(ctx.me!.id) ? { position: night.play.position, startsAt: night.play.startsAt, alone: false, seen: false } : null;
    if (b.same === true || !p) {
      if (!everyones) throw new HttpError(409, "Start watching it first.");
      if (b.same === true) return share(ctx, on, everyones);
    }
    const from = p ?? everyones!;
    // My own countdown can be stopped here. Everyone's is stopped in together.ts.
    if (from.startsAt !== null && from.startsAt > now && !(from.alone && b.going === false)) throw new HttpError(409, "Wait for the countdown.");
    if (typeof b.going === "boolean") {
      if (b.going && !from.alone && night?.play.startsAt === null) throw new HttpError(409, "Everyone is paused. Tap I'm ready instead.");
      return share(ctx, on, holding(from, b.going, now));
    }
    const by = count(b.by, -60_000, 60_000);
    const position = by === null ? count(b.position, 0, LONGEST) : Math.floor(tvAt(from, now)) + by;
    if (position === null) throw new HttpError(400, "Type the time your TV shows, e.g. 12:41.");
    share(ctx, on, placedAt(from, position, now));
  });
}
function share(ctx: Ctx, on: On, p: Place) {
  const all = placesIn(ctx.db, on);
  const theirs = (x: { id: string }) => x.id === ctx.me!.id || !(all.get(x.id)?.alone || all.get(x.id)?.seen);
  const night = tonights(ctx, on);
  const home = p.alone ? [ctx.me!] : homeOf(night?.there ?? thereOn(ctx, ctx.visit?.id), [ctx.me!.id], night?.out ?? []).filter(theirs);
  for (const x of home) savePlace(ctx.db, on, x.id, p);
}

/** Watching it by myself, after missing the night or dropping out of it: my own countdown, from where I'd got to. */
export function startAlone(ctx: Ctx, on: On, position: unknown) {
  const now = ctx.now.getTime();
  const p = mine(ctx, on);
  if (doneWith(ctx, on)) throw new HttpError(409, "You've already seen this one.");
  const from = position === undefined ? (p ? tvAt(p, now) : 0) : count(position, 0, LONGEST);
  if (from === null) throw new HttpError(400, "Type the time your TV shows, e.g. 12:41.");
  savePlace(ctx.db, on, ctx.me!.id, { position: Math.floor(from), startsAt: now + COUNTDOWN, alone: true, seen: false });
}
/**
 * I've seen all of it, so nothing is kept back from me anymore. On the night it's one TV, so it goes for everyone at home who was watching it
 * there, as "I'm ready" does.
 */
export function sawIt(ctx: Ctx, on: On) {
  return tx(ctx.db, () => {
    const p = mine(ctx, on);
    const now = ctx.now.getTime();
    const night = tonights(ctx, on);
    const all = placesIn(ctx.db, on);
    const home = p && !p.alone && night ? homeOf(night.there, [ctx.me!.id], night.out).filter((x) => all.get(x.id)?.alone === false) : [ctx.me!];
    for (const x of home) {
      const theirs = x.id === ctx.me!.id ? p : all.get(x.id);
      savePlace(ctx.db, on, x.id, { position: Math.floor(theirs ? tvAt(theirs, now) : 0), startsAt: null, alone: theirs?.alone ?? true, seen: true });
    }
  });
}
/** Someone can't make a night after all. When it's tonight's, what's said during it isn't theirs to hear yet. */
export function leave(ctx: Ctx, nightId: string, personId: string) {
  const now = tonight(ctx);
  if (now?.night.id === nightId) forget(ctx, { title: now.title, episode: playOf(ctx, now).episode }, personId);
}

/** Every episode and movie there's something to read back from (`toRead`). One nobody has said is finished is only here for whoever has seen it. */
export function talked(ctx: Ctx): Talked[] {
  const rows = ctx.db
    .prepare("SELECT s.title_id, s.episode, MAX(s.said_on) AS said_on FROM said s JOIN titles t ON t.id = s.title_id WHERE t.group_id = ? AND s.kind IN ('words', 'popcorn', 'gif', 'photo') GROUP BY s.title_id, s.episode ORDER BY s.title_id, s.episode")
    .all(ctx.group.id) as { title_id: string; episode: number; said_on: string }[];
  return rows.flatMap((r) => {
    const on = { title: getTitle(ctx.db, ctx.group.id, r.title_id)!, episode: r.episode || null };
    if (!isMine(ctx, on)) return [];
    const done = doneWith(ctx, on);
    return done || isPast(ctx, on) ? [{ title: r.title_id, episode: on.episode, on: r.said_on, done }] : [];
  });
}
