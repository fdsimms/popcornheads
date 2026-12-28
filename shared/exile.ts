import type { BackgroundId } from "./scenery.ts";
import type { Exile } from "./types.ts";

// The ride to the island, for whoever was voted off with the scroll: they fire a flare gun, and a helicopter comes over the trees, lets down a rope ladder
// for them, flies them out over the water and drops them off. When the next night starts, it brings them back the same way (all the owner's choice,
// 27 December 2026). Where it is when is worked out here, from how many seconds it has been, and web/src/ride.ts moves everything there.
//
// Everybody sees a ride the first time they open Now after it has happened, so each phone keeps who it last showed on the island (`dueNext`).

/** On their way there, on the island, or on their way back. */
export type Leg = "leaves" | "away" | "returns";
/** `sad` is until they've been dropped off, `gun` is while they have the flare gun, `held` is while they're on the ladder, and `far` is out on the water. */
export interface Has { sad: boolean; gun: boolean; held: boolean; far: boolean }
export const NOTHING: Has = { sad: false, gun: false, held: false, far: false };
export const PARTS_OF_IT = Object.keys(NOTHING) as (keyof Has)[];

/**
 * Where the island is in the picture (scenery.ts), and how far to the right whoever flies there and back is out of sight behind the trees. In a `clearing`
 * they're cut off at its edge (`openFor`, web/src/exileArt.ts). Everywhere else those trees are drawn once more, in front of them.
 */
export interface WayOut { x: number; y: number; hides: number; clearing: boolean }
/** With each background. The shark swims behind the island too, so all of it has to be well below where the sea ends. Nobody is voted off where there's null. */
export const WAYS_OUT = {
  jungle: { x: 400, y: -270, hides: 690, clearing: true },
  beach: { x: 400, y: -246, hides: 835, clearing: false },
  apartment: null,
  venice: null,
  "living-room": null,
} satisfies Record<BackgroundId, WayOut | null>;
/** Where somebody stands on it, from its middle, and how wide they are there. */
const STANDS = { x: 26, y: 3 };
export const standsAt = ({ x, y }: WayOut) => [x + STANDS.x, y + STANDS.y] as const, WIDE_THERE = 62;

/** What comes next on a phone that has shown `shown` so far, or null when that's how it is. An earlier one always comes back before the next one goes. */
export function dueNext(shown: Exile | null, now: Exile | null): { leg: Leg; of: Exile } | null {
  if (shown && now && shown.vote === now.vote && shown.who === now.who) return null;
  if (shown) return { leg: "returns", of: shown };
  return now && { leg: "leaves", of: now };
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (u: number) => u * u * (3 - 2 * u);
/** From 0 to 1 between two times. */
const ramp = (s: number, a: number, b: number) => smooth(clamp((s - a) / (b - a)));

// ----- The ladder

/** In the units of a box's drawing: from one rung to the next, and from the helicopter to the rung they hold. In the camp that's far enough up for it to be out of the picture. Over the island it's all smaller. */
export const GAP = 22, HIGH = 11 * GAP, SMALL = 17, SHORT = 2 * SMALL;
/** How high the rung is over their reach, so they have to jump for it, and how far they are over the water while they fly there. */
const JUMP = 10, OVER = 8;
/** One that's let go of: it falls faster and faster, and bounces a little once it's all out. */
export const unrolls = (u: number) => (u <= 0 ? 0 : u < 0.6 ? (u / 0.6) ** 2 : 1 + 0.06 * Math.exp(-9 * (u - 0.6)) * Math.sin(20 * (u - 0.6)));

/** What hangs from the helicopter is pulled along, and swings. */
export class Swing {
  /** Where the end of it is, how fast that's going, and where the helicopter was. */
  private x = 0;
  private v = 0;
  private was = 0;
  /** How fast the helicopter goes, smoothed out, which is how far it tips. */
  fast = 0;
  /** It's somewhere else all of a sudden, hanging straight down. */
  start(x: number) {
    Object.assign(this, { x, was: x, v: 0, fast: 0 });
  }
  /** The helicopter is at `x` now, `dt` seconds later, and `long` is how much hangs from it. Answers how far it has swung, in radians. */
  move(x: number, long: number, dt: number, pull: number): number {
    if (dt > 0) {
      const vx = (x - this.was) / dt;
      this.fast += (vx - this.fast) * Math.min(1, dt * 9);
      this.was = x;
      for (let i = 0; i < 4; i++) {
        this.v += ((x - this.x) * pull - (this.v - vx * 0.8) * 3.4) * (dt / 4);
        this.x += this.v * (dt / 4);
      }
    }
    return clamp(Math.atan((this.x - x) / long), -0.62, 0.62);
  }
}

// ----- The flight

interface At { x: number; y: number; k: number }
/**
 * Where it all is on this screen: their place in the front row, where a place in the picture is, how big they are out there, and the sides of the
 * scenery. `reach` is from their feet to the rung, in the units of their drawing.
 */
export interface Where { way: WayOut; seat: At; spot: (x: number, y: number) => [number, number]; far: number; left: number; right: number; reach: number }
/**
 * Where the top of the ladder is and how big it is there, how much of the ladder is out, which way the nose points (1 is left), how much they hang from it
 * instead of standing there, and how hard it blows: `near` in the camp, and `wide` out at the island.
 */
export interface Flight extends At, Has { out: number; face: number; hangs: number; near: number; wide: number; done: boolean }

/** When it comes into view, in seconds, and how much later everything from the ladder on is because it takes its time. The owner thought it came too fast (27 December 2026). */
export const SEEN = 2.8;
const LATER = 4;
/** How long after a ride back has begun the helicopter is there. */
const SOON = 0.9;
/** When they fire the flare gun. */
export const FIRES = 1.7;

export function flight(leg: Exclude<Leg, "away">, since: number, { way, seat, spot, far, left, right, reach }: Where): Flight {
  const K = seat.k, there = spot(...standsAt(way)), side = spot(way.hides, 0)[0], over = seat.y - (reach + HIGH) * K, up = 430 * K, unit = spot(1, 0)[0] - spot(0, 0)[0];
  const bobs = (k: number, much = 1) => [Math.sin(since * 1.7) * 3.5 * k * much, Math.sin(since * 2.6) * 3 * k * much];
  /** Over the island. `u` is how far along from behind the trees, and `high` how far off the ground. */
  const out = (u: number, high: number): At => {
    const [bx, by] = bobs(far, 0.6);
    return { x: side + (there[0] - side) * u + bx * high, y: there[1] - high * OVER * unit - (reach + SHORT) * far + by * high, k: far };
  };
  if (leg === "leaves") {
    // From the ladder on, it all goes by this.
    const s = since - LATER;
    const near = ramp(since, 5.2, 7) * (1 - ramp(s, 5.6, 6.7)), wide = ramp(s, 6.9, 8) * (1 - ramp(s, 9.5, 10.5));
    if (s < 6.35) {
      // It turns up small, over the trees in the distance, crosses the clearing, and then gets bigger as it comes. Where it is on the screen goes with how
      // big it is, as with anything that flies toward you.
      const seen = way.hides - 30, come = ramp(since, SEEN + 0.9, SEEN + 3.8), small = far * 0.5, z = 1 / (1 / small + (1 / K - 1 / small) * come), w = (z - small) / (K - small || 1);
      const [dx, dy] = spot(seen + (way.x + 25 - seen) * (1 - (1 - clamp((since - SEEN) / 2.4)) ** 1.5), -338), go = clamp((s - 4.4) / 1.85), [bx, by] = bobs(z, 1 - go);
      return {
        k: z, near, wide, done: false, face: Math.cos(ramp(since, 6.3, 6.9) * Math.PI), sad: since > 0.25, gun: since > 1.4 && s < 4.1, held: s >= 4.1, far: false,
        x: dx + (seat.x - dx) * w + (right + 220 * K - seat.x) * go ** 2.3 + bx,
        y: dy + (over - JUMP * K - dy) * w - up * go ** 1.5 + by, out: unrolls((s - 2.75) / 1.25), hangs: ramp(s, 4, 4.15),
      };
    }
    const at = out(1 - (1 - clamp((s - 6.45) / 1.9)) ** 2.4, 1 - ramp(s, 8.2, 8.8)), go = clamp((s - 9.45) / 1.35) ** 1.8, off = s >= 8.9;
    return {
      k: at.k, near, wide, x: at.x + (side - at.x) * go, y: at.y - ramp(s, 8.95, 9.5) * 4 * unit, face: Math.cos(ramp(s, 9.05, 9.5) * Math.PI),
      out: 1 - ramp(s, 9, 9.4), hangs: 1 - ramp(s, 8.88, 9.02), sad: !off, gun: false, held: !off, far: true, done: s > 10.9,
    };
  }
  const s = since - SOON;
  const near = ramp(s, 4.2, 5.3) * (1 - ramp(s, 6.9, 7.9)), wide = ramp(s, 0.3, 1.5) * (1 - ramp(s, 3, 4));
  if (s < 4.1) {
    const at = out(1 - (1 - clamp((s + 0.5) / 2.2)) ** 2.4, ramp(s, 2.1, 2.7)), go = clamp((s - 2.55) / 1.45) ** 1.8;
    return { ...at, near, wide, done: false, x: at.x + (side - at.x) * go, face: Math.cos(ramp(s, 2.15, 2.6) * Math.PI), out: unrolls((s - 1.1) / 0.7), hangs: ramp(s, 1.9, 2.05), sad: false, gun: false, held: s >= 1.95, far: true };
  }
  const come = clamp((s - 4.15) / 1.9), go = clamp((s - 6.6) / 1.4) ** 2, [bx, by] = bobs(K, come < 1 ? come : clamp((s - 6.1) / 0.3));
  return {
    k: K, near, wide, face: 1, sad: false, gun: false, held: s < 6.12, far: false, done: s > 8.1, out: 1 - ramp(s, 6.25, 6.75), hangs: 1 - ramp(s, 6.1, 6.2),
    x: seat.x + (right + 220 * K - seat.x) * (1 - come) ** 2.6 + (left - 240 * K - seat.x) * go + bx,
    y: over - up * (1 - smooth(come)) ** 1.3 - go * 120 * K + by,
  };
}

/** How far up the sea and the island have come, from 0 to 1. They're only there while somebody is on it (the owner's choice, 27 December 2026): the water comes first, and goes last. */
export function tide(leg: Leg, since: number): { sea: number; isle: number } {
  if (leg === "away") return { sea: 1, isle: 1 };
  if (leg === "returns") return { sea: 1 - ramp(since, 5.8, 6.8), isle: 1 - ramp(since, 5.2, 6) };
  // The island comes up a little too far, and settles.
  const u = clamp((since - 10) / 0.9);
  return { sea: ramp(since, 9.2, 10.2), isle: u && u < 1 ? smooth(u) + 0.09 * Math.sin(u * Math.PI) * u : u };
}
