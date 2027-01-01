import { type DB, newId, newKey, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, askedNights, contextFor, hasBegun, everyone, isOnNow, others, tell } from "./context.ts";
import { type NightRow, type PersonRow, type RoundRow, type TitleRow, answersTo, copiesOf, fromApp, getNow, getPeople, getRound, guestsOf, booked, getTitle, nightsIn, titlesIn, whatOn, isOut } from "./rows.ts";
import { notThrough, through } from "./places.ts";
import { keepScene } from "./scenery.ts";
import { instantOf } from "./time.ts";
import type { Kind, Vote } from "../../shared/types.ts";
import { MOST_LINES } from "../../shared/paste.ts";
import {
  FIRST_TIME, MOST_LINE, PLAY_ON, addDays, comingDays, comingMonths, copiesText, countVotes, dayText, firstThatWorks, fullName, halfway, isDay, isTime, listText, nearlyDone, nextPicker, oneNight, picksInstead, pace, pickOptions, pickOrder, timeText, hasCome, topOf, takesAway, waitedEnough, winnerOf } from "../../shared/rules.ts";

// Everything the group can do. Each one checks what it's allowed to do here, never in the web app.

const me = (ctx: Ctx) => {
  if (!ctx.me) throw new HttpError(401, "Open the link you were sent to get back in.");
  return ctx.me;
};

export function words(value: unknown, what: string, max = 80): string {
  const s = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!s) throw new HttpError(400, `Type ${what}.`);
  if (s.length > max) throw new HttpError(400, `That's too long. Keep it under ${max} characters.`);
  return s;
}
export const count = (value: unknown, min: number, max: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;

const whenOf = (n: NightRow) => ({ of: n.title_id, on: n.on_date, at: n.at_time });
const naming = (t: TitleRow) => ({ name: t.name, season: t.season });
const shaped = (t: TitleRow) => ({ kind: t.kind, episodes: t.episodes, perNight: t.per_night });
const paceOf = (t: TitleRow) => pace({ ...shaped(t), nights: t.nights });

// ===== The shelf =====

export interface NewTitle {
  kind: Kind;
  name: string;
  season: number | null;
  episodes: number | null;
  nights: number | null;
  hours?: number | null;
  whereOn: string;
  art: string | null;
  wide: string | null;
  source: string | null;
  sourceId: string | null;
  why?: string;
}

/** The one like it that the group already has, unless they stopped partway through it. */
const sameAs = (ctx: Ctx, t: NewTitle) =>
  ctx.db
    .prepare(
      `SELECT id, status FROM titles WHERE group_id = ? AND kind = ? AND status <> 'quit' AND IFNULL(season, 0) = ?
       AND (CASE WHEN ? IS NULL THEN lower(name) = lower(?) ELSE source_id = ? END)`,
    )
    .get(ctx.group.id, t.kind, t.season ?? 0, t.sourceId, t.name, t.sourceId) as { id: string; status: TitleRow["status"] } | undefined;

const alreadyHere = (t: Pick<NewTitle, "kind" | "name" | "season">, status: TitleRow["status"]) => {
  const name = fullName(t);
  return new HttpError(409, status === "done" ? `You've already finished ${name}. It's in History.` : status === "now" ? `You're watching ${name} now.` : status === "aside" ? `${name} is on already, further down Now.` : `${name} is already on the shelf.`);
};

export function addTitle(ctx: Ctx, t: NewTitle, status: "shelf" | "done", finishedOn: string | null = null, addedBy: string | null = ctx.me?.id ?? null): string {
  const { db, group } = ctx;
  const same = sameAs(ctx, t);
  if (same) throw alreadyHere(t, same.status);
  const id = newId();
  db.prepare(
    `INSERT INTO titles (id, group_id, kind, name, season, episodes, nights, hours, where_on, art, wide, source, source_id, added_by, why, status, watched, finished_on, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, group.id, t.kind, t.name, t.season, t.episodes, t.nights, t.hours ?? null, t.whereOn, t.art, t.wide, t.source, t.sourceId, addedBy, t.why ?? "", status, status === "done" ? (t.episodes ?? 0) : 0, finishedOn, ctx.now.toISOString());
  // One that was being suggested isn't anymore, and can't be put on the shelf a second time from there.
  db.prepare("UPDATE releases SET title_id = ? WHERE group_id = ? AND source = ? AND source_id = ? AND IFNULL(season, 0) = ?").run(id, group.id, t.source, t.sourceId, t.season ?? 0);
  return id;
}

/** Adds what they'd already finished before they had this, and answers with where to look for what's next. Repeats are passed over. */
export function addPast(ctx: Ctx, lines: NewTitle[][]): string[] {
  const list = lines.flat();
  if (!list.length) throw new HttpError(400, "There's nothing to add yet.");
  if (lines.length > MOST_LINES) throw new HttpError(400, `That's more than ${MOST_LINES} at once. Add the rest after.`);
  return tx(ctx.db, () => {
    const added: string[] = [];
    // Last one first, so History shows them in the order they were pasted.
    for (const t of [...list].reverse()) {
      try {
        addTitle(ctx, t, "done");
        if (t.sourceId) added.push(t.sourceId);
      } catch (e) {
        if (!(e instanceof HttpError && e.status === 409)) throw e;
      }
    }
    return added;
  });
}

function notBooked(ctx: Ctx, t: TitleRow) {
  const night = booked(ctx.db, ctx.group.id).get(t.id);
  if (night) throw new HttpError(409, `You're doing ${t.name} on ${dayText(night.on_date, ctx.today)}. Change that date first.`);
}

/** What a vote can be about: everything on the shelf that isn't already set for a night. */
const votable = (ctx: Ctx) => {
  const taken = booked(ctx.db, ctx.group.id);
  return titlesIn(ctx.db, ctx.group.id, "shelf").filter((t) => !taken.has(t.id) && isOut(t, ctx.today));
};

function mustBeOut(ctx: Ctx, t: TitleRow) {
  if (!isOut(t, ctx.today)) throw new HttpError(409, `${t.name} isn't out yet. If that's wrong, tap Edit on its page, then Mark as out.`);
}

export function removeIdea(ctx: Ctx, id: string) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || t.status !== "shelf") throw new HttpError(404, "That isn't on the shelf anymore.");
  notBooked(ctx, t);
  ctx.db.prepare("DELETE FROM titles WHERE id = ?").run(id);
  settleVote(ctx);
}

export function removePast(ctx: Ctx, id: string) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || (t.status !== "done" && t.status !== "quit")) throw new HttpError(404, "That isn't in History anymore.");
  ctx.db.prepare("DELETE FROM titles WHERE id = ?").run(id);
}

/** Whether I have a game, and on what. `playOn` is null when I don't. */
export function sayCopy(ctx: Ctx, id: string, b: Record<string, unknown>) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || t.kind !== "game") throw new HttpError(404, "That game isn't here anymore.");
  const on = b.playOn;
  if (on !== null && on !== "" && !PLAY_ON.includes(on as string)) throw new HttpError(400, "Pick what you play on.");
  ctx.db.prepare("INSERT INTO copies (title_id, person_id, play_on) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET play_on = excluded.play_on").run(id, me(ctx).id, on as string | null);
}

/**
 * Adds something straight to Now. With something already up front, that stays there and this one is on further down (the owner's choice,
 * 29 December 2026, over putting the new one up front). One that's already on the shelf or on is the one that's used, as it
 * was left, with anything said this time about how long it is and where it is.
 */
export function addToNow(ctx: Ctx, t: NewTitle, watched: number) {
  return tx(ctx.db, () => {
    const same = sameAs(ctx, t);
    const waiting = same && (same.status === "shelf" || same.status === "picked" || same.status === "aside") ? same : null;
    if (same && !waiting) addTitle(ctx, t, "shelf"); // Refused, with why.
    if (waiting) ctx.db.prepare("UPDATE titles SET episodes = IFNULL(?, episodes), nights = IFNULL(?, nights), where_on = IFNULL(NULLIF(?, ''), where_on) WHERE id = ?").run(t.episodes, t.nights, t.whereOn, waiting.id);
    const id = waiting?.id ?? addTitle(ctx, t, "shelf");
    // One that was already on keeps how far it got, unless they've said.
    const far = waiting?.status === "aside" && !watched ? undefined : watched;
    if (!getNow(ctx.db, ctx.group.id)) return startWatching(ctx, id, far);
    const added = canGoOn(ctx, id);
    ctx.db.prepare("UPDATE titles SET status = 'aside', watched = ?, out_looked_at = NULL WHERE id = ?").run(howFar(added, far), id);
    // What was picked for next is on already, so nothing is picked. And a vote can't be about it anymore.
    if (added.status === "picked") ctx.db.prepare("UPDATE rounds SET state = 'over' WHERE group_id = ? AND state <> 'over'").run(ctx.group.id);
    else settleVote(ctx);
  });
}

/** Something that's waiting to go on, as long as it can now. */
function canGoOn(ctx: Ctx, id: string) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || (t.status !== "shelf" && t.status !== "picked" && t.status !== "aside")) throw new HttpError(404, "That isn't on the shelf anymore.");
  notBooked(ctx, t);
  mustBeOut(ctx, t);
  return t;
}

/** How many episodes in it is: what was said, short of the last one, or how far it got before. */
const howFar = (t: TitleRow, watched: number | undefined) => (watched === undefined ? t.watched : t.episodes ? Math.min(watched, t.episodes - 1) : watched);

/**
 * Pins something to the top of Now, which gives the page its picture and scenery. Whatever was there is on still, as far along as it got.
 * Every night stays with what it's for, so nothing moves and nobody is told. Leave `watched` out to keep how far it got before.
 */
export function startWatching(ctx: Ctx, id: string, watched?: number) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = canGoOn(ctx, id);
    const was = getNow(db, group.id);
    if (was) db.prepare("UPDATE titles SET status = 'aside', out_looked_at = NULL WHERE id = ?").run(was.id);
    // Anything picked for later goes back on the shelf, since this is what's on instead.
    else db.prepare("UPDATE titles SET status = 'shelf' WHERE group_id = ? AND status = 'picked'").run(group.id);
    // While something is on, a vote is about what comes after it, so it carries on unless this was the pick.
    if (!was || t.status === "picked") db.prepare("UPDATE rounds SET state = 'over' WHERE group_id = ? AND state <> 'over'").run(group.id);
    db.prepare("UPDATE titles SET status = 'now', watched = ?, back_on = NULL, on_break = 0 WHERE id = ?").run(howFar(t, watched), id);
    settleVote(ctx);
  });
}

/** Calls off the nights that are coming for one of them. Answers with the ones that were set. A night that's for something else goes ahead. */
function dropNights(ctx: Ctx, t: TitleRow) {
  const { db, group } = ctx;
  endNights(ctx, t.id);
  const off = nightsIn(db, group.id, "set").filter((n) => n.title_id === t.id && !n.instead_id);
  tellOfGuests(ctx, off, OFF);
  db.prepare("DELETE FROM nights WHERE title_id = ? AND state <> 'done' AND instead_id IS NULL").run(t.id);
  return off;
}

/**
 * Puts one that's on into On hiatus, for when there are no new episodes for a while, and calls off its nights. When it was the pinned one,
 * what was picked takes its place, as when something is finished, and otherwise a vote opens.
 */
export function takeBreak(ctx: Ctx, titleId?: string) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = onNow(ctx, titleId);
    const pinned = t.status === "now";
    const off = dropNights(ctx, t);
    // The day it was back on has gone by, and would end this break right away.
    db.prepare("UPDATE titles SET status = 'aside', on_break = 1, out_looked_at = NULL, back_on = CASE WHEN length(back_on) = 10 AND back_on <= ? THEN NULL ELSE back_on END WHERE id = ?").run(ctx.today, t.id);
    const next = pinned ? titlesIn(db, group.id, "picked")[0] : undefined;
    // With no vote or question about nights to say so, a night that was set is still news.
    const sayOff = () => off.length && tell(ctx, others(ctx), { about: `break:${t.id}:${ctx.now.getTime()}`, titleId: t.id, subject: `${t.name} is on a break`, body: `The dates you set for ${t.name} are off.`, button: "Take a look", path: "/" });
    if (next) {
      begin(ctx, next, "now");
      tellNights(ctx, next);
    } else if (pinned && !getRound(db, group.id) && votable(ctx).length) return startRound(ctx, `${t.name} is on a break.`);
    sayOff();
  });
}

const getAside = (ctx: Ctx, id: string) => {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || t.status !== "aside") throw new HttpError(404, "That has changed. Check Now, then try again.");
  return t;
};

/** Done with one that was waiting, partway through. */
export function stopAside(ctx: Ctx, id: string) {
  getAside(ctx, id);
  finish(ctx, true, id);
}

/** The month one that's waiting is back, or null to take it off. */
export function sayBack(ctx: Ctx, id: string, month: unknown) {
  const t = getAside(ctx, id);
  if (month !== null && !comingMonths(ctx.today).includes(month as string)) throw new HttpError(400, "Pick a month in the year to come.");
  ctx.db.prepare("UPDATE titles SET back_on = ? WHERE id = ?").run(month as string | null, t.id);
}

// ===== What's on now =====

/** Something that's on: the one that's named, or the pinned one, which is what a page from before means by saying nothing. */
function onNow(ctx: Ctx, id?: string) {
  const t = id === undefined ? getNow(ctx.db, ctx.group.id) : getTitle(ctx.db, ctx.group.id, id);
  if (!t || (t.status !== "now" && t.status !== "aside")) throw new HttpError(409, id === undefined ? "Nothing is on right now." : "That isn't on anymore. Check Now, then try again.");
  return t;
}

/**
 * It's a different season than they said when they added it: nobody is sure which one they're on until it's playing. What they've watched and
 * said goes with it, since it was about this season all along. `looked` is what TVmaze has of that season, when the show was looked up.
 */
export function changeSeason(ctx: Ctx, id: string, season: unknown, looked: { episodes: number | null; out: boolean } | null) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = getTitle(db, group.id, id);
    if (!t || t.kind !== "show" || t.status === "done" || t.status === "quit") throw new HttpError(404, "That isn't on Now or the shelf anymore.");
    const n = count(season, 1, 100);
    if (n === null) throw new HttpError(400, "Pick a season.");
    if (n === t.season) return;
    const same = sameAs(ctx, { kind: "show", name: t.name, season: n, sourceId: t.source_id } as NewTitle);
    if (same) throw alreadyHere({ kind: t.kind, name: t.name, season: n }, same.status);
    // An idea can be for a season that's still to come. Anything they're watching or have picked can't.
    if (looked && !looked.out && t.status !== "shelf") throw new HttpError(409, "That season isn't out yet.");
    const episodes = looked ? looked.episodes : t.episodes;
    if (episodes && t.watched >= episodes) throw new HttpError(409, `Season ${n} has ${episodes} episodes, and you've watched ${t.watched}. Change how many you've watched first.`);
    // A month somebody said for when it's back stays. A day that was looked up was for the other season.
    db.prepare("UPDATE titles SET season = ?, episodes = ?, back_on = CASE WHEN length(back_on) = 10 THEN NULL ELSE back_on END, not_out = 0, out_on = NULL, out_set = 0, out_looked_at = NULL WHERE id = ?").run(n, episodes, id);
    // The season it was can be suggested again, and the one it is now isn't anymore.
    db.prepare("UPDATE releases SET title_id = NULL WHERE title_id = ?").run(id);
    db.prepare("UPDATE releases SET title_id = ? WHERE group_id = ? AND source = ? AND source_id = ? AND IFNULL(season, 0) = ?").run(id, group.id, t.source, t.source_id, n);
  });
}

/**
 * How far they've got: episodes watched, or nights played for a game. Reaching the end finishes it. Halfway asks for ideas,
 * and with one night left the vote opens.
 */
export function logProgress(ctx: Ctx, watched: unknown, titleId?: string) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = onNow(ctx, titleId);
    const n = count(watched, 0, t.episodes ?? 999);
    if (n === null) throw new HttpError(400, t.episodes ? `Pick a number from 0 to ${t.episodes}.` : "Pick a number.");
    db.prepare("UPDATE titles SET watched = ? WHERE id = ?").run(n, t.id);
    if (n < t.watched) notThrough(ctx, t, n + 1);
    else through(ctx, t, n);
    endNights(ctx, t.id);
    if (t.kind === "show" && t.episodes && n >= t.episodes) return finish(ctx, false, t.id, t.watched);
    if (n <= t.watched) return;
    if (halfway(paceOf(t), n)) {
      const has = new Set(titlesIn(db, group.id, "shelf").map((x) => x.added_by));
      tell(ctx, everyone(ctx).filter((p) => !has.has(p.id)), {
        about: `idea:${t.id}`,
        titleId: t.id,
        subject: "What should we do next?",
        body: `You're halfway through ${fullName(naming(t))}. Add one thing you'd like to watch or play next.`,
        button: "Add an idea",
        path: "/shelf",
      });
    }
    if (nearlyDone(paceOf(t), n) && !getRound(db, group.id) && votable(ctx).length) {
      const left = (t.episodes ?? 0) - n;
      startRound(ctx, t.kind === "game" ? "You're nearly done." : left === 1 ? "One episode left." : `${left} episodes left.`);
    }
  });
}

/** Any night for it that has begun is done now. A night they did something else is asked about on its own. */
function endNights(ctx: Ctx, titleId: string) {
  for (const n of nightsIn(ctx.db, ctx.group.id, "set")) if (n.title_id === titleId && hasBegun(ctx, n) && !n.instead_id) ctx.db.prepare("UPDATE nights SET state = 'done' WHERE id = ?").run(n.id);
}

/** How something was before it was finished, what took its place, and the vote that opened because nothing did. */
interface Ended {
  watched: number;
  status: "now" | "aside";
  next?: { id: string; watched: number };
  vote?: string;
}

/** Done with it (`quit` when they stopped partway). Whatever was picked next takes its place, and everyone is asked about nights for it. `from` is how many they'd watched before they said so. */
export function finish(ctx: Ctx, quit = false, titleId?: string, from?: number) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = onNow(ctx, titleId);
    const pinned = t.status === "now";
    const was: Ended = { watched: from ?? t.watched, status: pinned ? "now" : "aside" };
    const keep = (more: Partial<Ended> = {}) => db.prepare("UPDATE titles SET ended_from = ? WHERE id = ?").run(JSON.stringify({ ...was, ...more }), t.id);
    keep();
    if (pinned) keepScene(ctx);
    through(ctx, t);
    dropNights(ctx, t);
    db.prepare("UPDATE titles SET status = ?, finished_on = ?, watched = ? WHERE id = ?").run(quit ? "quit" : "done", ctx.today, quit ? t.watched : (t.episodes ?? t.watched), t.id);
    const next = titlesIn(db, group.id, "picked")[0];
    if (next) {
      keep({ next: { id: next.id, watched: next.watched } });
      begin(ctx, next, pinned ? "now" : "aside");
      if (!quit) {
        tell(ctx, others(ctx), {
          about: `finale:${t.id}`,
          titleId: t.id,
          subject: ended(t).subject,
          body: `${ended(t).body} Rate it, then say which dates you can start ${fullName(naming(next))}.`,
          button: "Give your rating",
          path: "/finale",
        });
        return;
      }
      tellNights(ctx, next);
      return;
    }
    if (!quit) tell(ctx, others(ctx), { about: `finale:${t.id}`, titleId: t.id, ...ended(t), body: `${ended(t).body} Rate it to see what everyone else thought.`, button: "Give your rating", path: "/finale" });
    // Giving up on one that wasn't pinned doesn't call for anything in its place.
    if ((pinned || !quit) && !getRound(db, group.id) && votable(ctx).length) keep({ vote: startRound(ctx, "Nothing is picked yet.") });
  });
}

/** How it was before it was finished, while it can still go back: until the end of the next day. `next` is what would wait its turn again, which it can't once they've started it or set a date. */
export function wayBack(ctx: Ctx, t: TitleRow): { was: Ended; next: TitleRow | null } | null {
  if ((t.status !== "done" && t.status !== "quit") || !t.ended_from || !t.finished_on || t.finished_on < addDays(ctx.today, -1)) return null;
  const was = JSON.parse(t.ended_from) as Ended;
  const next = was.next && getTitle(ctx.db, ctx.group.id, was.next.id);
  const waits = next && (next.status === "now" || next.status === "aside") && next.watched === was.next!.watched && !ctx.db.prepare("SELECT 1 FROM nights WHERE title_id = ? AND state <> 'asked'").get(next.id);
  return { was, next: waits ? next : null };
}

/**
 * For something that was finished by mistake: it's on again, as far along as it was. Ratings stay, for when it's really over. Dates that were called off don't come back, because
 * people have been told (the owner's choice, 1 January 2027, over only being able to remove it from History).
 */
export function putBack(ctx: Ctx, id: string) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = getTitle(db, group.id, id);
    const way = t && wayBack(ctx, t);
    if (!t || !way) throw new HttpError(409, "That can't go back on Now anymore.");
    const { was, next } = way;
    // A vote that's only open because nothing was on, unless somebody has voted in it.
    const vote = getRound(db, group.id);
    if (vote && vote.id === was.vote && !votesIn(ctx, vote.id).length) endRound(ctx, vote.id);
    if (next) {
      db.prepare("DELETE FROM nights WHERE title_id = ? AND state = 'asked'").run(next.id);
      db.prepare("DELETE FROM notices WHERE sent_at IS NULL AND title_id = ? AND about LIKE 'nights:%'").run(next.id);
      const pick = getRound(db, group.id) ? undefined : (db.prepare("SELECT id FROM rounds WHERE group_id = ? AND picked_id = ? ORDER BY created_at DESC LIMIT 1").get(group.id, next.id) as { id: string } | undefined);
      if (pick) db.prepare("UPDATE rounds SET state = 'picked' WHERE id = ?").run(pick.id);
      db.prepare("UPDATE titles SET status = ? WHERE id = ?").run(pick ? "picked" : "shelf", next.id);
    }
    const pinned = was.status === "now" && getNow(db, group.id);
    if (pinned) db.prepare("UPDATE titles SET status = 'aside', out_looked_at = NULL WHERE id = ?").run(pinned.id);
    db.prepare("UPDATE titles SET status = ?, watched = ?, finished_on = NULL, ended_from = NULL, scene = NULL, scene_background = NULL, scene_light = NULL WHERE id = ?").run(was.status, was.watched, t.id);
    notThrough(ctx, t, t.kind === "show" ? was.watched + 1 : 0);
    // Nobody is told the same thing twice, so this one has to be about something else for them to hear when it's really finished.
    db.prepare("DELETE FROM notices WHERE about = ? AND sent_at IS NULL").run(`finale:${t.id}`);
    db.prepare("UPDATE notices SET about = ? WHERE about = ?").run(`finale:${t.id}:${ctx.now.getTime()}`, `finale:${t.id}`);
    tell(ctx, others(ctx), { about: `back-on:${t.id}:${ctx.now.getTime()}`, titleId: t.id, subject: `${t.name} isn't finished`, body: `${me(ctx).name} put ${t.name} back on Now.`, button: "Take a look", path: "/", pushOnly: true });
  });
}

/** How the message about finishing something starts. */
const ended = (t: TitleRow) =>
  t.kind === "movie" || t.kind === "other" ? { subject: `How was ${t.name}?`, body: `You did ${t.name}.` } : { subject: `You finished ${t.name}`, body: `That's the end of ${fullName(naming(t))}.` };

/** Puts the pick on, pinned or not, and asks everyone about the week ahead, today included while its time is still to come. */
function begin(ctx: Ctx, t: TitleRow, status: "now" | "aside") {
  const { db, group } = ctx;
  db.prepare("UPDATE titles SET status = ? WHERE id = ?").run(status, t.id);
  db.prepare("UPDATE rounds SET state = 'over' WHERE group_id = ? AND state <> 'over'").run(group.id);
  const at = lastTime(ctx);
  for (const on of comingDays(ctx.today, 0).filter((on) => instantOf(on, at, ctx.group.tz) > ctx.now)) addNight(ctx, t.id, on, at, "asked", null);
}

// ===== The vote and the pick =====

export function startRound(ctx: Ctx, why = "") {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    if (getRound(db, group.id)) throw new HttpError(409, "A vote is already open.");
    const options = pickOptions(votable(ctx).map((t) => ({ id: t.id, addedBy: t.added_by ?? (fromApp(db, t.id) ? null : ""), createdAt: t.created_at })));
    if (!options.length) throw new HttpError(409, "There's nothing on the shelf to vote on. Add an idea first.");
    const id = newId();
    const picker = nextPicker(everyone(ctx), group.last_picker_id);
    db.prepare("INSERT INTO rounds (id, group_id, state, picker_id, created_at) VALUES (?, ?, 'voting', ?, ?)").run(id, group.id, picker.id, ctx.now.toISOString());
    options.forEach((o, i) => db.prepare("INSERT INTO round_options (round_id, title_id, place) VALUES (?, ?, ?)").run(id, o.id, i));
    tell(ctx, others(ctx), { about: `vote:${id}`, subject: "Vote on what's next", body: `${why ? `${why} ` : ""}Vote on what's next. It takes about a minute.`, button: "Vote", path: "/vote" });
    return id;
  });
}

/** Ends one without a pick. Whatever hasn't been sent about it would be about a vote that's gone. */
function endRound(ctx: Ctx, id: string) {
  ctx.db.prepare("UPDATE rounds SET state = 'over' WHERE id = ?").run(id);
  ctx.db.prepare("DELETE FROM notices WHERE sent_at IS NULL AND (about = ? OR about LIKE ?)").run(`vote:${id}`, `turn:${id}:%`);
}

const openRound = (ctx: Ctx) => {
  const r = getRound(ctx.db, ctx.group.id);
  if (!r) throw new HttpError(409, "There's no vote open.");
  return r;
};

/** What's in a vote, leaving out anything that's since been set for a night. */
export const optionIds = (ctx: Ctx, roundId: string) => {
  const taken = booked(ctx.db, ctx.group.id);
  // One that's gone on since the vote opened isn't on the shelf to be picked.
  const waiting = (id: string) => {
    const t = getTitle(ctx.db, ctx.group.id, id)!;
    return (t.status === "shelf" || t.status === "picked") && isOut(t, ctx.today);
  };
  return (ctx.db.prepare("SELECT title_id FROM round_options WHERE round_id = ? ORDER BY place").all(roundId) as { title_id: string }[]).map((o) => o.title_id).filter((id) => !taken.has(id) && waiting(id));
};
export const votesIn = (ctx: Ctx, roundId: string) =>
  (ctx.db.prepare("SELECT title_id, person_id, vote FROM votes WHERE round_id = ?").all(roundId) as { title_id: string; person_id: string; vote: Vote }[]).map((v) => ({ titleId: v.title_id, personId: v.person_id, vote: v.vote }));

/** Who has voted on everything. */
export function whoVoted(ctx: Ctx, roundId: string): string[] {
  const options = optionIds(ctx, roundId);
  const votes = votesIn(ctx, roundId);
  return everyone(ctx)
    .filter((p) => options.every((o) => votes.some((v) => v.titleId === o && v.personId === p.id)))
    .map((p) => p.id);
}

const VOTES: Vote[] = ["want", "fine", "no", "veto"];
export function castVote(ctx: Ctx, titleId: unknown, vote: unknown) {
  return tx(ctx.db, () => {
    const r = openRound(ctx);
    if (r.state !== "voting") throw new HttpError(409, "The voting is over.");
    if (typeof titleId !== "string" || !optionIds(ctx, r.id).includes(titleId)) throw new HttpError(404, "That isn't in the vote anymore.");
    if (!VOTES.includes(vote as Vote)) throw new HttpError(400, "Pick one of the answers.");
    ctx.db
      .prepare("INSERT INTO votes (round_id, title_id, person_id, vote) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET vote = excluded.vote")
      .run(r.id, titleId, me(ctx).id, vote as Vote);
    settleVote(ctx);
  });
}

/** Ends the voting once everybody has voted on everything that's left in it. */
export function settleVote(ctx: Ctx) {
  const r = getRound(ctx.db, ctx.group.id);
  if (r?.state !== "voting") return;
  if (!optionIds(ctx, r.id).length) ctx.db.prepare("UPDATE rounds SET state = 'over' WHERE id = ?").run(r.id);
  else if (whoVoted(ctx, r.id).length === everyone(ctx).length) toPicking(ctx, "Everyone has voted.");
}

/** The voting is over. A winner is picked right away, and otherwise it's somebody's turn. */
function toPicking(ctx: Ctx, why: string) {
  const r = openRound(ctx);
  const { left } = countVotes(optionIds(ctx, r.id), votesIn(ctx, r.id));
  const winner = winnerOf(left);
  if (winner) return choose(ctx, r, getTitle(ctx.db, ctx.group.id, winner.id)!, true);
  const tie = topOf(left).length > 1;
  ctx.db.prepare("UPDATE rounds SET state = 'picking', turn_at = ? WHERE id = ?").run(ctx.now.toISOString(), r.id);
  // There's nothing to pick from, and anyone can do something about that.
  if (!left.length) return tell(ctx, others(ctx), { about: `none-left:${r.id}`, subject: "Every idea was voted out", body: `${why} Every idea was voted out. Add more ideas to the shelf, then vote again.`, button: "Take a look", path: "/vote" });
  tell(ctx, others(ctx).filter((p) => p.id === r.picker_id), { about: `turn:${r.id}:${r.picker_id}`, subject: tie ? "Break the tie" : "It's your turn to pick", body: `${why} ${tie ? "It's a tie, so you pick what's next." : "It's your turn to pick what's next."}`, button: "Pick", path: "/vote" });
}

const nameOf = (ctx: Ctx, id: string) => getPeople(ctx.db, ctx.group.id).find((p) => p.id === id)?.name ?? "Someone";

/** Whether I can end the voting, once I've voted: the picker at any time, and everyone once it has been open for a day. */
export const canEnd = (ctx: Ctx, r: RoundRow) => r.state === "voting" && (r.picker_id === me(ctx).id || waitedEnough(r.created_at, ctx.now));
/** Who it would be after the picker, when I can pass their turn for them: once they've had a day to pick from what's left. */
export const passTo = (ctx: Ctx, r: RoundRow): string | null =>
  r.state === "picking" && r.picker_id !== me(ctx).id && waitedEnough(r.turn_at ?? r.created_at, ctx.now) && countVotes(optionIds(ctx, r.id), votesIn(ctx, r.id)).left.length ? nextPicker(everyone(ctx), r.picker_id).id : null;

/** Goes ahead without whoever hasn't voted. */
export function closeVote(ctx: Ctx) {
  return tx(ctx.db, () => {
    const r = openRound(ctx);
    if (r.state !== "voting") throw new HttpError(409, "The voting is over.");
    if (!canEnd(ctx, r)) throw new HttpError(403, `Only ${nameOf(ctx, r.picker_id)} can end the voting on the first day, since it's their turn to pick.`);
    if (!whoVoted(ctx, r.id).includes(me(ctx).id)) throw new HttpError(409, "Finish your own votes first.");
    toPicking(ctx, "The voting is over.");
  });
}

export function pick(ctx: Ctx, titleId: unknown) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const r = openRound(ctx);
    if (r.state === "voting") throw new HttpError(409, "People are still voting.");
    if (r.by_vote) throw new HttpError(409, "The vote already picked one.");
    if (r.picker_id !== me(ctx).id) throw new HttpError(403, `It's ${nameOf(ctx, r.picker_id)}'s turn to pick.`);
    const { left } = countVotes(optionIds(ctx, r.id), votesIn(ctx, r.id));
    const t = topOf(left).some((l) => l.id === titleId) ? getTitle(db, group.id, titleId) : undefined;
    if (!t) throw new HttpError(409, "That one isn't in the running anymore. Pick another.");
    choose(ctx, r, t, false);
  });
}

/** Makes something the pick and tells everyone. Only a pick somebody made uses up their turn. */
function choose(ctx: Ctx, r: RoundRow, t: TitleRow, byVote: boolean) {
  const { db, group } = ctx;
  db.prepare("UPDATE titles SET status = 'shelf' WHERE group_id = ? AND status = 'picked'").run(group.id);
  db.prepare("UPDATE titles SET status = 'picked' WHERE id = ?").run(t.id);
  db.prepare("UPDATE rounds SET state = 'picked', picked_id = ?, by_vote = ? WHERE id = ?").run(t.id, byVote ? 1 : 0, r.id);
  if (!byVote) db.prepare("UPDATE groups SET last_picker_id = ? WHERE id = ?").run(r.picker_id, group.id);
  const where = t.where_on ? ` It's on ${t.where_on}.` : "";
  const prep = t.kind === "game" ? ` ${whoNeeds(ctx, t.id)}` : "";
  const starting = !getNow(db, group.id);
  if (starting) begin(ctx, t, "now");
  const what = byVote ? `${fullName(naming(t))} won the vote.` : `${me(ctx).name} picked ${fullName(naming(t))}.`;
  tell(ctx, others(ctx), {
    about: `pick:${r.id}:${t.id}`,
    titleId: t.id,
    subject: `Next up: ${t.name}`,
    body: `${what}${where}${prep}${starting ? " Say which dates you can start it." : ""}`,
    button: starting ? "Pick dates" : "Take a look",
    path: starting ? "/nights" : "/",
  });
}

/** For the message about a game that was picked: who doesn't have it yet, or else that they should say. */
function whoNeeds(ctx: Ctx, titleId: string): string {
  const said = copiesText(copiesOf(ctx.db, titleId), everyone(ctx));
  return said.length ? `${said.join(". ")}.` : "Say whether you have a copy before the first session.";
}

/** Hands this turn to whoever is next. `of` is whose turn the page said it was, so two people who pass it at once don't pass two. */
export function passTurn(ctx: Ctx, of: unknown) {
  return tx(ctx.db, () => {
    const r = openRound(ctx);
    if (r.state === "picked") throw new HttpError(409, "Something is already picked.");
    const mine = r.picker_id === me(ctx).id;
    if (!mine && (of !== r.picker_id || !passTo(ctx, r))) throw new HttpError(403, `It's ${nameOf(ctx, r.picker_id)}'s turn to pick.`);
    const next = nextPicker(everyone(ctx), r.picker_id);
    ctx.db.prepare("UPDATE rounds SET picker_id = ? WHERE id = ?").run(next.id, r.id);
    if (r.state === "picking") toPicking(ctx, mine ? `${me(ctx).name} passed.` : `${nameOf(ctx, r.picker_id)} hasn't picked, so ${me(ctx).name} passed the turn on.`);
  });
}

/** Starts over with what's on the shelf now, for when nothing made it through or the ideas have changed. */
export function voteAgain(ctx: Ctx) {
  return tx(ctx.db, () => {
    const r = openRound(ctx);
    if (r.state === "picked") throw new HttpError(409, "Something is already picked.");
    ctx.db.prepare("UPDATE rounds SET state = 'over' WHERE id = ?").run(r.id);
    startRound(ctx, "We're voting again.");
  });
}

/**
 * Drops a vote about what comes after what's on, for one nobody meant to open yet. Anyone in the group can (the owner's choice, 29 December 2026,
 * over only whoever opened it). With nothing on, the vote is how the next thing gets chosen, so it stays.
 */
export function callOffVote(ctx: Ctx) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const r = openRound(ctx);
    if (r.state === "picked") throw new HttpError(409, "Something is already picked.");
    if (!getNow(db, group.id) && !titlesIn(db, group.id, "aside").length) throw new HttpError(409, "Nothing is on, so this vote is for what you do next. Finish it or vote again.");
    endRound(ctx, r.id);
  });
}

/**
 * Takes someone out of whatever is going on. A turn of theirs goes to whoever is next, and so does a pick that hasn't started, which
 * goes back on the shelf. Anything that was only waiting for them is settled. `remove` does the removing.
 */
export function without(ctx: Ctx, p: PersonRow, remove: () => void) {
  const { db, group } = ctx;
  const order = pickOrder(everyone(ctx));
  const at = order.findIndex((x) => x.id === p.id);
  if (group.last_picker_id === p.id) db.prepare("UPDATE groups SET last_picker_id = ? WHERE id = ?").run(order[(at + order.length - 1) % order.length].id, group.id);
  const r = getRound(db, group.id);
  const theirs = r?.picker_id === p.id ? r : null;
  if (theirs) {
    // What the vote picked was never theirs, so it stays.
    const undo = theirs.state === "picked" && !theirs.by_vote;
    if (undo) db.prepare("UPDATE titles SET status = 'shelf' WHERE group_id = ? AND status = 'picked'").run(group.id);
    db.prepare(`UPDATE rounds SET picker_id = ?${undo ? ", picked_id = NULL" : ""} WHERE id = ?`).run(order[(at + 1) % order.length].id, theirs.id);
  }
  db.prepare("DELETE FROM rounds WHERE group_id = ? AND picker_id = ?").run(group.id, p.id);
  remove();
  if (theirs && theirs.state !== "voting") toPicking(ctx, `${p.name} isn't in the group anymore.`);
  settleVote(ctx);
  settleNights(ctx);
}

// ===== Nights =====

/** How many episodes a night is for. Null leaves it at the usual number. */
function episodesFor(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const n = count(value, 1, 10);
  if (n === null) throw new HttpError(400, "Pick from 1 to 10 episodes.");
  return n;
}
const addNight = (ctx: Ctx, titleId: string, on: string, at: string, state: "asked" | "set", episodes: number | null) => {
  const id = newId();
  ctx.db.prepare("INSERT INTO nights (id, group_id, title_id, on_date, at_time, state, episodes) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, ctx.group.id, titleId, on, at, state, episodes);
  return id;
};
/** When their last night was, which is the best guess for the next one. */
export const lastTime = (ctx: Ctx) =>
  (ctx.db.prepare("SELECT at_time FROM nights WHERE group_id = ? AND state <> 'asked' ORDER BY on_date DESC, at_time DESC LIMIT 1").get(ctx.group.id) as { at_time: string } | undefined)?.at_time ?? FIRST_TIME;
export const answer = (ctx: Ctx, nightId: string, personId: string, can: boolean) =>
  ctx.db.prepare("INSERT INTO night_answers (night_id, person_id, can) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET can = excluded.can").run(nightId, personId, can ? 1 : 0);
export const whenText = (ctx: Ctx, n: { on_date: string; at_time: string }) => `${dayText(n.on_date, ctx.today)} at ${timeText(n.at_time)}`;

const OFF = "That date is off now";
/** Guests get no messages, so when something happens to their night, everyone in the group is told to let them know. `news` is what happened, and `still` is for a night that goes ahead. */
function tellOfGuests(ctx: Ctx, nights: NightRow[], news: string, { more = "", still = false } = {}) {
  for (const n of nights) {
    const guests = guestsOf(ctx.db, n.id);
    if (!guests.length || hasBegun(ctx, n)) continue;
    const names = listText(guests.map((g) => g.name));
    const one = guests.length === 1;
    tell(ctx, everyone(ctx), {
      // One that goes ahead can change more than once, and each time is news.
      about: `guests:${n.id}${still ? `:${ctx.now.getTime()}` : ""}`,
      titleId: n.instead_id ?? n.title_id,
      onNight: n.id,
      subject: `Let ${names} know`,
      body: `${names} ${still ? (one ? "is" : "are") : one ? "was" : "were"} coming as ${one ? "a guest" : "guests"} on ${whenText(ctx, n)}. ${news}. Guests don't get messages from this app, so one of you has to tell them.${more}`,
      button: "Take a look",
      path: "/",
    });
  }
}

function tellNights(ctx: Ctx, t: TitleRow) {
  const ids = askedNights(ctx).filter((n) => n.title_id === t.id).map((n) => n.id).sort();
  tell(ctx, others(ctx), {
    about: `nights:${ids.join()}`,
    titleId: t.id,
    subject: t.watched ? "When's the next one?" : `When do we start ${t.name}?`,
    body: `${t.watched ? `When can you next do ${t.name}?` : `When can you start ${fullName(naming(t))}?`} Say which dates work.`,
    button: "Pick dates",
    path: "/nights",
  });
}

const MOST_NIGHTS = 14;
/**
 * Asks everyone about some nights. Whoever suggests one can make it. When it's `agreed` (they worked it out while they were
 * talking), the one night is set without asking.
 */
export function suggest(ctx: Ctx, nights: unknown, agreed: unknown = false, titleId?: string) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const t = onNow(ctx, titleId);
    const list = Array.isArray(nights) ? nights : [];
    if (!list.length) throw new HttpError(400, "Pick at least one date.");
    if (agreed === true && list.length > 1) throw new HttpError(400, "Pick the one date you agreed on.");
    const asked = askedNights(ctx);
    const fresh: { on: string; at: string; episodes: number | null }[] = [];
    for (const n of list) {
      if (!isDay(n?.on) || !isTime(n?.at)) throw new HttpError(400, "Pick a day and a time for each date.");
      if (instantOf(n.on, n.at, group.tz) <= ctx.now) throw new HttpError(400, `${dayText(n.on, ctx.today)} at ${timeText(n.at)} has already passed.`);
      if (n.on > addDays(ctx.today, 180)) throw new HttpError(400, "Pick dates in the next six months.");
      const same = (x: { on: string; at: string }) => x.on === n.on && x.at === n.at;
      if (!fresh.some(same) && !asked.some((a) => a.title_id === t.id && same({ on: a.on_date, at: a.at_time }))) fresh.push({ on: n.on, at: n.at, episodes: episodesFor(n.episodes) });
    }
    if (asked.length + fresh.length > MOST_NIGHTS) throw new HttpError(400, `That's more than ${MOST_NIGHTS} dates to choose from. Take some off first.`);
    db.prepare("UPDATE titles SET on_break = 0 WHERE id = ?").run(t.id);
    for (const n of fresh) answer(ctx, addNight(ctx, t.id, n.on, n.at, "asked", n.episodes), me(ctx).id, true);
    if (agreed === true) return setNight(ctx, askedNights(ctx).find((n) => n.title_id === t.id && n.on_date === list[0].on && n.at_time === list[0].at)!.id);
    if (fresh.length) tellNights(ctx, t);
  });
}

/** Changes how many episodes a night is for, whether it's set or still being asked about. */
export function planEpisodes(ctx: Ctx, id: string, episodes: unknown) {
  return tx(ctx.db, () => {
    const n = [...askedNights(ctx), ...nightsIn(ctx.db, ctx.group.id, "set")].find((x) => x.id === id);
    if (!n) throw new HttpError(404, "That date has changed. Check it, then try again.");
    ctx.db.prepare("UPDATE nights SET episodes = ? WHERE id = ?").run(episodesFor(episodes), id);
  });
}

/** Takes one of the suggested nights off. */
export function removeNight(ctx: Ctx, id: string) {
  return tx(ctx.db, () => {
    const n = nightById(ctx, id, "asked");
    ctx.db.prepare("DELETE FROM nights WHERE id = ?").run(n.id);
    settleNights(ctx);
  });
}

const nightById = (ctx: Ctx, id: string, state: "asked" | "set") => {
  const n = (state === "asked" ? askedNights(ctx) : nightsIn(ctx.db, ctx.group.id, state)).find((x) => x.id === id);
  if (!n) throw new HttpError(404, "That date has changed. Check it, then try again.");
  return n;
};

/** My answers about every suggested night. The first one that works for everyone is set, once nobody can still make an earlier one. */
export function answerNights(ctx: Ctx, answers: unknown) {
  return tx(ctx.db, () => {
    const asked = askedNights(ctx);
    if (!asked.length) throw new HttpError(409, "There are no dates to answer about. One may be set already.");
    const said = (answers ?? {}) as Record<string, unknown>;
    for (const n of asked) answer(ctx, n.id, me(ctx).id, said[n.id] === true);
    settleNights(ctx);
  });
}

/** My answer about one suggested night, and no others. */
export function answerNight(ctx: Ctx, id: string, can: unknown) {
  return tx(ctx.db, () => {
    const n = nightById(ctx, id, "asked");
    answer(ctx, n.id, me(ctx).id, can === true);
    settleNights(ctx);
  });
}

/** Settles what's been answered in every group. A date that nobody answered about can go by, and then everyone has answered about what's left. */
export function settleAll(db: DB, now: Date) {
  for (const { id } of db.prepare("SELECT id FROM groups").all() as { id: string }[]) tx(db, () => settleNights(contextFor(db, id, null, now)));
}

/** Whether they've been told that none of these works. That was about all of the dates there were then, so taking one off or one going by isn't news. */
const toldOfNone = (ctx: Ctx, ids: string[]) =>
  (ctx.db.prepare("SELECT DISTINCT n.about FROM notices n JOIN people p ON p.id = n.person_id WHERE p.group_id = ? AND n.about LIKE 'none:%'").all(ctx.group.id) as { about: string }[])
    .some(({ about }) => ids.every((id) => about.slice("none:".length).split(",").includes(id)));

/** Each thing's nights are settled by themselves. */
function settleNights(ctx: Ctx) {
  const all = askedNights(ctx);
  const ids = everyone(ctx).map((p) => p.id);
  for (const titleId of new Set(all.map((n) => n.title_id))) {
    const asked = all.filter((n) => n.title_id === titleId).map((n) => ({ id: n.id, on: n.on_date, at: n.at_time, answers: answersTo(ctx.db, n.id) }));
    const good = firstThatWorks(asked, ids);
    if (good) setNight(ctx, good.id);
    else if (asked.every((n) => ids.every((id) => id in n.answers)) && !toldOfNone(ctx, asked.map((n) => n.id))) tell(ctx, others(ctx), {
      about: `none:${asked.map((n) => n.id).sort().join()}`,
      titleId,
      subject: "No date works for everyone",
      body: "Everyone has answered, and no date works for all of you. Suggest another one.",
      button: "Suggest a date",
      path: "/nights",
    });
  }
}

/** One set night for each thing that's on: setting another for it takes the old one's place. */
export function setNight(ctx: Ctx, id: string) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const n = nightById(ctx, id, "asked");
    // A night for something else stays, unless this is that same day. And nobody can do two things at once. One that's on right now stays too, whatever it's
    // for: they're in the middle of it, and the next date is often set then.
    const goes = nightsIn(db, group.id, "set").filter((x) => !isOnNow(ctx, x) && takesAway(whenOf(n), { ...whenOf(x), instead: !!x.instead_id }));
    tellOfGuests(ctx, goes, `The next date is ${whenText(ctx, n)} instead`, { more: " If they can make that one, send them its link." });
    // One that went by without anyone saying how far they got still happened, if they had it on together.
    const gone = goes.filter((x) => !db.prepare("SELECT 1 FROM plays WHERE night_id = ? AND (starts_at IS NOT NULL OR position > 0)").get(x.id));
    for (const x of goes) db.prepare(gone.includes(x) ? "DELETE FROM nights WHERE id = ?" : "UPDATE nights SET state = 'done' WHERE id = ?").run(x.id);
    // So a calendar that has the old date moves it, and doesn't keep both.
    const moved = gone.find((x) => x.title_id === n.title_id && !x.instead_id) ?? gone[0];
    if (moved) db.prepare("UPDATE nights SET calendar_id = ? WHERE id = ?").run(moved.calendar_id ?? moved.id, id);
    db.prepare("DELETE FROM nights WHERE group_id = ? AND title_id = ? AND id <> ? AND state = 'asked'").run(group.id, n.title_id, id);
    db.prepare("UPDATE nights SET state = 'set', guest_code = ? WHERE id = ?").run(newKey(), id);
    const t = getTitle(db, group.id, n.title_id)!;
    db.prepare("UPDATE titles SET on_break = 0 WHERE id = ?").run(t.id);
    const what = whatOn(t, n);
    // Whoever had the old date down would turn up for it, so this says that it's off.
    const off = goes.filter((x) => !hasBegun(ctx, x)).map((x) => `${x.title_id === t.id && !x.instead_id ? "" : `${getTitle(db, group.id, x.instead_id ?? x.title_id)?.name ?? "something"}, `}${whenText(ctx, x)}`);
    const more = [what, off.length && `It takes the place of ${listText(off)}`].filter(Boolean).map((x) => `${x}.`).join(" ");
    tell(ctx, others(ctx), { about: `set:${id}`, subject: whenText(ctx, n), body: `It's set: ${fullName(naming(t))}, ${whenText(ctx, n)}.${more && ` ${more}`}`, button: "Take a look", path: "/", nightId: id, heading: "It's a date", short: more });
  });
}

/** Whether I can still make a night that's set. */
export function rsvp(ctx: Ctx, id: string, can: unknown) {
  return tx(ctx.db, () => {
    const n = nightById(ctx, id, "set");
    const before = answersTo(ctx.db, id)[me(ctx).id];
    answer(ctx, id, me(ctx).id, can === true);
    if (can !== true && before !== false) {
      tell(ctx, others(ctx), { about: `cant:${id}:${me(ctx).id}`, onNight: id, subject: `${me(ctx).name} can't make ${dayText(n.on_date, ctx.today)}`, body: `${me(ctx).name} can't make ${whenText(ctx, n)}.${n.instead_id ? "" : " You can suggest another date, do something else that day, or go ahead without them."}`, button: "Take a look", path: "/" });
    }
  });
}

export function cancelNight(ctx: Ctx, id: string) {
  return tx(ctx.db, () => {
    const n = nightById(ctx, id, "set");
    tellOfGuests(ctx, [n], OFF);
    ctx.db.prepare("DELETE FROM nights WHERE id = ?").run(id);
    tell(ctx, others(ctx), { about: `off:${id}`, titleId: n.instead_id ?? n.title_id, subject: `${dayText(n.on_date, ctx.today)} is off`, body: `${me(ctx).name} called off ${whenText(ctx, n)}.`, button: "Suggest a date", path: "/nights" });
  });
}

// ===== Something else, for a night when someone can't make it =====

/** Does something from the shelf that night while what it was for waits, or goes back to that when `titleId` is null. */
export function doInstead(ctx: Ctx, id: string, titleId: unknown) {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const n = nightById(ctx, id, "set");
    if (hasBegun(ctx, n)) throw new HttpError(409, "That one has already started.");
    if (!picksInstead({ answers: answersTo(db, id) }, me(ctx).id)) throw new HttpError(403, "You said you can't make it, so the others pick what to do that day.");
    const was = getTitle(db, group.id, n.title_id);
    const main = was && (was.status === "now" || was.status === "aside") ? was : undefined;
    if (titleId === null && !main) throw new HttpError(409, "There's nothing on to go back to. You can call the date off instead.");
    const t = titleId === null ? null : getTitle(db, group.id, titleId);
    if (t === undefined || (t && t.status !== "shelf")) throw new HttpError(404, "That isn't on the shelf anymore.");
    if (t) mustBeOut(ctx, t);
    if (t && !oneNight(t)) throw new HttpError(409, `${t.name} takes more than one session. Pick something that takes only one.`);
    if ((t?.id ?? null) === n.instead_id) return;
    db.prepare("UPDATE nights SET instead_id = ? WHERE id = ?").run(t?.id ?? null, id);
    // It may have been the only thing someone hadn't voted on.
    settleVote(ctx);
    const out = whoCant(ctx, id);
    // Changing it back and forth is news each time, so the time is part of what it's about.
    const about = `instead:${id}:${ctx.now.getTime()}`;
    const day = dayText(n.on_date, ctx.today);
    tellOfGuests(ctx, [n], `You're doing ${(t ?? main!).name} that day now`, { still: true });
    if (!t) return tell(ctx, others(ctx), { about, subject: `Back to ${main!.name} on ${day}`, body: `You're doing ${fullName(naming(main!))} on ${whenText(ctx, n)} after all.`, button: "Take a look", path: "/", nightId: id });
    const waits = main ? ` ${main.name} waits until next time.` : "";
    const where = t.where_on ? ` It's on ${t.where_on}.` : "";
    tell(ctx, others(ctx).filter((p) => !out.has(p.id)), { about, subject: `${t.name} on ${day}`, body: `You're doing ${t.name}${main ? ` instead of ${main.name}` : ""} on ${whenText(ctx, n)}.${where}${waits}`, button: "Take a look", path: "/", nightId: id });
    tell(ctx, others(ctx).filter((p) => out.has(p.id)), { about, subject: main ? `You won't miss any ${main.name}` : `${t.name} on ${day}`, body: `The others are doing ${t.name} on ${whenText(ctx, n)}.${waits}`, button: "Take a look", path: "/", onNight: id });
  });
}
const whoCant = (ctx: Ctx, nightId: string) => new Set(Object.entries(answersTo(ctx.db, nightId)).filter(([, can]) => !can).map(([id]) => id));

/** After a night for something else: it goes to History if they did it, and stays on the shelf if they didn't. Answers with what was finished. */
export function insteadDone(ctx: Ctx, id: string, did: unknown): TitleRow | null {
  return tx(ctx.db, () => {
    const { db, group } = ctx;
    const n = nightById(ctx, id, "set");
    const t = getTitle(db, group.id, n.instead_id);
    if (!t || !hasBegun(ctx, n)) throw new HttpError(409, "That date has changed. Check it, then try again.");
    if (did === true) {
      through(ctx, t);
      db.prepare("UPDATE titles SET status = 'done', finished_on = ? WHERE id = ?").run(n.on_date, t.id);
      db.prepare("UPDATE nights SET state = 'done' WHERE id = ?").run(id);
      const out = whoCant(ctx, id);
      tell(ctx, others(ctx).filter((p) => !out.has(p.id)), { about: `finale:${t.id}`, titleId: t.id, subject: `How was ${t.name}?`, body: `Rate ${t.name} to see what everyone else thought.`, button: "Give your rating", path: "/finale" });
    } else db.prepare("DELETE FROM nights WHERE id = ?").run(id);
    return did === true ? t : null;
  });
}

// ===== Ratings =====

export function rate(ctx: Ctx, titleId: string, stars: unknown) {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t || (t.status !== "done" && t.status !== "quit")) throw new HttpError(404, "You can rate something once you've finished it.");
  const n = count(stars, 1, 5);
  if (n === null) throw new HttpError(400, "Pick a rating from 1 to 5.");
  ctx.db.prepare("INSERT INTO ratings (title_id, person_id, stars) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET stars = excluded.stars").run(titleId, me(ctx).id, n);
}
/** What else goes with my rating of something, so it has to have one first: everyone's are hidden from whoever hasn't rated it. */
function rated(ctx: Ctx, titleId: string): TitleRow {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t) throw new HttpError(404, "That isn't in History anymore.");
  if (!ctx.db.prepare("SELECT 1 FROM ratings WHERE title_id = ? AND person_id = ?").get(titleId, me(ctx).id)) throw new HttpError(409, "Rate it first.");
  return t;
}
/** One line, or nothing to take it back. */
export const line = (value: unknown) => (typeof value === "string" && !value.trim() ? "" : words(value, "something to say", MOST_LINE));
export function sayLine(ctx: Ctx, titleId: string, text: unknown) {
  rated(ctx, titleId);
  ctx.db.prepare("UPDATE ratings SET line = ? WHERE title_id = ? AND person_id = ?").run(line(text), titleId, me(ctx).id);
}
function setHearts(ctx: Ctx, t: TitleRow, change: (had: number[]) => number[]) {
  const where = "FROM ratings WHERE title_id = ? AND person_id = ?";
  const { hearts } = ctx.db.prepare(`SELECT hearts ${where}`).get(t.id, me(ctx).id) as { hearts: string };
  ctx.db.prepare("UPDATE ratings SET hearts = ? WHERE title_id = ? AND person_id = ?").run(JSON.stringify([...new Set(change(JSON.parse(hearts)))]), t.id, me(ctx).id);
}
function episodeOf(t: TitleRow, episode: unknown) {
  const n = t.kind === "show" ? count(episode, 1, t.status === "quit" ? t.watched : (t.episodes ?? 200)) : null;
  if (n === null) throw new HttpError(400, "Pick an episode you've watched.");
  return n;
}
/** A heart on an episode, or taking it off. Somebody can have as many as they like. */
export function heartEpisode(ctx: Ctx, titleId: string, episode: unknown, on: unknown) {
  const t = rated(ctx, titleId), n = episodeOf(t, episode);
  setHearts(ctx, t, (had) => (on === true ? [...had, n] : had.filter((x) => x !== n)));
}
/** From a page opened before there were hearts, which only knows of the first one: it changes that one and leaves the rest. */
export function pickFavorite(ctx: Ctx, titleId: string, episode: unknown) {
  const t = rated(ctx, titleId), n = episode === null ? null : episodeOf(t, episode);
  setHearts(ctx, t, ([, ...rest]) => (n === null ? rest : [n, ...rest]));
}
/** Why I added something. Nobody else can say that for me. */
export function sayWhy(ctx: Ctx, titleId: string, text: unknown) {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t) throw new HttpError(404, "That isn't here anymore.");
  if (t.added_by !== me(ctx).id) throw new HttpError(403, "Only whoever added it can say why.");
  ctx.db.prepare("UPDATE titles SET why = ? WHERE id = ?").run(line(text), titleId);
}

/** Small corrections to what's on or on the shelf: how many episodes, how many a night, where it is. */
export function editTitle(ctx: Ctx, id: string, b: Record<string, unknown>) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t) throw new HttpError(404, "That isn't here anymore.");
  const episodes = "episodes" in b ? (b.episodes === null ? null : count(b.episodes, Math.max(1, t.watched), 200)) : t.episodes;
  if (b.episodes != null && episodes === null) throw new HttpError(400, "Pick how many episodes there are, at least as many as you've watched.");
  const perNight = "perNight" in b ? count(b.perNight, 1, 10) : t.per_night;
  if (perNight === null) throw new HttpError(400, "Pick from 1 to 10 episodes each time.");
  const nights = "nights" in b ? (b.nights === null ? null : count(b.nights, 1, 100)) : t.set_nights;
  const whereOn = "whereOn" in b ? String(b.whereOn ?? "").trim().slice(0, 40) : t.where_on;
  ctx.db.prepare("UPDATE titles SET episodes = ?, per_night = ?, nights = ?, where_on = ? WHERE id = ?").run(episodes, perNight, nights, whereOn, id);
}

/** Someone says whether an idea can be watched or played yet, when the lookup has it wrong or can't tell. */
export function sayOut(ctx: Ctx, id: string, out: unknown) {
  return tx(ctx.db, () => {
    const t = getTitle(ctx.db, ctx.group.id, id);
    if (!t || t.status !== "shelf") throw new HttpError(404, "That isn't on the shelf anymore.");
    if (typeof out !== "boolean") throw new HttpError(400, "Say whether it's out.");
    if (!out) notBooked(ctx, t);
    // A date that has already passed would put it straight back.
    ctx.db.prepare("UPDATE titles SET not_out = ?, out_on = ?, out_set = 1 WHERE id = ?").run(out ? 0 : 1, hasCome(t.out_on, ctx.today) ? null : t.out_on, id);
    settleVote(ctx);
  });
}

// ===== Popcorn =====

/** Who popcorn is thrown at, checked. `people` is who it can be. */
export function target(ctx: Ctx, id: unknown, people: PersonRow[]): string {
  const p = people.find((x) => x.id === id);
  if (!p) throw new HttpError(404, "That person isn't here anymore.");
  if (p.id === me(ctx).id) throw new HttpError(409, "Throw it at someone else.");
  return p.id;
}
/** They've seen these land. Only ones thrown at them. */
export function sawHits(ctx: Ctx, ids: unknown) {
  const gone = ctx.db.prepare("DELETE FROM hits WHERE id = ? AND to_id = ?");
  tx(ctx.db, () => {
    for (const id of Array.isArray(ids) ? ids : []) if (typeof id === "string") gone.run(id, me(ctx).id);
  });
}
