import type { Toss } from "./toss.ts";

// The wind under the helicopter that comes for whoever was voted off the island (exile.ts): what it does to everything on Now that's loose, or sits on somebody.
// What's drawn moves in it too: the leaves, the roof, the fires (web/src/wind.ts, camp.ts). It never moves anything that says what somebody's answer is, and
// it has nothing to do with the rain (wet.ts).

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Wind {
  /** How hard it blows in the camp and out at the island, from 0 to 1, and where it comes down, in pixels across the window. */
  near = 0;
  far = 0;
  x = 0;
  /** Whose place on Now it came for. They have other things to worry about. */
  rider: string | null = null;
  /** It has got going, so what it lifts is up. */
  private blew = false;
  private toss: Toss;
  constructor(toss: Toss) {
    this.toss = toss;
  }
  /** By the clock of everything else, so a remote stops it too. */
  get t() {
    return this.toss.clock;
  }
  get blowing() {
    return this.near > 0 || this.far > 0;
  }
  private offBy = (x: number) => (x - this.x) / Math.max(320, this.toss.room.w * 0.6);
  /** How hard it blows there. It's hardest right under it. */
  forceAt = (x: number) => this.near / (1 + this.offBy(x) ** 2 * 1.3);
  /** Which way it pushes something there, and how hard: away from where it comes down. */
  pushAt = (x: number) => this.forceAt(x) * clamp(this.offBy(x) * 7, -1, 1);
  /** How something small shakes in it. `n` is any number, so they don't all go the same way at once. */
  flutter = (n: number) => 0.55 * Math.sin(this.t * 11 + n * 1.7) + 0.32 * Math.sin(this.t * 23 + n * 3.1);

  blow(near: number, far: number, x: number, rider: string) {
    Object.assign(this, { near, far, x, rider });
    if (near > 0.45 && !this.blew) this.lift();
    if (!near) this.blew = false;
  }
  drops() {
    Object.assign(this, { near: 0, far: 0, rider: null, blew: false });
  }
  /** Everybody in the front row but whoever it came for. */
  private get others() {
    return [...this.toss.tubs.values()].filter((t) => t.outside && t.id !== this.rider);
  }

  /** Pushes everyone, and what's lying about, for `dt` seconds. */
  tick(dt: number) {
    const { toss } = this;
    if (this.near < 0.02 || toss.still) return;
    this.others.forEach((t, i) => {
      const x = t.spot.x + 60 * t.spot.k, push = this.pushAt(x);
      t.rockV += (push * 17 + this.forceAt(x) * Math.sin(this.t * 13 + i * 2) * 15) * dt;
      t.hat.nudge((push * 3 + Math.abs(push) * Math.sin(this.t * 17 + i) * 26) * dt);
    });
    for (const b of toss.bits) {
      if (b.held || b.going || b.beak || b.to !== null) continue;
      const push = this.pushAt(b.x), hard = Math.abs(push);
      // What's in the air is carried along, and what's lying there is picked up again now and then.
      if (b.on === null) b.vx += push * 420 * dt;
      else if (b.on === "floor" && toss.between(0, 1) < hard * dt * 3.4) {
        Object.assign(b, { vx: b.vx + push * toss.between(90, 330), vy: -toss.between(110, 380) * hard, spin: push * toss.between(4, 13), on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: true });
      }
    }
  }
  /** When it first gets going: hats, a few crabs, and some of the popcorn that was only lying on top. It all comes back by itself, as it always does. */
  private lift() {
    const { toss } = this;
    this.blew = true;
    if (toss.still) return;
    const soon = (seconds: number, what: () => void) => toss.later(seconds, () => this.near > 0.2 && what());
    this.others.forEach((t, i) => {
      const way = Math.sign(t.spot.x + 60 * t.spot.k - this.x) || 1, at = 0.26 + i * 0.21;
      // An animal holds on.
      if (!t.hat.alive) soon(at + 0.3, () => toss.blowOff(t.id, [way * toss.between(120, 260), -toss.between(380, 540), way * toss.between(5, 10)]));
      if (t.mood === "in") for (const n of [0, 1]) soon(at + n * 0.42, () => toss.blowOut(t.id, way));
    });
    for (const crab of [1, 4, 6, 9, 11]) soon(toss.between(0.1, 1.3), () => toss.offTheTree(crab, toss.between(200, 700)));
  }
}
