import type { Kind, Question, Title } from "./types.ts";

// Questions about what's on ("Which couples get married?"): someone asks one with its answers to pick from, everyone guesses, and later somebody
// says what happened. This is what counts as right, and how it's said. Who's told what, and when it locks, is server/src/questions.ts.
//
// One of them for each show can be for its prize (shared/outfit.ts), which goes to whoever was closest, so somebody always gets it. When that's a tie,
// everyone votes on who does (the owner's choice, 27 December 2026, over it going to nobody unless they got all of it right, which is how it was at
// first, and over whoever says what happened also saying who was closest).

export const FEWEST_CHOICES = 2, MOST_CHOICES = 20, MOST_ASK = 100, MOST_CHOICE = 60;
/**
 * What kind of answer a question takes. It's picked before anything else, because it decides what people tap and who's right (the owner's choice,
 * 29 December 2026, over one question that could only be answered with names). Null is for answers somebody typed. What each is called is shared/kinds.ts.
 */
export type AnswerKind = "leaves" | "person" | "two" | "yesno" | "many" | "when" | "list" | "own" | "us";
/** Answered with names somebody typed. */
export const isNames = (kind: AnswerKind | null) => kind === "leaves" || kind === "person" || kind === "two";
/** Answered with a number, which is what's in `picks` instead of a place in `choices`. */
export const isNumber = (kind: AnswerKind | null): kind is "many" | "when" => kind === "many" || kind === "when";
/** The most there can be of something, and the furthest into something it can happen, in minutes. */
export const MOST_COUNT = 99, MOST_MINUTES = 300;
/** Of a list of things that could happen: how many everyone picks, and how few there can be to pick those from. */
export const LIST_PICKS = 3, FEWEST_LISTED = 4;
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
export interface Takes { kind: AnswerKind | null; choices: number; one: boolean }
/** Whether only one can be picked. A guess names one person, and more than one can turn out to be right. */
export const takesOne = ({ kind, one }: Pick<Takes, "kind" | "one">, happened: boolean) => (kind === null ? one : kind === "yesno" || (!happened && kind !== "two" && kind !== "list"));
/** Somebody's guess, or with `happened`, what did, or null when it isn't one there can be. What's typed (`own`) is only words, so it has nothing here. */
export function givenFrom(value: unknown, takes: Takes, happened: boolean): number[] | null {
  const { kind, choices } = takes;
  if (isNumber(kind)) {
    if (!Array.isArray(value) || value.length > 1) return null;
    if (!value.length) return kind === "when" ? [] : null;
    return Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= (kind === "many" ? MOST_COUNT : MOST_MINUTES) ? [value[0]] : null;
  }
  const picks = picksFrom(value, choices, takesOne(takes, happened)), n = picks?.length ?? 0;
  if (kind === "yesno") return n === 1 ? picks : null;
  if (kind === "two") return !n || (happened ? n > 1 : n === 2) ? picks : null;
  if (kind === "list") return happened || n === LIST_PICKS ? picks : null;
  return picks;
}
/** All of it, exactly: everything that happened, and nothing that didn't. */
export const isRight = (picks: number[], answer: number[]) => picks.length === answer.length && picks.every((n) => answer.includes(n));
/** How many of the answers they got right, whether by picking one that happened or by leaving out one that didn't. */
export const rightOf = (picks: number[], answer: number[], choices: number) => Array.from({ length: choices }, (_, n) => picks.includes(n) === answer.includes(n)).filter(Boolean).length;

/** Everything there is to go by once somebody has said what happened. `guesses` are by person, in the order they're always in. */
export interface Guessed extends Takes { happened: number[]; guesses: [id: string, picks: number[]][] }
/** How far off a guess is: 0 is all of it right, and Infinity is when there's nothing right about it. */
export function offBy({ kind, choices, one, happened }: Omit<Guessed, "guesses">, picks: number[]): number {
  const hits = picks.filter((n) => happened.includes(n)).length;
  if (isRight(picks, happened)) return 0;
  if (isNumber(kind)) return picks.length && happened.length ? Math.abs(picks[0] - happened[0]) : Infinity;
  // Naming either of two people who leave is right (the owner's choice, 29 December 2026, over having to name both).
  if (kind === "leaves" || kind === "person" || kind === "us") return hits ? 0 : Infinity;
  if (kind === "two" || kind === "list") return hits ? picks.length - hits : Infinity;
  return kind === null && !one ? choices - rightOf(picks, happened, choices) : Infinity;
}
const offs = (of: Guessed) => of.guesses.map(([id, g]): [string, number] => [id, offBy(of, g)]);
/** Everyone who got all of it right. */
export const allRight = (of: Guessed) => offs(of).filter(([, off]) => !off).map(([id]) => id);
/**
 * Who a prize is between: everyone who got all of it right, who all win it, or when nobody did, whoever was closest. When nobody was close at all,
 * as when there's only one to pick, a wrong guess is as wrong as any other, so that's everyone who guessed.
 */
export function closest(of: Guessed): string[] {
  const all = offs(of), least = Math.min(...all.map(([, off]) => off));
  return all.filter(([, off]) => off === least).map(([id]) => id);
}
/** The kinds where being close is enough when nobody has all of it right. */
export const isNear = (kind: AnswerKind | null) => isNumber(kind) || kind === "two" || kind === "list";
/** Who was right, when there's no prize that has to go to somebody. Who was closest in their own words is for a vote to say. */
export function rightIn(of: Guessed): string[] {
  const close = isNear(of.kind) ? closest(of) : allRight(of);
  return offs(of).filter(([id, off]) => off < Infinity && close.includes(id)).map(([id]) => id);
}

/** What somebody has put in for an answer: what they picked, or the number, or for one in their own words, the text. Null is nothing. */
export type Put = number[] | string | null;
type Answered = Pick<Question, "kind" | "choices" | "one" | "mine" | "wrote" | "answer" | "counted">;
/** What there already is: my guess, or with `happened`, what somebody has said did, or what the app would say. */
export const putFor = (q: Answered, happened: boolean): Put => (q.kind === "own" ? (happened ? q.wrote!.happened : q.wrote!.mine) : happened ? (q.answer ?? q.counted ?? null) : q.mine);
/** What to send for it, or null while it isn't an answer. */
export function sendOf(q: Answered, put: Put, happened: boolean): { picks: number[] } | { wrote: string } | null {
  if (q.kind === "own") return typeof put === "string" && put.trim() ? { wrote: put.replace(/\s+/g, " ").trim() } : null;
  const picks = givenFrom(put, { kind: q.kind ?? null, choices: q.choices.length, one: q.one }, happened);
  return picks && { picks };
}
/** Whether it says what's already saved. */
export const isSaved = (q: Answered, put: Put, happened: boolean) => {
  const now = sendOf(q, put, happened), was = q.kind === "own" ? putFor(q, happened) : happened ? q.answer : q.mine;
  return now !== null && was !== null && ("wrote" in now ? now.wrote === was : isRight(now.picks, was as number[]));
};
/** How many more to pick before it's an answer, for a kind that takes a few. Before anything is picked, what's asked says it. */
export function stillToPick(kind: AnswerKind | null, put: Put, happened: boolean): number {
  const n = Array.isArray(put) ? put.length : 0, needs = kind === "two" ? 2 : kind === "list" && !happened ? LIST_PICKS : 0;
  return n ? Math.max(0, needs - n) : 0;
}
/** How a question went for me, once I know who won it: whether that was me. */
export const didWin = (q: Question, me: string) => (q.won && q.mine ? q.won.includes(me) : null);

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() || text.trim();
/** What people typed, and what happened, as places in one list, so it's gone through like any other answers. Two that are the same but for how they're written are one. */
export function spelled(typed: [id: string, text: string][], happened: string | null): { choices: string[]; guesses: [string, number[]][]; happened: number[] } {
  const choices: string[] = [];
  const at = (text: string) => { const n = choices.findIndex((c) => plain(c) === plain(text)); return n < 0 ? choices.push(text) - 1 : n; };
  const guesses = typed.map(([id, text]): [string, number[]] => [id, [at(text)]]);
  return { guesses, happened: happened === null ? [] : [at(happened)], choices };
}
/** Everything there is to go by for one whose answer I've seen, and its answers in words. */
export function toldOf(q: Question): { of: Guessed; choices: string[] } {
  if (q.kind === "own") {
    const { choices, ...rest } = spelled(Object.entries(q.wrote!.all ?? {}), q.wrote!.happened);
    return { of: { kind: q.kind, one: true, choices: choices.length, ...rest }, choices };
  }
  // A weekly one is right or wrong. How many names somebody left out says nothing.
  return { of: { kind: q.kind ?? null, one: q.one || !!q.weekly, choices: q.choices.length, happened: q.answer ?? [], guesses: Object.entries(q.guesses ?? {}) }, choices: q.choices };
}
/** How one guess did: "3 of 5", or to whoever made it, "You got 3 of 5 right". What's in people's own words is for a vote to say. */
export function scoreText(of: Guessed, picks: number[], me: boolean): string {
  const { kind, one, choices, happened } = of, off = offBy(of, picks);
  if (kind === null ? !one : (kind === "two" || kind === "list") && picks.length > 0) {
    const all = kind === null ? choices : picks.length, got = kind === null ? rightOf(picks, happened, all) : picks.filter((n) => happened.includes(n)).length;
    return !me ? `${got} of ${all}` : got < all ? `You got ${got} of ${all} right` : `You got ${all === 2 ? "both" : `all ${all}`} right`;
  }
  if (off && off < Infinity) {
    const by = kind === "when" ? `${off} ${off === 1 ? "minute" : "minutes"} off` : `${off} off`;
    return me ? `You were ${by}` : by;
  }
  return me ? `You were ${off ? "wrong" : "right"}` : off ? "Wrong" : "Right";
}
/** That nobody had all of it right, for why it went to whoever was closest. */
export const nobodyText = ({ kind, one, choices }: Takes) =>
  kind === "own" ? "Nobody had it word for word" : kind === "two" ? "Nobody got both right" : kind === "list" ? `Nobody got all ${LIST_PICKS} right` : kind === null && !one ? `Nobody got all ${choices} right` : "Nobody guessed right";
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
const unitOf = (kind: Kind) => (kind === "show" ? "episode" : kind === "game" ? "session" : null);
/** "before episode 10". */
export const locksText = (kind: Kind, locks: number) => (unitOf(kind) ? `before ${unitOf(kind)} ${locks}` : "before it starts");
/** "episode 10 starts": when guesses close, or what to guess before. */
export const startsText = (kind: Kind, locks: number) => `${unitOf(kind) ? `${unitOf(kind)} ${locks}` : kind === "movie" ? "the movie" : "it"} starts`;
export const closesText = (kind: Kind, locks: number) => `Guesses close when ${startsText(kind, locks)}`;
/** What a question says once it's locked, until the answer is known. One about when something happens isn't said to be unanswered: to whoever has it on right now it never says that somebody has (`keptQuiet`, server/src/questions.ts). */
export const lockedText = (q: Pick<Question, "kind">) => (q.kind === "when" ? "Guesses are locked" : "Nobody has said what happened");
/** "Episode 10 has started." */
export const startedText = (kind: Kind, locks: number) => (unitOf(kind) ? `${unitOf(kind) === "session" ? "Session" : "Episode"} ${locks} has started.` : "It has started.");
/** The last thing a question can lock before, or null when nobody knows how many there are. */
export const lastLock = (t: Pick<Title, "kind" | "episodes" | "nights">) => (t.kind === "show" ? t.episodes : t.kind === "game" ? null : 1);

export const minutesText = (n: number) => (n === 1 ? "1 minute in" : `${n} minutes in`);
/** What picking nothing says, or null for a kind that has to have something. */
export const noneText = (kind: AnswerKind | null, happened: boolean) => (kind === null ? "None of these" : isNames(kind) || kind === "us" ? "Nobody" : kind === "when" ? happened ? "Never happened" : "Never happens" : null);
/** One answer, in words. */
export const answerText = (kind: AnswerKind | null, choices: string[], n: number) => (kind === "many" ? String(n) : kind === "when" ? minutesText(n) : choices[n]);
/** What was picked, as a list of names. */
export const pickedText = (kind: AnswerKind | null, choices: string[], picks: number[], happened: boolean) => (picks.length ? picks.map((n) => answerText(kind, choices, n)) : [noneText(kind, happened) ?? "Nothing"]);

/** How many days after it's over somebody is still told about a small question. */
const DAYS = 14;
/**
 * What `me` can do about a question now, or null when that's nothing: look at what happened, vote on who gets the prize or was the closest, see who the
 * votes gave it to, guess, or say what happened. `watched` is how far the group is, and `over` is how many days ago they finished it, or null while it's on.
 */
export function dueOn(q: Question, me: string, watched: number, over: number | null): "look" | "vote" | "won" | "guess" | "answer" | null {
  const old = over !== null && over > DAYS;
  if (q.vote) return q.vote.voters.includes(me) && !q.vote.mine ? "vote" : null;
  // The one that passes the item on is for everyone to look at, like the prize, or they'd never see where it went. So is one that everyone votes on.
  if (q.answered) return q.answer === null ? (q.prize || q.weekly?.pass || ((q.mine !== null || q.kind === "own") && !old) ? "look" : null) : q.won === null ? "won" : null;
  if (!q.locked) return q.mine === null ? "guess" : null;
  // What's about the whole season, or for the prize, is mostly how it all turns out, so nobody is asked before the end. Someone who's behind can't say.
  const known = over !== null || (!q.season && !q.prize && watched >= q.locks);
  return q.locked === "all" && known && !old && q.behind === null && q.guessed.length > 0 ? "answer" : null;
}
