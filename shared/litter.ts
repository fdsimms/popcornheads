import { GRAVITY, tallest } from "./hat.ts";
import { clamp } from "./paris.ts";
import type { Prop, Room, Toss } from "./toss.ts";

// What has come off things and stays at the bottom of the page until somebody clears it up: what flew off the sofa (furniture.ts), prize money, a pizza
// crust, a cork, a hermit crab's old shell and a dropped omelette (the owner's choice, 31 December 2026, over them fading or jumping back). Like loose popcorn,
// it can be picked up and thrown, and the vacuum takes it. None of it is ever a hit, and each phone has its own. Places are in pixels, as in toss.ts.

/** How big each is from its middle, in the units of its drawing. */
const HALF: Partial<Record<Prop["kind"], number>> = { cushion: 22, lost: 17, bill: 8, crust: 7, cork: 7, shell: 13, omelette: 8 };
/** The most of it that lies about, not counting what's from the sofa, which there's only one lot of. */
export const MOST_LITTER = 44;
/** How fast one goes when it's thrown, at most, and how far back a finger's speed is taken from, in milliseconds. */
const FASTEST = 2600, FLICK = 55;
/** How far below the top of what's in the tray's corner one can have been, and still land on it. */
const LEDGE = 8;

export interface Left {
  p: Prop;
  on: "floor" | "shelf" | null;
  calm: boolean;
  /** Somebody threw it, so it can land on a head. */
  thrown: boolean;
  fading: boolean;
  /** For what's from the sofa: where on it that goes back to, and how big it is here. */
  sofa?: { home: readonly [number, number]; size: number };
}
interface Held { left: Left; x: number; y: number; fromX: number; fromY: number; downAt: number; touch: boolean; lift: number; moved: boolean; trail: [x: number, y: number, at: number][] }

export class Litter {
  lying: Left[] = [];
  private hands = new Map<number, Held>();
  private toss: Toss;
  constructor(toss: Toss) {
    this.toss = toss;
  }
  get props(): Prop[] {
    return this.lying.map((l) => l.p);
  }
  get busy() {
    return this.hands.size > 0 || this.lying.some((l) => !l.calm || l.fading);
  }
  half = (p: Prop) => (HALF[p.kind] ?? 10) * p.size;

  /** It stays from now on. */
  add(p: Prop, sofa?: Left["sofa"]) {
    const { toss } = this;
    toss.props = toss.props.filter((o) => o !== p);
    // Money lies flat, and an omelette splats.
    Object.assign(p, { doing: "lies", left: 1, on: null, flat: p.kind === "bill" ? 0.38 : p.kind === "omelette" ? 0.7 : 1 });
    this.lying = [...this.lying, { p, on: null, calm: false, thrown: false, fading: false, sofa }];
    const other = this.lying.filter((l) => !l.sofa && !l.fading);
    for (const old of other.slice(0, Math.max(0, other.length - MOST_LITTER))) old.fading = true;
    toss.stale = true;
  }
  remove(left: Left) {
    this.lying = this.lying.filter((l) => l !== left);
    for (const [pointer, h] of this.hands) if (h.left === left) this.hands.delete(pointer);
    this.toss.stale = true;
  }
  clear() {
    for (const left of this.lying) this.remove(left);
  }
  /** What's from the sofa jumps back into it. Answers whether there was any. */
  home(): boolean {
    const mine = this.lying.filter((l) => l.sofa);
    mine.forEach((left, i) => {
      this.remove(left);
      this.toss.later(i * 0.05, () => this.toss.furniture.send(left.p, left.sofa!.home, left.sofa!.size));
    });
    return mine.length > 0;
  }

  // ===== Hands =====

  press(pointer: number, x: number, y: number, at: number, touch: boolean, id: number) {
    const left = this.lying.find((l) => l.p.id === id);
    if (!left || [...this.hands.values()].some((h) => h.left === left)) return;
    this.toss.play();
    Object.assign(left, { on: null, calm: false, thrown: false, fading: false });
    left.p.left = 1;
    this.hands.set(pointer, { left, x, y, fromX: x, fromY: y, downAt: at, touch, lift: 0, moved: false, trail: [[x, y, at]] });
    this.toss.stale = true;
  }
  /** These two answer whether that finger had hold of one. */
  move(pointer: number, x: number, y: number, at: number): boolean {
    const h = this.hands.get(pointer);
    if (!h) return false;
    [h.x, h.y] = [x, y];
    h.trail.push([x, y, at]);
    while (h.trail.length > 2 && at - h.trail[0][2] > FLICK) h.trail.shift();
    if (Math.hypot(x - h.fromX, y - h.fromY) > 7) h.moved = true;
    return true;
  }
  release(pointer: number, x: number, y: number, at: number, cut: boolean): boolean {
    const h = this.hands.get(pointer);
    if (!h) return false;
    const { p } = h.left;
    // A tap only makes it hop.
    const tapped = !cut && !h.moved && at - h.downAt < 300;
    let [vx, vy] = [0, 0];
    if (tapped) [vx, vy] = [this.toss.between(-90, 90), -this.toss.between(420, 560)];
    else if (!cut) {
      this.move(pointer, x, y, at);
      const [toX, toY, last] = h.trail[h.trail.length - 1], from = h.trail.findLast((q) => last - q[2] >= FLICK) ?? h.trail[0], dt = Math.max(0.016, (last - from[2]) / 1000);
      [vx, vy] = [(toX - from[0]) / dt, (toY - from[1]) / dt];
      const slow = Math.min(1, FASTEST / (Math.hypot(vx, vy) || 1));
      [vx, vy] = [vx * slow, vy * slow];
    }
    this.hands.delete(pointer);
    Object.assign(p, { vx, vy, spin: clamp(vx * 0.012, -14, 14) });
    h.left.thrown = !tapped;
    // With less motion nothing flies, so it's straight down.
    if (this.toss.still) Object.assign(p, { vx: 0, vy: 0, spin: 0, y: this.level(p.x, this.half(p)) });
    this.toss.stale = true;
    return true;
  }
  /** What's between fingers goes where they do, also while a remote has stopped everything. */
  carry(dt: number) {
    for (const h of this.hands.values()) {
      const { p } = h.left, r = this.half(p), { w } = this.toss.room;
      h.lift += ((h.touch ? 30 : 0) - h.lift) * Math.min(1, dt * 14);
      p.flat += (1 - p.flat) * Math.min(1, dt * 14);
      [p.x, p.y] = [clamp(h.x, r, w - r), clamp(h.y - h.lift, r, this.level(p.x, r))];
    }
  }

  // ===== The page =====

  /** How low the middle of one gets at `x`: on the floor, or on what stands in the tray's corner. */
  level(x: number, r: number): number {
    const { floor, tray } = this.toss.room;
    return floor - r - (tray?.length ? tallest(tray, x - r * 0.8, x + r * 0.8) : 0);
  }
  /** What's lying on something goes with it when the page moves, as popcorn does. */
  place(was: Room) {
    const { room } = this.toss, changed = room.w !== was.w || room.floor !== was.floor || String(room.tray) !== String(was.tray);
    for (const left of this.lying) {
      // Somebody has put the sofa away, so what was in it goes too.
      if (left.sofa && room.scenery && !this.toss.standing("sofa")) {
        this.remove(left);
        continue;
      }
      const { p } = left;
      if (left.on === "floor" && changed) {
        p.y += room.floor - was.floor;
        left.calm = false;
      } else if (left.on === "shelf") {
        if (was.shelf && room.shelf) [p.x, p.y] = [p.x + room.shelf.left - was.shelf.left, p.y + room.shelf.y - was.shelf.y];
        else Object.assign(left, { on: null, calm: false });
      } else if (changed) left.calm = false;
    }
  }
  /** The page moved, so what's on the tabs hops. */
  jolt(up: number) {
    for (const left of this.lying) {
      if (left.on !== "floor") continue;
      left.p.vx += this.toss.between(-0.3, 0.3) * up;
      left.p.vy = -up * this.toss.between(0.6, 1);
      Object.assign(left, { on: null, calm: false, thrown: false });
    }
  }
  /** Toward the vacuum's mouth, and gone when it gets there. */
  pull(mouth: { x: number; y: number }, reach: number, gulp: number) {
    for (const left of this.lying) {
      const { p } = left, dx = mouth.x - p.x, dy = mouth.y - p.y, far = Math.hypot(dx, dy) || 1;
      if ([...this.hands.values()].some((h) => h.left === left) || far > reach) continue;
      if (far < gulp) {
        this.remove(left);
        continue;
      }
      const speed = 320 + 800 * (1 - far / reach);
      Object.assign(p, { vx: (dx / far) * speed, vy: (dy / far) * speed });
      Object.assign(left, { on: null, calm: false, thrown: false });
    }
  }

  // ===== Time =====

  tick(dt: number) {
    for (const left of this.lying) {
      if (left.fading) {
        left.p.left -= dt * 3;
        if (left.p.left <= 0) this.remove(left);
      }
      if (!left.calm && ![...this.hands.values()].some((h) => h.left === left)) this.fall(left, dt);
    }
  }
  private fall(left: Left, dt: number) {
    const { toss } = this, { p } = left, { w, shelf, floor } = toss.room, r = this.half(p), [wasX, wasY] = [p.x, p.y];
    p.vy += GRAVITY * dt * (p.kind === "cushion" ? 0.8 : 1);
    [p.x, p.y, p.turn] = [p.x + p.vx * dt, p.y + p.vy * dt, p.turn + p.spin * dt];
    if (p.x < r || p.x > w - r) [p.x, p.vx] = [clamp(p.x, r, w - r), -p.vx * 0.6];
    let low = this.level(p.x, r), on: Left["on"] = "floor";
    // It has run into the side of what's in the corner. One that comes back from past the edge of the page hasn't, and it would stay out there.
    if (wasX !== p.x && wasX >= r && wasX <= w - r && wasY > low + LEDGE && p.y > low) {
      [p.x, p.vx] = [wasX, -p.vx * 0.4];
      low = this.level(p.x, r);
    }
    if (shelf && shelf.y > r * 2 && shelf.y < floor - 20 && p.vy >= 0 && p.x > shelf.left && p.x < shelf.right && wasY + r <= shelf.y + 3 && p.y + r > shelf.y) [low, on] = [shelf.y - r, "shelf"];
    if (left.thrown && p.vy > 0) this.bonk(left, r);
    if (p.y < low) return void (left.on = null);
    p.y = low;
    if (p.vy > 190) return void Object.assign(p, { vy: -p.vy * (p.kind === "cushion" ? 0.24 : 0.4), vx: p.vx * 0.6, spin: p.spin * 0.5 });
    const upright = Math.round(p.turn / (Math.PI * 2)) * Math.PI * 2, rest = p.kind === "bill" ? 0.38 : p.kind === "omelette" ? 0.7 : 1;
    p.vy = 0;
    p.vx *= Math.exp(-8 * dt);
    p.spin = 0;
    p.turn += (upright - p.turn) * Math.min(1, dt * 12);
    p.flat += (rest - p.flat) * Math.min(1, dt * 14);
    Object.assign(left, { on, thrown: false, calm: Math.abs(p.vx) < 8 && Math.abs(upright - p.turn) < 0.02 && Math.abs(rest - p.flat) < 0.02 });
    if (left.calm) [p.vx, p.turn, p.flat] = [0, upright, rest];
  }
  /** One that was thrown comes down on somebody. */
  private bonk(left: Left, r: number) {
    const { toss } = this, { p } = left;
    const t = [...toss.tubs.values()].find((o) => o.id !== toss.indoors && toss.inView(o) && toss.paris.catches(o, [p.x, p.y + r * 0.7]));
    if (!t) return;
    const way = Math.sign(p.x - t.spot.x) || 1;
    left.thrown = false;
    Object.assign(p, { vy: -p.vy * 0.4, vx: way * toss.between(70, 190), spin: -p.spin });
    t.squashV += 5;
    t.rockV -= way * 1.6;
    t.ouchTill = toss.clock + 0.45;
    t.hat.nudge(-way * 1.8);
  }
}
