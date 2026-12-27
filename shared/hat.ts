// What a hat does when popcorn hits it: it wobbles, and when it's hit hard enough it comes off, tumbles away, lies there a moment and
// jumps back on. It knows of nothing but itself. shared/toss.ts says when it's hit, and what's there for it to land on. Which hats do
// this is `sits` in shared/outfit.ts. One that's an animal (`hops`) goes back on its own legs: a hop or two along the ground until it's
// under its place, and then one big one. The hand vacuum takes a hat in, and spits it out again when it's let go of. An animal catches hold of
// the rim just in time and hangs on. A tool that's let go of (web/src/tools.tsx) falls and jumps back the same way. Places are in pixels, as in toss.ts, and turns are in radians.

export const GRAVITY = 1650;
/** How fast something has to be going to knock a hat off, in pixels a second. Popcorn that only falls on one from the top of a phone isn't. */
export const KNOCK = 1200;
/** How long it lies there before it starts back, and the longest it's gone whatever happens to it, in seconds. */
const LIES = 1.1, AWAY = 5;
/** How far above its place it comes down from. */
const ABOVE = 80;
/** The furthest it tips without coming off. */
const TIP = 0.4;
/** An animal's hops along the ground: how far and how high one goes, and how near is near enough, in the units of the drawing. */
const HOP = 150, HIGH = 80, NEAR = 90;
/** The most of them, how long it sits between two, and how long before each it crouches, in seconds. */
const HOPS = 3, SITS = 0.32, CROUCHES = 0.22;
/** How far below the top of what's in the tray's corner one can come and still be on it. Any further and it has run into the side of it. */
const SIDE = 12;
/** How much of a hat's width it stands on. Less than all of it, so it settles into a dip between two pieces of popcorn instead of lying across them. */
const FOOT = 0.5;
/** How fast popcorn pushes one up that's in among it, in pixels a second, and how hard one slides off the side of a piece. */
const LIFTS = 700, SLIDES = 700;
/** How far up the side of a piece, of its radius, one has to come to be stopped by it instead of going over it. */
const STOPS = 0.7;
/** How far the middle of an animal hangs below its hands, in the units of the drawing (`cling`, web/src/outlast.ts). */
export const ARMS = 36;
/** How fast the vacuum pulls a hat or an animal in from as far as it reaches, and how much faster right in front of it, in pixels a second. */
const PULLS = 260, HARDER = 520;
/** How fast the vacuum has to be swung to shake one off, how long that takes at least, and how long it's left alone then, so it can fall clear. */
const SHAKEN = 1500, HOLDS = 0.5, LET_BE = 0.9;

/** How near the mouth a hat has to come to go in, in the units of the drawing, how small it has got by then, and how much longer. */
const GOES_IN = 40, SMALLEST = 0.35, LONGER = 0.45;

/** How it swings while the vacuum is still: how fast, and how far each way. */
const SWAYS = 4.2, SWAY = 0.2;

/** How big a hat is, in the units of the drawing: from its middle to each side, and how tall. */
export type HatSize = readonly [half: number, tall: number];
/** How far the drawing of a hat comes below the middle of its brim. */
export const BELOW = 6;
/** How far up from the middle of its brim the middle of a hat is. */
export const middleOf = ([, tall]: HatSize) => (tall - BELOW) / 2;

/** What a loose hat can land on. */
export interface Ground {
  w: number;
  floor: number;
  shelf: { y: number; left: number; right: number } | null;
  corn: Corn[];
  /** What stands in the tray's corner (`Room.tray`, toss.ts). Nothing stays on it: it slides off to the left, as popcorn rolls off. */
  tray?: readonly (readonly [x: number, up: number])[] | null;
}
/** A loose piece of popcorn that's lying on the floor or the shelf, or on others that are. One that's in the `air` was bounced up from there, and takes along only what was on it. */
export interface Corn { x: number; y: number; r: number; on: "floor" | "shelf"; air: boolean }
/** Where a vacuum that's running takes a hat in, or where on its rim an animal gets hold of it, and how far away it pulls one from. */
export interface Rim { x: number; y: number; reach: number }
/** What's under a hat: how high, and what that goes with. On popcorn, `r` is the size of the piece, and `side` how far over its side the hat is: 0 when it's right on top, and -1 or 1 at its edge. */
interface Under { y: number; on: "floor" | "shelf"; base: number; r: number; side: number; tray?: true }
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
  /** What it's lying on, or what the popcorn it's on is lying on. */
  on: "floor" | "shelf" | null;
  /** How long it has been off, and how much of that it has been lying on something. */
  gone: number;
  lain: number;
  /** Its jump back: where from, how fast up, and how long it takes. `lean` is how far an animal leans into it. */
  back: Jump | null;
  /** The same for an animal's hop along the ground, which ends at `to` and `down`, and how many of those it has done. */
  hop: (Jump & { to: number; down: number }) | null;
  hops: number;
  /** An animal's hold on the vacuum: how long it has had it, which way it's hanging and how fast that turns, where the rim is and how fast it's going, and how fast it's stretching. */
  cling: { held: number; turn: number; spin: number; x: number; y: number; vx: number; vy: number; grow: number } | null;
  /** How long the vacuum still leaves it alone. */
  alone: number;
  /** How far it's stretched, from its hands to its toes, or from a hat's brim to its top: 1 is not at all. */
  stretch: number;
  /** How small a hat has got on its way into the vacuum: 1 is not at all. */
  small: number;
  /** It's inside the vacuum, so it isn't drawn where it is. */
  kept: boolean;
}
interface Jump { x: number; y: number; vy: number; turn: number; far: number; lean: number; at: number; takes: number }

/** How an animal holds itself while it's off: thrown about, sitting there, about to jump, on its way up and down, and hanging from the vacuum. */
export type Pose = "cling" | "flail" | "sit" | "crouch" | "up" | "down";
export const poseOf = (l: Loose): Pose => (l.cling ? "cling" : l.back || l.hop ? (l.vy < 0 ? "up" : "down") : !l.on ? "flail" : l.lain > LIES - CROUCHES ? "crouch" : "sit");

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class Hat {
  /** How far it's tipped over. */
  tip = 0;
  private speed = 0;
  /** It's on what's in the tray's corner, so it hasn't landed yet. */
  private sliding = false;
  /** Where it is while it's off. */
  loose: Loose | null = null;
  readonly size: HatSize | null;
  private tied: boolean;
  readonly hops: boolean;
  /** `size` is null for one that's part of the box, which nothing hits. One that's `tied` wobbles, but never comes off. One that `hops` is an animal. */
  constructor(size: HatSize | null, tied = false, hops = false) {
    this.size = size;
    this.tied = tied;
    this.hops = hops;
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
    this.loose = { x: at[0] + Math.sin(a) * up, y: at[1] - Math.cos(a) * up, vx, vy, turn: a, spin, k, on: null, gone: 0, lain: 0, back: null, hop: null, hops: 0, cling: null, alone: 0, stretch: 1, small: 1, kept: false };
    this.tip = this.speed = 0;
    return true;
  }
  /** It sets off back now, wherever it is. */
  comeBack() {
    if (this.loose && !this.loose.back) this.loose.gone = AWAY + 1;
  }
  /** The vacuum it's inside lets it out, at a speed. */
  spit([vx, vy, spin]: [vx: number, vy: number, spin: number]) {
    if (this.loose) Object.assign(this.loose, { vx, vy, spin, kept: false });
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

  /** Moves it on by `dt` seconds. `at` is where the middle of its brim goes, and `turn` how far it's turned there. `rim` is where the vacuum takes it in, or where an animal can hang on to it. Answers whether it has just landed back on. */
  tick(dt: number, ground: Ground, at: [x: number, y: number], turn: number, rim: Rim | null): boolean {
    const l = this.loose;
    if (!l) {
      this.speed += (-this.tip * 190 - this.speed * 6.5) * dt;
      this.tip = clamp(this.tip + this.speed * dt, -TIP, TIP);
      if (Math.abs(this.tip) < 0.004 && Math.abs(this.speed) < 0.06) this.tip = this.speed = 0;
      return false;
    }
    l.gone += dt;
    if (this.sucked(l, dt, ground.floor, rim)) return false;
    l.stretch += (1 - l.stretch) * Math.min(1, dt * 14);
    l.small += (1 - l.small) * Math.min(1, dt * 14);
    if (l.back) return this.jump(l, dt, at, turn);
    if (l.hop) return this.along(l, l.hop, dt);
    for (let i = 0; i < 4; i++) this.tumble(l, dt / 4, ground);
    if (l.on && !this.sliding) l.lain += dt;
    if (l.lain > LIES || l.gone > AWAY) {
      const to = this.seat(at, turn, l.k), far = to[0] - l.x;
      if (this.hops && l.on && l.hops < HOPS && l.gone < AWAY && Math.abs(far) > NEAR * l.k && this.setOff(l, far, ground)) return false;
      const rise = Math.max(0, l.y - to[1]) + ABOVE;
      l.back = this.leap(l, far, rise, rise - (l.y - to[1]), turn);
      l.on = null;
    }
    return false;
  }
  /** The vacuum pulls it in. A hat goes all the way, and an animal gets hold of the rim just in time. Answers whether the vacuum has it. */
  private sucked(l: Loose, dt: number, floor: number, rim: Rim | null): boolean {
    l.alone = Math.max(0, l.alone - dt);
    if (l.cling) return this.hang(l, l.cling, dt, floor, rim);
    if (l.kept) {
      // It goes wherever the vacuum does, until it's let out (`spit`).
      Object.assign(l, { ...(rim && { x: rim.x, y: rim.y }), gone: 0 });
      return true;
    }
    if (!rim || l.alone) return false;
    const away = () => [rim.x - l.x, rim.y - l.y] as const, [dx, dy] = away(), far = Math.hypot(dx, dy) || 1;
    if (far > rim.reach) return false;
    const speed = PULLS + HARDER * (1 - far / rim.reach), gain = Math.min(1, dt * 10);
    l.vx += ((dx / far) * speed - l.vx) * gain;
    l.vy += ((dy / far) * speed - l.vy) * gain;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    // Arms first, or a hat's top.
    l.turn += near(Math.atan2(dx, -dy) - l.turn) * Math.min(1, dt * 14);
    // Whatever it was doing, it starts that over once it's down again.
    Object.assign(l, { on: null, back: null, hop: null, hops: 0, gone: 0, lain: 0 });
    if (!this.hops) return this.goIn(l, Math.hypot(...away()), rim);
    const [x, y] = away(), left = Math.hypot(x, y) / (ARMS * l.k);
    if (left > 1) return true;
    l.stretch = Math.max(0.5, left);
    l.cling = { held: 0, turn: Math.atan2(x, -y), spin: l.vx * -0.02, x: rim.x, y: rim.y, vx: 0, vy: 0, grow: 5 };
    return true;
  }
  /** A hat gets smaller and longer the nearer it is, and then it's in. */
  private goIn(l: Loose, far: number, rim: Rim): true {
    const near = GOES_IN * l.k, s = clamp((far - near) / (rim.reach - near), 0, 1);
    l.small = SMALLEST + (1 - SMALLEST) * Math.sqrt(s);
    l.stretch = 1 + LONGER * (1 - s);
    if (far < near) Object.assign(l, { kept: true, x: rim.x, y: rim.y, vx: 0, vy: 0, spin: 0 });
    return true;
  }
  /** It hangs from the rim by its hands, and swings there. It's enjoying itself, so it never trembles, and is only stretched a little. It comes off when there's no vacuum any more, or when that's swung hard. */
  private hang(l: Loose, c: NonNullable<Loose["cling"]>, dt: number, floor: number, rim: Rim | null): boolean {
    const arms = ARMS * l.k, fast = Math.hypot(c.vx, c.vy);
    if (!rim || (c.held > HOLDS && fast > SHAKEN)) {
      Object.assign(l, { cling: null, alone: rim ? LET_BE : 0, vx: clamp(c.vx - arms * c.spin * Math.cos(c.turn), -900, 900), vy: clamp(c.vy - arms * c.spin * Math.sin(c.turn), -600, 600), spin: clamp(c.spin, -9, 9) });
      return false;
    }
    c.held += dt;
    const gain = Math.min(1, dt * 20);
    c.vx += ((rim.x - c.x) / dt - c.vx) * gain;
    c.vy += ((rim.y - c.y) / dt - c.vy) * gain;
    [c.x, c.y] = [rim.x, rim.y];
    // Swinging a little when the vacuum is still, and out behind it when it isn't.
    const to = Math.atan2(c.vx / 350, 1 - c.vy / 350) + Math.sin(c.held * SWAYS) * SWAY;
    c.spin += (near(to - c.turn) * 130 - c.spin * 5) * dt;
    c.turn += c.spin * dt;
    c.grow += ((1 + Math.min(0.2, fast / 4400) - l.stretch) * 420 - c.grow * 11) * dt;
    l.stretch = clamp(l.stretch + c.grow * dt, 0.5, 1.6);
    l.turn = c.turn;
    l.x = c.x - Math.sin(l.turn) * arms * l.stretch;
    l.y = Math.min(c.y + Math.cos(l.turn) * arms * l.stretch, floor - this.down(l.turn, l.k));
    Object.assign(l, { vx: c.vx, vy: c.vy, on: null, gone: 0, lain: 0 });
    return true;
  }
  /** An animal's next hop: toward a place that `far` to the side, over any popcorn on the way, and down on whatever is there. False when that's in the tray's corner, and it has to get back in one jump. */
  private setOff(l: Loose, far: number, ground: Ground): boolean {
    const half = Math.min(ground.w / 2, this.size![0] * l.k), by = clamp(far, -HOP * l.k, HOP * l.k), to = clamp(l.x + by, half, ground.w - half);
    const low = l.y + this.down(l.turn, l.k), there = this.under(to, low, l, ground), down = there.y - this.down(0, l.k), over = [1, 2, 3, 4, 5].map((i) => this.under(l.x + ((to - l.x) * i) / 6, low, l, ground).y);
    if (there.tray) return false;
    const rise = Math.max(0, l.y - down, low - Math.min(...over)) + HIGH * l.k;
    l.hop = { ...this.leap(l, by, rise, rise - (l.y - down), 0), to, down };
    l.on = there.on;
    l.hops++;
    return true;
  }
  /** Sets off from where it is, to come down that far to the side and turned that far. */
  private leap(l: Loose, by: number, rise: number, fall: number, turn: number): Jump {
    const vy = -Math.sqrt(2 * rise * GRAVITY), takes = (Math.sqrt(2 * rise) + Math.sqrt(2 * fall)) / Math.sqrt(GRAVITY), from = near(l.turn);
    // A hat goes over once on the way, whichever way it's going. An animal goes head first.
    const over = this.hops ? 0 : Math.PI * 2 * (by < 0 ? -1 : 1), lean = this.hops ? clamp(Math.atan2(by / takes, -vy), -0.6, 0.6) : 0;
    // It's on its way up from the first moment, for `poseOf`.
    l.vy = vy;
    return { x: l.x, y: l.y, vy, turn: from, far: turn + over - from, lean, at: 0, takes };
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
    this.fly(l, b, to);
    return false;
  }
  private fly(l: Loose, b: Jump, to: [x: number, y: number]) {
    const s = b.at / b.takes, arc = (t: number) => b.vy * t + (GRAVITY * t * t) / 2;
    l.x = b.x + (to[0] - b.x) * s;
    l.y = b.y + arc(b.at) + (to[1] - b.y - arc(b.takes)) * s;
    // It leans the most just after it has set off, and is upright again when it's down.
    l.turn = b.turn + b.far * s + b.lean * Math.sin(Math.PI * Math.sqrt(s));
    l.vy = b.vy + GRAVITY * b.at;
  }
  /** One hop along what it's on, and then it sits there for a moment. */
  private along(l: Loose, h: NonNullable<Loose["hop"]>, dt: number): false {
    h.at = Math.min(h.at + dt, h.takes);
    this.fly(l, h, [h.to, h.down]);
    if (h.at === h.takes) Object.assign(l, { hop: null, vx: 0, vy: 0, spin: 0, lain: LIES - SITS });
    return false;
  }

  /** What's under it at `x`: the highest of the floor, the shelf and the popcorn there. `was` is how low it came before it moved. */
  private under(x: number, was: number, l: Loose, { floor, shelf, corn, tray }: Ground): Under {
    // The ticket's top edge catches it on its way down, as it does popcorn, and then it stays on it until it slides off the end.
    const caught = shelf && shelf.y > this.size![0] * l.k * 2 && shelf.y < floor - 20 && x > shelf.left && x < shelf.right && (l.on === "shelf" || (l.vy >= 0 && was <= shelf.y + 3));
    let under: Under = { y: floor, on: "floor", base: floor, r: 0, side: 0 };
    if (caught) under = { ...under, y: shelf.y, on: "shelf", base: shelf.y };
    // All of it has to be clear of the corner, or it would be in front of the pull.
    const up = tray ? tallest(tray, x - this.size![0] * l.k, x + this.size![0] * l.k) : 0;
    if (up > 0 && floor - up < under.y) under = { y: floor - up, on: "floor", base: floor - up, r: 0, side: -1, tray: true };
    // On its way up it goes past popcorn.
    if (l.vy < 0) return under;
    const foot = this.size![0] * l.k * FOOT;
    for (const c of corn) {
      const over = Math.max(0, Math.abs(x - c.x) - foot), y = c.y - Math.sqrt(Math.max(0, c.r ** 2 - over ** 2));
      if (over >= c.r || y >= under.y || (c.on === "shelf" && !caught) || (c.air && was > c.y)) continue;
      under = { y, on: c.on, base: c.on === "shelf" ? shelf!.y : floor, r: c.r, side: (Math.sign(x - c.x) * over) / c.r };
    }
    return under;
  }

  private tumble(l: Loose, dt: number, ground: Ground) {
    const { w } = ground, slow = Math.exp(-0.7 * dt), was = l.y + this.down(l.turn, l.k), from = l.x;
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
    const low = l.y + down;
    let under = this.under(l.x, was, l, ground);
    if (under.r ? low - under.y > under.r * STOPS : under.tray && low - under.y > SIDE) {
      // It came at popcorn from the side, so it bounces back off it. One that was in among it already is pushed up instead.
      const before = this.under(from, was, l, ground);
      if (low - before.y <= (under.r ? under.r * STOPS : SIDE)) [l.x, l.vx, under] = [from, l.vx * -0.4, before];
    }
    // It gets shorter as it comes the right way up, so one that's lying there goes down with that instead of falling.
    if (low < under.y - (l.on && l.vy >= 0 ? 4 : 0)) return void (l.on = null);
    l.on = under.on;
    this.sliding = !!under.tray;
    l.y = under.r ? Math.min(l.y - Math.min(low - under.y, LIFTS * dt), under.base - down) : under.y - down;
    l.vy = l.vy > 120 ? -l.vy * 0.35 : 0;
    // It drags, slides down into the dips between popcorn, and comes down the right way up.
    l.vx = l.vx * Math.exp(-5 * dt) + under.side * SLIDES * dt;
    l.spin += (-near(l.turn) * 160 - l.spin * 9) * dt;
  }

  /** What it was lying on has moved. */
  carry(dx: number, dy: number) {
    if (!this.loose) return;
    for (const o of [this.loose, this.loose.hop]) {
      if (!o) continue;
      o.x += dx;
      o.y += dy;
    }
    if (!this.loose.hop) return;
    this.loose.hop.to += dx;
    this.loose.hop.down += dy;
  }
}

/** How far up from the floor the tray's corner comes anywhere between `from` and `to`. */
function tallest(tray: NonNullable<Ground["tray"]>, from: number, to: number): number {
  let most = 0;
  for (let i = 1; i < tray.length; i++) {
    const [[x, y], [endX, endY]] = [tray[i - 1], tray[i]], a = Math.max(from, x), b = Math.min(to, endX);
    if (a < b) most = Math.max(most, y + ((endY - y) * (a - x)) / (endX - x), y + ((endY - y) * (b - x)) / (endX - x));
  }
  return most;
}

/** The same turn, from half a turn one way to half a turn the other. */
const near = (turn: number) => turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
