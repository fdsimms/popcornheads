import { type Guessed, rightOf } from "./questions.ts";
import { listText } from "./rules.ts";

// Showing who was right about a question (web/src/reveal.tsx), one moment at a time. Everyone who guessed starts on the stage, and each answer takes
// off whoever can't win anymore, until only the winners are left. When nobody got all of it right that isn't their first wrong answer: they're off once
// they've had more wrong than whoever is closest. On a set with doors nobody is seen at all until those open: there's a flashback of everyone first, and
// then what happened. When some of them tied for a prize it ends on that, or once everyone has voted, on who that gave it to. This is what happens in it,
// in what order and for how long. What it looks like is up to the show it's about (web/src/scenes.ts).

/** "None of these", beside the places in a question's `choices`. */
export const NONE = -1;
export interface Moment {
  /** Everyone's on; a flashback of one person; an answer going by; one that's up, waiting to be told; what happened with it; that some of them tied, and everyone has voted; what there is to win; the doors opening; and who won, or who is tied. */
  is: "start" | "past" | "spin" | "ask" | "told" | "tie" | "prize" | "doors" | "end";
  /** Who a flashback is of. */
  who?: string;
  /** Which answer is up, or null. */
  answer: number | null;
  /** Whether it happened, once that's told. */
  yes?: boolean;
  /** Everyone who can't win anymore. With doors, nobody can tell until they open, so there's nobody in it before that. */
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
 * `spare` is how many wrong answers it takes nobody off for, which is how many the closest of them had.
 */
export function orderOf(choices: number, happened: number[], guesses: number[][], spare = 0): number[] {
  const wrong = guesses.map((g) => new Set(Array.from({ length: choices }, (_, n) => n).filter((n) => g.includes(n) !== happened.includes(n)))).filter((w) => w.size > spare);
  const left = Array.from({ length: choices }, (_, n) => n), order: number[] = [];
  while (left.length) {
    // Who'd be taken off by it, if everything that comes after it is what's already placed, and then how many had it wrong at all.
    const worth = (n: number) => wrong.filter((w) => w.has(n) && [...w].filter((x) => order.includes(x)).length === w.size - 1 - spare).length * 100 + wrong.filter((w) => w.has(n)).length;
    const next = left.reduce((best, n) => (worth(n) > worth(best) ? n : best));
    order.unshift(next);
    left.splice(left.indexOf(next), 1);
  }
  return order;
}

/** `close` is who's left after all the answers: whoever won, or whoever tied. */
interface All extends Guessed { close: string[] }
const allBut = ({ guesses }: All, ids: string[]) => guesses.map(([id]) => id).filter((id) => !ids.includes(id));
/** How many the closest of them had wrong. */
const spareIn = ({ choices, happened, guesses, close }: All) => { const g = guesses.find(([id]) => id === close[0]); return g ? choices - rightOf(g[1], happened, choices) : 0; };
const inOrder = (of: All) => orderOf(of.choices, of.happened, of.guesses.map(([, g]) => g), spareIn(of));

/** How many answers go by before it stops at the right one. */
const SPINS = 17;
/** With only one that can be right, every answer goes by, slower and slower. None of them is only one of those when it matters. */
function wheelOf({ choices, happened, guesses }: Guessed): Moment[] {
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
 * the same thing. `prize` is whether there's something to win, `doors` whether the winners are behind some, `tied` who tied for the prize when anybody
 * did, and `won` who has won, or null while everyone is voting on that.
 */
export function revealOf({ prize, doors, tied, won, ...guessed }: Guessed & { prize: boolean; doors: boolean; tied: string[] | null; won: string[] | null }): Moment[] {
  const of = { ...guessed, close: tied ?? won ?? [] }, out = allBut(of, of.close), winner = !!won?.length;
  const tie: Moment[] = tied && won ? [{ is: "tie", answer: null, out, lasts: 2.4 }] : [];
  const middle = doors ? [...behindDoors(of), ...tie] : [...offOneByOne(of), ...tie, ...(prize && winner ? [{ is: "prize", answer: null, out, lasts: 1.9 } as const] : [])];
  return [{ is: "start", answer: null, out: [], lasts: 2.2 }, ...middle, { is: "end", answer: null, out: won ? allBut(of, won) : out, lasts: 0 }];
}
/** Where to start for somebody who saw all of it before the vote was over: as the doors open on whoever tied, or from being told that they did. */
export const fromTie = (moments: Moment[]) => Math.max(0, moments.findIndex((m) => m.is === "doors" || m.is === "tie"));

function offOneByOne(of: All): Moment[] {
  const { choices, one, happened, guesses } = of, all: Moment[] = one ? wheelOf(of) : [];
  let out: string[] = [];
  if (one) {
    // One at a time. Each can light up the whole screen, which more than three times a second isn't safe for everyone.
    const wrong = allBut(of, of.close);
    for (const id of wrong) all.push({ is: "told", answer: happened[0] ?? NONE, yes: true, out: (out = [...out, id]), lasts: between(0.36, 3 / wrong.length, 0.6) });
    all[all.length - 1].lasts += 0.9;
    return all;
  }
  const order = inOrder(of), spare = spareIn(of), asks = between(0.28, 5.5 / choices, 1), tells = between(0.26, 4.5 / choices, 0.9);
  const wrong = new Map<string, number>();
  order.forEach((n, i) => {
    // With nobody left there's nothing to wait for, but what happened is still worth seeing.
    const over = guesses.length > 0 && out.length === guesses.length, last = i === order.length - 1 && !over;
    all.push({ is: "ask", answer: n, out, lasts: over ? Math.min(asks, 0.3) : last ? 2 : asks, ...(last ? { close: true } : {}) });
    const yes = happened.includes(n);
    for (const [id, g] of guesses) if (g.includes(n) !== yes) wrong.set(id, (wrong.get(id) ?? 0) + 1);
    out = [...out, ...guesses.map(([id]) => id).filter((id) => !out.includes(id) && (wrong.get(id) ?? 0) > spare)];
    all.push({ is: "told", answer: n, yes, out, lasts: over ? Math.min(tells, 0.6) : i === order.length - 1 ? 1.7 : tells });
  });
  return all;
}

/** Everyone, one flashback each, then what happened, and then the doors open. Whether anybody is behind them isn't given away before that. */
function behindDoors(of: All): Moment[] {
  const { choices, one, happened, guesses } = of;
  return [
    ...guesses.map(([who]): Moment => ({ is: "past", who, answer: null, out: [], lasts: between(1.1, 8.8 / guesses.length, 2.3) })),
    ...(one ? wheelOf(of) : orderOf(choices, happened, guesses.map(([, g]) => g)).map((n): Moment => ({ is: "told", answer: n, yes: happened.includes(n), out: [], lasts: between(0.3, 5 / choices, 1) }))),
    // Long enough for the last answer too.
    { is: "prize", answer: null, out: [], close: true, lasts: 2.2 },
    { is: "doors", answer: null, out: allBut(of, of.close), lasts: 3 },
  ];
}

/** Which of `n` flashbacks the person who's `k`th gets: another one for each of them, and others for another question. The same on every phone. */
export const pastOf = (question: string, k: number, n: number) => ([...question].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) + k) % n;

/** The big words at the end, unless everyone is still voting. `others` is everybody else who was right, and `all` is that everyone there is was. */
export function wonText({ me, others, all, prize }: { me: boolean; others: string[]; all: boolean; prize: boolean }): string {
  const n = others.length + (me ? 1 : 0);
  if (!n) return prize ? "Nobody won" : "Nobody was right";
  const names = me ? ["You", ...others] : others;
  const who = all && n > 1 ? "Everyone" : n > 3 ? (me ? `You and ${n - 1} others` : `${n} people`) : listText(names);
  return `${who} ${prize ? "won" : who !== "Everyone" && (me || n > 1) ? "were right" : "was right"}!`;
}
