import { FALLS, type Finger, NARROW, type Pt, WIDE, clamp, ease, runsOff } from "./paris.ts";
import type { Hooks, Toss, Tub } from "./toss.ts";
import { SHAPES, TOOLS } from "./tools.ts";

// Champagne that isn't sprayed by somebody's popcornhead (that's in paris.ts): it comes out of the bottle in the tray on Now (the owner's idea, 29 December 2026), out of the
// same bottle on somebody else's phone, and out of the one on the bar cart (furniture.ts). It's still one stream of liquid with runs hanging off it, but it can be pointed
// anywhere, and goes on for as long as somebody holds it. So it's kept as what came out when, and each part of it falls by itself, which is why it whips around behind the bottle.
// What's drawn is web/src/parisAir.tsx.

/** Some of it: where it came out, how fast, and when. `past` is whoever that was in front of, who doesn't get wet until it comes down. `end` is where it has landed. */
interface Drip { x: number; y: number; vx: number; vy: number; at: number; past: string | null; end: Pt | null }
/** All that has come out of one bottle, the newest first. */
export interface Pour {
  id: number;
  key: string;
  k: number;
  drips: Drip[];
  /** Where the bottle's mouth is, for as long as anything comes out of it. */
  from: Pt | null;
  /** It has been poured since the last frame. */
  fresh: boolean;
  /** It was sprayed here, so the other phones are told who gets wet. */
  tells: boolean;
  /** It's going into something there, and goes past everybody on the way. */
  into: Pt | null;
}
/** Somebody has been sprayed on another phone, by whoever that was, or from the side when they aren't on this page. */
interface Sent { by: string | null; to: string; since: number; till: number; way: 1 | -1; bottle: number }

/** How long there is between one part of it and the next, in seconds, and how long any of it can be in the air. */
const APART = 1 / 60, LONGEST = 2.4;
/** The first of the bottle that isn't in the hand: from the middle of the drawing to its mouth (`BUBBLY`, web/src/paris.ts). */
export const MOUTH = 57;
/** How long champagne has to be on somebody before their hat comes off, and how long it takes for them to be left alone, in seconds. */
const HOLDS = 0.85, FORGETS = 0.5;
/** How often the other phones are told that somebody is still getting wet, and how long a stream lasts there, in seconds. */
const TELLS = 1.3, SENT = 1.55;
const V = TOOLS.indexOf("champagne");

export class Bubbly {
  pours: Pour[] = [];
  private sent: Sent[] = [];
  /** When the other phones were last told about somebody. */
  private told = new Map<string, number>();
  /** How long each of them has been getting wet, and when that last was. */
  private wet = new Map<string, { took: number; at: number }>();
  private toss: Toss;
  private hooks: Hooks;
  constructor(toss: Toss, hooks: Hooks) {
    this.toss = toss;
    this.hooks = hooks;
  }
  get busy() {
    return this.pours.length + this.sent.length > 0;
  }

  // ===== Out of the bottle =====

  /** The bottle from the tray, with its mouth there, pointing that way. `pace` is how fast the hand is going. */
  spray(mouth: Pt, [ux, uy]: Pt, pace: Pt) {
    const { toss } = this, v = this.hard;
    // With less motion nothing flies, and it's only whoever the bottle is in front of who gets wet.
    if (toss.still) for (const id of toss.under(...mouth, 24)) {
      toss.drench(toss.tubs.get(id)!, Math.sign(ux) || 1);
      this.tell(id);
    }
    // Everyone looks where it comes down.
    const p = this.pour("tool", mouth, [ux * v + pace[0] * 0.2, uy * v + pace[1] * 0.2], 1, { tells: true }), end = p?.drips.find((d) => d.end)?.end;
    toss.tool = end ? { x: end[0], y: end[1] } : { x: mouth[0], y: mouth[1] };
  }
  /** Fast enough to get to the other side of a phone, and over a few people in a wide window. */
  private get hard() {
    return Math.sqrt(clamp(this.toss.room.w * 1.1, 400, 980) * FALLS);
  }
  /** The cork shoots out of it. The word for that is so far over it. */
  uncork([x, y]: Pt, [ux, uy]: Pt, k = 1, up = 30 * k) {
    const { toss } = this;
    this.hooks.word?.(x, y - up, "Pop!");
    if (!toss.still) toss.prop({ kind: "cork", x, y, size: k * 1.15, vx: ux * 620 + toss.between(-60, 60), vy: uy * 1050 - 120, spin: toss.between(9, 15) });
  }
  /** Some more comes out, at this speed. Call it for every frame that it does. */
  pour(key: string, from: Pt, [vx, vy]: Pt, k: number, { tells = false, into = null }: { tells?: boolean; into?: Pt | null } = {}): Pour | null {
    const { toss } = this, { clock } = toss;
    if (toss.still || toss.paused) return null;
    let p = this.pours.find((p) => p.key === key && p.from);
    if (!p) this.pours = [...this.pours, (p = { id: toss.newId(), key, k, drips: [], from, fresh: true, tells, into })];
    const past = into ? null : (toss.under(from[0], from[1], 0)[0] ?? null), now: Drip = { x: from[0], y: from[1], vx, vy, at: clock, past, end: null }, [last, before] = p.drips;
    // On a slow phone, or a fast one, there's still as much of it.
    if (!last || !before || clock - before.at >= APART * 0.9) {
      const more = last ? Math.min(5, Math.round((clock - last.at) / APART) - 1) : 0, between: Drip[] = [];
      for (let i = more; i > 0; i--) {
        const u = i / (more + 1), mix = (a: number, b: number) => a + (b - a) * u;
        between.push({ x: mix(last.x, now.x), y: mix(last.y, now.y), vx: mix(last.vx, vx), vy: mix(last.vy, vy), at: mix(last.at, clock), past, end: null });
      }
      p.drips = [now, ...between, ...p.drips];
    } else p.drips = [now, ...p.drips.slice(1)];
    return Object.assign(p, { from, fresh: true, into });
  }
  private where({ x, y, vx, vy, at }: Drip): Pt {
    const s = this.toss.clock - at;
    return [x + vx * s, y + vy * s + (FALLS * s * s) / 2];
  }

  // ===== On another phone =====

  /** Somebody there sprays them with the bottle. It goes on for as long as this keeps being said. */
  send(by: string | null, to: string) {
    const { toss } = this, t = toss.tubs.get(to), from = by !== null && by !== to ? toss.tubs.get(by) : undefined, { clock } = toss;
    if (!t || toss.still) return;
    toss.play();
    const had = this.sent.find((s) => s.to === to && s.by === (from?.id ?? null));
    if (had) return void (had.till = clock + SENT);
    const way = (from ? from.spot.x < t.spot.x : t.spot.x > toss.room.w / 2) ? 1 : -1;
    const s: Sent = { by: from?.id ?? null, to, since: clock, till: clock + SENT, way, bottle: toss.newId() };
    const [x, y] = this.held(s);
    s.bottle = toss.prop({ kind: "tool", v: V, x, y, turn: Math.PI / 2, doing: "pours", on: "pours", size: t.spot.k * 0.8 }).id;
    this.sent = [...this.sent, s];
    if (from) from.squashV += 4;
  }
  /** Where the bottle is that somebody sprays with: over the side of their popcornhead that's nearest, or at the edge of the page. */
  private held({ by, to, way }: Sent): Pt {
    const { toss } = this, from = by === null ? undefined : toss.tubs.get(by), t = toss.tubs.get(to);
    if (from) return toss.at(from, 60 + way * 52, 34);
    return [way > 0 ? 18 : toss.room.w - 18, t ? toss.at(t, 60, 20)[1] : 200];
  }
  private aim(s: Sent) {
    const { toss } = this, t = toss.tubs.get(s.to), p = toss.props.find((o) => o.id === s.bottle), { clock } = toss;
    if (!t || !p || clock > s.till) {
      if (p) Object.assign(p, { doing: "goes", since: clock });
      this.sent = this.sent.filter((o) => o !== s);
      return;
    }
    // In a high curve, a little to either side of them. The bottle points the way it comes out.
    const age = clock - s.since, k = t.spot.k, [x, y] = this.held(s), [tx, ty] = toss.at(t, 60 + Math.sin(age * 7) * 20, toss.headOf(t) + 24), up = 90 + Math.abs(tx - x) * 0.12, high = Math.min(y, ty) - up * k;
    const vy = -Math.sqrt(2 * FALLS * (y - high)), takes = -vy / FALLS + Math.sqrt((2 * (ty - high)) / FALLS), vx = (tx - x) / takes, a = Math.atan2(vy, vx), out = MOUTH * p.size;
    [p.x, p.y, p.turn] = [x, y, a + Math.PI];
    const mouth: Pt = [x + Math.cos(a) * out, y + Math.sin(a) * out];
    if (age < 0.2) return;
    if (age - 0.2 < 0.02 || !this.pours.some((o) => o.key === `sent ${s.bottle}`)) this.uncork(mouth, [Math.cos(a), Math.sin(a)], k);
    this.pour(`sent ${s.bottle}`, mouth, [vx, vy], k * 0.8);
  }

  // ===== Time =====

  tick(dt: number) {
    const { toss } = this;
    for (const s of this.sent) this.aim(s);
    if (!this.pours.length) return;
    const { clock, room } = toss, wet = new Map<string, number>(), all = [...toss.tubs.values()].filter((o) => o.id !== toss.indoors && toss.inView(o));
    for (const p of this.pours) {
      if (!p.fresh) p.from = null;
      p.fresh = false;
      for (const d of p.drips) {
        if (d.end) continue;
        const [x, y] = this.where(d), age = clock - d.at, vy = d.vy + FALLS * age, falls = vy > 0;
        let lands = false;
        if (p.into) lands = falls && y >= p.into[1];
        else {
          for (const o of all) if ((falls || o.id !== d.past) && toss.paris.catches(o, [x, y])) {
            wet.set(o.id, Math.sign(d.vx) || 1);
            if (p.tells) this.tell(o.id);
            // On its way up it only goes by in front of them. It ends at the first one it comes down on.
            lands ||= falls;
          }
          toss.wash([x, y], (NARROW + (WIDE - NARROW) * ease(age / 0.34)) * p.k, [d.vx, vy], falls && y > room.floor - 30);
        }
        if (lands || y > room.floor) {
          d.end = [x, Math.min(y, room.floor)];
          this.splash(p, d.end, d.vx);
        } else if (x < -90 || x > room.w + 90 || age > LONGEST) d.end = [x, y];
      }
      // What has landed is only needed for as long as something is on its way there.
      p.drips = p.drips.filter((d, i) => !d.end || (i > 0 && !p.drips[i - 1].end));
    }
    this.pours = this.pours.filter((p) => p.from || p.drips.some((d) => !d.end));
    for (const [id, way] of wet) this.soak(toss.tubs.get(id)!, way, dt);
  }
  private soak(t: Tub, way: number, dt: number) {
    const { toss } = this, { clock } = toss, was = this.wet.get(t.id), took = (was && clock - was.at < FORGETS ? was.took : 0) + dt;
    this.wet.set(t.id, { took, at: clock });
    toss.drench(t, way);
    if (toss.sheltered(t) && t.mood !== "out") return;
    // It holds on for a moment, and then it's washed off.
    t.hat.nudge(way * 9 * dt + toss.between(-34, 34) * dt);
    if (took < HOLDS) return;
    this.wet.set(t.id, { took: 0, at: clock });
    toss.blowOff(t.id, [way * toss.between(90, 220), -toss.between(420, 600), way * toss.between(5, 9)]);
  }
  private tell(id: string) {
    const { clock } = this.toss, last = this.told.get(id);
    if (last !== undefined && clock - last < TELLS && clock >= last) return;
    this.told.set(id, clock);
    this.hooks.soaked?.(id);
  }
  private splash(p: Pour, [x, y]: Pt, vx: number) {
    const { toss } = this;
    for (let i = p.into ? 1 : 2; i > 0; i--) if (toss.props.length < 130 && toss.between(0, 1) < 0.3) toss.prop({ kind: "fizz", x, y, size: p.k * toss.between(0.4, 0.8), doing: "down", vx: clamp(vx * 0.2, -120, 120) + toss.between(-190, 190) * p.k, vy: -toss.between(120, 380) * p.k });
  }

  // ===== For drawing it =====

  /** Every part of it that's still in one piece, and what runs off the underside of each. The one that's coming out of the bottle is first. */
  fingers(p: Pour): Finger[] {
    const { clock } = this.toss, parts: { line: Pt[]; ages: number[]; open: boolean; hit: boolean }[] = [];
    let part: (typeof parts)[number] | null = p.from ? { line: [p.from], ages: [0], open: true, hit: false } : null;
    for (const d of p.drips) {
      const age = clock - d.at;
      if (d.end) {
        // It gets all the way to where it landed, unless the rest of it has gone past there.
        if (part && isNear(part.line.at(-1)!, d.end)) (part.line.push(d.end), part.ages.push(age), (part.hit = true));
        if (part) parts.push(part);
        part = null;
        continue;
      }
      if (part?.open && part.line.length === 1 && age < 0.006) continue;
      const at = this.where(d);
      // One that has been whipped around gets longer and longer as it falls, so it comes apart.
      if (part && !isNear(part.line.at(-1)!, at)) (parts.push(part), (part = null));
      part ??= { line: [], ages: [], open: false, hit: false };
      part.line.push(at);
      part.ages.push(age);
    }
    if (part) parts.push(part);
    return parts.filter(({ line }) => line.length > 3).flatMap(({ line: rough, ages, open, hit }): Finger[] => {
      const line = evened(rough), long = line.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0), 0);
      // A piece that has come off is thinner the shorter it is, and then it's gone. As wide as the rest it was a lump, and looked like corn.
      const slim = open ? 1 : clamp((long / p.k - 36) / 190);
      if (!slim) return [];
      // How wide it is there: more the longer it has been in the air, and rounded off at the ends of it.
      const n = line.length - 1, wide = ages.map((age, i) => (NARROW + (WIDE - NARROW) * ease(age / 0.34)) * (open ? 1 : clamp(0.15 + i / (n * 0.4))) * (0.42 + 0.58 * clamp((n - i) / (n * 0.3))) * slim * p.k);
      return [{ line, wide, hit }, ...(n > 11 && slim > 0.6 ? runsOff(line, wide, ages, clock, p.k) : [])];
    });
  }
}

/** Two parts of it that are further from each other than this aren't in one piece. */
const TEARS = 64;
const isNear = ([ax, ay]: Pt, [bx, by]: Pt) => Math.hypot(ax - bx, ay - by) < TEARS;
/** Without the corners that a hand makes when it goes in small jumps. Both of its ends stay where they are. */
const evened = (line: Pt[]): Pt[] => {
  let out = line;
  for (let i = 0; i < 8; i++) out = out.map(([x, y], n) => { const a = out[n - 1], b = out[n + 1]; return a && b ? [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4] : [x, y]; });
  return out;
};
/** Where the mouth of the bottle is when the middle of its drawing is there and it's turned so far, in radians, and which way it points. */
export const mouthAt = (x: number, y: number, turn: number, k = 1): { at: Pt; way: Pt } => {
  const way: Pt = [-Math.cos(turn), -Math.sin(turn)], [mx] = SHAPES.champagne.mid;
  return { at: [x + way[0] * (MOUTH - mx) * k, y + way[1] * (MOUTH - mx) * k], way };
};
