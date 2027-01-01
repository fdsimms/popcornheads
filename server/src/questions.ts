import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { count, words } from "./actions.ts";
import { type Ctx, contextFor, everyone, others, tell } from "./context.ts";
import { type On, doneWith, placesIn, savePlace } from "./places.ts";
import { giveOut, wonIt } from "./prizes.ts";
import { weeklyFor } from "./weekly.ts";
import { type TitleRow, booked, getTitle, nightsIn, perNightOn } from "./rows.ts";
import { begun, linesIn } from "./talk.ts";
import { instantOf } from "./time.ts";
import { topTalker, topThrower } from "../../shared/credits.ts";
import { MOST_SAID, MOST_THROWN, howTo, isKind } from "../../shared/kinds.ts";
import {
  type AnswerKind, FEWEST_CHOICES, FEWEST_LISTED, type Guessed, MOST_ASK, MOST_CHOICE, MOST_CHOICES, MOST_COUNT, MOST_MINUTES, MOST_OPEN, VOTE_DAYS,
  allRight, answerText, closest, givenFrom, isNames, isNumber, isRight, lastLock, locksText, pickedText, rightIn, spelled, startedText, startsText, takesOne, twice, votedFor, votersOn,
} from "../../shared/questions.ts";
import { addDays, fullName } from "../../shared/rules.ts";
import { tvAt } from "../../shared/talk.ts";
import type { Question } from "../../shared/types.ts";
import { MOST_PEOPLE } from "../../shared/weekly.ts";

// Questions about what's on (shared/questions.ts), for everyone in the group and never a guest. Three things about one can give something away, and
// `questionsFor` is the only place that answers with any of them: what it asks, which waits until you've seen as far as whoever asked it had;
// what everyone else guessed, which waits until guesses are locked and you've seen what they could have; and what happened, which waits until you
// ask to be told, because the app can't be sure how far you are.
//
// When the closest guesses for the prize tie, everyone votes on who gets it. That gives away what happened, so nobody hears of it before they've asked
// to be told, and how somebody voted is never told to anyone else.

export interface QuestionRow {
  id: string;
  title_id: string;
  by_id: string | null;
  words: string;
  /** What kind of answer it takes, or null for answers somebody typed. */
  kind: AnswerKind | null;
  /** A JSON list. When it's one of us, they're the ids of everyone in the group. */
  choices: string;
  one: number;
  /** How long it is, for when something happens. */
  minutes: number | null;
  /** How far whoever asked it had got. */
  asked_after: number;
  /** Guesses lock before this episode, or this night of a game. 1 for a movie. */
  locks: number;
  prize: number;
  season: number;
  /** Which of them happened, as a JSON list, or null until somebody says. */
  answer: string | null;
  /** The same for one that's answered in words. */
  wrote: string | null;
  answered_after: number | null;
  /** Which weekly question it is (weekly.ts), or null for one somebody asked. */
  weekly: string | null;
  leaves: number;
  /** Who tied for the prize, as a JSON list, or null when nobody did. */
  tied: string | null;
  /** The last day to vote on who gets it, or null when there's no vote going on. */
  vote_by: string | null;
}
export interface GuessRow {
  person_id: string;
  picks: string | null;
  /** What they typed, and the minute they marked while it was on. */
  wrote: string | null;
  marked: number | null;
  /** 1 once they know what happened, and 2 once they know who won too. */
  opened: number;
  /** Who they voted for. */
  vote: string | null;
}
export const rowsFor = (ctx: Ctx, titleId: string) => ctx.db.prepare("SELECT * FROM questions WHERE title_id = ? ORDER BY rowid").all(titleId) as unknown as QuestionRow[];
const guessesTo = (ctx: Ctx, id: string) => ctx.db.prepare("SELECT person_id, picks, wrote, marked, opened, vote FROM guesses WHERE question_id = ? ORDER BY rowid").all(id) as unknown as GuessRow[];
const listIn = <T>(json: string) => JSON.parse(json) as T[];
/** What somebody said: which answers, or the words for one that's answered in those. */
interface Given { picks: number[]; wrote: string | null }
const happenedIn = (q: QuestionRow): Given => ({ picks: listIn(q.answer!), wrote: q.wrote });
/** What everyone who's in the group now guessed, beside what happened. */
function guessed(ctx: Ctx, q: QuestionRow, happened: Given): Guessed {
  const all = guessesTo(ctx, q.id), made = everyone(ctx).flatMap((p) => all.find((x) => x.person_id === p.id && x.picks) ?? []);
  if (q.kind === "own") {
    const { choices, ...rest } = spelled(made.map((g) => [g.person_id, g.wrote!]), happened.wrote!);
    return { kind: q.kind, one: true, choices: choices.length, ...rest };
  }
  return { kind: q.kind, choices: listIn(q.choices).length, one: !!q.one, happened: happened.picks, guesses: made.map((g) => [g.person_id, listIn<number>(g.picks!)]) };
}
/** Who tied, of the people still here, who votes on that, and what those votes are. */
function voteOn(ctx: Ctx, q: QuestionRow) {
  const people = everyone(ctx).map((p) => p.id), tied = listIn<string>(q.tied!).filter((id) => people.includes(id)), voters = votersOn(people, tied);
  const cast = guessesTo(ctx, q.id).filter((g) => g.vote !== null && voters.includes(g.person_id));
  return { tied, voters, voted: cast.map((g) => g.person_id), votes: cast.flatMap((g) => (tied.includes(g.vote!) ? [g.vote!] : [])) };
}
/** Who won the prize, or with no prize, who was right. Null until somebody has said what happened, and while everyone is voting on it. */
export function wonOn(ctx: Ctx, q: QuestionRow): string[] | null {
  if (q.answer === null || q.vote_by !== null) return null;
  if (q.prize) return wonIt(ctx, q.id);
  if (q.tied === null) return rightIn(guessed(ctx, q, happenedIn(q)));
  const { tied, votes } = voteOn(ctx, q);
  return votedFor(tied, votes);
}
/** What there is to pick from, in words. */
const choicesOn = (ctx: Ctx, q: Pick<QuestionRow, "kind" | "choices">) => {
  const all = listIn<string>(q.choices);
  if (q.kind !== "us") return all;
  const names = new Map(everyone(ctx).map((p) => [p.id, p.name]));
  return all.map((id) => names.get(id) ?? "Someone who left");
};
/** A page from before there were kinds can only pick from a list, so it gets every number as one. */
const numbersOn = (q: QuestionRow, said: number[]) => Array.from({ length: Math.max(q.kind === "many" ? MOST_COUNT : (q.minutes ?? 90), ...said) + 1 }, (_, n) => answerText(q.kind, [], n));

/** Without Start together, nobody says when a night's episodes begin. So this long after it was set for, they have. */
const GRACE = 3_600_000;
const isOver = (t: TitleRow) => t.status === "done" || t.status === "quit";
/** The furthest episode, or night of a game, that the group has started. All of it once it's over. */
export function begunTo(ctx: Ctx, t: TitleRow): number {
  if (isOver(t)) return Infinity;
  const now = ctx.now.getTime();
  const plays = ctx.db.prepare("SELECT night_id, episode, position, starts_at FROM plays WHERE title_id = ?").all(t.id) as { night_id: string; episode: number | null; position: number; starts_at: number | null }[];
  const played = plays.map((p) => (p.episode ?? 1) - (p.position > 0 || (p.starts_at !== null && p.starts_at <= now) ? 0 : 1));
  const late = nightsIn(ctx.db, ctx.group.id, "set").filter((n) => (n.instead_id ?? n.title_id) === t.id && instantOf(n.on_date, n.at_time, ctx.group.tz).getTime() + GRACE <= now && !plays.some((p) => p.night_id === n.id));
  return Math.max(t.watched, ...played, ...late.map((n) => t.watched + (t.kind === "show" ? perNightOn(t, n) : 1)));
}
const onOf = (t: TitleRow, n: number): On => ({ title: t, episode: t.kind === "show" ? n : null });
/** How far I've got myself, which can be further than the group when I've watched ahead or nobody has said yet. */
export function reached(ctx: Ctx, t: TitleRow): number {
  const mine = ctx.db.prepare("SELECT episode, position, starts_at, alone, seen FROM places WHERE title_id = ? AND person_id = ?").all(t.id, ctx.me!.id) as { episode: number; position: number; starts_at: number | null; alone: number; seen: number }[];
  return Math.max(t.watched, ...mine.filter((p) => p.seen || begun({ position: p.position, startsAt: p.starts_at, alone: !!p.alone, seen: false }, ctx.now.getTime())).map((p) => p.episode || 1));
}
/**
 * The first episode up to `to` that I haven't seen, as far as the app knows: others had it on with Start together, and I wasn't there or haven't
 * finished it. Null when there's nothing to say so, because plenty of groups never tell it.
 */
function behindOn(ctx: Ctx, t: TitleRow, to: number): number | null {
  if (t.kind === "game") return null;
  for (let n = 1; n <= (t.kind === "show" ? to : Math.min(to, 1)); n++) {
    const on = onOf(t, n), places = placesIn(ctx.db, on);
    if (places.size && !doneWith(ctx, on, places)) return n;
  }
  return null;
}

/**
 * While something is on for me, that somebody has said when a thing in it happens tells me that it has, or that it's about to. So to me nobody has,
 * until my own TV gets to the end, or I've asked to know.
 */
const keptQuiet = (ctx: Ctx, t: TitleRow, q: QuestionRow, mine: GuessRow | undefined): boolean => {
  if (q.kind !== "when" || q.answer === null || mine?.opened) return false;
  const on = onOf(t, q.locks), places = placesIn(ctx.db, on), place = places.get(ctx.me!.id);
  return !!place && begun(place, ctx.now.getTime()) && !doneWith(ctx, on, places);
};

/** Whether I've seen everything up to an episode, as far as the app knows. */
export const hasSeen = (ctx: Ctx, t: TitleRow, n: number) => (t.status === "done" || reached(ctx, t) >= n) && behindOn(ctx, t, n) === null;
/**
 * Whether I've seen one episode of a show, as far as the app knows, whatever I've seen of the others. When some of them had it on with Start
 * together, it's whether I was there or have watched it since. Otherwise it's whether the group is past it.
 */
export function hasSeenOne(ctx: Ctx, t: TitleRow, n: number): boolean {
  const on = onOf(t, n), places = placesIn(ctx.db, on);
  return places.size ? doneWith(ctx, on, places) : t.status === "done" || n <= t.watched;
}
/** Whether what it asks, or suggests (wanted.ts), could give something away to me. Someone can ask partway through an episode, and then it waits until the others have finished it. */
export const waits = (ctx: Ctx, t: TitleRow, q: Pick<QuestionRow, "by_id" | "asked_after">) => q.by_id !== ctx.me!.id && behindOn(ctx, t, q.asked_after) !== null;

/** Everything there is to ask about: what's on, and what a coming night is for instead. */
const askable = (ctx: Ctx, t: TitleRow | undefined): t is TitleRow => !!t && (t.status === "now" || (t.status === "aside" && !t.on_break) || booked(ctx.db, ctx.group.id).has(t.id));
const allTitles = (ctx: Ctx) => (ctx.db.prepare("SELECT DISTINCT t.id FROM titles t JOIN questions q ON q.title_id = t.id WHERE t.group_id = ? ORDER BY t.rowid").all(ctx.group.id) as { id: string }[]).map((x) => getTitle(ctx.db, ctx.group.id, x.id)!);

/** One question, for whoever is asking to do something with it. One they shouldn't know about yet isn't there. */
function find(ctx: Ctx, id: string): { q: QuestionRow; t: TitleRow; guesses: GuessRow[] } {
  const q = ctx.db.prepare("SELECT * FROM questions WHERE id = ?").get(id) as unknown as QuestionRow | undefined;
  const t = q && getTitle(ctx.db, ctx.group.id, q.title_id);
  if (!q || !t || waits(ctx, t, q)) throw new HttpError(404, "That question isn't here anymore.");
  return { q, t, guesses: guessesTo(ctx, id) };
}
/** Reads somebody's guess, or with `happened`, what did, and refuses one there can't be. */
function givenIn(q: QuestionRow, b: Record<string, unknown>, happened: boolean): Given {
  if (q.kind === "own") return { picks: [], wrote: words(b.wrote, happened ? "what happened" : "your guess", MOST_ASK) };
  const picks = givenFrom(b.picks, { kind: q.kind, choices: listIn(q.choices).length, one: !!q.one }, happened);
  if (!picks) throw new HttpError(400, howTo(q.kind, !!q.one, happened));
  return { picks, wrote: null };
}

/** A list somebody typed, checked. */
export function typedList(value: unknown, each: string, least: number, most: number, ask: string): string[] {
  const all = (Array.isArray(value) ? value : []).map((c) => words(c, each, MOST_CHOICE));
  if (all.length < least || all.length > most) throw new HttpError(400, `Type from ${least} to ${most} ${ask}.`);
  const same = twice(all);
  if (same) throw new HttpError(400, `"${same}" is there twice. Take one out.`);
  return all;
}
export const NAMES = "names of people on the show", THINGS = "things that could happen";
/** What there is to pick from for each kind. `typed` is only read by the ones that have something typed for them. */
export const choicesOf = (ctx: Ctx, kind: AnswerKind, typed: string[]) => (kind === "yesno" ? ["Yes", "No"] : kind === "us" ? everyone(ctx).map((p) => p.id) : isNames(kind) || kind === "list" ? typed : []);
export const minutesIn = (value: unknown) => count(value, 1, MOST_MINUTES);
const PRIZE_TAKEN = "Someone already asked the prize question. Ask yours with no prize.";

/** Asks everyone something, to answer before `locks`. Only what's for the prize sends a message, so the small ones never do. */
export function ask(ctx: Ctx, titleId: string, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const t = getTitle(ctx.db, ctx.group.id, titleId);
    if (!askable(ctx, t)) throw new HttpError(409, "You can only ask about something while it's on.");
    const text = words(b.words, "a question", MOST_ASK);
    const kind = b.kind === undefined ? null : b.kind;
    // Who leaves only means something for the ones that ask themselves, which take names off their list. And only something watched has a minute.
    if (kind !== null && (!isKind(kind) || kind === "leaves" || (kind === "when" && t.kind !== "show" && t.kind !== "movie"))) throw new HttpError(400, "Pick another kind of question.");
    const typed = kind === null ? typedList(b.choices, "each answer", FEWEST_CHOICES, MOST_CHOICES, "answers to pick from")
      : isNames(kind) ? typedList(b.choices, "each name", FEWEST_CHOICES, MOST_PEOPLE, "names to pick from")
      : kind === "list" ? typedList(b.choices, "each one", FEWEST_LISTED, MOST_CHOICES, THINGS) : [];
    const after = reached(ctx, t), first = Math.max(after, begunTo(ctx, t)) + 1, last = lastLock(t);
    if (last !== null && first > last) throw new HttpError(409, t.kind === "show" ? "The last episode has started, so there's nothing left to guess." : "It has started, so there's nothing left to guess.");
    const locks = count(b.locks, first, last ?? 999);
    if (locks === null) throw new HttpError(400, first > 1 ? `Pick another time for guesses to lock. ${startedText(t.kind, first - 1)}` : "Pick when guesses lock.");
    const prize = b.prize === true;
    // Only a show has seasons, and the question for its prize is about the whole one.
    const season = t.kind === "show" && (prize || b.season === true);
    // So many minutes into what, when it's about all of them?
    if (kind === "when" && season) throw new HttpError(400, "Pick another kind of question. That one is only for one episode.");
    const waiting = rowsFor(ctx, t.id).filter((q) => q.answer === null && !q.weekly);
    if (waiting.length >= MOST_OPEN) throw new HttpError(409, `${MOST_OPEN} questions are still waiting to hear what happened. Say what happened in one of them first.`);
    if (prize && ctx.db.prepare("SELECT 1 FROM questions WHERE title_id = ? AND prize = 1").get(t.id)) throw new HttpError(409, PRIZE_TAKEN);
    const id = newId();
    ctx.db
      .prepare("INSERT INTO questions (id, title_id, by_id, words, kind, choices, one, minutes, asked_after, locks, prize, season, asked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, t.id, ctx.me!.id, text, kind, JSON.stringify(kind === null ? typed : choicesOf(ctx, kind, typed)), takesOne({ kind, one: b.one === true }, false) ? 1 : 0, kind === "when" ? minutesIn(b.minutes) : null, after, locks, prize ? 1 : 0, season ? 1 : 0, ctx.now.toISOString());
    // What it asks isn't in the message, because somebody could be behind.
    if (prize) {
      tell(ctx, others(ctx), {
        about: `question:${id}`,
        titleId: t.id,
        subject: `The closest guess about ${t.name} wins a prize`,
        body: `${ctx.me!.name} asked everyone a question about ${fullName(t)}. Make your guess ${locksText(t.kind, locks)}.`,
        button: "Make your guess",
        path: "/",
      });
    }
  });
}
/** Only while nobody has said what happened, because after that somebody could have won something. By whoever asked, or anyone when they've left. */
export function removeQuestion(ctx: Ctx, id: string) {
  const { q } = find(ctx, id);
  if (q.weekly) throw new HttpError(409, "This one asks itself before every episode. Change the episode questions to stop it.");
  if (q.by_id && q.by_id !== ctx.me!.id) throw new HttpError(403, "Only whoever asked can remove a question.");
  if (q.answer !== null) throw new HttpError(409, "This one has its answer, so it stays.");
  ctx.db.prepare("DELETE FROM questions WHERE id = ?").run(id);
}

/** My guess, in place of the one I had. Nobody else sees it until they're all locked. */
export function guess(ctx: Ctx, id: string, b: Record<string, unknown>) {
  const { q, t } = find(ctx, id);
  if (begunTo(ctx, t) >= q.locks) throw new HttpError(409, `${isOver(t) ? "It's over" : startedText(t.kind, q.locks).slice(0, -1)}, so guesses are locked.`);
  // Mine too, when I'm ahead of everyone.
  if (reached(ctx, t) >= q.locks) throw new HttpError(409, "You've started that one already, so your guess is locked.");
  const { picks, wrote } = givenIn(q, b, false);
  ctx.db.prepare("INSERT INTO guesses (question_id, person_id, picks, wrote) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET picks = excluded.picks, wrote = excluded.wrote").run(id, ctx.me!.id, JSON.stringify(picks), wrote);
}
/**
 * It's happening on my TV right now, or with `off`, that wasn't it. It only fills in the minute for whoever says what happened later, and nobody else
 * hears of it until they've seen that far: that it has happened gives it away to somebody whose TV isn't there yet.
 */
export function mark(ctx: Ctx, id: string, b: Record<string, unknown>) {
  const { q, t } = find(ctx, id), me = ctx.me!.id;
  if (q.kind !== "when") throw new HttpError(409, "That question isn't about when something happens.");
  if (q.answer !== null && !keptQuiet(ctx, t, q, guessesTo(ctx, id).find((g) => g.person_id === me))) throw new HttpError(409, "Somebody has already said when it happened.");
  const place = placesIn(ctx.db, onOf(t, q.locks)).get(me), now = ctx.now.getTime();
  if (b.off !== true && (!place || !begun(place, now))) throw new HttpError(409, "It isn't on for you right now.");
  const minute = b.off === true ? null : Math.min(MOST_MINUTES, Math.floor(tvAt(place!, now) / 60_000));
  ctx.db.prepare("INSERT INTO guesses (question_id, person_id, marked) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET marked = excluded.marked").run(id, me, minute);
}
/** What the app would say happened: who threw or said the most, or when somebody marked. Null when it can't know, as with a whole season, and for whoever hasn't seen it. */
function countedOn(ctx: Ctx, t: TitleRow, q: QuestionRow, guesses: GuessRow[]): number[] | null {
  if (q.answer !== null || q.season || (q.kind !== "when" && q.kind !== "us") || !hasSeenOne(ctx, t, q.locks)) return null;
  if (q.kind === "when") {
    const own = guesses.find((g) => g.person_id === ctx.me!.id)?.marked ?? null, all = guesses.flatMap((g) => g.marked ?? []);
    return own !== null ? [own] : all.length ? [Math.min(...all)] : null;
  }
  const top = q.words === MOST_THROWN ? topThrower : q.words === MOST_SAID ? topTalker : null, ids = listIn<string>(q.choices);
  const most = top?.(linesIn(ctx, onOf(t, q.locks)).filter((l) => ids.includes(l.by)));
  return most ? most.who.map((id) => ids.indexOf(id)).sort((a, b) => a - b) : null;
}
/** Somebody has joined, so they can be who it was. They go at the end, which leaves everyone's guess on who it was on. */
export const nameNew = (db: Ctx["db"], groupId: string, personId: string) =>
  db.prepare("UPDATE questions SET choices = json_insert(choices, '$[#]', ?) WHERE kind = 'us' AND answer IS NULL AND title_id IN (SELECT id FROM titles WHERE group_id = ?)").run(personId, groupId);

/** Says what happened, or changes it when that turned out to be wrong. Anyone can, and whoever says it has seen it. */
export function answer(ctx: Ctx, id: string, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const { q, t } = find(ctx, id);
    if (q.answer === null && begunTo(ctx, t) < q.locks) throw new HttpError(409, `Guesses are still open. They close when ${startsText(t.kind, q.locks)}.`);
    const happened = givenIn(q, b, true), same = q.answer !== null && isRight(happened.picks, listIn(q.answer)) && happened.wrote === q.wrote;
    ctx.db.prepare("UPDATE questions SET answer = ?, wrote = ?, answered_after = ? WHERE id = ?").run(JSON.stringify(happened.picks), happened.wrote, Math.max(reached(ctx, t), q.locks), id);
    // Somebody else may have just said the same, and there can be votes by now.
    if ((q.prize || q.kind === "own") && !same) decide(ctx, q, t, guessed(ctx, q, happened));
    open(ctx, id);
    if (!q.prize) return;
    tell(ctx, others(ctx), {
      about: `answer:${id}`,
      titleId: t.id,
      subject: `See if you won the prize for ${t.name}`,
      body: `Somebody said what happened in ${fullName(t)}. It's not in this message, in case you haven't seen it yet.`,
      button: "See how you did",
      path: "/",
    });
  });
}
/** I know what happened now, and who won, unless that's still being voted on. */
const open = (ctx: Ctx, id: string) =>
  ctx.db.prepare("INSERT INTO guesses (question_id, person_id, opened) SELECT id, ?, CASE WHEN vote_by IS NULL THEN 2 ELSE 1 END FROM questions WHERE id = ? ON CONFLICT DO UPDATE SET opened = MAX(opened, excluded.opened)").run(ctx.me!.id, id);

/** What somebody guessed, in words. */
const guessText = (ctx: Ctx, q: QuestionRow) => (person: string) => {
  const g = guessesTo(ctx, q.id).find((x) => x.person_id === person)!;
  return g.wrote !== null ? [g.wrote] : pickedText(q.kind, choicesOn(ctx, q), listIn(g.picks!), false);
};
/**
 * Gives the prize to whoever was closest, or has everyone vote on it when some of them tied. What's guessed in people's own words is voted on with no
 * prize too, because nothing else can say who was closest (the owner's choice, 29 December 2026, as it is for a tie).
 */
function decide(ctx: Ctx, q: QuestionRow, t: TitleRow, of: Guessed) {
  const { db } = ctx, close = closest(of), sure = allRight(of).length > 0;
  // More than one who got all of it right all win it. And with only the two of them in the group, there's nobody to decide between them.
  const voting = !sure && votersOn(everyone(ctx).map((p) => p.id), close).length > 0;
  // A prize is given out here. Without one, whoever tied is all there is to say who won, when nobody can vote as well.
  const tied = voting || (!sure && !q.prize && close.length > 0);
  db.prepare("UPDATE questions SET tied = ?, vote_by = ? WHERE id = ?").run(tied ? JSON.stringify(close) : null, voting ? addDays(ctx.today, VOTE_DAYS) : null, q.id);
  // When what happened has been corrected, whoever knew who had won doesn't anymore.
  db.prepare("UPDATE guesses SET vote = NULL, opened = CASE WHEN ? THEN MIN(opened, 1) ELSE opened END WHERE question_id = ?").run(voting ? 1 : 0, q.id);
  if (q.prize) giveOut(ctx, q, t, voting ? [] : close, guessText(ctx, q));
}
/**
 * Ends every vote that's over: everyone has voted, or the last day to has gone by. Whoever has asked what happened is told that it's over, and
 * nobody else, because it would say that nobody got all of it right. With no prize, nobody gets a message.
 */
export function settlePrizes(ctx: Ctx) {
  for (const q of ctx.db.prepare("SELECT q.* FROM questions q JOIN titles t ON t.id = q.title_id WHERE t.group_id = ? AND q.vote_by IS NOT NULL").all(ctx.group.id) as unknown as QuestionRow[]) {
    // Somebody can have left since.
    const { tied, voters, votes } = voteOn(ctx, q);
    if (votes.length < voters.length && ctx.today <= q.vote_by!) continue;
    ctx.db.prepare("UPDATE questions SET vote_by = NULL WHERE id = ?").run(q.id);
    if (!q.prize) continue;
    const t = getTitle(ctx.db, ctx.group.id, q.title_id)!, guesses = guessesTo(ctx, q.id);
    giveOut(ctx, q, t, votedFor(tied, votes), guessText(ctx, q));
    tell(ctx, others(ctx).filter((p) => guesses.some((g) => g.person_id === p.id && g.opened)), {
      about: `won:${q.id}`,
      titleId: t.id,
      subject: `See who won the prize for ${t.name}`,
      body: `The vote on who gets the prize for ${fullName(t)} is over.`,
      button: "See who won",
      path: "/",
    });
  }
}
/** The votes nobody is left to end, once the last day to vote has gone by. */
export function sweepVotes(db: Ctx["db"], now: Date) {
  for (const { id } of db.prepare("SELECT DISTINCT t.group_id AS id FROM questions q JOIN titles t ON t.id = q.title_id WHERE q.vote_by IS NOT NULL").all() as { id: string }[]) tx(db, () => settlePrizes(contextFor(db, id, null, now)));
}
/** My vote for who gets the prize, in place of the one I had. */
export function voteFor(ctx: Ctx, id: string, person: unknown) {
  tx(ctx.db, () => {
    const { q, guesses } = find(ctx, id), me = ctx.me!.id;
    if (!guesses.find((g) => g.person_id === me)?.opened) throw new HttpError(409, "Find out what happened first, then vote.");
    if (q.vote_by === null) throw new HttpError(409, "The voting is over.");
    const { tied, voters } = voteOn(ctx, q);
    if (!voters.includes(me)) throw new HttpError(403, "You're in the tie, so the others decide.");
    if (person === me) throw new HttpError(400, "You can't vote for yourself. Pick someone else.");
    if (typeof person !== "string" || !tied.includes(person)) throw new HttpError(400, "Pick one of the people who tied.");
    ctx.db.prepare("UPDATE guesses SET vote = ? WHERE question_id = ? AND person_id = ?").run(person, id, me);
    settlePrizes(ctx);
    // Whoever has the last vote finds out right away.
    if ((ctx.db.prepare("SELECT vote_by FROM questions WHERE id = ?").get(id) as { vote_by: string | null }).vote_by === null) open(ctx, id);
  });
}
/** I want to know what happened, or who the votes gave the prize to. After that, whoever won something is seen with it on. */
export function look(ctx: Ctx, id: string) {
  const { q } = find(ctx, id);
  if (q.answer === null) throw new HttpError(409, "Nobody has said what happened yet.");
  open(ctx, id);
}
/** I've seen everything up to an episode, so nothing about it has to wait. */
export function caughtUp(ctx: Ctx, titleId: string, to: unknown) {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t || t.kind === "game") throw new HttpError(404, "That isn't here anymore.");
  const last = count(to, 1, t.kind === "show" ? (t.episodes ?? 999) : 1);
  if (last === null) throw new HttpError(404, "That episode isn't in this season.");
  tx(ctx.db, () => {
    for (let n = 1; n <= last; n++) {
      const on = onOf(t, n), places = placesIn(ctx.db, on);
      if (places.size && !doneWith(ctx, on, places)) savePlace(ctx.db, on, ctx.me!.id, { position: places.get(ctx.me!.id)?.position ?? 0, startsAt: null, alone: places.get(ctx.me!.id)?.alone ?? true, seen: true });
    }
  });
}

/** Every question I can see, oldest first, and where there's one that waits until I've caught up. */
export function questionsFor(ctx: Ctx): { questions: Question[]; later: { title: string; episode: number | null }[] } {
  const me = ctx.me!.id;
  const people = new Set(everyone(ctx).map((p) => p.id));
  const questions: Question[] = [], later: { title: string; episode: number | null }[] = [];
  for (const t of allTitles(ctx)) {
    const to = begunTo(ctx, t), mineTo = reached(ctx, t);
    let held: number | null = null;
    const rows = rowsFor(ctx, t.id), weekly = weeklyFor(ctx, rows);
    for (const row of rows) {
      if (waits(ctx, t, row)) {
        held = Math.max(held ?? 0, row.asked_after);
        continue;
      }
      // There's nothing it could show to type in.
      if (ctx.before && row.kind === "own") continue;
      const guesses = guessesTo(ctx, row.id).filter((g) => people.has(g.person_id)), mine = guesses.find((g) => g.person_id === me);
      const q = keptQuiet(ctx, t, row, mine) ? { ...row, answer: null } : row;
      const locked = to >= q.locks, opened = q.answer !== null && !!mine?.opened;
      const behind = behindOn(ctx, t, q.answer === null ? q.locks - 1 : q.answered_after!);
      const made = guesses.filter((g) => g.picks !== null);
      const tie = opened && q.tied !== null ? voteOn(ctx, q) : null;
      const said = Object.fromEntries(made.map((g) => [g.person_id, listIn<number>(g.picks!)])), shown = opened || (locked && !behindOn(ctx, t, q.locks - 1));
      const answer = opened ? listIn<number>(q.answer!) : null, counted = locked ? countedOn(ctx, t, q, guesses) : null;
      questions.push({
        id: q.id,
        title: t.id,
        by: q.by_id,
        words: q.words,
        ...(q.kind ? { kind: q.kind } : {}),
        ...(q.minutes !== null ? { minutes: q.minutes } : {}),
        ...(q.kind === "us" ? { who: listIn<string>(q.choices) } : {}),
        ...(q.kind === "own" ? { wrote: { mine: mine?.wrote ?? null, all: shown ? Object.fromEntries(made.map((g) => [g.person_id, g.wrote!])) : null, happened: opened ? q.wrote : null } } : {}),
        ...(typeof mine?.marked === "number" ? { marked: mine.marked } : {}),
        ...(counted ? { counted } : {}),
        choices: ctx.before && isNumber(q.kind) ? numbersOn(q, [...(answer ?? []), ...(shown ? Object.values(said).flat() : [])]) : choicesOn(ctx, q),
        one: !!q.one,
        locks: q.locks,
        prize: !!q.prize,
        season: !!q.season,
        locked: locked ? "all" : mineTo >= q.locks ? "me" : null,
        mine: mine?.picks ? listIn<number>(mine.picks) : null,
        guessed: made.map((g) => g.person_id),
        guesses: shown ? said : null,
        behind: opened ? null : behind,
        answered: q.answer !== null,
        answer,
        // Only when there was something to vote on. When there was nobody to do it, whoever tied has simply won.
        tied: tie?.voters.length ? tie.tied : null,
        vote: tie && q.vote_by !== null ? { voters: tie.voters, voted: tie.voted, mine: mine!.vote, by: q.vote_by } : null,
        won: !opened || mine!.opened < 2 ? null : wonOn(ctx, q),
        ...(q.weekly ? { weekly: weekly(q) } : {}),
      });
    }
    if (held !== null) later.push({ title: t.id, episode: t.kind === "show" ? held : null });
  }
  return { questions, later };
}
