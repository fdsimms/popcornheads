import { isRight } from "./questions.ts";
import { listText } from "./rules.ts";

// Showing who was right about a question (web/src/reveal.tsx), one moment at a time. Everyone who guessed starts on the stage, and each answer takes
// off whoever got it wrong, until only the winners are left. On a set with doors nobody is seen at all until those open: there's a flashback of everyone
// first, and then what happened. This is what happens in it, in what order and for how long. What it looks like is up to the show it's about
// (web/src/scenes.ts).

/** "None of these", beside the places in a question's `choices`. */
export const NONE = -1;
export interface Moment {
  /** Everyone's on; a flashback of one person; an answer going by; one that's up, waiting to be told; what happened with it; what there is to win; the doors opening; and who won. */
  is: "start" | "past" | "spin" | "ask" | "told" | "prize" | "doors" | "end";
  /** Who a flashback is of. */
  who?: string;
  /** Which answer is up, or null. */
  answer: number | null;
  /** Whether it happened, once that's told. */
  yes?: boolean;
  /** Everyone who has been wrong so far. With doors, nobody can tell until they open, so there's nobody in it before that. */
  out: string[];
  /** It's the one that decides it. */
  close?: boolean;
  /** In seconds. The last one stays. */
  lasts: number;
}

const between = (low: number, v: number, high: number) => Math.min(high, Math.max(low, v));

/**
 * Which order to go through the answers in, so that whoever gets one wrong is taken off as late as can be: the last answer is one that somebody had
 * wrong and nothing else, then the one before it, and so on back to the start. Otherwise everybody could be off at the first one, with nothing left to see.
 */
export function orderOf(choices: number, happened: number[], guesses: number[][]): number[] {
  const wrong = guesses.map((g) => new Set(Array.from({ length: choices }, (_, n) => n).filter((n) => g.includes(n) !== happened.includes(n))));
  const left = Array.from({ length: choices }, (_, n) => n), order: number[] = [];
  while (left.length) {
    // Who'd be taken off by it, if everything that comes after it is what's already placed, and then how many had it wrong at all.
    const worth = (n: number) => wrong.filter((w) => w.has(n) && [...w].every((x) => x === n || order.includes(x))).length * 100 + wrong.filter((w) => w.has(n)).length;
    const next = left.reduce((best, n) => (worth(n) > worth(best) ? n : best));
    order.unshift(next);
    left.splice(left.indexOf(next), 1);
  }
  return order;
}

interface All { choices: number; one: boolean; happened: number[]; guesses: [id: string, picks: number[]][] }
const wrongIn = ({ guesses, happened }: All) => guesses.filter(([, g]) => !isRight(g, happened)).map(([id]) => id);

/** How many answers go by before it stops at the right one. */
const SPINS = 17;
/** With only one that can be right, every answer goes by, slower and slower. None of them is only one of those when it matters. */
function wheelOf({ choices, happened, guesses }: All): Moment[] {
  const wheel = Array.from({ length: choices }, (_, n) => n), stop = happened[0] ?? NONE;
  if (stop === NONE || guesses.some(([, g]) => !g.length)) wheel.push(NONE);
  const end = wheel.indexOf(stop), at = (i: number) => wheel[(((end - SPINS + i) % wheel.length) + wheel.length) % wheel.length];
  return [
    ...Array.from({ length: SPINS }, (_, i): Moment => ({ is: "spin", answer: at(i), out: [], lasts: 0.11 + 0.44 * (i / (SPINS - 1)) ** 2.6 })),
    { is: "ask", answer: stop, out: [], close: true, lasts: 1.1 },
    { is: "told", answer: stop, yes: true, out: [], lasts: 0.9 },
  ];
}

/**
 * All of it, from everyone's guesses. `guesses` is in the order everybody stands in, which is the same on every phone, so people beside each other see
 * the same thing. `prize` is whether there's something to win, and `doors` whether the winners are behind some.
 */
export function revealOf({ prize, doors, ...of }: All & { prize: boolean; doors: boolean }): Moment[] {
  const middle = doors ? behindDoors(of) : [...offOneByOne(of), ...(prize && wrongIn(of).length < of.guesses.length ? [{ is: "prize", answer: null, out: wrongIn(of), lasts: 1.9 } as const] : [])];
  return [{ is: "start", answer: null, out: [], lasts: 2.2 }, ...middle, { is: "end", answer: null, out: wrongIn(of), lasts: 0 }];
}

function offOneByOne(of: All): Moment[] {
  const { choices, one, happened, guesses } = of, all: Moment[] = one ? wheelOf(of) : [];
  let out: string[] = [];
  if (one) {
    // One at a time. Each can light up the whole screen, which more than three times a second isn't safe for everyone.
    const wrong = wrongIn(of);
    for (const id of wrong) all.push({ is: "told", answer: happened[0] ?? NONE, yes: true, out: (out = [...out, id]), lasts: between(0.36, 3 / wrong.length, 0.6) });
    all[all.length - 1].lasts += 0.9;
    return all;
  }
  const order = orderOf(choices, happened, guesses.map(([, g]) => g)), asks = between(0.28, 5.5 / choices, 1), tells = between(0.26, 4.5 / choices, 0.9);
  order.forEach((n, i) => {
    // With nobody left there's nothing to wait for, but what happened is still worth seeing.
    const over = guesses.length > 0 && out.length === guesses.length, last = i === order.length - 1 && !over;
    all.push({ is: "ask", answer: n, out, lasts: over ? Math.min(asks, 0.3) : last ? 2 : asks, ...(last ? { close: true } : {}) });
    const yes = happened.includes(n);
    out = [...out, ...guesses.filter(([id, g]) => !out.includes(id) && g.includes(n) !== yes).map(([id]) => id)];
    all.push({ is: "told", answer: n, yes, out, lasts: over ? Math.min(tells, 0.6) : i === order.length - 1 ? 1.7 : tells });
  });
  return all;
}

/** Everyone, one flashback each, then what happened, and then the doors open. Whether anybody is behind them isn't given away before that. */
function behindDoors(of: All): Moment[] {
  const { choices, one, happened, guesses } = of, order = orderOf(choices, happened, guesses.map(([, g]) => g));
  return [
    ...guesses.map(([who]): Moment => ({ is: "past", who, answer: null, out: [], lasts: between(1.1, 8.8 / guesses.length, 2.3) })),
    ...(one ? wheelOf(of) : order.map((n): Moment => ({ is: "told", answer: n, yes: happened.includes(n), out: [], lasts: between(0.3, 5 / choices, 1) }))),
    // Long enough for the last answer too.
    { is: "prize", answer: null, out: [], close: true, lasts: 2.2 },
    { is: "doors", answer: null, out: wrongIn(of), lasts: 3 },
  ];
}

/** Which of `n` flashbacks the person who's `k`th gets: another one for each of them, and others for another question. The same on every phone. */
export const pastOf = (question: string, k: number, n: number) => ([...question].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) + k) % n;

/** The big words at the end. `others` is everybody else who was right, and `all` is that everyone there is was. */
export function wonText({ me, others, all, prize }: { me: boolean; others: string[]; all: boolean; prize: boolean }): string {
  const n = others.length + (me ? 1 : 0);
  if (!n) return prize ? "Nobody won" : "Nobody was right";
  const names = me ? ["You", ...others] : others;
  const who = all && n > 1 ? "Everyone" : n > 3 ? (me ? `You and ${n - 1} others` : `${n} people`) : listText(names);
  return `${who} ${prize ? "won" : who !== "Everyone" && (me || n > 1) ? "were right" : "was right"}!`;
}
