import { type Placed, type Scene, sizeAt } from "./scenery.ts";
import { seeded } from "./seeded.ts";

// Somebody has a nap in the lean-to now and then, until they're tapped, and one of them goes under it when it rains (the owner's idea, 27 December 2026).
// Who naps goes by what's on, who's in the group and what time it is, so everyone sees the same person asleep, and nothing is sent or saved. If it went by
// who has the app open, it would show who does. Here is who it is, and where they are when. What's on the page is moved by web/src/lodger.ts.

/** What somebody is there for. */
export type Why = "nap" | "rain";

// ===== Who has a nap, and when =====

/** There's a nap in some stretches of this many seconds and not in others, this often. */
export const STRETCH = 360, OFTEN = 0.5;
/** How long into its stretch one begins at most, and how long it is, in seconds. All of it is in the one stretch. */
const LATEST = 120, SHORTEST = 180, LONGEST = 240;
/** `n` is the stretch it's in, which is what waking somebody goes by. The rest is seconds since 1970. */
export interface Nap { n: number; who: string; from: number; to: number }
/** Whoever is asleep `now`, in seconds since 1970, or null. `on` is what's on. Nobody sleeps where nobody else could see it. */
export function napAt(on: string, people: readonly string[], now: number): Nap | null {
  if (people.length < 2) return null;
  const n = Math.floor(now / STRETCH), random = seeded([...on].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), n));
  if (random() >= OFTEN) return null;
  const from = n * STRETCH + random() * LATEST, to = from + SHORTEST + random() * (LONGEST - SHORTEST);
  // Phones don't have to list everyone in the same order.
  return now >= from && now < to ? { n, who: [...people].sort()[Math.floor(random() * people.length)], from, to } : null;
}

// ===== Who gets out of the rain =====

/** One of whoever would get wet, or anyone when nobody would. Whoever is `away` isn't in the camp. */
export function runsIn(people: readonly { id: string; dry: boolean; away: boolean }[], random: () => number): string | undefined {
  const here = people.filter((p) => !p.away), wet = here.filter((p) => !p.dry), some = wet.length ? wet : here;
  return some[Math.floor(random() * some.length)]?.id;
}

// ===== Where they are =====

/** The middle of somebody's feet on the page, and how many pixels one unit of their drawing is. */
export interface Feet { x: number; y: number; k: number }
/** Where the lean-to is on the page, or null when there's none. */
export function hutIn({ x, y, k, things }: Scene): Feet | null {
  const p: Placed | undefined = things.find((t) => t.id === "lean-to");
  return p ? { x: x + p.x * k, y: y + p.y * k, k: k * sizeAt(p.y) } : null;
}
/** How big somebody is in there, for the size the lean-to is. Awake, they're small enough that its leaves are over the top of their popcorn and never in front of it, because how full they are is their answer. */
const BIG: Record<Why, number> = { nap: 0.93, rain: 0.66 };
/** How far over the lean-to's foot what they sleep on is, and how far to the side their feet are when they stand on it, before they lie down and in the rain. */
const MAT = 6, STANDS: Record<Why, number> = { nap: 62, rain: 0 };
/** How far somebody's body goes to each side, and how much higher they are for what's on their feet (`raisedBy`, shared/outfit.ts). */
export interface Size { half: number; raised: number }
/** From their feet to the top of their popcorn, in their drawing. With shoes on they're drawn that much smaller in there, so their popcorn is still clear of the leaves. */
const tallOf = (raised: number) => 148 + raised;
export const standsIn = (hut: Feet, why: Why, raised: number): Feet => ({ x: hut.x + STANDS[why] * hut.k, y: hut.y - MAT * hut.k, k: (hut.k * BIG[why] * tallOf(0)) / tallOf(raised) });
/** Asleep they're on their side, with their head to the left: that far around, in radians. */
export const LIES = -Math.PI / 2;
const liesIn = (hut: Feet, { half, raised }: Size, turn: number): Feet => {
  const { x, y, k } = standsIn(hut, "nap", raised), over = Math.sin(-turn);
  // They tip over their left side, which ends up on the mat.
  return { x: x + (71 - STANDS.nap) * hut.k * over, y: y - half * k * over, k };
};

/** How much of somebody in there can be seen, from 0 to 1: past the `others`, who are all in front of them, and between the sides of the picture. */
export function seenIn(hut: Feet, why: Why, size: Size, others: readonly Feet[], [left, right]: readonly [number, number]): number {
  const { half, raised } = size, long = tallOf(raised);
  const { x, y, k } = why === "nap" ? liesIn(hut, size, LIES) : standsIn(hut, why, raised), [wide, tall] = why === "nap" ? [long, half * 2] : [half * 2, long];
  const [from, top] = why === "nap" ? [x - wide * k, y - half * k] : [x - half * k, y - tall * k];
  const hides = (u: number, v: number) => u < left || u > right || others.some((o) => Math.abs(u - o.x) < 42 * o.k && v > o.y - 146 * o.k && v < o.y);
  let seen = 0;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) seen += hides(from + ((i + 0.5) / 12) * wide * k, top + ((j + 0.5) / 8) * tall * k) ? 0 : 1;
  return seen / 96;
}
/** Less than that, and nobody goes: it would look as if they were gone. */
export const ENOUGH = 0.5;

// ===== The way there and back =====

/** Why somebody comes back: they were woken, or they've slept enough, or it has stopped raining. */
export type Leg = "goes" | "in" | "woken" | "back";
/** How long before they set off: a yawn, a look at the sky. How long the whole way takes, and how many hops it is. */
export const YAWNS = 2.3;
const WAITS: Record<Why, number> = { nap: YAWNS, rain: 0.55 };
const WAY: Record<Why, Record<Exclude<Leg, "in">, number>> = { nap: { goes: 2.6, woken: 1.2, back: 2.6 }, rain: { goes: 1.05, woken: 1.05, back: 1.3 } };
const HOPS: Record<Why, Record<Exclude<Leg, "in">, number>> = { nap: { goes: 6, woken: 4, back: 6 }, rain: { goes: 4, woken: 4, back: 4 } };
/** How long it takes to tip over, and to get up again: with a start, or slowly. And how long they stand there then. */
export const TIPS = 0.6;
const UP = { woken: 0.34, back: 0.8 }, STAYS = { woken: 0.5, back: 0.5 };
/** How long they're still settling into their place. */
const LANDS = 0.35;

/** Over how much of the way somebody leaps out of the canoe, or back into it. */
export const OUT = 0.35;

/** Where they are, how far they've turned, how tall they are and how high they've hopped, in pixels. `way` is how far along they are, from 0 in their place to 1 in the lean-to, where they're `inside` once its leaves are in front of them. */
export interface Step extends Feet { turn: number; tall: number; up: number; way: number; inside: boolean; /** Behind whoever is in the front row, and behind the canoe. */ behind: boolean; /** How far out of the canoe they are, from 0 to 1. */ out: number; asleep: boolean; done: boolean }
const smooth = (u: number) => u * u * (3 - 2 * u), clamp = (v: number) => Math.min(1, Math.max(0, v));
/**
 * `s` seconds into going there, being there or coming back. `seat` is their own place in the front row, and `from` how far along they were when they set off,
 * because somebody can be called back or sent in again halfway. `over` is how high they leap to get over the side of the canoe, in pixels, and 0 when they aren't in it.
 */
export function stepIn(why: Why, leg: Leg, s: number, { seat, hut, size, from, over }: { seat: Feet; hut: Feet; size: Size; from: number; over: number }): Step {
  const stands = standsIn(hut, why, size.raised), still = { turn: 0, tall: 1, up: 0, way: 1, inside: true, behind: true, out: 1, asleep: false, done: false };
  if (leg === "in") {
    if (why === "rain") return { ...still, ...stands };
    // Over like a sack, with a bounce.
    const u = clamp(s / TIPS), turn = LIES * (u < 0.62 ? (u / 0.62) ** 2 : 1 - 0.09 * Math.sin((Math.PI * (u - 0.62)) / 0.38));
    return { ...still, ...liesIn(hut, size, turn), turn, asleep: true, done: u === 1 };
  }
  const rises = why === "nap" && leg !== "goes" && from === 1 ? UP[leg] : 0, waits = leg === "goes" ? (from ? 0 : WAITS[why]) : rises && rises + STAYS[leg];
  if (s < waits && leg !== "goes") {
    const u = clamp(s / rises), turn = LIES * (1 - (leg === "woken" ? 1 - (1 - u) ** 3 : smooth(u)));
    // Woken, they jump: that's the start they get.
    return { ...still, ...liesIn(hut, size, turn), turn, up: leg === "woken" ? 26 * hut.k * Math.sin(Math.PI * u) : 0, tall: leg === "back" && s > rises ? 1 + 0.05 * Math.sin((Math.PI * (s - rises)) / STAYS.back) : 1 };
  }
  const to = leg === "goes" ? 1 : 0, far = Math.abs(to - from), takes = Math.max(0.25, WAY[why][leg] * far), t = s - waits, u = clamp(t / takes);
  const way = from + (to - from) * (why === "nap" && leg !== "woken" ? u : 1 - (1 - u) ** 1.35);
  // They go at one speed over the ground, so further away it looks slower, and they're smaller there.
  const k = 1 / (1 / seat.k + (1 / stands.k - 1 / seat.k) * way), w = Math.abs(stands.k - seat.k) < seat.k * 0.02 ? way : (k - seat.k) / (stands.k - seat.k);
  const hops = Math.max(1, Math.round(HOPS[why][leg] * far)), swings = u * hops * Math.PI, after = t - takes;
  // In the rain they jump when it starts.
  const startled = why === "rain" && leg === "goes" && !from && s > 0.2 && s < waits ? 12 * Math.sin((Math.PI * (s - 0.2)) / (waits - 0.2)) : 0;
  // Out of the canoe they go in one leap, and they're behind it only once they're at the top of that, over its side. It goes by where they are, so it's the same on the way back.
  const out = Math.min(1, way / OUT), leap = over * Math.sin(Math.PI * out);
  return {
    x: seat.x + (stands.x - seat.x) * w, y: seat.y + (stands.y - seat.y) * w, k,
    turn: u > 0 && u < 1 ? 0.1 * Math.sin(swings) * Math.cos(swings / 2) : 0, up: Math.max(leap, (u > 0 && u < 1 ? (why === "nap" && leg !== "woken" ? 9 : 15) * Math.abs(Math.sin(swings)) : startled) * k),
    tall: after > 0 && to === 0 ? 1 - 0.1 * Math.exp(-after * 8) * Math.cos(after * 24) : 1, way,
    // Under its leaves only for the last bit, because they aren't in front of anybody who isn't in there.
    inside: way > 0.94, behind: way > (over ? OUT / 2 : 0.03), out, asleep: false, done: to === 1 ? u === 1 : after >= LANDS,
  };
}
