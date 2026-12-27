import type { Light } from "./daylight.ts";
import { type Placed, sizeAt, thingFor } from "./scenery.ts";
import { posesOf } from "./stir.ts";

// At night the campfire is the only light in the camp (the owner asked for it to feel darker, with shadows, 27 December 2026). It's dark everywhere but in a pool of light around the
// fire, and whatever stands in that has a shadow on the side away from it. This says how far the light gets and where each shadow falls. web/src/firelight.tsx draws it. All of it is in
// the units of the scenery (shared/scenery.ts), from the fire's foot.

/** The fire everything is lit by, when it's night and there is one. */
export const fireIn = (things: readonly Placed[], light: Light): Placed | null => (light === "night" && things.find((p) => p.id === "campfire")) || null;

/** How far the light gets: to each side, up, and over the ground toward whoever is looking. */
export interface Ring { across: number; up: number; down: number }
/** It's warm in the first two, dim past the second, and dark past the third. */
const REACH: readonly [Ring, Ring, Ring] = [{ across: 122, up: 104, down: 52 }, { across: 214, up: 176, down: 92 }, { across: 330, up: 262, down: 146 }];
/** How much more each lights when all of it is further back, on an upright screen, where there's a lot of ground: enough that the front row is still in some of it. */
const FURTHER: typeof REACH = [{ across: 0.1, up: 0, down: 0.08 }, { across: 0.42, up: 0.08, down: 0.36 }, { across: 1.1, up: 0.2, down: 1.35 }];
/** What the middle of it is over the fire's foot. */
export const FLAMES = 30;
/** How big the light is `s` seconds after somebody tapped the fire, and with this much of it `burning`: 1 as it always is, more when it flares up, and 0 when it's out. */
export const lightOf = (s: number | null, burning: number) => (burning < 1 ? Math.max(0, burning) ** 0.6 : 1 + (posesOf("campfire", s)[0][1].tall - 1) * 0.3);
/** `size` is that. */
export const ringsAt = (up: number, size = 1): Ring[] => REACH.map((r, i) => ({ across: (r.across + up * FURTHER[i].across) * size, up: (r.up + up * FURTHER[i].up) * size, down: (r.down + up * FURTHER[i].down) * size }));

/** How dark it gets past the second ring, and how much of what's left is gone past the third. */
export const DIMS = [0.34, 0.38] as const;
/** How much of the light gets to a place, from 0 to 1, `x` and `y` from the fire's foot. It's how clear a shadow is there. It isn't the same as the rings, or the shadow of somebody walking out of one would go out all at once. */
export function clearAt(x: number, y: number, up: number): number {
  const far = ringsAt(up)[2], v = y + FLAMES, out = Math.hypot(x / far.across, v / (v < 0 ? far.up : far.down));
  return Math.min(1, Math.max(0, (1.3 - out) / 0.6));
}

/** The ground is seen from the side, so something is this much further away than it looks. */
const FLAT = 0.35;
/** How long a shadow is, for something as tall as 1. */
const LONG = 1.1;
/** One that goes straight to the side still has some room on the ground. */
const LEAST = 0.26;
/** How far behind the fire something has to be before its shadow goes up what's behind it, not over the ground. */
const PAST = 14;
/** A shadow on the ground: how far each unit of what's in the light goes to the side, and down the page. */
export interface Lies { along: number; down: number }
export function liesBy(dx: number, dy: number): Lies {
  const deep = dy / FLAT, far = Math.hypot(dx, deep) || 1;
  return { along: (dx / far) * LONG, down: Math.max(LEAST, (deep / far) * LONG * FLAT) };
}
/** How far somebody is turned away from the fire, from -1, when it's to the right of them, to 1. It goes by how far to the side it is alone: they'd be dark all over with a fire behind them, and what they answered is on their front. */
export const awayBy = (dx: number) => dx / (Math.abs(dx) + 110);
/** One that stands up behind it: how far it has moved, and how much bigger it is. It's bigger the closer the fire is. */
export interface Looms { x: number; y: number; k: number }
export function loomsBy(dx: number, dy: number): Looms {
  const by = 74 / (Math.hypot(dx, dy / FLAT) + 74);
  return { x: dx * by, y: dy * by * 0.5, k: 1 + by * 0.9 };
}
/** Whether something's shadow is one of those, `dy` from the fire's foot. */
export const isPast = (dy: number) => dy < -PAST;
/** Something far out in the dark has none. */
export const inLight = (p: Placed, fire: Placed, up: number) => Math.abs(p.x - fire.x) - thingFor(p.id).half * sizeAt(p.y) < ringsAt(up)[2].across;
/** Whether nothing is in front of something round in the sky. */
export const isClear = (things: readonly Placed[], [x, y, r]: readonly [x: number, y: number, r: number]) =>
  things.every((p) => { const { half, tall } = thingFor(p.id), k = sizeAt(p.y); return Math.abs(p.x - x) > half * k + r || p.y - tall * k > y + r; });
