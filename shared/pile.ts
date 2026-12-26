import { HEAPS, KERNELS, type Mood } from "./boxes.ts";

// What's in one popcorn box while people pull pieces off it and drop others on: which of its own are still there, and what has
// landed on top. Everything is in the units of the drawing (Box, web/src/popcorn.tsx), where y goes down.

export interface Piece {
  /** Its place in the heap, or from LANDED up for one that landed on it. */
  id: number;
  x: number;
  y: number;
  r: number;
}
const LANDED = 1000;
/** How low a piece sits with nothing under it: just inside the rim. */
const RIM = 52;
/** How many can land on a full box. After that they roll off. */
export const MOST_ON_TOP = 6;
const byHeight = (a: Piece, b: Piece) => b.y - a.y;

export class Pile {
  private gone = new Set<number>();
  private landed: (Piece & { speed: number })[] = [];
  private next = LANDED;
  private own: Piece[];
  constructor(box: number, mood: Mood) {
    const heap = HEAPS[box] ?? HEAPS[0];
    this.own = mood === "in" ? heap.map(([x, y, r], id) => ({ id, x, y, r })) : mood === "wait" ? KERNELS.map(([x, y], id) => ({ id, x, y, r: 9 })) : [];
  }

  /** Everything in it, back to front. */
  get pieces(): Piece[] {
    return [...this.landed, ...this.own.filter((p) => !this.gone.has(p.id))];
  }
  /** Some of its own are missing, so the inside of the box shows. */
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
  land(x: number): number | null {
    const filled = this.grow();
    if (filled !== null) return filled;
    if (this.landed.length >= MOST_ON_TOP) return null;
    const [at] = [-16, -8, 0, 8, 16].map((d) => Math.max(30, Math.min(90, x + d))).map((to) => ({ x: to, y: this.rest(to, 12) })).sort((a, b) => b.y - a.y);
    const p = { id: this.next++, ...at, r: 12, speed: 0 };
    this.landed.push(p);
    return p.id;
  }

  /**
   * Moves what has landed to where it now rests: down when something under it has gone, up when something has grown back. Without
   * this it hangs in the air. Answers whether anything is still moving, and how hard one came down.
   */
  settle(dt: number): { moving: boolean; thud: number } {
    let moving = false, thud = 0;
    const under = this.pieces.filter((p) => p.id < LANDED);
    for (const p of [...this.landed].sort(byHeight)) {
      const to = this.rest(p.x, p.r, under);
      if (p.y < to - 0.05) {
        p.speed += 700 * dt;
        p.y = Math.min(to, p.y + p.speed * dt);
        if (p.y === to) [thud, p.speed] = [Math.max(thud, p.speed), 0];
        moving = true;
      } else if (p.y > to + 0.05) {
        p.y += (to - p.y) * Math.min(1, dt * 20);
        p.speed = 0;
        moving = true;
      } else p.speed = 0;
      under.push(p);
    }
    return { moving, thud };
  }
}
