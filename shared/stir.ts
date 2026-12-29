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
/** A TV that's off is only a line of light on its screen, and that can't be seen. */
const OFF = { wide: 0.06, tall: 0.03 } as const;
const DOWN = { lean: 28, tall: 0.2 } as const;
/** What each part does. The names are the classes in the drawings. The canoe (`rockAt`, `spinAt`) is further down. The crabs on the tree are hats once they're off it (shared/toss.ts). */
/** A model takes a few steps and turns, and the water goes everywhere. */
const STRUTS: Record<string, Stop[]> = {
  struts: [[0, {}], [0.25, { x: 14, y: -10, turn: 7 }], [0.5, { x: 26, turn: -4 }], [0.75, { x: 14, y: -10, turn: 7 }], [1, { turn: -6 }], [1.4, { turn: 10 }], [1.7, { turn: -10 }], [LASTS["model-in-red"], {}]],
  splashes: [[0, { shows: 0 }], [0.45, { wide: 0.6, tall: 0.3, shows: 0 }], [0.5, { wide: 0.7, tall: 0.5 }], [0.75, { wide: 1.2, tall: 1.2 }], [0.95, { shows: 0 }], [1.05, { wide: 0.7, tall: 0.5 }], [1.3, { wide: 1.2, tall: 1.2 }], [1.6, { shows: 0 }], [LASTS["model-in-red"], { shows: 0 }]],
};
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
  couch: {
    bounces: [[0, {}, "out"], [0.12, { tall: 0.6 }], [0.3, { tall: 1.25 }], [0.48, { tall: 0.86 }], [0.66, { tall: 1.08 }], [0.84, {}], [LASTS.couch, {}]],
    tosses: [[0, {}], [0.1, {}, "out"], [0.42, { y: -84, turn: -38 }, "in"], [0.76, { turn: 9 }], [0.9, { turn: -5 }], [1.04, {}], [LASTS.couch, {}]],
    // The cat jumps, looks at whoever that was, and goes back to sleep.
    jumps: [[0, {}], [0.1, {}, "out"], [0.3, { y: -34, tall: 1.12 }, "in"], [0.52, { tall: 0.9 }], [0.66, {}], [LASTS.couch, {}]],
    stares: [[0, { tall: 0.1, shows: 0 }], [0.1, { tall: 0.1, shows: 0 }], [0.16, {}], [1.6, {}], [1.68, { tall: 0.1 }], [1.78, {}], [2.7, {}], [3.1, { tall: 0.1 }], [LASTS.couch, { tall: 0.1, shows: 0 }]],
    sleeps: [[0, {}], [0.1, {}], [0.14, { shows: 0 }], [3.1, { shows: 0 }], [3.16, {}], [LASTS.couch, {}]],
    swishes: [[0, {}], [0.7, {}], [1, { turn: 26 }], [1.35, { turn: -8 }], [1.7, { turn: 24 }], [2.1, { turn: -6 }], [2.5, { turn: 12 }], [LASTS.couch, {}]],
  },
  // It comes on, somebody changes the channel, and it goes off as an old one does.
  tv: {
    tunes: [[0, { ...OFF, shows: 0 }], [0.06, OFF], [0.2, { tall: OFF.tall }, "out"], [0.38, {}], [3.5, {}, "in"], [3.66, { tall: OFF.tall }], [3.84, OFF], [LASTS.tv, { ...OFF, shows: 0 }]],
    flips: [[0, {}], [1.5, {}], [1.52, { shows: 0 }], [LASTS.tv, { shows: 0 }]],
    waves: [[0, {}], [1.5, {}], ...[1.8, 2.1, 2.4, 2.7, 3, 3.3].map((at, i): Stop => [at, { turn: i % 2 ? 11 : -11, y: i % 2 ? 0 : -3 }]), [3.6, {}], [LASTS.tv, {}]],
  },
  "floor-lamp": {
    pulls: [[0, {}], [0.12, { y: 12 }, "out"], [0.3, {}], [1.3, {}], [1.42, { y: 12 }, "out"], [1.6, {}], [LASTS["floor-lamp"], {}]],
    shines: [[0, {}], [0.12, {}], [0.16, { shows: 0 }], [1.42, { shows: 0 }], [1.46, {}], [LASTS["floor-lamp"], {}]],
  },
  portrait: {
    // The leaf slips, and a pigeon is there before anybody sees a thing. Whoever sat for it looks shocked until the leaf is back.
    slips: [[0, {}], [0.15, { turn: -10 }, "in"], [0.55, { x: -12, y: 46, turn: -80 }], [2.2, { x: -12, y: 46, turn: -80 }], [2.7, {}], [LASTS.portrait, {}]],
    swoops: [[0, { x: 70, y: -120, shows: 0 }], [0.2, { x: 70, y: -120, shows: 0 }], [0.21, { x: 66, y: -110 }, "out"], [0.6, {}], [1.9, {}, "in"], [2.45, { x: -70, y: -120 }], [2.46, { x: -70, y: -120, shows: 0 }], [LASTS.portrait, { x: 70, y: -120, shows: 0 }]],
    calm: [[0, {}], [0.2, {}], [0.21, { shows: 0 }], [2.6, { shows: 0 }], [2.61, {}], [LASTS.portrait, {}]],
    shocked: [[0, { shows: 0 }], [0.2, { shows: 0 }], [0.21, {}], [2.6, {}], [2.61, { shows: 0 }], [LASTS.portrait, { shows: 0 }]],
  },
  "cafe-table": {
    rocks: shake(0.55, [-9, 8, -6, 4]),
    pops: [[0, { shows: 0 }], [0.45, { shows: 0 }], [0.46, {}, "out"], [0.9, { x: 22, y: -46, turn: 160 }, "in"], [1.4, { x: 40, y: 20, turn: 380, shows: 0 }], [LASTS["cafe-table"], { shows: 0 }]],
    hops: [[0, {}], [0.5, {}, "out"], [0.72, { y: -26, turn: -20 }, "in"], [0.95, {}], [LASTS["cafe-table"], {}]],
  },
  "flower-bucket": {
    rustles: shake(0.7, [-7, 7, -5, 4, -2]),
    // One petal lets go, floats down, and grows back.
    floats: [[0, {}], [0.3, { y: 4, turn: 20 }], [0.8, { x: 20, y: 22, turn: 80 }], [1.3, { x: 4, y: 40, turn: -20 }], [1.7, { x: 18, y: 55, turn: 70 }], [2, { x: 18, y: 55, turn: 70 }], [2.2, { x: 18, y: 55, turn: 70, shows: 0 }], [2.201, { wide: 0, tall: 0 }, "out"], [LASTS["flower-bucket"], {}]],
  },
  "street-pigeon": {
    struts: [[0, {}], [0.2, { y: -14, turn: -6 }, "in"], [0.4, {}], [0.6, { x: 12, turn: 16 }], [0.75, { x: 12 }], [0.9, { x: 12, turn: 16 }], [1.1, { x: 12 }], [1.6, {}], [LASTS["street-pigeon"], {}]],
  },
  // Its springs come up through the seat. On Now its cushions are off over everybody meanwhile, with all that was lost between them (furniture.ts). It only gives a little when they're back.
  sofa: {
    bounces: [[0, {}, "out"], [0.12, { tall: 0.5 }], [0.26, { tall: 1.5 }], [0.42, { tall: 0.74 }], [0.58, { tall: 1.2 }], [0.74, { tall: 0.92 }], [0.9, {}], [4.2, {}, "out"], [4.34, { tall: 0.74 }], [4.5, { tall: 1.14 }], [4.66, {}], [LASTS.sofa, {}]],
    tosses: [[0, {}], [0.1, {}, "out"], [0.46, { y: -92, turn: -46 }, "in"], [0.84, { turn: 9 }], [0.98, { y: -9, turn: -5 }], [1.1, {}], [LASTS.sofa, {}]],
    flops: [[0, {}], [0.16, {}, "out"], [0.5, { y: -78, turn: 52 }, "in"], [0.86, { turn: -9 }], [1, { y: -8, turn: 5 }], [1.12, {}], [LASTS.sofa, {}]],
    coils: [[0, { tall: 0.1, shows: 0 }], [0.13, { tall: 0.1, shows: 0 }], [0.14, { tall: 0.1 }, "out"], [0.26, { tall: 1.7 }], [0.38, { tall: 0.7 }], [0.5, { tall: 1.35 }], [0.62, { tall: 0.85 }], [0.74, { tall: 1.12 }], [0.86, {}, "in"], [1.04, { tall: 0.1 }], [1.05, { tall: 0.1, shows: 0 }], [LASTS.sofa, { tall: 0.1, shows: 0 }]],
  },
  // It goes along the rail, one after another, from the left.
  "clothes-rack": {
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`swings${i}`, [[0, {}], ...shake(1.5, [-13, 11, -8, 5, -2]).map(([at, to]): Stop => [at + 0.04 + i * 0.09, to]), [LASTS["clothes-rack"], {}]] as Stop[]])),
    hops: [[0, {}], [0.4, {}, "out"], [0.64, { y: -19, turn: -16 }, "in"], [0.88, { turn: 6 }], [0.98, { y: -4, turn: -3 }], [1.08, {}], [LASTS["clothes-rack"], {}]],
  },
  // It spins into another color, and back into its own.
  "dress-form": {
    twirls: [[0, {}, "in"], [0.2, { wide: 0.14 }, "out"], [0.4, { wide: -1 }, "in"], [0.58, { wide: -0.14 }, "out"], [0.8, {}], [2.4, {}, "in"], [2.6, { wide: 0.14 }, "out"], [2.8, { wide: -1 }, "in"], [2.98, { wide: -0.14 }, "out"], [LASTS["dress-form"], {}]],
    red: [[0, {}], [0.2, {}], [0.201, { shows: 0 }], [2.98, { shows: 0 }], [2.981, {}], [LASTS["dress-form"], {}]],
    blue: [[0, { shows: 0 }], [0.2, { shows: 0 }], [0.201, {}], [2.98, {}], [2.981, { shows: 0 }], [LASTS["dress-form"], { shows: 0 }]],
  },
  // The cork goes, all of the glasses fill up and more, and on Now each of them flies to somebody (furniture.ts).
  "champagne-cart": {
    rocks: [...shake(0.5, [-7, 8, -10, 11, -9]), [0.52, { y: 5 }], [0.7, { y: -3, turn: -3 }], [1, { turn: 3 }], [1.4, { turn: -2 }], [1.8, {}], [LASTS["champagne-cart"], {}]],
    cork: [[0, {}], [0.499, {}], [0.5, { shows: 0 }], [4.8, { shows: 0 }], [5, {}], [LASTS["champagne-cart"], {}]],
    froth: [[0, { shows: 0 }], [0.5, { shows: 0 }], [0.56, {}], [2.3, {}], [2.6, { shows: 0 }], [LASTS["champagne-cart"], { shows: 0 }]],
    pops: [[0, { shows: 0 }], [0.499, { shows: 0 }], [0.5, {}, "out"], [0.95, { x: 20, y: -46, turn: 160 }, "in"], [1.45, { x: 38, y: 20, turn: 380, shows: 0 }], [LASTS["champagne-cart"], { shows: 0 }]],
    // It looks as if all of it is about to come down.
    totters: [[0, {}], [0.95, {}], ...shake(1, [4, -5, 5, -3]).map(([at, { turn = 0 }]): Stop => [at + 0.951, { lean: turn }]), [LASTS["champagne-cart"], {}]],
    spills: [[0, { shows: 0 }], [1, { shows: 0 }], [1.2, {}], [1.85, {}], [2.05, { shows: 0 }], [LASTS["champagne-cart"], { shows: 0 }]],
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`glass${i}`, [[0, {}], [1.95 + i * 0.07, {}, "out"], [2.15 + i * 0.07, { y: -13, turn: i % 2 ? 9 : -9 }, "in"], [2.35 + i * 0.07, {}], [LASTS["champagne-cart"], {}]] as Stop[]])),
  },
  "dressing-table": {
    ...Object.fromEntries([0, 1, 2].map((n) => [`glow${n}`, [[0, { shows: 0 }], ...Array.from({ length: 6 }, (_, i) => 0.1 + n * 0.14 + i * 0.42).flatMap((at): Stop[] => [[at, { shows: 0 }], [at + 0.04, {}], [at + 0.2, {}], [at + 0.26, { shows: 0 }]]), [LASTS["dressing-table"], { shows: 0 }]] as Stop[]])),
    puffs: [[0, {}], [0.12, { tall: 0.8, wide: 1.12 }], [0.3, { tall: 1.08 }], [0.42, {}], [0.55, { tall: 0.8, wide: 1.12 }], [0.72, { tall: 1.08 }], [0.85, {}], [LASTS["dressing-table"], {}]],
  },
  // One flash, and then somebody likes it.
  "ring-light": {
    flares: [[0, {}], [0.3, { turn: 20 }], [0.7, { turn: 70 }], [LASTS["ring-light"], {}]],
    snaps: [[0, { shows: 0 }], [0.3, { shows: 0 }], [0.34, {}], [0.42, {}], [0.7, { shows: 0 }], [LASTS["ring-light"], { shows: 0 }]],
    likes: [[0, { wide: 0.1, tall: 0.1, shows: 0 }], [0.8, { wide: 0.1, tall: 0.1, shows: 0 }], [0.81, { wide: 0.1, tall: 0.1 }, "out"], [1, { wide: 1.25, tall: 1.25 }], [1.14, {}], [1.9, { y: -6 }], [2.4, { y: -20, shows: 0 }], [LASTS["ring-light"], { wide: 0.1, tall: 0.1, shows: 0 }]],
  },
  bouquet: {
    rustles: shake(0.8, [-6, 6, -4, 3, -1]),
    // One petal lets go, floats down, and grows back.
    floats: [[0, {}], [0.3, { y: 5, turn: 20 }], [0.8, { x: 22, y: 36, turn: 80 }], [1.3, { x: -2, y: 74, turn: -20 }], [1.8, { x: 24, y: 112, turn: 70 }], [2.2, { x: 24, y: 139, turn: 80 }], [2.4, { x: 24, y: 139, turn: 80, shows: 0 }], [2.401, { wide: 0, tall: 0 }, "out"], [LASTS.bouquet, {}]],
  },
  gondolier: {
    rocks: [[0, {}], [0.4, { turn: 4 }], [0.9, { turn: -3 }], [1.4, { turn: 2.5 }], [1.9, { turn: -1.5 }], [LASTS.gondolier, {}]],
    strokes: [[0, {}], [0.45, { turn: 22 }], [0.95, { turn: -14 }], [1.45, { turn: 20 }], [1.95, { turn: -8 }], [LASTS.gondolier, {}]],
  },
  "model-in-red": STRUTS,
  "model-in-teal": STRUTS,
  "model-in-yellow": STRUTS,
  houseplant: {
    rustles: shake(0.8, [-5, 5, -4, 3, -1]),
    // One leaf lets go, floats down from side to side, and grows back.
    floats: [[0, {}], [0.3, { y: 6, turn: 8 }], [0.8, { x: 26, y: 40, turn: 60 }], [1.3, { x: -8, y: 84, turn: -10 }], [1.8, { x: 20, y: 128, turn: 50 }], [2.3, { x: 20, y: 128, turn: 50 }], [2.5, { x: 20, y: 128, turn: 50, shows: 0 }], [2.501, { wide: 0, tall: 0 }, "out"], [LASTS.houseplant, {}]],
  },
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
