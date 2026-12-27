import { FLAT, LASTS, ROUND, type ThingId } from "./scenery.ts";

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

/** How hard it's raining `s` seconds after somebody made it pour, from 0 to 1: it comes on fast, and eases off. */
export function pourAt(s: number | null): number {
  if (s === null || s <= 0 || s >= LASTS.rain) return 0;
  const u = Math.min(1, s / 0.7, (LASTS.rain - s) / 1.8);
  return u * u * (3 - 2 * u);
}

/** How far down behind the ferns their frog sits. It would show under them, so it only does once it's on its way up. */
export const HIDES = 70;
const DOWN = { lean: 28, tall: 0.2 } as const;
/** What each part does. The names are the classes in the drawings. The canoe (`rockAt`, `spinAt`) is further down. The crabs on the tree are hats once they're off it (shared/toss.ts). */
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
  ferns: {
    rustles: shake(0.55, [-5, 4, -4, 3]),
    // Its eyes first, then the rest of it, and then its arms over the leaves. It blinks, and it lets go before it's down again.
    peeks: [[0, { y: HIDES, shows: 0 }], [0.1, { y: HIDES - 20 }, "out"], [0.4, { y: 22 }], [0.85, { y: 22 }], [1.05, { y: -2 }], [1.2, {}], [2.45, {}], [2.55, { y: -2 }, "in"], [2.85, { y: HIDES - 20 }], [LASTS.ferns, { y: HIDES, shows: 0 }]],
    holds: [[0, { turn: -80, shows: 0 }], [1, { turn: -80, shows: 0 }], [1.06, { turn: -80 }, "in"], [1.22, { turn: 8 }], [1.32, {}], [2.4, {}, "in"], [2.52, { turn: -60 }], [2.56, { turn: -80, shows: 0 }], [LASTS.ferns, { turn: -80, shows: 0 }]],
    shut: [[0, { shows: 0 }], [1.8, { shows: 0 }], [1.83, {}], [1.93, {}], [1.96, { shows: 0 }], [LASTS.ferns, { shows: 0 }]],
  },
  "camp-sign": { hangs: [[0, {}, "in"], [0.38, { turn: 74 }], [0.6, { turn: 40 }], [0.83, { turn: 64 }], [1, { turn: 52 }], [1.75, { turn: 54 }], [2.05, { turn: -4 }], [LASTS["camp-sign"], {}]] },
};
/** The parts of a thing that move, and how each is `s` seconds after it was tapped. Null is when nothing has happened to it. */
export const posesOf = (id: ThingId, s: number | null): [part: string, pose: Pose][] => Object.entries(MOVES[id] ?? {}).map(([part, stops]) => [part, s === null || s >= LASTS[id] ? { ...REST, ...stops[0][1] } : along(stops, s)]);
/** Whether the lean-to's roof is lying on the ground, where popcorn goes past it. */
export const isFlat = (s: number | null) => s !== null && s > FLAT[0] && s < FLAT[1];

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
