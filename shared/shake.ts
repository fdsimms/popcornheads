import type { ThingId } from "./scenery.ts";
import { THUMP } from "./buzz.ts";
import type { Hooks, Toss } from "./toss.ts";

// Shaking the phone throws everything on Now about (the owner's idea, 30 December 2026). What's here is when a phone has been swung, going by what its sensor
// says (`Swings`), and what that does to the page (`Shake`). web/src/shaking.ts listens to the sensor. Nothing is sent: only the phone that's shaken shows it.

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ===== When it has been swung =====

/** One reading: how hard the phone is being moved toward its right side, its top and its front, in g and without gravity, and when, in seconds. */
export interface Reading { x: number; y: number; z: number; at: number }
/** How hard it has to be swung for anything to happen, and the hardest that counts, in g. Walking with a phone in a hand is about 0.3. */
const LEAST = 0.8, MOST = 3;
/** A swing is over once it's this much weaker than it was, or this long after its hardest moment, in seconds. Until it has been this weak in between, it's still the same one. */
const EASED = 0.8, LATE = 0.06, RESTS = 0.5;

/** Finds the swings in what the sensor says. A shake is a few of them, each the other way from the last. */
export class Swings {
  private best: (Reading & { hard: number }) | null = null;
  /** The last one, while the phone hasn't let up or gone the other way since. */
  private over: Reading | null = null;
  /** Answers with a swing once it's past its hardest: how hard, and which way on the screen, right and down. `turn` is how far around the screen is, in degrees. */
  feel(r: Reading, turn = 0): [x: number, y: number] | null {
    const hard = Math.hypot(r.x, r.y, r.z), { best, over } = this;
    if (over && (hard < RESTS || against(r, over))) this.over = null;
    if (best && (hard < best.hard * EASED || r.at - best.at > LATE || against(r, best))) {
      [this.best, this.over] = [null, against(r, best) ? null : best];
      if (!this.over) this.start(r, hard);
      return onScreen(best, turn);
    }
    this.start(r, hard);
    return null;
  }
  private start(r: Reading, hard: number) {
    if (!this.over && hard >= LEAST && hard > (this.best?.hard ?? 0)) this.best = { ...r, hard };
  }
}
const against = (a: Reading, b: Reading) => a.x * b.x + a.y * b.y + a.z * b.z < 0;
/** Which way that is on the screen. Toward its front or its back can't be, so that's only up or down, whichever it was already going. */
function onScreen({ x, y, z }: Reading, turn: number): [number, number] {
  const a = (turn * Math.PI) / 180, right = x * Math.cos(a) - y * Math.sin(a), up = x * Math.sin(a) + y * Math.cos(a);
  const down = Math.hypot(up, z) * (up < 0 ? 1 : -1), hard = Math.hypot(right, down), k = Math.min(1, MOST / hard);
  return [right * k, down * k];
}

// ===== What that does =====

/** How fast one swing sends what's loose the other way, for each g of it, how much of that also goes up off the tabs, and the fastest anything gets, in pixels a second. */
const FAST = 430, LEAPT = 0.75, WILDEST = 1750;
/** How hard a swing has to be to do more than that, in g, how many of those in a row knock hats off and shake the scenery, and how long between two still counts as in a row, in seconds. */
const HARD = 1.4;
export const ENOUGH = 4;
const IN_A_ROW = 0.6;
/** How long everybody is dizzy after that, in seconds, and how much of a full box can jump out: never more, or it would look like another answer. */
const DIZZY = 2.2;
export const SPILLS = 1 / 3;
/** How much later the next thing in the scenery goes, in seconds, or it's all one crash. */
const NEXT = 0.09;

/**
 * Whether a shake sets something in the scenery off. It then does what it does when it's tapped, so only what a shake could really do that to is in it (the owner's choice,
 * 30 December 2026, over all of it): what sways, tips over, falls or fizzes, or wakes a cat. Nothing that's switched on or lit, and nobody who'd be doing something of their own.
 */
export const SHAKEN: Record<ThingId, boolean> = {
  "crab-tree": true,
  "lean-to": true,
  canoe: true,
  campfire: false,
  palm: true,
  ferns: true,
  "camp-sign": true,
  // The leaf in front of it slips.
  portrait: true,
  "cafe-table": true,
  "flower-bucket": true,
  "street-pigeon": true,
  sofa: true,
  "clothes-rack": true,
  // It would come out in another color.
  "dress-form": false,
  "champagne-cart": true,
  "dressing-table": false,
  "ring-light": false,
  bouquet: true,
  "model-in-red": false,
  "model-in-teal": false,
  "model-in-yellow": false,
  // His boat rocks.
  gondolier: true,
  couch: true,
  tv: false,
  "floor-lamp": false,
  houseplant: true,
};
/** What fizzes, and goes off in your own hand. Nobody can use what somebody else is holding. */
const FIZZES: readonly string[] = ["champagne", "soda"];

export class Shake {
  /** How many hard swings there have been in a row, and when the last one was, by the clock in toss.ts. */
  private n = 0;
  private at = -9;
  private toss: Toss;
  private hooks: Hooks;
  constructor(toss: Toss, hooks: Hooks) {
    this.toss = toss;
    this.hooks = hooks;
  }
  /** The phone was swung this hard, in g, and this way: right and down. What's loose stays behind, so it goes the other way. */
  swung(x: number, y: number) {
    const { toss } = this, hard = Math.hypot(x, y);
    if (toss.still || toss.paused) return;
    this.fling(x, y, hard);
    for (const t of toss.tubs.values()) {
      t.rockV -= x * toss.between(2.2, 3.2);
      t.squashV += y * 3 + hard * 1.2;
      t.hat.nudge(-x * 1.6);
    }
    if (hard < HARD) return;
    this.n = toss.clock - this.at < IN_A_ROW ? this.n + 1 : 1;
    this.at = toss.clock;
    this.hooks.wakes?.();
    for (const t of toss.tubs.values()) {
      t.ouchTill = Math.max(t.ouchTill, toss.clock + 0.2);
      if (this.n >= ENOUGH - 1) t.dizzyTill = toss.clock + DIZZY;
      if (t.mood !== "in" || !(this.n % 2) || t.id === toss.indoors || !toss.inView(t) || t.pile.pieces.length - 1 < t.pile.whole * (1 - SPILLS)) continue;
      toss.shakeOut(t, -Math.sign(x || 1), [-x * toss.between(180, 320), -toss.between(620, 900), toss.between(-12, 12)]);
    }
    if (this.n === ENOUGH) this.all(x);
  }
  /** Everything that's lying about or in the air, popcorn and what people had on. */
  private fling(x: number, y: number, hard: number) {
    const { toss } = this;
    for (const b of toss.bits) {
      if (b.held || b.going || b.beak || b.to !== null) continue;
      const lying = b.on !== null, much = toss.between(0.65, 1.1) * FAST;
      b.vx = clamp(b.vx * 0.5 - x * much, -WILDEST, WILDEST);
      b.vy = clamp((lying ? 0 : b.vy * 0.6) - y * much - (lying ? hard * LEAPT * much : 0), -WILDEST, WILDEST);
      b.spin = toss.between(-6, 6) * hard;
      // Nobody threw it at anybody anymore, so it isn't a hit.
      Object.assign(b, { on: null, calm: 0, awake: 0, thrown: false, jolted: b.jolted || lying, up: b.up || lying });
    }
    for (const l of toss.off) {
      // On its way back, or held by the vacuum.
      if (l.back || l.hop || l.home || l.cling || l.race || l.kept) continue;
      const lying = l.on !== null;
      l.vx = clamp(l.vx * 0.5 - x * FAST * 0.7, -WILDEST, WILDEST);
      l.vy = clamp((lying ? 0 : l.vy * 0.6) - y * FAST * 0.7 - (lying ? hard * 220 : 0), -WILDEST, WILDEST);
      l.spin = toss.between(-7, 7);
      Object.assign(l, { on: null, lain: 0 });
    }
  }
  /** That was a real shake: hats and crabs come off, and what's in the scenery goes, one after another. */
  private all(x: number) {
    const { toss } = this;
    for (const t of toss.tubs.values()) {
      if (t.id === toss.indoors) continue;
      if (t.hat.on && t.me) this.hooks.feel?.(THUMP);
      toss.blowOff(t.id, [-x * 260, -toss.between(620, 860), -Math.sign(x || 1) * toss.between(6, 11)]);
      toss.shakeCrabs(t, -x * 300);
      if (t.me && FIZZES.includes(t.hand) && !t.act && !t.stock.gone) toss.later(0.25, () => toss.tubs.get(t.id) === t && FIZZES.includes(t.hand) && void toss.use(t.id));
    }
    (toss.room.scenery?.things ?? []).filter(({ id }) => SHAKEN[id]).forEach(({ id }, i) => toss.later(i * NEXT, () => {
      // It doesn't fall down on whoever is still in it. In the middle of something, a second tap can mean something else.
      if ((id === "lean-to" && this.hooks.wakes?.()) || toss.stirredFor(id) !== null) return;
      toss.touch({ id });
    }));
  }
}
