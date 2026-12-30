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
/** How dark it is past both of them, and so wherever no light gets to. */
export const DARKEST = 1 - (1 - DIMS[0]) * (1 - DIMS[1]);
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
/** Whether something's shadow is one of those. With the fire right in front of it, however close, it can't be on the ground, or it would be on the side that's toward the fire. */
export const isPast = (p: Placed, fire: Placed) => p.y - fire.y < (Math.abs(p.x - fire.x) < thingFor(p.id).half * sizeAt(p.y) ? 0 : -PAST);
/** The two ends of a wall that's in front of the fire (`wall`, scenery.ts), from the fire's foot, or null when it isn't one or it's somewhere else. */
export interface Wall { from: number; to: number; dy: number }
export function wallOf(p: Placed, fire: Placed): Wall | null {
  const { wall } = thingFor(p.id), dy = p.y - fire.y, dx = p.x - fire.x, k = sizeAt(p.y);
  return wall && dy > 0 ? { from: dx - wall * k, to: dx + wall * k, dy } : null;
}
/** How much of something is in the shadow of a wall, from 0 to 1, with its foot at `x` and `y` from the fire's and that far to each side. No light gets over a wall, so its shadow never ends, and it gets wider on the way. */
export function walledOff(x: number, y: number, half: number, fire: Placed, things: readonly Placed[]): number {
  const hidden = things.map((p) => {
    const w = wallOf(p, fire);
    return w && y > w.dy ? Math.min((w.to * y) / w.dy, x + half) - Math.max((w.from * y) / w.dy, x - half) : 0;
  });
  return Math.max(0, ...hidden) / (2 * half);
}
/**
 * How much of its light the fire keeps from the front of something, from 0 to 1. What's between the fire and whoever is looking is lit from behind, so that's all of it right in front of the fire, and
 * less the further to the side it is. What's beside the fire or behind it has none, unless a wall is in the way.
 */
export function shadeOn(p: Placed, fire: Placed, things: readonly Placed[]): number {
  const dx = p.x - fire.x, dy = p.y - fire.y, half = thingFor(p.id).half * sizeAt(p.y), deep = dy / FLAT;
  if (p.id === fire.id || dy <= 0) return 0;
  const turned = (deep / Math.hypot(Math.max(0, Math.abs(dx) - half), deep)) * Math.min(1, dy / PAST);
  return Math.max(turned, walledOff(dx, dy, half, fire, things.filter((o) => o !== p)));
}
/** How much of something is outside a ring, from 0 to 1, across the middle of it. */
function outside(p: Placed, fire: Placed, { across, up, down }: Ring): number {
  const { half, tall } = thingFor(p.id), k = sizeAt(p.y), x = p.x - fire.x, v = p.y - fire.y + FLAMES - (tall * k) / 2;
  const far = across * Math.sqrt(Math.max(0, 1 - (v / (v < 0 ? up : down)) ** 2));
  return 1 - Math.max(0, Math.min(far, x + half * k) - Math.max(-far, x - half * k)) / (2 * half * k);
}
/** How dark something in front of the light on the ground is, from 0 to `DARKEST`: the same all over it, by how much of it is out of the light, and how much of the light doesn't get to its front (`shadeOn`). */
export function darkOn(p: Placed, fire: Placed, things: readonly Placed[], up: number): number {
  const lit = 1 - shadeOn(p, fire, things), [, near, far] = ringsAt(up);
  return p.id === fire.id ? 0 : 1 - (1 - DIMS[0] * (1 - lit * (1 - outside(p, fire, near)))) * (1 - DIMS[1] * (1 - lit * (1 - outside(p, fire, far))));
}
/** That with the light only as big as `size`, from 0 to 1. It's as dark as it gets when the fire is out. */
export const darkBy = (dark: number, size: number) => DARKEST - (DARKEST - dark) * size;
/** How far a popcornhead goes to each side, for `walledOff`. */
export const BODY = 48;
/** Something far out in the dark has none. */
export const inLight = (p: Placed, fire: Placed, up: number) => Math.abs(p.x - fire.x) - thingFor(p.id).half * sizeAt(p.y) < ringsAt(up)[2].across;
/** Something round in the sky, by its middle. */
export type Round = readonly [x: number, y: number, r: number];
/** Whether something that big, with its foot there, is in front of it. */
export const reaches = (id: Placed["id"], x: number, y: number, k: number, [cx, cy, r]: Round) => Math.abs(x - cx) <= thingFor(id).half * k + r && y - thingFor(id).tall * k <= cy + r;
/** Whether nothing is. */
export const isClear = (things: readonly Placed[], round: Round) => !things.some((p) => reaches(p.id, p.x, p.y, sizeAt(p.y), round));

// A flare in the sky, or fireworks, lights the camp too while it burns (web/src/skylight.ts; the owner's choice, 30 December 2026, over only adding its shadows).

/** How much of the dark it takes away at its brightest. */
export const SKY_LIFT = 0.45;
/** How far down the page its shadows go for each unit of what casts them. It's high up, so they're shorter than the fire's can get. */
export const SKY_DOWN = 0.45;
/** Where the light is from, and how much of it is left, from 1 to 0: among all that are burning, more toward the brighter ones, so shadows don't jump as one goes out. */
export function skyOf(lights: readonly { x: number; y: number; left: number }[]): { x: number; y: number; left: number } | null {
  const all = lights.reduce((sum, l) => sum + l.left, 0);
  if (all <= 0) return null;
  const mean = (of: "x" | "y") => lights.reduce((sum, l) => sum + l[of] * l.left, 0) / all;
  return { x: mean("x"), y: mean("y"), left: Math.min(1, Math.max(...lights.map((l) => l.left))) };
}
/** How far to the side a shadow goes for each unit of what casts it, away from a light that's `dx` to the side of its foot and `height` above it, on the page. */
export const skyLean = (dx: number, height: number) => Math.max(-1.8, Math.min(1.8, (-dx / Math.max(60, height)) * 1.3));
