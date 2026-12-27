import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { count, words } from "./actions.ts";
import { type Ctx, everyone, others, tell } from "./context.ts";
import { type On, placesIn, savePlace } from "./places.ts";
import { giveOut } from "./prizes.ts";
import { weeklyFor } from "./weekly.ts";
import { type TitleRow, booked, getTitle, nightsIn, perNightOn } from "./rows.ts";
import { begun, doneWith } from "./talk.ts";
import { instantOf } from "./time.ts";
import { FEWEST_CHOICES, MOST_ASK, MOST_CHOICE, MOST_CHOICES, MOST_OPEN, lastLock, locksText, picksFrom, startedText, twice } from "../../shared/questions.ts";
import { fullName } from "../../shared/rules.ts";
import type { Question } from "../../shared/types.ts";

// Questions about what's on (shared/questions.ts), for everyone in the group and never a guest. Three things about one can give something away, and
// `questionsFor` is the only place that answers with any of them: what it asks, which waits until you've seen as far as whoever asked it had;
// what everyone else guessed, which waits until guesses are locked and you've seen what they could have; and what happened, which waits until you
// ask to be told, because the app can't be sure how far you are.

export interface QuestionRow {
  id: string;
  title_id: string;
  by_id: string | null;
  words: string;
  /** A JSON list. */
  choices: string;
  one: number;
  /** How far whoever asked it had got. */
  asked_after: number;
  /** Guesses lock before this episode, or this night of a game. 1 for a movie. */
  locks: number;
  prize: number;
  /** Which of them happened, as a JSON list, or null until somebody says. */
  answer: string | null;
  answered_after: number | null;
  /** Which weekly question it is (weekly.ts), or null for one somebody asked. */
  weekly: string | null;
  yesno: number; leaves: number;
}
export interface GuessRow {
  person_id: string;
  picks: string | null;
  opened: number;
}
export const rowsFor = (ctx: Ctx, titleId: string) => ctx.db.prepare("SELECT * FROM questions WHERE title_id = ? ORDER BY rowid").all(titleId) as unknown as QuestionRow[];
const guessesTo = (ctx: Ctx, id: string) => ctx.db.prepare("SELECT person_id, picks, opened FROM guesses WHERE question_id = ? ORDER BY rowid").all(id) as unknown as GuessRow[];
const listIn = <T>(json: string) => JSON.parse(json) as T[];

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

/** Whether what it asks, or suggests (wanted.ts), could give something away to me. Someone can ask partway through an episode, and then it waits until the others have finished it. */
export const waits = (ctx: Ctx, t: TitleRow, q: Pick<QuestionRow, "by_id" | "asked_after">) => q.by_id !== ctx.me!.id && behindOn(ctx, t, q.asked_after) !== null;

/** Everything there is to ask about: what's on, and what a coming night is for instead. */
const askable = (ctx: Ctx, t: TitleRow | undefined): t is TitleRow => !!t && (t.status === "now" || booked(ctx.db, ctx.group.id).has(t.id));
const allTitles = (ctx: Ctx) => (ctx.db.prepare("SELECT DISTINCT t.id FROM titles t JOIN questions q ON q.title_id = t.id WHERE t.group_id = ? ORDER BY t.rowid").all(ctx.group.id) as { id: string }[]).map((x) => getTitle(ctx.db, ctx.group.id, x.id)!);

/** One question, for whoever is asking to do something with it. One they shouldn't know about yet isn't there. */
function find(ctx: Ctx, id: string): { q: QuestionRow; t: TitleRow; choices: string[]; guesses: GuessRow[] } {
  const q = ctx.db.prepare("SELECT * FROM questions WHERE id = ?").get(id) as unknown as QuestionRow | undefined;
  const t = q && getTitle(ctx.db, ctx.group.id, q.title_id);
  if (!q || !t || waits(ctx, t, q)) throw new HttpError(404, "That question isn't here anymore.");
  return { q, t, choices: listIn<string>(q.choices), guesses: guessesTo(ctx, id) };
}
const PRIZE_TAKEN = "There's already a question for this one's prize. Ask yours without it.";

/** Asks everyone something, to answer before `locks`. Only what's for the prize sends a message, so the small ones never do. */
export function ask(ctx: Ctx, titleId: string, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const t = getTitle(ctx.db, ctx.group.id, titleId);
    if (!askable(ctx, t)) throw new HttpError(409, "You can only ask about something while it's on.");
    const text = words(b.words, "a question", MOST_ASK);
    const choices = (Array.isArray(b.choices) ? b.choices : []).map((c) => words(c, "each answer", MOST_CHOICE));
    if (choices.length < FEWEST_CHOICES || choices.length > MOST_CHOICES) throw new HttpError(400, `Type from ${FEWEST_CHOICES} to ${MOST_CHOICES} answers to pick from.`);
    const same = twice(choices);
    if (same) throw new HttpError(400, `"${same}" is there twice. Take one out.`);
    const after = reached(ctx, t), first = Math.max(after, begunTo(ctx, t)) + 1, last = lastLock(t);
    if (last !== null && first > last) throw new HttpError(409, t.kind === "show" ? "The last episode has started, so there's nothing left to guess." : "It has started, so there's nothing left to guess.");
    const locks = count(b.locks, first, last ?? 999);
    if (locks === null) throw new HttpError(400, first > 1 ? `Pick another time for guesses to lock. ${startedText(t.kind, first - 1)}` : "Pick when guesses lock.");
    const prize = b.prize === true;
    const waiting = rowsFor(ctx, t.id).filter((q) => q.answer === null && !q.weekly);
    if (waiting.length >= MOST_OPEN) throw new HttpError(409, `${MOST_OPEN} questions are still waiting to hear what happened. Say what happened in one of them first.`);
    if (prize && ctx.db.prepare("SELECT 1 FROM questions WHERE title_id = ? AND prize = 1").get(t.id)) throw new HttpError(409, PRIZE_TAKEN);
    const id = newId();
    ctx.db
      .prepare("INSERT INTO questions (id, title_id, by_id, words, choices, one, asked_after, locks, prize, asked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, t.id, ctx.me!.id, text, JSON.stringify(choices), b.one === true ? 1 : 0, after, locks, prize ? 1 : 0, ctx.now.toISOString());
    // What it asks isn't in the message, because somebody could be behind.
    if (prize) {
      tell(ctx, others(ctx), {
        about: `question:${id}`,
        subject: `Guess right about ${t.name} and win its prize`,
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
  if (q.weekly) throw new HttpError(409, "This one asks itself every week. Change the weekly questions to stop it.");
  if (q.by_id && q.by_id !== ctx.me!.id) throw new HttpError(403, "Only whoever asked can remove a question.");
  if (q.answer !== null) throw new HttpError(409, "This one has its answer, so it stays.");
  ctx.db.prepare("DELETE FROM questions WHERE id = ?").run(id);
}

/** My guess, in place of the one I had. Nobody else sees it until they're all locked. */
export function guess(ctx: Ctx, id: string, value: unknown) {
  const { q, t, choices } = find(ctx, id);
  if (begunTo(ctx, t) >= q.locks) throw new HttpError(409, `${isOver(t) ? "It's over" : startedText(t.kind, q.locks).slice(0, -1)}, so guesses are locked.`);
  // Mine too, when I'm ahead of everyone.
  if (reached(ctx, t) >= q.locks) throw new HttpError(409, "You've started that one already, so your guess is locked.");
  const picks = picksFrom(value, choices.length, !!q.one);
  if (!picks || (q.yesno && !picks.length)) throw new HttpError(400, q.one ? "Pick one answer." : "Pick from the answers.");
  ctx.db.prepare("INSERT INTO guesses (question_id, person_id, picks) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET picks = excluded.picks").run(id, ctx.me!.id, JSON.stringify(picks));
}

/** Says what happened, or changes it when that turned out to be wrong. Anyone can, and whoever says it has seen it. */
export function answer(ctx: Ctx, id: string, value: unknown) {
  tx(ctx.db, () => {
    const { q, t, choices, guesses } = find(ctx, id);
    if (q.answer === null && begunTo(ctx, t) < q.locks) throw new HttpError(409, `Guesses are still open. They lock ${locksText(t.kind, q.locks)}.`);
    const happened = picksFrom(value, choices.length, !!q.one);
    if (!happened || (q.yesno && !happened.length)) throw new HttpError(400, "Pick what happened.");
    ctx.db.prepare("UPDATE questions SET answer = ?, answered_after = ? WHERE id = ?").run(JSON.stringify(happened), Math.max(reached(ctx, t), q.locks), id);
    open(ctx, id);
    if (!q.prize) return;
    giveOut(ctx, { id, words: q.words, choices, happened }, t, guesses.flatMap((g) => (g.picks === null ? [] : [{ personId: g.person_id, picks: listIn<number>(g.picks) }])));
    tell(ctx, others(ctx), {
      about: `answer:${id}`,
      subject: `See if you won the prize for ${t.name}`,
      body: `Somebody said what happened in ${fullName(t)}. It's not in this message, in case you haven't seen it yet.`,
      button: "See how you did",
      path: "/",
    });
  });
}
const open = (ctx: Ctx, id: string) => ctx.db.prepare("INSERT INTO guesses (question_id, person_id, opened) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET opened = 1").run(id, ctx.me!.id);
/** I want to know what happened. After this, whoever won something is seen with it on. */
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
    for (const q of rows) {
      if (waits(ctx, t, q)) {
        held = Math.max(held ?? 0, q.asked_after);
        continue;
      }
      const guesses = guessesTo(ctx, q.id).filter((g) => people.has(g.person_id)), mine = guesses.find((g) => g.person_id === me);
      const locked = to >= q.locks, opened = q.answer !== null && !!mine?.opened;
      const behind = behindOn(ctx, t, q.answer === null ? q.locks - 1 : q.answered_after!);
      const made = guesses.filter((g) => g.picks !== null);
      questions.push({
        id: q.id,
        title: t.id,
        by: q.by_id,
        words: q.words,
        choices: listIn<string>(q.choices),
        one: !!q.one,
        locks: q.locks,
        prize: !!q.prize,
        locked: locked ? "all" : mineTo >= q.locks ? "me" : null,
        mine: mine?.picks ? listIn<number>(mine.picks) : null,
        guessed: made.map((g) => g.person_id),
        guesses: opened || (locked && !behindOn(ctx, t, q.locks - 1)) ? Object.fromEntries(made.map((g) => [g.person_id, listIn<number>(g.picks!)])) : null,
        behind: opened ? null : behind,
        answered: q.answer !== null,
        answer: opened ? listIn<number>(q.answer!) : null,
        ...(q.weekly ? { weekly: weekly(q) } : {}),
      });
    }
    if (held !== null) later.push({ title: t.id, episode: t.kind === "show" ? held : null });
  }
  return { questions, later };
}
