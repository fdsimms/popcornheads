import { pourAt } from "./stir.ts";
import type { Bit, Hooks, Toss, Tub } from "./toss.ts";
import { DOUSES } from "./wet.ts";

// The ferro rod out of the tray, which is only there in the jungle (tools.ts; the owner's idea, 27 December 2026). Striking it throws sparks, and loose popcorn
// that catches them burns, sets what's beside it on fire, and falls apart. It takes a few strikes. What's in a box never burns, because how full it is is
// somebody's answer, and nobody loses a hat in it. Each phone burns only what's lying about on it, as each only cleans up its own.

export interface Lit { at: number; lasts: number; x: number; y: number; /** How big the flame in front of it is, from 0 to 1. Lying down, it's part of a bigger fire instead. */ front: number }
/**
 * Pieces that burn close together make one fire (the owner's choice, 27 December 2026, over a little flame for each): where its foot is, how much is burning in
 * it, how big it has got, how wide it is, and how far up the flames at its sides are.
 */
export interface Blaze { id: number; x: number; y: number; k: number; wide: number; sides: [number, number]; many: number }
interface Lies { l: Lit; b: Bit; id: number; up: number }

/** How far from the rod something can catch, how close together two burn as one fire, and how near the next piece is that catches quickly, or from an ember, in pixels with boxes 64 pixels wide. */
const REACH = 78, JOINS = 46, TOUCHES = 34, EMBERS = 96;
/** How many can be in one fire. */
const MOST = 6;
/** How fast the rod has to go for a spark, in pixels a second. */
const STRIKES = 340;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Fire {
  /** What's burning, by piece. */
  lit = new Map<number, Lit>();
  /** How black each piece is, from 0 to 1. One that was put out stays as it is. */
  black = new Map<number, number>();
  blazes: Blaze[] = [];
  private heat = new Map<number, number>();
  private made = 0;
  private toss: Toss;
  private hooks: Hooks;
  constructor(toss: Toss, hooks: Hooks) {
    this.toss = toss;
    this.hooks = hooks;
  }
  get burning() {
    return this.lit.size > 0 || this.blazes.length > 0;
  }
  has = (b: { id: number }) => this.lit.has(b.id);
  /** How much the page is lit up by it. */
  get glow() {
    return Math.min(1, this.lit.size * 0.09);
  }
  private get size() {
    return Math.max(1, this.toss.size);
  }

  // ===== Striking it =====

  private ready = true;
  private way: [number, number] = [0, 0];
  /** The rod's tip is at this place, going this fast. Each time it changes direction is a new stroke. Answers whether it struck. */
  stroke(x: number, y: number, vx: number, vy: number): boolean {
    const fast = Math.hypot(vx, vy);
    if (fast > 120 && vx * this.way[0] + vy * this.way[1] <= 0) [this.ready, this.way] = [true, [vx, vy]];
    if (!this.ready || fast < STRIKES || this.toss.paused) return false;
    this.ready = false;
    this.strike(x, y, vx / fast, vy / fast);
    return true;
  }
  private strike(x: number, y: number, ux: number, uy: number) {
    const { toss, hooks } = this;
    hooks.sparks?.(x, y, ux, uy);
    const near = toss.bits.filter((b) => !this.has(b) && !b.going && !b.beak && !b.held && (this.black.get(b.id) ?? 0) < 0.8).map((b) => ({ b, far: Math.hypot(b.x - x, (b.y - y) * 0.8) }));
    near.filter((o) => o.far < REACH * this.size).sort((a, b) => a.far - b.far).slice(0, 2).forEach(({ b }, i) => {
      const heat = (this.heat.get(b.id) ?? 0) + (i ? 0.5 : 1);
      this.heat.set(b.id, heat);
      if (heat >= 3 || (heat >= 2 && toss.between(0, 1) < 0.4)) this.light(b);
      // It smokes before it catches.
      else toss.later(0.16, () => hooks.smoke?.(b.x, b.y - 6, 0.8));
    });
  }
  light(b: Bit) {
    if (!this.has(b)) this.lit.set(b.id, { at: this.toss.clock, lasts: this.toss.between(3.4, 5.4), x: b.x, y: b.y, front: 0 });
  }
  private out(id: number) {
    const l = this.lit.get(id);
    if (!l) return;
    this.lit.delete(id);
    this.heat.delete(id);
    this.hooks.smoke?.(l.x, l.y - 8, 1.3);
  }

  // ===== What it does to people, and the vacuum =====

  /** A piece hit them. One that's on fire goes out, and makes them cough. */
  hits(t: Tub, b: Bit) {
    if (!this.lit.delete(b.id)) return;
    this.heat.delete(b.id);
    const { toss, hooks } = this, at = (x: number, y: number) => [t.spot.x + x * t.spot.k, t.spot.y + y * t.spot.k] as const;
    t.ouchTill = toss.clock + 0.7;
    for (let i = 0; i < 6; i++) toss.later(i * 0.07, () => hooks.smoke?.(...at(60 + toss.between(-30, 30), 70 - i * 7), 2.2 * Math.max(0.5, t.spot.k)));
    toss.later(0.22, () => hooks.word?.(...at(60, 20), "Cough!", 1.1));
  }
  /** The vacuum took it in, here. */
  gulped(b: Bit, x: number, y: number) {
    if (!this.lit.delete(b.id)) return;
    for (const i of [0, 1, 2, 3]) this.toss.later(i * 0.09, () => this.hooks.smoke?.(x + i * 9, y - 10 - i * 6, 1.9));
  }

  // ===== Each frame =====

  tick(dt: number) {
    if (!this.burning && !this.black.size && !this.heat.size) return;
    const { toss } = this, u = this.size, here = new Map(toss.bits.map((b) => [b.id, b]));
    for (const kept of [this.black, this.heat]) for (const id of kept.keys()) if (!here.has(id)) kept.delete(id);
    const pours = pourAt(toss.stirredFor("rain")) > DOUSES, drops = toss.props.filter((p) => p.kind === "drop" || p.kind === "water");
    for (const [id, l] of [...this.lit]) {
      const b = here.get(id), age = toss.clock - l.at;
      // It went into a box, or a bird has it.
      if (!b || b.going || b.beak) {
        this.out(id);
        continue;
      }
      [l.x, l.y] = [b.x, b.y];
      if ((pours && toss.between(0, 1) < dt * 5) || drops.some((d) => Math.hypot(d.x - b.x, d.y - b.y) < 26 * u)) {
        this.out(id);
        continue;
      }
      if (!b.popped && !b.half && age > 0.45) {
        toss.pop(b);
        Object.assign(b, { vx: b.vx + toss.between(-130, 130), on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: false });
      }
      this.black.set(id, Math.max(this.black.get(id) ?? 0, Math.min(1, (age / l.lasts) * 1.2)));
      if (toss.between(0, 1) < dt * 0.9) this.hooks.smoke?.(b.x + toss.between(-4, 4), b.y - 22 * u, 1.1);
      if (age > l.lasts && !b.held) {
        this.lit.delete(id);
        this.hooks.smoke?.(b.x, b.y - 6, 1.5);
        this.hooks.ash?.(b.x, b.y);
        toss.remove(b);
        continue;
      }
      if (age > 0.35) this.spread(b, dt, u);
    }
    this.gather(here, dt);
  }
  private spread(b: Bit, dt: number, u: number) {
    const { toss } = this;
    for (const o of toss.bits) {
      if (o === b || this.has(o) || o.going || o.beak || o.held || (this.black.get(o.id) ?? 0) > 0.95) continue;
      const far = Math.hypot(o.x - b.x, o.y - b.y);
      // What it touches catches soon. What's further off waits for an ember.
      if (toss.between(0, 1) < (far < TOUCHES * u ? dt * 2.6 : far < EMBERS * u ? dt * 0.24 : 0)) this.light(o);
    }
    // Hats and crabs that are lying there hop out of the way.
    for (const { loose: o } of toss.fallen) if (o.on && !o.back && !o.hop && Math.hypot(o.x - b.x, o.y - b.y) < 40 * u) Object.assign(o, { on: null, vy: -430, vx: (Math.sign(o.x - b.x) || 1) * 130 });
  }
  /** How strongly each piece burns: it catches, and dies down before it's ash. */
  strength(l: Lit) {
    const s = this.toss.clock - l.at;
    return Math.min(1, s / 0.3) * clamp((l.lasts - s) / 0.9, 0.3);
  }
  /** Sorts what's burning into fires, and has them grow, shrink and drift instead of jumping. */
  private gather(here: Map<number, Bit>, dt: number) {
    const near = JOINS * this.size, ease = Math.min(1, dt * 7);
    const lying = [...this.lit].flatMap(([id, l]): Lies[] => {
      const b = here.get(id);
      return b && !b.held && Math.hypot(b.vx, b.vy) < 170 ? [{ id, l, b, up: this.strength(l) }] : [];
    });
    const had = new Map(this.blazes.map((f): [Blaze, Lies[]] => [f, []]));
    for (const o of lying) {
      const far = (f: Blaze) => Math.hypot(f.x - o.b.x, (f.y - o.b.y) * 0.6);
      let [home] = [...had.keys()].filter((f) => far(f) < near && had.get(f)!.length < MOST).sort((a, b) => far(a) - far(b));
      if (!home) had.set((home = { id: this.made++, x: o.b.x, y: o.b.y, k: 0, wide: 0, sides: [0, 0], many: 0 }), []);
      had.get(home)!.push(o);
    }
    // Two that have grown into each other go on as the bigger one.
    const fires = [...had.keys()].sort((a, b) => had.get(b)!.length - had.get(a)!.length);
    for (const [i, a] of fires.entries()) for (const b of fires.slice(i + 1)) {
      const mine = had.get(a)!, its = had.get(b)!;
      if (mine.length && its.length && mine.length + its.length <= MOST && Math.hypot(a.x - b.x, (a.y - b.y) * 0.6) < near * 0.8) mine.push(...its.splice(0));
    }
    for (const [f, of] of had) {
      // One that has only just caught is at 0.
      const much = of.reduce((n, o) => n + o.up, 0), mean = (what: (o: Lies) => number) => of.reduce((n, o) => n + what(o) * (much ? o.up / much : 1 / of.length), 0), more = Math.max(0, much - 1);
      if (of.length) {
        const x = mean((o) => o.b.x), y = mean((o) => o.b.y), goes = f.k ? ease : 1;
        [f.x, f.y] = [f.x + (x - f.x) * goes, f.y + (y - f.y) * goes];
        f.wide += (Math.sqrt(mean((o) => (o.b.x - x) ** 2)) - f.wide) * ease;
      }
      // A bigger mess makes a bigger fire, up to a point.
      f.k += ((of.length ? Math.min(2.3, 1.12 * Math.max(0.3, much) ** 0.42) : 0) - f.k) * ease;
      f.sides = [f.sides[0] + (Math.min(1, more / 1.2) - f.sides[0]) * ease, f.sides[1] + (Math.min(1, more / 2.4) - f.sides[1]) * ease];
      f.many = of.length;
    }
    this.blazes = [...had.keys()].filter((f) => f.many || f.k > 0.06);
    // Only what's in the air or in a hand has a flame of its own.
    for (const [id, l] of this.lit) l.front += ((lying.some((o) => o.id === id) ? 0 : 1) - l.front) * ease;
  }
}
