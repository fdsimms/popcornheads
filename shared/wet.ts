import type { IdOf, Outfit } from "./outfit.ts";
import type { Mood } from "./boxes.ts";

// What the rain in the scenery (`pourAt`, stir.ts) does to everyone who's out in it: how each of them takes it, when they shake it off, and what's left of a
// fire. All of it goes by the clock in toss.ts, so it's the same on every phone and a remote stops it. How a face looks is web/src/wet.ts. The fire going out
// was the owner's idea, and what else the rain does is the owner's choice, 27 December 2026: all five of the ideas in a mock (faces, limp popcorn, umbrellas
// that open by themselves, crabs and frogs that love it, and shaking it off like a wet dog).

type Who = { outfit: Outfit; mood: Mood };
/** `dry` is somebody with an umbrella or a leaf over them, `waits` hasn't said, and `lid` can't make it, so they have a lid on. */
export type Takes = "catches" | "enjoys" | "glares" | "shivers" | "dry" | "waits" | "lid";
const EYES: Partial<Record<IdOf<"eyes">, Takes>> = { angry: "glares", suspicious: "glares", doubtful: "glares", "eye-roll": "glares", "side-eye": "glares", teary: "shivers", crying: "shivers", worried: "shivers", scared: "shivers" };
const MOUTHS: Partial<Record<IdOf<"mouth">, Takes>> = { serious: "glares", gritted: "glares", frown: "glares", pout: "glares", wobbly: "shivers", wailing: "shivers", gasp: "shivers", ooh: "enjoys", gum: "enjoys", kiss: "enjoys", laughing: "enjoys" };
/** How somebody takes the rain goes with the face they picked: their eyes say it first, then their mouth. */
export const takesRain = ({ outfit, mood }: Who): Takes =>
  mood === "out" ? "lid" : outfit.hand === "coconut" || outfit.hat === "banana-leaf" ? "dry" : mood === "wait" ? "waits" : (EYES[outfit.eyes] ?? MOUTHS[outfit.mouth] ?? "catches");

/** When they start to shake it off, how long each takes, and how long the whole row has for all but the first of them, in seconds. */
export const SHEDS = 6.45, SHAKE = 0.78, ROW = 2.2;
/** How much later each of that many people shakes than the one before. */
export const shakeGap = (howMany: number) => Math.min(0.42, ROW / Math.max(1, howMany - 1));
/** How far somebody leans `s` seconds into shaking, in radians. */
export const shakeOf = (s: number) => (s <= 0 || s >= SHAKE ? 0 : 0.24 * Math.sin(s * Math.PI * 2 * 5.6) * Math.sin((Math.PI * s) / SHAKE) ** 0.7);
/** When everything is as it was again, for that many people. */
export const driedBy = (howMany: number) => SHEDS + shakeGap(howMany) * Math.max(0, howMany - 1) + SHAKE + 1.7;

/** Popcorn that's wet through sags toward the rim: where a piece that was at `y` is, when it's that limp (0 to 1). It's never so far that a full box looks like less. */
export const RIM = 62;
export const sag = (y: number, limp: number) => (y >= RIM ? y : RIM - (RIM - y) * (1 - 0.27 * limp));

/** How much of a fire there is while it goes out or catches, for `left` of it from 0 to 1, with a sputter that goes by the clock. */
export const flameOf = (left: number, clock: number) => (left <= 0 ? 0 : left >= 1 ? 1 : left * (1 + 0.28 * Math.sin(clock * 34) * (1 - left)));
/** How hard it has to rain to put a fire out, how long that takes, how long it's out once the rain is over, and how long it takes to catch. */
export const DOUSES = 0.35, GOES = 0.7, OUT_FOR = 2.2, CATCHES = 0.8;
