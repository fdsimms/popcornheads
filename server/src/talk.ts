import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, everyone, thereOn } from "./context.ts";
import { count, target, words } from "./actions.ts";
import { type On, forget, homeOf, placesIn, savePlace } from "./places.ts";
import { type TitleRow, getTitle, pastGuests } from "./rows.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import { type Files, linkName, photoName, videoName } from "./files.ts";
import { linkNames } from "./previews.ts";
import { type Jpeg, cleanJpeg } from "./photos.ts";
import { MOST_SENT, tooLong } from "../../shared/links.ts";
import { type Pic, VIDEO_SECONDS, isGifAddress } from "../../shared/pics.ts";
import { worksHere } from "../../shared/acting.ts";
import { type Outfit, savedOutfit } from "../../shared/outfit.ts";
import { addDays } from "../../shared/rules.ts";
import { AFTER, BEFORE, type Edited, ID, type Line, MOST_GUESS, MOST_PIECES, type Place, type Preview, REACTIONS, type Reacted, type Reaction, endOf, finished, holding, lostTrack, mostWords, placedAt, tvAt, withEdits } from "../../shared/talk.ts";
import { COUNTDOWN, LONGEST } from "../../shared/together.ts";
import type { State, Talked } from "../../shared/types.ts";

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
/** Everyone there's nothing left of it to give away to, by id. `places` is everyone's. */
export function whoIsDone(ctx: Ctx, on: On, places = placesIn(ctx.db, on)): string[] {
  const past = isPast(ctx, on), end = endOf([...places.values()]), now = ctx.now.getTime();
  return [...places].flatMap(([id, p]) => (finished(p, past, end, now) ? [id] : []));
}
/** Whether that's me. */
export const doneWith = (ctx: Ctx, on: On, places = placesIn(ctx.db, on)): boolean => places.has(ctx.me!.id) && whoIsDone(ctx, on, places).includes(ctx.me!.id);

interface SaidRow { id: string; person_id: string; to_id: string | null; re_id: string | null; at: number; kind: string; words: string; pieces: number; said_on: string }
/** Everything that was said, whoever can hear it, in the words it was said in. Only views.ts sends any of it to anyone. What somebody used is saved where words are, by its id. */
export const linesIn = (ctx: Ctx, { title, episode }: On): Line[] =>
  (ctx.db.prepare("SELECT id, person_id, to_id, re_id, at, kind, words, pieces, said_on FROM said WHERE title_id = ? AND episode = ? AND kind <> 'guess' ORDER BY at, rowid").all(title.id, episode ?? 0) as unknown as SaidRow[]).map(
    ({ person_id, to_id, re_id, said_on, kind, words, ...l }) => ({
      ...l,
      words: kind === "words" || kind === "popcorn" ? words : "",
      by: person_id,
      to: to_id,
      ...(re_id && { re: re_id }),
      ...(l.at === AFTER && { on: said_on }),
      ...(kind === "used" && { used: words as Outfit["hand"] }),
      // Saved where words are, as JSON.
      ...((kind === "gif" || kind === "photo" || kind === "video") && { pic: { kind, ...(JSON.parse(words) as object) } as Pic }),
    }),
  );
/** Every reaction to any of it, in the same way. */
export const reactionsIn = (ctx: Ctx, { title, episode }: On): Reacted[] =>
  ctx.db
    .prepare("SELECT r.id, r.said_id AS line, r.person_id AS by, r.at, r.what FROM reactions r JOIN said s ON s.id = r.said_id WHERE s.title_id = ? AND s.episode = ? ORDER BY r.at, r.rowid")
    .all(title.id, episode ?? 0) as unknown as Reacted[];
/** Every time somebody changed what they'd said, in the same way. */
export const editsIn = (ctx: Ctx, { title, episode }: On): Edited[] =>
  ctx.db
    .prepare("SELECT e.id, e.said_id AS line, s.person_id AS by, e.at, e.words FROM edits e JOIN said s ON s.id = e.said_id WHERE s.title_id = ? AND s.episode = ? ORDER BY e.at, e.rowid")
    .all(title.id, episode ?? 0) as unknown as Edited[];
/** What each link that was sent goes to, heard along with the line it's in. */
export const previewsIn = (ctx: Ctx, { title, episode }: On): Preview[] =>
  ctx.db
    .prepare("SELECT 'p' || s.id AS id, s.id AS line, s.person_id AS by, s.at, p.url, p.title, p.site, p.w, p.h FROM previews p JOIN said s ON s.id = p.said_id WHERE s.title_id = ? AND s.episode = ?")
    .all(title.id, episode ?? 0) as unknown as Preview[];
export const guessesIn = (ctx: Ctx, { title, episode }: On): Record<string, string> =>
  Object.fromEntries((ctx.db.prepare("SELECT person_id, words FROM said WHERE title_id = ? AND episode = ? AND kind = 'guess'").all(title.id, episode ?? 0) as { person_id: string; words: string }[]).map((g) => [g.person_id, g.words]));

const mine = (ctx: Ctx, on: On) => placesIn(ctx.db, on).get(ctx.me!.id) ?? null;
/** Their TV has got going, now or before a pause. */
export const begun = (p: Place, now: number) => tvAt(p, now) > 0 || (p.startsAt !== null && p.startsAt <= now);

/** How far in I am, for something I'm saying now. While everyone is getting ready, it's BEFORE, and once I've finished it, it's AFTER. */
function speaking(ctx: Ctx, on: On): number {
  const now = ctx.now.getTime();
  const p = mine(ctx, on);
  if (doneWith(ctx, on)) return AFTER;
  const night = tonights(ctx, on);
  const early = !!night && !night.out.includes(ctx.me!.id) && !night.play.position && (night.play.startsAt === null || night.play.startsAt > now);
  if (early && !(p && (p.alone || begun(p, now)))) return BEFORE;
  if (!p || lostTrack(p, now)) throw new HttpError(409, "Say where your TV is first.");
  if (!begun(p, now)) throw new HttpError(409, "It hasn't started yet.");
  return Math.floor(tvAt(p, now));
}
/** At a minute of it, for what only means something there. */
function minute(ctx: Ctx, on: On): number {
  const at = speaking(ctx, on);
  if (at === BEFORE) throw new HttpError(409, "It hasn't started yet.");
  if (at === AFTER) throw new HttpError(409, "You've finished this one.");
  return at;
}
interface New { kind: "words" | "popcorn" | "used" | "guess" | "gif" | "photo" | "video"; words: string; at: number; pieces?: number; to?: string | null; id?: string; re?: string }
/** What comes out of a chat as a message. The rest is only seen there. */
const MESSAGES: New["kind"][] = ["words", "gif", "photo", "video"];
function add(ctx: Ctx, on: On, { kind, words, at, pieces = 0, to = null, id = newId(), re }: New) {
  const { title, episode } = on;
  ctx.db
    .prepare(
      `INSERT INTO said (id, title_id, episode, person_id, kind, words, pieces, at, said_on, to_id, re_id, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (title_id, episode, person_id) WHERE kind = 'guess' DO UPDATE SET words = excluded.words`,
    )
    .run(id, title.id, episode ?? 0, ctx.me!.id, kind, words, pieces, at, ctx.today, to, re ?? null, ctx.now.getTime());
  if (!MESSAGES.includes(kind)) return;
  // Who's to be notified, once they could read it (pings.ts). Never a guest.
  const answered = re ? (ctx.db.prepare("SELECT person_id FROM said WHERE id = ?").get(re) as { person_id: string }).person_id : undefined;
  const wants = toNotify(ctx, on, at, answered);
  for (const p of everyone(ctx)) if (p.id !== ctx.me!.id && wants(p.id)) ctx.db.prepare("INSERT INTO pings (said_id, person_id) VALUES (?, ?)").run(id, p.id);
}
/**
 * After the end, whoever has finished it. During a show, whoever is watching it or is expected tonight, and whoever it's a reply to. Somebody who
 * missed it isn't, because every message would reach them one after another when they caught up.
 */
function toNotify(ctx: Ctx, on: On, at: number, answered: string | undefined): (id: string) => boolean {
  if (at === AFTER) {
    const done = whoIsDone(ctx, on);
    return (id) => done.includes(id);
  }
  const places = placesIn(ctx.db, on), night = tonights(ctx, on);
  return (id) => id === answered || places.has(id) || (!!night && night.there.some((p) => p.id === id) && !night.out.includes(id));
}

/** Something somebody said that can be answered, reacted to or changed. Only someone who's been sent it knows its id. */
const saidIn = (ctx: Ctx, on: On, id: unknown) => linesIn(ctx, on).find((l) => l.id === id && (l.words || l.pic));
/** Where something I'm saying now goes, when it's a reply to `re`. One to something that has just been taken back is said without it. */
function placed(ctx: Ctx, on: On, re: unknown): { at: number; re?: string } {
  const at = speaking(ctx, on), to = re === undefined || re === null ? undefined : saidIn(ctx, on, re);
  // Never before what it's on, for someone who has moved their TV's time back since.
  return to ? { at: Math.max(at, to.at), re: to.id } : { at };
}
/** What was typed, as it's kept. */
function typed(text: unknown, most: number): string {
  const said = words(text, "something to say", MOST_SENT);
  if (tooLong(said, most)) throw new HttpError(400, `That's too long. Keep it under ${most.toLocaleString("en-US")} characters.`);
  return said;
}

/**
 * `id` is made up by the phone, which shows what someone says before it gets here. It's how the phone knows its own words when they come back,
 * and why saying them again after a lost answer only says them once. One that isn't usable is replaced without a word, because an error would
 * tell someone that it's taken.
 */
export function say(ctx: Ctx, on: On, text: unknown, id: unknown, re?: unknown): string | null {
  const own = newOr(ctx, id);
  if (own === "sent") return null;
  const where = placed(ctx, on, re), as = own?.id ?? newId();
  add(ctx, on, { kind: "words", words: typed(text, mostWords(where.at === AFTER)), id: as, ...where });
  return as;
}
/**
 * Other words for something I'd said. That's kept at the minute my TV is at now and heard there, like a reaction, so a home that's behind still has the
 * words from before (the owner's choice, 27 December 2026).
 */
export function edit(ctx: Ctx, on: On, id: unknown, text: unknown) {
  const line = saidIn(ctx, on, id);
  if (!line || line.by !== ctx.me!.id || !line.words) throw new HttpError(404, "That isn't here anymore.");
  const said = typed(text, mostWords(line.at === AFTER));
  const at = Math.max(line.at, speaking(ctx, on));
  tx(ctx.db, () => {
    // Whoever gets as far as one of these gets to this first, so they'd never see it.
    ctx.db.prepare("DELETE FROM edits WHERE said_id = ? AND at >= ?").run(line.id, at);
    if (withEdits([line], editsIn(ctx, on))[0].words !== said) ctx.db.prepare("INSERT INTO edits (id, said_id, at, words) VALUES (?, ?, ?, ?)").run(newId(), line.id, at, said);
  });
}
/** A GIF, as it was picked from what the search found (klipy.ts). Only KLIPY's own addresses are taken. */
export function sayGif(ctx: Ctx, on: On, gif: unknown, id: unknown, re?: unknown) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const where = placed(ctx, on, re);
  const { url, preview, w, h, title } = (gif ?? {}) as Record<string, unknown>;
  const width = count(w, 1, 4000), height = count(h, 1, 4000);
  if (!isGifAddress(url) || !isGifAddress(preview) || width === null || height === null) throw new HttpError(400, "Pick a GIF.");
  add(ctx, on, { kind: "gif", words: JSON.stringify({ url, preview, w: width, h: height, title: typeof title === "string" ? title.slice(0, 80) : "" }), ...own, ...where });
}
/** As a phone sends one: in base64. */
const readJpeg = (data: unknown): Jpeg | null => (typeof data === "string" ? cleanJpeg(Buffer.from(data, "base64")) : null);
/** Saves the picture first, so nobody is told about one that isn't there. */
async function sayPicture(ctx: Ctx, on: On, kind: "photo" | "video", { bytes, w, h }: Jpeg, more: { seconds?: number }, as: string, files: Files, re: unknown) {
  // So one that can't be said isn't saved.
  speaking(ctx, on);
  await files.put(photoName(as), bytes, "image/jpeg").catch((e) => {
    console.error("Couldn't save a photo:", e);
    throw new HttpError(502, "Couldn't save that. Try again in a minute.");
  });
  // Sent twice, because the first answer was slow.
  if (newOr(ctx, as) === "sent") return;
  add(ctx, on, { kind, words: JSON.stringify({ w, h, ...more }), id: as, ...placed(ctx, on, re) });
}
/** A photo, as the phone made it smaller. */
export async function sayPhoto(ctx: Ctx, on: On, data: unknown, id: unknown, files: Files, re?: unknown) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const jpeg = readJpeg(data);
  if (!jpeg) throw new HttpError(400, "Couldn't send that photo. Try another one.");
  await sayPicture(ctx, on, "photo", jpeg, {}, own?.id ?? newId(), files, re);
}
/** A video that has been sent already (`/video/:id`), with a frame of it to show until it's played. */
export async function sayVideo(ctx: Ctx, on: On, { id, frame, seconds, re }: Record<string, unknown>, files: Files) {
  const own = newOr(ctx, id);
  if (own === "sent") return;
  const jpeg = readJpeg(frame), long = count(seconds, 0, VIDEO_SECONDS + 1);
  if (!own || !jpeg || long === null || !(await files.big?.has(videoName(own.id)))) throw new HttpError(400, "Couldn't send that video. Try again.");
  await sayPicture(ctx, on, "video", jpeg, { seconds: long }, own.id, files, re);
}
/** Which episode a photo, a video or a link was sent during, for checking that whoever asks for it can see it. */
export function pictureIn(ctx: Ctx, id: string) {
  const row = ctx.db.prepare("SELECT s.title_id, s.episode FROM said s JOIN titles t ON t.id = s.title_id WHERE s.id = ? AND (s.kind IN ('photo', 'video') OR EXISTS (SELECT 1 FROM previews p WHERE p.said_id = s.id)) AND t.group_id = ?").get(id, ctx.group.id) as { title_id: string; episode: number } | undefined;
  if (!row) throw new HttpError(404, "That isn't here anymore.");
  return find(ctx, { title: row.title_id, episode: row.episode || null });
}
/** Every file there's still a line for. The others can go (files.ts). */
export const fileNames = (db: Ctx["db"]) =>
  new Set((db.prepare("SELECT id, kind FROM said WHERE kind IN ('photo', 'video')").all() as { id: string; kind: string }[]).flatMap((x) => [photoName(x.id), ...(x.kind === "video" ? [videoName(x.id)] : [])]).concat(linkNames(db)));

/** Whether something has been said under that id, by anyone. */
export const isSaid = (db: Ctx["db"], id: string) => !!db.prepare("SELECT 1 FROM said WHERE id = ?").get(id);
/** What to save something as, when a phone has said: `id`, one of our own when that can't be used, or "sent" when it's there already. */
function newOr(ctx: Ctx, id: unknown): { id: string } | undefined | "sent" {
  if (typeof id !== "string" || !ID.test(id)) return undefined;
  const taken = ctx.db.prepare("SELECT person_id FROM said WHERE id = ?").get(id) as { person_id: string } | undefined;
  return !taken ? { id } : taken.person_id === ctx.me!.id ? "sent" : undefined;
}
/** Puts a reaction on something that was said, in place of the one I had there. Null takes it back. */
export function react(ctx: Ctx, on: On, id: unknown, what: unknown) {
  if (what !== null && !REACTIONS.includes(what as Reaction)) throw new HttpError(400, "Pick one of the six reactions.");
  const line = saidIn(ctx, on, id);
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
  const at = minute(ctx, on);
  const n = count(pieces, 1, MOST_PIECES);
  if (n === null) throw new HttpError(400, `Throw from 1 to ${MOST_PIECES} pieces at once.`);
  add(ctx, on, { kind: "popcorn", words: "", pieces: n, at, to: to === undefined || to === null ? null : target(ctx, to, [...everyone(ctx), ...pastGuests(ctx.db, ctx.group.id)]), ...own });
}
/** I've tapped my own box, which uses what I'm holding. `to` is whose head a bow has brought a seagull to. */
export function useHand(ctx: Ctx, on: On, to: unknown) {
  const at = minute(ctx, on), me = ctx.me!;
  const { hand } = savedOutfit(me.outfit, me.box);
  if (!worksHere(hand)) throw new HttpError(409, "You aren't holding anything that does something here.");
  const there = [...everyone(ctx), ...pastGuests(ctx.db, ctx.group.id)].some((p) => p.id === to);
  add(ctx, on, { kind: "used", words: hand, at, to: there ? (to as string) : null });
}
/** Sealed until the episode is over. It can be changed until it starts. */
export function guess(ctx: Ctx, on: On, text: unknown) {
  const p = mine(ctx, on);
  if (p && (doneWith(ctx, on) || begun(p, ctx.now.getTime()))) throw new HttpError(409, "It has started, so guesses are closed.");
  add(ctx, on, { kind: "guess", words: words(text, "your guess", MOST_GUESS), at: 0 });
}
/** Takes back something of mine. */
export function unsay(ctx: Ctx, id: unknown, files: Files) {
  const was = typeof id === "string" && (ctx.db.prepare("SELECT s.id, s.kind, p.w FROM said s LEFT JOIN previews p ON p.said_id = s.id WHERE s.id = ? AND s.person_id = ?").get(id, ctx.me!.id) as { id: string; kind: string; w: number | null } | undefined);
  if (!was) throw new HttpError(404, "That's already gone.");
  ctx.db.prepare("DELETE FROM said WHERE id = ?").run(was.id);
  // Nobody can open it anymore. Whatever couldn't be deleted now goes with the rest (`sweep`).
  const names = was.kind === "photo" ? [photoName(was.id)] : was.kind === "video" ? [photoName(was.id), videoName(was.id)] : was.w ? [linkName(was.id)] : [];
  for (const name of names) void files.remove(name).catch((e) => console.error("Couldn't delete a photo:", e));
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
    .prepare(`SELECT s.title_id, s.episode, MAX(s.said_on) AS said_on, MAX(CASE WHEN s.at <> ${AFTER} THEN s.said_on END) AS during_on FROM said s JOIN titles t ON t.id = s.title_id WHERE t.group_id = ? AND s.kind IN ('words', 'popcorn', 'gif', 'photo', 'video') GROUP BY s.title_id, s.episode ORDER BY s.title_id, s.episode`)
    .all(ctx.group.id) as { title_id: string; episode: number; said_on: string; during_on: string | null }[];
  return rows.flatMap((r) => {
    const on = { title: getTitle(ctx.db, ctx.group.id, r.title_id)!, episode: r.episode || null };
    if (!isMine(ctx, on)) return [];
    const done = doneWith(ctx, on);
    // Whoever hasn't finished it isn't told that anybody has said something after the end, or when.
    const last = done ? r.said_on : r.during_on;
    return last && (done || isPast(ctx, on)) ? [{ title: r.title_id, episode: on.episode, on: last, done }] : [];
  });
}

// ===== After the end =====

/** How long it's on Now to talk about, in days. */
const LATELY = 14;
/** What there is to talk about now that it's over: the last thing I finished, until the group starts the next one. `fresh` is how much of what the others have said about it since I haven't seen. */
export function lately(ctx: Ctx): State["chat"] {
  const { db, group } = ctx, me = ctx.me!.id;
  const rows = db.prepare(`
    SELECT t.*, p.episode AS mine, IIF(t.status IN ('now', 'aside'), (SELECT MAX(n.on_date) FROM plays x JOIN nights n ON n.id = x.night_id WHERE x.title_id = t.id), t.finished_on) AS last_on
    FROM places p JOIN titles t ON t.id = p.title_id WHERE p.person_id = ? AND t.group_id = ? AND t.status IN ('now', 'aside', 'done') AND last_on >= ? ORDER BY last_on DESC, t.status = 'now', t.created_at DESC, p.episode DESC
  `).all(me, group.id, addDays(ctx.today, -LATELY)) as unknown as (TitleRow & { mine: number; last_on: string })[];
  const last = rows.find((r) => doneWith(ctx, { title: r, episode: r.mine || null }));
  if (!last) return null;
  // They've logged another of it, or it has begun, or there has been a night with something else on.
  const begun = "(p.starts_at IS NOT NULL OR p.position > 0)";
  const next = ((last.status === "now" || last.status === "aside") && last.watched > last.mine)
    || db.prepare(`SELECT 1 FROM plays p WHERE p.title_id = ? AND p.episode > ? AND ${begun}`).get(last.id, last.mine)
    || db.prepare(`SELECT 1 FROM nights n LEFT JOIN plays p ON p.night_id = n.id WHERE n.group_id = ? AND n.on_date > ? AND (n.state = 'done' OR ${begun})`).get(group.id, last.last_on);
  if (next) return null;
  const { fresh } = db.prepare("SELECT COUNT(*) AS fresh FROM said WHERE title_id = ? AND episode = ? AND at = ? AND person_id <> ? AND sent_at > IFNULL((SELECT at FROM caught_up c WHERE c.title_id = said.title_id AND c.episode = said.episode AND c.person_id = ?), 0)")
    .get(last.id, last.mine, AFTER, me, me) as { fresh: number };
  return { title: last.id, episode: last.mine || null, fresh };
}
/** I've seen everything that has been said about it after the end. */
export function caughtUp(ctx: Ctx, on: On) {
  if (doneWith(ctx, on)) ctx.db.prepare("INSERT OR REPLACE INTO caught_up (title_id, episode, person_id, at) VALUES (?, ?, ?, ?)").run(on.title.id, on.episode ?? 0, ctx.me!.id, ctx.now.getTime());
}
