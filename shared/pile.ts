import { KERNELS, type Mood } from "./boxes.ts";
import { type Hair, type IdOf, type Outfit, shapeOf, tuckedIn } from "./outfit.ts";

// What's in one popcorn box while people pull pieces off it and drop others on: which of its own are still there, what has
// landed on top, and how far the hat has come down. Everything is in the units of the drawing (Box, web/src/popcorn.tsx), where y goes down.

export type Flavor = IdOf<"flavor">;
export interface Piece {
  /** Its place in the heap, or from LANDED up for one that landed on it. */
  id: number;
  x: number;
  y: number;
  r: number;
  /** Whose popcorn it was, when it came from somebody else's box. */
  flavor?: Flavor;
}
const LANDED = 1000;
/** How low a piece sits with nothing under it: just inside the rim. */
const RIM = 57;
/** How many can land on a full box. After that they roll off. */
export const MOST_ON_TOP = 6;
const byHeight = (a: Piece, b: Piece) => b.y - a.y;

/** What a box holds when nobody has touched it, back to front. The pieces that hang down over the front of the box come last. */
export function fullHeap(shape: Hair, mood: Mood, body: Outfit["body"]): Piece[] {
  if (mood === "out") return [];
  if (mood === "wait") return KERNELS.map(([x, y], id) => ({ id, x: tuckedIn(body, x), y, r: 7 }));
  const { back, front = [] } = shapeOf(shape);
  return [...back, ...front].map(([x, y, r], id) => ({ id, x, y, r }));
}
/** How many of a shape's pieces are behind the front of the box. */
export const behindOf = (shape: Hair) => shapeOf(shape).back.length;

/** How high popcorn comes at `x`, or the rim where there's none. */
export const crest = (heap: readonly Pick<Piece, "x" | "y" | "r">[], x: number) => Math.min(58, ...heap.filter((p) => Math.abs(p.x - x) < p.r).map((p) => p.y - Math.sqrt(p.r ** 2 - (p.x - x) ** 2)));
/** Where a hat sits when nothing has been taken: on the popcorn, on the kernels or on the lid. x, y and how far it's turned. */
export const seatOf = (shape: Hair, mood: Mood): [x: number, y: number, turn: number] => (mood === "in" ? shapeOf(shape).hat : [60, mood === "wait" ? 44 : 47, 0]);
/** How far to each side of the middle of a hat popcorn or a kernel can be and still hold it up. */
const BRIM = 15;
/** How far down a hat can go before the box itself holds it, on its rim. */
export const HAT_STOPS = 56;

export class Pile {
  private gone = new Set<number>();
  private landed: (Piece & { speed: number })[] = [];
  /** Other people's popcorn that has filled a gap. */
  private filled = new Map<number, Flavor>();
  private next = LANDED;
  private own: Piece[];
  /** Where a hat sits when nothing has been taken, and how high what's under it is. Null on a lid, which holds it up whatever happens. */
  private hatAt: { x: number; y: number; under: number } | null = null;
  /** How far down from there the hat is now. */
  hat = 0;
  private hatSpeed = 0;
  constructor(shape: Hair, mood: Mood, body: Outfit["body"]) {
    this.own = fullHeap(shape, mood, body);
    if (mood !== "out") {
      const [x, y] = seatOf(shape, mood);
      this.hatAt = { x, y, under: this.top(x) };
    }
  }

  /** Everything in it, back to front. */
  get pieces(): Piece[] {
    return [...this.landed, ...this.own.filter((p) => !this.gone.has(p.id)).map((p) => (this.filled.has(p.id) ? { ...p, flavor: this.filled.get(p.id) } : p))];
  }
  /** What a duster takes off it: what has landed on top, and anybody else's popcorn that has filled a gap. */
  get extra(): Piece[] {
    return this.pieces.filter((p) => p.id >= LANDED || this.filled.has(p.id));
  }
  /** How many of its own there are when none are missing. */
  get whole() {
    return this.own.length;
  }
  /** Some of its own are missing. */
  get short() {
    return this.gone.size > 0;
  }

  /** How high something at `x` rests on `on`, or on the rim when none of it is underneath. */
  rest(x: number, r: number, on: Piece[] = this.pieces): number {
    let y = RIM;
    for (const p of on) {
      const across = Math.abs(x - p.x), reach = (r + p.r) * 0.72;
      if (across < reach) y = Math.min(y, p.y - Math.sqrt(reach * reach - across * across));
    }
    return y;
  }
  /** The top of what's under a hat at `x`. */
  private top(x: number): number {
    return Math.min(RIM, ...this.pieces.filter((p) => Math.abs(p.x - x) < BRIM).map((p) => p.y - p.r));
  }

  /** The nearest piece with nothing on top of it. */
  nearest(x: number, y: number): Piece | null {
    const all = this.pieces;
    const free = all.filter((p) => !all.some((o) => o.y < p.y - 5 && Math.abs(o.x - p.x) < (p.r + o.r) * 0.55));
    const away = (p: Piece) => Math.hypot(p.x - x, p.y - y);
    return free.sort((a, b) => away(a) - away(b))[0] ?? null;
  }

  /** Takes one out. Null when it's already gone: another finger, or something thrown, got to it first. */
  take(id: number): Piece | null {
    const p = this.pieces.find((o) => o.id === id);
    if (!p) return null;
    if (id < LANDED) this.gone.add(id);
    else this.landed = this.landed.filter((o) => o.id !== id);
    this.filled.delete(id);
    return p;
  }

  /** Puts back the lowest one that's missing. Answers which, or null when none are. */
  grow(): number | null {
    const back = this.own.filter((p) => this.gone.has(p.id)).sort(byHeight)[0];
    if (!back) return null;
    this.gone.delete(back.id);
    return back.id;
  }

  /** One lands at `x`: in a gap if there is one, otherwise on top, wherever is lowest near there. Answers which it is now, or null when there's no room. */
  land(x: number, flavor?: Flavor): number | null {
    const gap = this.grow();
    if (gap !== null) {
      if (flavor) this.filled.set(gap, flavor);
      return gap;
    }
    if (this.landed.length >= MOST_ON_TOP) return null;
    const [at] = [-16, -8, 0, 8, 16].map((d) => Math.max(30, Math.min(90, x + d))).map((to) => ({ x: to, y: this.rest(to, 12) })).sort((a, b) => b.y - a.y);
    const p = { id: this.next++, ...at, r: 12, flavor, speed: 0 };
    this.landed.push(p);
    return p.id;
  }

  /**
   * Moves what has landed, and the hat, to where they now rest: down when something under them has gone, up when something has grown
   * back or landed. Without this they hang in the air. Answers whether anything is still moving, and how hard one came down.
   */
  settle(dt: number): { moving: boolean; thud: number } {
    let moving = false, thud = 0;
    /** One step of something at `y` toward `to`, down with gravity or up with a push. */
    const step = (y: number, speed: number, to: number): [y: number, speed: number] => {
      if (Math.abs(y - to) <= 0.05) return [y, 0];
      moving = true;
      if (y > to) return [y + (to - y) * Math.min(1, dt * 20), 0];
      const v = speed + 700 * dt, next = Math.min(to, y + v * dt);
      if (next < to) return [next, v];
      thud = Math.max(thud, v);
      return [to, 0];
    };
    const under = this.pieces.filter((p) => p.id < LANDED);
    for (const p of [...this.landed].sort(byHeight)) {
      [p.y, p.speed] = step(p.y, p.speed, this.rest(p.x, p.r, under));
      under.push(p);
    }
    if (this.hatAt) {
      const { x, y, under: full } = this.hatAt;
      [this.hat, this.hatSpeed] = step(this.hat, this.hatSpeed, Math.min(HAT_STOPS - y, this.top(x) - full));
    }
    return { moving, thud };
  }
}
