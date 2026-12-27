import { isRight } from "./questions.ts";
import { listText } from "./rules.ts";

// Showing who was right about a question (web/src/reveal.tsx), one moment at a time. Everyone who guessed starts on the stage, and each answer takes
// off whoever got it wrong, until only the winners are left. This is what happens in it, in what order and for how long. What it looks like is up to
// the show it's about (web/src/scenes.ts).

/** "None of these", beside the places in a question's `choices`. */
export const NONE = -1;
export interface Moment {
  /** Everyone's on; an answer going by; one that's up, waiting to be told; what happened with it; what there is to win; and who won. */
  is: "start" | "spin" | "ask" | "told" | "prize" | "end";
  /** Which answer is up, or null. */
  answer: number | null;
  /** Whether it happened, once that's told. */
  yes?: boolean;
  /** Everyone who has been wrong so far. */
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

/** How many answers go by before it stops at the right one. */
const SPINS = 17;
/**
 * All of it, from everyone's guesses. `guesses` is in the order everybody stands in, which is the same on every phone, so people beside each other see
 * the same thing. `prize` is whether there's something to win.
 */
export function revealOf({ choices, one, happened, guesses, prize }: { choices: number; one: boolean; happened: number[]; guesses: [id: string, picks: number[]][]; prize: boolean }): Moment[] {
  const all: Moment[] = [{ is: "start", answer: null, out: [], lasts: 2.2 }];
  let out: string[] = [];
  if (one) {
    // Every answer goes by, slower and slower. None of them is only one of those when it matters.
    const wheel = Array.from({ length: choices }, (_, n) => n), stop = happened[0] ?? NONE;
    if (stop === NONE || guesses.some(([, g]) => !g.length)) wheel.push(NONE);
    const end = wheel.indexOf(stop), at = (i: number) => wheel[(((end - SPINS + i) % wheel.length) + wheel.length) % wheel.length];
    for (let i = 0; i < SPINS; i++) all.push({ is: "spin", answer: at(i), out, lasts: 0.11 + 0.44 * (i / (SPINS - 1)) ** 2.6 });
    all.push({ is: "ask", answer: stop, out, close: true, lasts: 1.1 }, { is: "told", answer: stop, yes: true, out, lasts: 0.9 });
    // One at a time. Each can light up the whole screen, which more than three times a second isn't safe for everyone.
    const wrong = guesses.filter(([, g]) => !isRight(g, happened)).map(([id]) => id);
    for (const id of wrong) all.push({ is: "told", answer: stop, yes: true, out: (out = [...out, id]), lasts: between(0.36, 3 / wrong.length, 0.6) });
    all[all.length - 1].lasts += 0.9;
  } else {
    const order = orderOf(choices, happened, guesses.map(([, g]) => g)), asks = between(0.28, 5.5 / choices, 1), tells = between(0.26, 4.5 / choices, 0.9);
    order.forEach((n, i) => {
      // With nobody left there's nothing to wait for, but what happened is still worth seeing.
      const over = guesses.length > 0 && out.length === guesses.length, last = i === order.length - 1 && !over;
      all.push({ is: "ask", answer: n, out, lasts: over ? Math.min(asks, 0.3) : last ? 2 : asks, ...(last ? { close: true } : {}) });
      const yes = happened.includes(n);
      out = [...out, ...guesses.filter(([id, g]) => !out.includes(id) && g.includes(n) !== yes).map(([id]) => id)];
      all.push({ is: "told", answer: n, yes, out, lasts: over ? Math.min(tells, 0.6) : i === order.length - 1 ? 1.7 : tells });
    });
  }
  if (prize && out.length < guesses.length) all.push({ is: "prize", answer: null, out, lasts: 1.9 });
  all.push({ is: "end", answer: null, out, lasts: 0 });
  return all;
}

/** The big words at the end. `others` is everybody else who was right, and `all` is that everyone there is was. */
export function wonText({ me, others, all, prize }: { me: boolean; others: string[]; all: boolean; prize: boolean }): string {
  const n = others.length + (me ? 1 : 0);
  if (!n) return prize ? "Nobody won" : "Nobody was right";
  const names = me ? ["You", ...others] : others;
  const who = all && n > 1 ? "Everyone" : n > 3 ? (me ? `You and ${n - 1} others` : `${n} people`) : listText(names);
  return `${who} ${prize ? "won" : who !== "Everyone" && (me || n > 1) ? "were right" : "was right"}!`;
}
