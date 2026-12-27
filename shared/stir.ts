import { FLAT, LASTS, TREE_CRABS, type ThingId } from "./scenery.ts";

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
/** What each part does. The names are the classes in the drawings. The canoe (`spinAt`) and the crabs (`crabAt`) are further down. */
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

/** How long a crab is off the tree, in seconds. */
export const CRAWLS = 4;
/** When a crab has landed on its back, when it's on its feet, and when it's back at the tree. */
const LANDS = 0.6, UP = 1.7, BACK = 3.9;
/** A crab that's come off the crab tree, from where it was on it: it falls, lies on its back for a moment, and climbs up again. */
export function crabAt(i: number, s: number): Pose {
  if (s <= 0 || s >= CRAWLS) return REST;
  const [, , , y] = TREE_CRABS[i], side = i % 2 ? 1 : -1, off = side * (14 + ((i * 37) % 60)), down = -y - 6 + ((i * 13) % 10), over = side * 180;
  if (s < UP) return along([[0, {}, "in"], [LANDS, { x: off, y: down, turn: over }, "out"], [0.72, { x: off, y: down - 12, turn: over }, "in"], [0.84, { x: off, y: down, turn: over }], [1.35, { x: off, y: down, turn: over * 0.95 }], [UP, { x: off, y: down }]], s);
  const u = Math.min(1, (s - UP) / (BACK - UP)), left = 1 - u;
  // It's along to the tree by the time it's halfway up, and rocks from one side to the other as it goes.
  return { ...REST, x: off * Math.max(0, 1 - u * 2), y: down * left, turn: Math.sin(u * Math.PI * 9) * 9 * Math.min(1, left * 4) };
}

/** How far down the river the canoe gets before it comes back. */
const DRIFT = 96;
/** The canoe goes around twice and a little downstream, because nobody can steer it. `turn` here is how far around it is. `way` is which way there's more room. */
export function spinAt(s: number | null, way: 1 | -1): { x: number; y: number; turn: number } {
  if (s === null || s <= 0 || s >= LASTS.canoe) return { x: 0, y: 0, turn: 0 };
  const u = s / LASTS.canoe;
  return { x: Math.sin(Math.PI * u) * DRIFT * way, y: Math.sin(u * Math.PI * 7) * 3 * Math.sin(Math.PI * u), turn: 720 * eased(u) };
}
/** How wide the canoe looks when it's turned like that. End on, it still has some width. */
export const seenAs = (turn: number) => { const c = Math.cos((turn * Math.PI) / 180); return Math.abs(c) < 0.22 ? (c < 0 ? -0.22 : 0.22) : c; };
