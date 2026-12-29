import type { Kind, Question, Title } from "./types.ts";

// Questions about what's on ("Which couples get married?"): someone asks one with its answers to pick from, everyone guesses, and later somebody
// says what happened. This is what counts as right, and how it's said. Who's told what, and when it locks, is server/src/questions.ts.
//
// One of them for each show can be for its prize (shared/outfit.ts), which goes to whoever was closest, so somebody always gets it. When that's a tie,
// everyone votes on who does (the owner's choice, 27 December 2026, over it going to nobody unless they got all of it right, which is how it was at
// first, and over whoever says what happened also saying who was closest).

export const FEWEST_CHOICES = 2, MOST_CHOICES = 20, MOST_ASK = 100, MOST_CHOICE = 60;
/** How many can be waiting for an answer about one thing, so Now doesn't fill up with them. */
export const MOST_OPEN = 8;

/** The answers someone has typed, one on each line. */
export const linesOf = (text: string) => text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
/** Two of them say the same thing. */
export const twice = (choices: string[]) => choices.find((c, i) => choices.findIndex((x) => x.toLowerCase() === c.toLowerCase()) < i) ?? null;

/** Which answers somebody picked, in order, or null when that isn't something they could have. Picking none is an answer too: nothing has to happen. */
export function picksFrom(value: unknown, choices: number, one: boolean): number[] | null {
  if (!Array.isArray(value) || value.length > (one ? 1 : choices) || new Set(value).size !== value.length) return null;
  return value.every((n) => Number.isInteger(n) && n >= 0 && n < choices) ? [...(value as number[])].sort((a, b) => a - b) : null;
}
/** All of it, exactly: everything that happened, and nothing that didn't. */
export const isRight = (picks: number[], answer: number[]) => picks.length === answer.length && picks.every((n) => answer.includes(n));
/** How many of the answers they got right, whether by picking one that happened or by leaving out one that didn't. */
export const rightOf = (picks: number[], answer: number[], choices: number) => Array.from({ length: choices }, (_, n) => picks.includes(n) === answer.includes(n)).filter(Boolean).length;

/** Everything there is to go by once somebody has said what happened. `guesses` are by person, in the order they're always in. */
export interface Guessed { choices: number; one: boolean; happened: number[]; guesses: [id: string, picks: number[]][] }
/** Everyone who got all of it right. */
export const allRight = ({ happened, guesses }: Guessed) => guesses.filter(([, g]) => isRight(g, happened)).map(([id]) => id);
/**
 * Who a prize is between: everyone who got all of it right, who all win it, or when nobody did, whoever got the most right. With only one to pick,
 * a wrong guess is as wrong as any other, so that's everyone who guessed.
 */
export function closest(of: Guessed): string[] {
  const right = allRight(of);
  if (right.length || of.one) return right.length ? right : of.guesses.map(([id]) => id);
  const score = (g: number[]) => rightOf(g, of.happened, of.choices), most = Math.max(...of.guesses.map(([, g]) => score(g)));
  return of.guesses.filter(([, g]) => score(g) === most).map(([id]) => id);
}
/** Who votes when some people tied. Nobody can vote for themselves, so with only two of them neither has anything to decide, and the others do. */
export const votersOn = (people: string[], tied: string[]) => people.filter((id) => tied.filter((x) => x !== id).length > 1);
/** Who the votes give it to. When that's a tie too, or nobody voted, they all win it. */
export function votedFor(tied: string[], votes: string[]): string[] {
  const count = (id: string) => votes.filter((v) => v === id).length, most = Math.max(...tied.map(count));
  return tied.filter((id) => count(id) === most);
}
/** How many days there are to vote. After that it goes by the votes there are, so nobody can hold it up. */
export const VOTE_DAYS = 3;

/** What something is counted in when a question says when it locks. A movie or something else only has a start. */
const unitOf = (kind: Kind) => (kind === "show" ? "episode" : kind === "game" ? "night" : null);
/** "before episode 10". */
export const locksText = (kind: Kind, locks: number) => (unitOf(kind) ? `before ${unitOf(kind)} ${locks}` : "before it starts");
/** "Episode 10 has started." */
export const startedText = (kind: Kind, locks: number) => (unitOf(kind) ? `${unitOf(kind) === "night" ? "Night" : "Episode"} ${locks} has started.` : "It has started.");
/** The last thing a question can lock before, or null when nobody knows how many there are. */
export const lastLock = (t: Pick<Title, "kind" | "episodes" | "nights">) => (t.kind === "show" ? t.episodes : t.kind === "game" ? null : 1);
/** What was picked, as a list of names. */
export const pickedText = (picks: number[], choices: string[]) => (picks.length ? picks.map((n) => choices[n]) : ["None of these"]);

/** How many days after it's over somebody is still told about a small question. */
const DAYS = 14;
/**
 * What `me` can do about a question now, or null when that's nothing: look at what happened, vote on who gets the prize, see who the votes gave it to,
 * guess, or say what happened. `watched` is how far the group is, and `over` is how many days ago they finished it, or null while it's on.
 */
export function dueOn(q: Question, me: string, watched: number, over: number | null): "look" | "vote" | "won" | "guess" | "answer" | null {
  const old = over !== null && over > DAYS;
  if (q.vote) return q.vote.voters.includes(me) && !q.vote.mine ? "vote" : null;
  // The one that passes the item on is for everyone to look at, like the prize, or they'd never see where it went.
  if (q.answered) return q.answer === null ? (q.prize || q.weekly?.pass || (q.mine !== null && !old) ? "look" : null) : q.won === null ? "won" : null;
  if (!q.locked) return q.mine === null ? "guess" : null;
  // What's about the whole season, or for the prize, is mostly how it all turns out, so nobody is asked before the end. Someone who's behind can't say.
  const known = over !== null || (!q.season && !q.prize && watched >= q.locks);
  return q.locked === "all" && known && !old && q.behind === null && q.guessed.length > 0 ? "answer" : null;
}
