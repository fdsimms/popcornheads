import { KNOCK } from "./hat.ts";
import { APART, CLICKS, CLIMB, HOPS, MEETS, SHELLS, TEMPO, TURNS, type Trick, WHEN } from "./tricks.ts";
import type { Reaction } from "./talk.ts";
import type { ItemId } from "./weekly.ts";

// What a phone does under a finger, in the iPhone app (phone/). The app plays one tap at a time, whichever kind it's sent (web/src/buzz.ts), so all
// of this can change without a new build of it. Only what somebody does themselves buzzes, and what happens to their own box on Now. What others say or
// throw during a show doesn't, because then it's like a message coming in.

/** The kinds there are, the weakest first, by Apple's names for them. */
export const TAPS = ["soft", "light", "medium", "rigid", "heavy"] as const;
export type Tap = (typeof TAPS)[number];
/** A few of them, each so many seconds after it begins. */
export type Feel = readonly (readonly [at: number, tap: Tap])[];

export const isStronger = (a: Tap, b: Tap) => TAPS.indexOf(a) > TAPS.indexOf(b);
/** Closer together than this, in milliseconds, two can't be told apart, so only a stronger one is still felt. */
export const GAP = 45;

/** Popcorn that hits your own box, by how fast it was going, in pixels a second. Fast enough to knock a hat off is a hard throw. */
export const hitTap = (speed: number): Tap => (speed > KNOCK ? "rigid" : "light");
/** A hat comes off: your own, or one you threw popcorn at. */
export const THUMP: Tap = "heavy";
/** What a finger has held opens under it. */
export const HELD: Tap = "medium";

/** The last three seconds of a countdown, and the moment to press play. */
export const TICK: Feel = [[0, "medium"]], PLAY: Feel = [[0, "heavy"], [0.1, "heavy"]];
/** What to feel as a countdown goes from one second to the next. Null is no countdown. One that jumps was stopped, or the phone was asleep. */
export function countFeel(was: number | null, left: number | null): Feel | null {
  if (was === null || left === null || was - left !== 1 || left < 0 || left > 3) return null;
  return left > 0 ? TICK : PLAY;
}

/** So many of the same, this far apart. */
const run = (from: number, many: number, apart: number, tap: Tap): Feel => Array.from({ length: many }, (_, i) => [from + i * apart, tap] as const);
/**
 * What tapping what a box is holding feels like, in seconds since the tap. It goes by the clock in toss.ts, which plays it. The three things that
 * don't always come of a tap are there instead: a balloon's bang, landing after a jump, and the big heart's beats.
 */
export const TRICK_FEELS: Record<Trick, Feel> = {
  flare: [[WHEN.flare, "heavy"], [WHEN.flare + 0.07, "light"]],
  // Each one going up, and then bursting.
  fireworks: [...run(WHEN.fireworks, SHELLS, APART, "medium"), ...run(WHEN.fireworks + CLIMB, SHELLS, APART, "heavy")],
  remote: [[0, "rigid"]],
  clap: [[WHEN.clap, "rigid"]],
  torch: [[0.12, "soft"], [0.21, "light"], [WHEN.torch, "medium"]],
  wave: [[WHEN.wave, "light"], [WHEN.wave + HOPS, "medium"]],
  sword: [[MEETS, "rigid"]],
  umbrella: [[WHEN.umbrella, "medium"]],
  toucan: run(WHEN.toucan, 3, 0.09, "light"),
  balloon: [[WHEN.balloon, "soft"]],
  raise: [[0, "soft"]],
  cash: run(WHEN.cash, 5, 0.08, "light"),
  crab: run(WHEN.crab, 4, 0.06, "soft"),
  // It's shaken, and then it goes off.
  soda: [...run(0.02, 6, 0.08, "light"), [WHEN.soda, "heavy"], ...run(WHEN.soda + 0.08, 9, 0.08, "soft")],
  handful: [[WHEN.handful, "medium"]],
  pizza: [[WHEN.pizza, "rigid"], [WHEN.pizza + 0.09, "light"]],
  fling: [[WHEN.fling, "medium"]],
  jump: [[WHEN.jump, "rigid"]],
  // Glass on glass, and it rings.
  clink: [[WHEN.clink, "rigid"], [WHEN.clink + 0.06, "light"], [WHEN.clink + 0.14, "soft"]],
  // The string is pulled, a notch at a time, and let go.
  gull: [...run(0.86, 4, 0.12, "soft"), [WHEN.gull, "rigid"]],
  // Shaken, the cork, and then it goes on for as long as it sprays.
  spray: [...run(0.02, 6, 0.08, "light"), [WHEN.spray, "heavy"], ...run(WHEN.spray + 0.12, 14, 0.12, "soft")],
  scent: [[WHEN.scent, "light"], [WHEN.scent + 0.08, "soft"]],
  selfie: CLICKS.map((at) => [at, "rigid"] as const),
  // It leaves the pan, and it's back.
  flip: [[WHEN.flip, "medium"], [WHEN.flip + TURNS, "light"]],
  sing: run(WHEN.sing, 5, TEMPO, "soft"),
  macaron: [[WHEN.macaron, "soft"], [WHEN.macaron + 0.32, "light"]],
  bop: [[WHEN.bop, "heavy"], [WHEN.bop + 0.09, "light"]],
  spell: [[WHEN.spell, "light"], ...run(WHEN.spell + 0.15, 3, 0.1, "soft")],
  toast: [[WHEN.toast, "rigid"], [WHEN.toast + 0.12, "soft"]],
  unlock: [[WHEN.unlock, "rigid"]],
  tear: [[WHEN.tear, "light"], [WHEN.tear + 0.07, "light"]],
  croissant: [[WHEN.croissant, "light"], [WHEN.croissant + 0.06, "soft"], [WHEN.croissant + 0.12, "soft"]],
};
/** Your own reaction, in seconds since it landed on what was said: that, and then what it does of its own (web/src/landing.ts). */
export const REACTION_FEELS: Record<Reaction, Feel> = {
  heart: [[0, "rigid"], [0.17, "medium"], [0.51, "soft"]],
  // It springs up, and comes down again.
  up: [[0, "rigid"], [0.34, "light"]],
  down: [[0, "heavy"], [0.17, "soft"]],
  haha: [[0, "rigid"], ...run(0.15, 5, 0.075, "light")],
  wow: [[0, "heavy"], [0.09, "medium"], ...run(0.17, 4, 0.085, "light")],
  what: [[0, "rigid"], [0.17, "light"], [0.34, "light"]],
};
/** One beat of the big heart that comes out of the goblets. */
export const BEAT: Feel = [[0, "medium"], [0.12, "soft"]];
/** What tapping the item that gets passed around feels like, with how each moves (web/src/passing.ts). */
export const ITEM_FEELS: Record<ItemId, Feel> = {
  outlast: [[0.08, "rigid"], [0.3, "rigid"]],
  scroll: [[0.08, "light"], [0.24, "soft"]],
  "love-is-blind": [[0.15, "light"], [0.3, "light"], [0.45, "soft"]],
  "magnolia-motel": [[0.22, "light"], [0.44, "light"], [0.66, "soft"], [0.88, "soft"]],
  mystery: run(0.08, 5, 0.09, "light"),
};
