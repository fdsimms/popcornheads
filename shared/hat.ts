// What a hat does when popcorn hits it: it wobbles, and when it's hit hard enough it comes off, tumbles away, lies there a moment and
// jumps back on. It knows of nothing but itself. shared/toss.ts says when it's hit, and what's there for it to land on. Which hats do
// this is `sits` in shared/outfit.ts. Places are in pixels, as in toss.ts, and turns are in radians.

export const GRAVITY = 1650;
/** How fast something has to be going to knock a hat off, in pixels a second. Popcorn that only falls on one from the top of a phone isn't. */
export const KNOCK = 1200;
/** How long it lies there before it starts back, and the longest it's gone whatever happens to it, in seconds. */
const LIES = 1.1, AWAY = 5;
/** How far above its place it comes down from. */
const ABOVE = 80;
/** The furthest it tips without coming off. */
const TIP = 0.4;

/** How big a hat is, in the units of the drawing: from its middle to each side, and how tall. */
export type HatSize = readonly [half: number, tall: number];
/** How far the drawing of a hat comes below the middle of its brim. */
export const BELOW = 6;
/** How far up from the middle of its brim the middle of a hat is. */
export const middleOf = ([, tall]: HatSize) => (tall - BELOW) / 2;

/** What a loose hat can land on. */
export interface Ground { w: number; floor: number; shelf: { y: number; left: number; right: number } | null }
/** A hat that has come off. `x` and `y` are the middle of it. */
export interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  /** How many pixels one of the drawing's units is. */
  k: number;
  /** What it's lying on. */
  on: "floor" | "shelf" | null;
  /** How long it has been off, and how much of that it has been lying on something. */
  gone: number;
  lain: number;
  /** Its jump back: where from, how fast up, and how long it takes. */
  back: { x: number; y: number; vy: number; turn: number; far: number; at: number; takes: number } | null;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class Hat {
  /** How far it's tipped over. */
  tip = 0;
  private speed = 0;
  /** Where it is while it's off. */
  loose: Loose | null = null;
  readonly size: HatSize | null;
  private tied: boolean;
  /** `size` is null for one that's part of the box, which nothing hits. One that's `tied` wobbles, but never comes off. */
  constructor(size: HatSize | null, tied = false) {
    this.size = size;
    this.tied = tied;
  }

  /** There's a hat on the box for something to hit. */
  get on(): boolean {
    return !!this.size && !this.loose;
  }
  get settled(): boolean {
    return !this.loose && !this.tip && !this.speed;
  }

  /** Something makes it wobble, this fast. */
  nudge(speed: number) {
    if (this.on) this.speed = clamp(this.speed + speed, -5, 5);
  }

  /**
   * Whether something round at `x`, `y` is touching it, when the middle of its brim is at `at`: which way is out, and how far that is.
   * To what hits it, every hat is a dome, so nothing can come to rest on top of one.
   */
  touch(x: number, y: number, r: number, at: [x: number, y: number], k: number): { nx: number; ny: number; deep: number } | null {
    if (!this.size || this.loose) return null;
    const w = this.size[0] * k + r, h = this.size[1] * k + r, dx = x - at[0] || 0.01, dy = y - at[1];
    const q = Math.hypot(dx / w, dy / h);
    if (dy > 0 || q >= 1) return null;
    const [gx, gy] = [dx / w ** 2, dy / h ** 2], g = Math.hypot(gx, gy);
    return { nx: gx / g, ny: gy / g, deep: ((1 - q) * q) / g };
  }

  /** It comes off, from where the middle of its brim was, at a speed. False when it's tied on. */
  knock(at: [x: number, y: number], turn: number, k: number, [vx, vy, spin]: [vx: number, vy: number, spin: number]): boolean {
    if (!this.size || this.loose || this.tied) return false;
    const up = middleOf(this.size) * k, a = turn + this.tip;
    this.loose = { x: at[0] + Math.sin(a) * up, y: at[1] - Math.cos(a) * up, vx, vy, turn: a, spin, k, on: null, gone: 0, lain: 0, back: null };
    this.tip = this.speed = 0;
    return true;
  }
  /** Straight back where it goes. */
  putBack() {
    this.loose = null;
    this.tip = this.speed = 0;
  }

  /** How far from the middle of it to the ground, when it's turned that far. */
  private down(turn: number, k: number): number {
    const [half, tall] = this.size!;
    return (Math.abs(Math.cos(turn)) * (tall + BELOW) * 0.5 + Math.abs(Math.sin(turn)) * half) * k;
  }

  /** Moves it on by `dt` seconds. `at` is where the middle of its brim goes, and `turn` how far it's turned there. Answers whether it has just landed back on. */
  tick(dt: number, ground: Ground, at: [x: number, y: number], turn: number): boolean {
    const l = this.loose;
    if (!l) {
      this.speed += (-this.tip * 190 - this.speed * 6.5) * dt;
      this.tip = clamp(this.tip + this.speed * dt, -TIP, TIP);
      if (Math.abs(this.tip) < 0.004 && Math.abs(this.speed) < 0.06) this.tip = this.speed = 0;
      return false;
    }
    l.gone += dt;
    if (l.back) return this.jump(l, dt, at, turn);
    for (let i = 0; i < 4; i++) this.tumble(l, dt / 4, ground);
    if (l.on) l.lain += dt;
    if (l.lain > LIES || l.gone > AWAY) {
      const to = this.seat(at, turn, l.k), rise = Math.max(0, l.y - to[1]) + ABOVE, fall = rise - (l.y - to[1]);
      const takes = Math.sqrt((2 * rise) / GRAVITY) + Math.sqrt((2 * fall) / GRAVITY);
      // Over once on the way, whichever way it's going.
      const over = Math.PI * 2 * (to[0] < l.x ? -1 : 1), from = near(l.turn);
      l.back = { x: l.x, y: l.y, vy: -Math.sqrt(2 * rise * GRAVITY), turn: from, far: turn + over - from, at: 0, takes };
      l.on = null;
    }
    return false;
  }
  /** Where the middle of it goes. */
  private seat(at: [x: number, y: number], turn: number, k: number): [x: number, y: number] {
    const up = middleOf(this.size!) * k;
    return [at[0] + Math.sin(turn) * up, at[1] - Math.cos(turn) * up];
  }

  /** On its way back it ends up at its place, even when the page has moved since it set off. */
  private jump(l: Loose, dt: number, at: [x: number, y: number], turn: number): boolean {
    const b = l.back!, to = this.seat(at, turn, l.k);
    b.at += dt;
    if (b.at >= b.takes) {
      this.loose = null;
      return true;
    }
    const s = b.at / b.takes, arc = (t: number) => b.vy * t + (GRAVITY * t * t) / 2;
    l.x = b.x + (to[0] - b.x) * s;
    l.y = b.y + arc(b.at) + (to[1] - b.y - arc(b.takes)) * s;
    l.turn = b.turn + b.far * s;
    l.vy = b.vy + GRAVITY * b.at;
    return false;
  }

  private tumble(l: Loose, dt: number, { w, floor, shelf }: Ground) {
    const slow = Math.exp(-0.7 * dt), was = l.y + this.down(l.turn, l.k);
    l.vx *= slow;
    l.vy = (l.vy + GRAVITY * dt) * slow;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.turn += l.spin * dt;
    const half = Math.min(w / 2, this.size![0] * l.k), down = this.down(l.turn, l.k);
    if (l.x < half || l.x > w - half) {
      l.x = clamp(l.x, half, w - half);
      l.vx *= -0.5;
    }
    if (l.y < half && l.vy < 0) [l.y, l.vy] = [half, -l.vy * 0.4];
    // The ticket's top edge catches it on its way down, as it does popcorn, and then it stays on it until it slides off the end.
    const caught = shelf && shelf.y > half * 2 && shelf.y < floor - 20 && l.x > shelf.left && l.x < shelf.right && (l.on === "shelf" || (l.vy >= 0 && was <= shelf.y + 3));
    const y = caught ? Math.min(shelf.y, floor) : floor;
    // It gets shorter as it comes the right way up, so one that's lying there goes down with that instead of falling.
    if (l.y + down < y - (l.on && l.vy >= 0 ? 4 : 0)) return void (l.on = null);
    l.on = caught ? "shelf" : "floor";
    l.y = y - down;
    l.vy = l.vy > 120 ? -l.vy * 0.35 : 0;
    // It drags, and comes down the right way up.
    l.vx *= Math.exp(-5 * dt);
    l.spin += (-near(l.turn) * 160 - l.spin * 9) * dt;
  }

  /** What it was lying on has moved. */
  carry(dx: number, dy: number) {
    if (!this.loose) return;
    this.loose.x += dx;
    this.loose.y += dy;
  }
}

/** The same turn, from half a turn one way to half a turn the other. */
const near = (turn: number) => turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
