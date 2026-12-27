import { FLAT, LASTS, ROUND, TREE_CRABS, type ThingId } from "./scenery.ts";

// What moves in the scenery on Now (shared/scenery.ts) when it's tapped or popcorn hits it, `s` seconds in. All of it goes by the clock in
// shared/toss.ts, as what's held does, so a remote stops it too. web/src/camp.ts puts it on the drawings. Turns are in degrees.

/** How a part of a drawing is moved: along, down, turned, how wide and tall, leaning, and how much of it shows. */
export interface Pose { x: number; y: number; turn: number; wide: number; tall: number; lean: number; shows: number }
export const REST: Pose = { x: 0, y: 0, turn: 0, wide: 1, tall: 1, lean: 0, shows: 1 };
type Ease = "in" | "out" | "both";
/** Where a part is at a time, and how it leaves there for the next. What isn't said is as at rest. */
type Stop = [at: number, pose: Partial<Pose>, ease?: Ease];
const eased = (u: number, ease: Ease = "both") => (ease === "in" ? u * u : ease === "out" ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u));
function along(stops: readonly Stop[], s: number): Pose {
  const next = stops.findIndex(([at]) => at > s);
  if (next < 1) return { ...REST, ...stops.at(next)![1] };
  const [from, a, ease] = stops[next - 1], [to, b] = stops[next], u = eased((s - from) / (to - from), ease), pose = { ...REST };
  for (const k of Object.keys(pose) as (keyof Pose)[]) { const v = a[k] ?? REST[k]; pose[k] = v + ((b[k] ?? REST[k]) - v) * u; }
  return pose;
}
/** From side to side, a little less each time. */
const shake = (takes: number, turns: number[]): Stop[] => [0, ...turns, 0].map((turn, i, all) => [(i / (all.length - 1)) * takes, { turn }]);

/** How far down behind the ferns their frog sits. It would show under them, so it only does once it's on its way up. */
export const HIDES = 84;
const DOWN = { lean: 28, tall: 0.2 } as const;
/** What each part does. The names are the classes in the drawings. The canoe (`rockAt`, `spinAt`) and the crabs (`crabAt`) are further down. */
const MOVES: Partial<Record<ThingId, Record<string, Stop[]>>> = {
  "crab-tree": { sway: shake(0.65, [-3, 3, -2.4, 2, -1]) },
  "lean-to": { falls: [[0, {}], [0.15, { turn: 3 }], [0.3, { turn: -4 }, "in"], [0.6, DOWN, "out"], [0.72, { ...DOWN, tall: 0.32 }, "in"], [0.84, DOWN], [1.8, DOWN, "out"], [2.2, { lean: -3, tall: 1.08 }], [2.4, { tall: 0.97 }], [LASTS["lean-to"], {}]] },
  campfire: { burns: [[0, {}], [0.2, { wide: 1.25, tall: 1.75 }], [0.4, { wide: 1.1, tall: 1.45 }], [0.7, { wide: 1.2, tall: 1.7 }], [LASTS.campfire, {}]] },
  palm: {
    sway: shake(0.65, [-3, 3, -2.4, 2, -1]),
    // The coconut bounces once and rolls, and by the time it's gone there's a new one growing.
    drops: [
      [0, {}, "in"], [0.55, { y: 164 }, "out"], [0.85, { x: 20, y: 128, turn: 90 }, "in"], [1.15, { x: 38, y: 164, turn: 170 }, "out"], [1.6, { x: 70, y: 166, turn: 330 }], [2.4, { x: 70, y: 166, turn: 330 }], [2.6, { x: 70, y: 166, turn: 330, shows: 0 }],
      [2.601, { wide: 0, tall: 0 }, "out"], [LASTS.palm, {}],
    ],
  },
  ferns: { rustles: shake(0.55, [-5, 4, -4, 3]), peeks: [[0, { y: HIDES, shows: 0 }], [0.1, { y: HIDES - 24 }, "out"], [0.45, { y: -24 }], [0.6, { y: -18 }], [1.9, { y: -18 }, "in"], [2.3, { y: HIDES - 24 }], [LASTS.ferns, { y: HIDES, shows: 0 }]] },
  "camp-sign": { hangs: [[0, {}, "in"], [0.38, { turn: 74 }], [0.6, { turn: 40 }], [0.83, { turn: 64 }], [1, { turn: 52 }], [1.75, { turn: 54 }], [2.05, { turn: -4 }], [LASTS["camp-sign"], {}]] },
};
/** The parts of a thing that move, and how each is `s` seconds after it was tapped. Null is when nothing has happened to it. */
export const posesOf = (id: ThingId, s: number | null): [part: string, pose: Pose][] => Object.entries(MOVES[id] ?? {}).map(([part, stops]) => [part, s === null || s >= LASTS[id] ? { ...REST, ...stops[0][1] } : along(stops, s)]);
/** Whether the lean-to's roof is lying on the ground, where popcorn goes past it. */
export const isFlat = (s: number | null) => s !== null && s > FLAT[0] && s < FLAT[1];

/** Where a crab is let go, from its place on the tree, and how fast it's going, in the units of the drawing. */
export interface Drop { x: number; y: number; vx: number; vy: number }
const HEAVY = 1500, ON_BACK = 1.1, CLIMBS = 2.2, CLOSE = 74;
const groundFor = (i: number) => -TREE_CRABS[i][3] - 6 + ((i * 13) % 10);
/** How long it takes to come down from there, in seconds. Let go further down than the foot of the tree, it lands where it is. */
export const fallsFor = (i: number, { y, vy }: Pick<Drop, "y" | "vy">) => (-vy + Math.sqrt(vy * vy + 2 * HEAVY * Math.max(0, groundFor(i) - y))) / HEAVY;
/** Where it lands, to the side of its place. One that nobody pulled off lands a little to one side of the tree. */
const landsAt = (i: number, d: Drop | null) => (d ? d.x + d.vx * fallsFor(i, d) : (i % 2 ? 1 : -1) * (14 + ((i * 37) % 60)));
const walksFor = (off: number) => Math.max(0, Math.abs(off) - CLOSE) / 260;
const NOWHERE: Drop = { x: 0, y: 0, vx: 0, vy: 0 };
/** How long a crab is off the tree, in seconds. */
export const crabLasts = (i: number, d: Drop | null) => fallsFor(i, d ?? NOWHERE) + ON_BACK + walksFor(landsAt(i, d)) + CLIMBS;
/** A crab that's come off the crab tree: it falls, lies on its back for a moment, walks back to the tree if it's far from it, and climbs up again. */
export function crabAt(i: number, s: number, d: Drop | null = null): Pose {
  if (s <= 0 || s >= crabLasts(i, d)) return REST;
  const from = d ?? NOWHERE, down = Math.max(groundFor(i), from.y), off = landsAt(i, d), over = (i % 2 ? 1 : -1) * 180, falls = fallsFor(i, from);
  if (s < falls) return { ...REST, x: from.x + ((off - from.x) * s) / falls, y: from.y + from.vy * s + (HEAVY * s * s) / 2, turn: (over * s) / falls };
  let t = s - falls;
  if (t < ON_BACK) return along([[0, { x: off, y: down, turn: over }, "out"], [0.12, { x: off, y: down - 12, turn: over }, "in"], [0.24, { x: off, y: down, turn: over }], [0.75, { x: off, y: down, turn: over * 0.95 }], [ON_BACK, { x: off, y: down }]], t);
  t -= ON_BACK;
  const walks = walksFor(off), near = Math.max(-CLOSE, Math.min(CLOSE, off)), waddle = Math.sin((t * Math.PI * 9) / CLIMBS) * 9;
  if (t < walks) return { ...REST, x: off + ((near - off) * t) / walks, y: down, turn: waddle };
  // It's along to the tree by the time it's halfway up, and rocks from one side to the other as it goes.
  const u = (t - walks) / CLIMBS, left = 1 - u;
  return { ...REST, x: near * Math.max(0, 1 - u * 2), y: down * left, turn: waddle * Math.min(1, left * 4) };
}
/** A crab between somebody's fingers, `s` seconds in. It wriggles, and it's a little bigger, so it can be seen past them. */
export const caughtAt = (x: number, y: number, s: number): Pose => ({ ...REST, x, y, turn: Math.sin(s * 19) * 13, wide: 1.4, tall: 1.4 });

/** How far the canoe tips over while it rocks, in degrees. */
export const rockAt = (s: number | null) => (s === null || s <= 0 || s >= LASTS.canoe ? 0 : 8 * Math.sin(s * Math.PI * 2.7) * (1 - s / LASTS.canoe) ** 1.3);
/** How far down the river it gets before it comes back. */
const DRIFT = 96;
/** It goes around twice and a little downstream, because nobody can steer it. `turn` here is how far around it is. `way` is which way there's more room. */
export function spinAt(s: number | null, way: 1 | -1): { x: number; y: number; turn: number } {
  if (s === null || s <= 0 || s >= ROUND) return { x: 0, y: 0, turn: 0 };
  const u = s / ROUND;
  return { x: Math.sin(Math.PI * u) * DRIFT * way, y: Math.sin(u * Math.PI * 7) * 3 * Math.sin(Math.PI * u), turn: 720 * eased(u) };
}
/** How wide the canoe looks when it's turned like that. End on, it still has some width. */
export const seenAs = (turn: number) => { const c = Math.cos((turn * Math.PI) / 180); return Math.abs(c) < 0.22 ? (c < 0 ? -0.22 : 0.22) : c; };
