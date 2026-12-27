import type { Mood } from "./boxes.ts";
import { BELOW, type HatSize } from "./hat.ts";
import { type Hair, type Outfit, tuckOf, tuckedIn } from "./outfit.ts";
import { type Piece, crest, seatOf } from "./pile.ts";

// The crabs climbing on a box: the ones on the box itself, on the face, and on the popcorn, each picked by itself (`crabs` in
// shared/outfit.ts). They aren't part of those drawings, because popcorn that hits the box knocks some of them off (shared/toss.ts). This
// says where each one is. How they look is in web/src/outlast.ts. Places are in the units of the drawing.

/** Everything that has crabs on it when it's `crabs`, and the shape the popcorn is in. */
export type Worn = Pick<Outfit, "body" | "print" | "face" | "hat"> & { shape: Hair };
export interface Crab {
  /** The same for as long as the box holds the same answer, wherever the crab has moved to. */
  id: string;
  on: "print" | "face" | "hat";
  kind: "rusty" | "spooky" | "sandy";
  /** Climbing, holding on by one claw, or standing there with both claws up. */
  pose: "climb" | "hang" | "proud";
  /** Which claw is further up. */
  lead: 1 | -1;
  x: number;
  y: number;
  /** In degrees, and 0 is straight up. */
  turn: number;
  /** How big it is. At 1 it's about 34 across. */
  k: number;
}
type Place = [kind: Crab["kind"], pose: Crab["pose"], x: number, y: number, turn: number, k: number];

/** Every crab on a box when none has been knocked off. The ones on the popcorn go by `heap`, which is what's there now. */
export function crabsOn({ body, print, face, shape, hat }: Worn, mood: Mood, heap: readonly Piece[]): Crab[] {
  const all: Crab[] = [];
  const add = (on: Crab["on"], places: Place[]) => places.forEach(([kind, pose, x, y, turn, k], i) => all.push({ id: `${on}${i}`, on, kind, pose, lead: i % 2 ? -1 : 1, x, y, turn, k }));
  // Up the sides, half off the edge, and over the rim. A lid comes down lower than the rim does, and they hold on under it.
  const rim = mood === "out" ? 12 : 0;
  if (print === "crabs")
    add("print", [
      ["rusty", "climb", 28, 130, -10, 0.95], ["spooky", "climb", 20, 103, -14, 0.82], ["sandy", "climb", 33, 75 + rim, 6, 0.64], ["sandy", "climb", 60, 139, 8, 0.72],
      ["rusty", "hang", 9, 78 + rim / 2, 16, 0.66], ["spooky", "climb", 92, 131, 12, 0.92], ["rusty", "climb", 99, 95, 10, 0.76], ["spooky", "climb", 85, 74 + rim, -8, 0.6],
    ]);
  if (face === "crabs") add("face", [["rusty", "climb", 37, 112, 16, 0.56], ["sandy", "climb", 60, 84, -10, 0.5], ["spooky", "climb", 83, 109, -14, 0.56]]);
  if (hat === "crabs") add("hat", mood === "in" ? onPopcorn(seatOf(shape, mood)[0], heap) : AROUND[mood]);
  // What isn't on the popcorn or the face is on the body.
  for (const c of all) if (c.on === "print" || (c.on === "hat" && mood !== "in")) c.x = tuckedIn(body, c.x);
  // A narrow bag has no rim, so they hold on lower down, clear of the kernels.
  if (hat === "crabs" && mood === "wait" && tuckOf(body)) for (const c of all) if (c.on === "hat") c.y += 4;
  return all;
}
/** They stay off the kernels and the front of the lid, which say what someone's answer is. */
const AROUND: Record<Exclude<Mood, "in">, Place[]> = {
  wait: [["spooky", "climb", 14, 62, 24, 0.74], ["rusty", "climb", 106, 62, -24, 0.78], ["sandy", "climb", 51, 71, 6, 0.5], ["rusty", "climb", 69, 71, -6, 0.5]],
  out: [["spooky", "climb", 21, 55, 34, 0.7], ["sandy", "climb", 99, 55, -34, 0.7], ["rusty", "proud", 60, 40, 0, 1.05]],
};
/** One at the top, and the rest on their way up to it. `x` is where a hat would go. */
function onPopcorn(x: number, heap: readonly Piece[]): Place[] {
  const top = (at: number) => crest(heap, at);
  // At the edge of the popcorn, headed up the slope there.
  const edge = (at: number, up: number) => up * Math.min(62, 24 + Math.abs((Math.atan2(top(at + 8) - top(at - 8), 16) * 180) / Math.PI) * 0.5);
  const edges: Place[] = [["spooky", "climb", 28, top(28) + 3, edge(28, 1), 0.8], ["rusty", "climb", 91, top(91) + 3, edge(91, -1), 0.84]];
  return [
    // Popcorn that's all to one side has its top there, and the one at the top would hide this one.
    ...edges.filter(([, , at]) => Math.abs(at - x) > 17),
    // These come down when the popcorn does.
    ["sandy", "climb", 50, Math.max(50, top(50) + 9), 16, 0.66],
    ["spooky", "climb", 69, Math.max(37, top(69) + 9), -14, 0.7],
    ["rusty", "climb", 21, 60, 18, 0.66],
    ["sandy", "climb", 99, 60, -20, 0.66],
    ["rusty", "proud", x, top(x) - 5, 0, 1.06],
  ];
}

/** How far a crab goes to each side, and how far down its feet are. */
const HALF = 16, FEET = 13;
/** For the hat that a crab is once it has been knocked off (shared/hat.ts): one that stands on its feet. */
export const sizeOf = (k: number): HatSize => [HALF * k, FEET * k * 2 - BELOW];
