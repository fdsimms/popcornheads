import type { Hooks, Toss, Tub } from "./toss.ts";
import { CLICKS, SPRAYS, TAKES, WHEN, aimOf } from "./tricks.ts";

// What comes of tapping the things from Emily in Paris on Now (outfit.ts): champagne that's sprayed over everybody, perfume that wafts off whoever is beside
// somebody, a photo of everyone beside them with each flash, and a pigeon that comes for the crumbs of a croissant (your own, if you're wearing one). All of it goes by the clock in toss.ts. How it's drawn
// is web/src/parisAir.tsx.

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export type Pt = [x: number, y: number];

/** Something wet that's on its way out of what somebody is holding. It's always one stream of it (the owner's choice, 28 December 2026: "more like spraying liquid", over droplets, a burst and straws). */
export interface Stream { id: number; of: string; kind: "champagne" | "perfume"; at: number; way: 1 | -1; /** How fast it comes out, in pixels a second. */ fast: number; /** How far over to the left and to the right it's waved, from 0 to 1. */ sides: readonly [number, number] }
/** One part of a stream: the line down its middle, from what has just come out to what came out first, how wide it is on either side all along that, and whether it has come down on somebody. The first is the stream itself, and the others run off it. */
export interface Finger { line: Pt[]; wide: number[]; hit: boolean }
/** How fast champagne falls, in pixels a second each second, and how wide the stream is on either side of its middle, where it comes out and where it's widest, in the units of the drawing. */
export const FALLS = 1650, NARROW = 4.2, WIDE = 15;
/** Where the runs that hang off the underside of the stream start, as a part of all of it, how long each is, and how wide. */
const RUNS = [[0.42, 24, 6.4], [0.55, 42, 7.4], [0.69, 56, 8], [0.83, 46, 7.2]] as const;
/** The same for a squeeze of perfume, which is only a splash: how far each finger of it goes to the side, in degrees, how fast it is, and how long it lasts beside the others. */
const SPLASH = [[-1, 1, 1], [9, 0.94, 0.92], [-11, 0.95, 0.9], [18, 0.8, 0.82], [-20, 0.82, 0.8]] as const;
/** How long perfume comes out for, how long any of it is in the air, and how long the last of it takes to be gone. */
const PUFFS = 0.17, HANGS = 0.3, CLOSES = 0.12;
/** How many places along champagne are worked out, from one end to the other. */
const STEPS = 30;

/** What runs off the underside of a stream that's `wide` at each place along `line`, and has been in the air for that long there. */
export function runsOff(line: readonly Pt[], wide: readonly number[], ages: readonly number[], s: number, k: number): Finger[] {
  const n = line.length - 1;
  return RUNS.map(([at, long, across], r): Finger => {
    const i = Math.round(at * n), [px, py] = line[i], [qx, qy] = line[Math.min(n, i + 1)], l = Math.hypot(qx - px, qy - py) || 1, age = ages[i], grown = ease((age - 0.12) / 0.3), length = long * grown * (1 + 0.16 * Math.sin(s * 9 + r * 2)) * k, w = Math.min(across * k, wide[i]) * Math.min(1, grown * 1.4);
    return {
      // It goes along for a bit, and falls more and more.
      line: Array.from({ length: 7 }, (_, m): Pt => { const u = m / 6; return [px + ((qx - px) / l) * length * 0.95 * u, py + ((qy - py) / l) * length * 0.45 * u + (wide[i] * 0.4 + length) * u ** 1.7]; }),
      wide: Array.from({ length: 7 }, (_, m) => w * (1.7 - 0.95 * Math.min(1, m / 4) + (m > 4 ? 0.1 * (m - 4) : 0))),
      hit: false,
    };
  }).filter((r) => r.wide[0] > 1.2 * k);
}

/** Somebody who has had perfume sprayed on them. */
export interface Scent { on: string; at: number }
/** How long it wafts off them for, in seconds. */
export const WAFTS = 9.2;
/**
 * One ribbon of scent (the owner's choice, 28 December 2026, over little clouds): when it starts, where that is (from the top of what's in the box), how long and how wide it gets, and how it bends, all in
 * the units of the drawing.
 */
export interface Wisp { at: number; x: number; y: number; long: number; fat: number; way: number; curl: number; soft: boolean }
export const WISPS: readonly Wisp[] = [
  { at: 0, x: 24, y: 12, long: 92, fat: 3.8, way: -13, curl: -3.5, soft: false }, { at: 0.12, x: 97, y: 10, long: 96, fat: 4, way: 13, curl: 3.5, soft: false },
  { at: 0.3, x: 60, y: -3, long: 78, fat: 3.4, way: 2, curl: 0, soft: true }, { at: 0.42, x: -4, y: 62, long: 62, fat: 2.8, way: -12, curl: 0, soft: true }, { at: 0.5, x: 123, y: 58, long: 66, fat: 2.8, way: 12, curl: 0, soft: true },
  { at: 2.6, x: 30, y: 8, long: 84, fat: 3.4, way: -11, curl: -3.3, soft: true }, { at: 2.8, x: 92, y: 8, long: 88, fat: 3.5, way: 12, curl: 3.4, soft: false }, { at: 3.3, x: 62, y: -3, long: 74, fat: 3.1, way: -2, curl: 0, soft: true },
  { at: 5, x: 36, y: 8, long: 74, fat: 3, way: -9, curl: -3.2, soft: true }, { at: 5.3, x: 86, y: 8, long: 76, fat: 3, way: 9, curl: 3.2, soft: false },
  { at: 6.4, x: 58, y: -2, long: 58, fat: 2.4, way: 3, curl: 0, soft: true },
];
/** The hearts that go up with the first of it: when, how far across, and how big. */
export const LOVES = [[0.35, 48, 4.6], [0.9, 78, 3.6], [2.4, 58, 3.4]] as const;
/** How long one ribbon can be seen. */
export const LIVES = 2.8;
/** How much of a ribbon there is `s` seconds after it started: from where to where along it, how far up it has gone by itself, and how wide it is by then beside its widest. Null when there's none. */
export function wispOf(s: number): { from: number; to: number; up: number; full: number; left: number } | null {
  if (s <= 0 || s >= LIVES) return null;
  const going = ease((s - 1.5) / (LIVES - 1.5)), to = 0.04 + 0.96 * ease(s / 1.2);
  return { from: going * 0.5, to, up: s * 12, full: Math.min(1, to * 1.5) * (1 - 0.7 * going), left: Math.min(1, (LIVES - s) / 0.4) };
}

/** What everybody does for a photo (web/src/parisAir.tsx). The first three need somebody on both sides. */
export const POSES = ["pyramid", "kisses", "lean", "close", "upside", "away"] as const;
export type Pose = (typeof POSES)[number];
/** A photo that one flash of a camera phone has left on the screen. `x` and `y` are its middle, and `size` is how many pixels one of its own units is: it's 84 of those wide. */
export interface Photo { id: number; pose: Pose; /** Whoever is on the left, whoever took it, and whoever is on the right. */ who: [string | null, string, string | null]; x: number; y: number; turn: number; size: number; born: number; left: number }
/** How long a photo stays, and how long it takes to come down after that. */
const STAYS = 2.5, FLOATS = 0.7;

/** A pigeon that has seen somebody eating a croissant. Its feet are at `x` and `y`. */
export interface Visit {
  id: number;
  of: string;
  /** It's the one they're wearing, which gets down for the crumbs and goes back (the owner asked for it, 29 December 2026). */
  own: boolean;
  x: number;
  y: number;
  k: number;
  /** Which way it's facing. */
  face: 1 | -1;
  doing: "comes" | "walks" | "pecks" | "looks" | "goes";
  since: number;
  from: Pt;
  to: Pt;
  /** Where the crumbs are, and how many are left. */
  crumbs: number;
  mid: Pt;
  turn: number;
  left: number;
}
/** How long it takes to get there, walk over, eat, look around for more and be gone, in seconds. How many crumbs there are. */
export const COMES = 0.95, WALKS = 0.8, PECKING = 1.35, LOOKS = 0.45, GOES = 0.95, CRUMBS = 5;

export class Paris {
  streams: Stream[] = [];
  scents: Scent[] = [];
  photos: Photo[] = [];
  visits: Visit[] = [];
  private toss: Toss;
  private hooks: Hooks;
  /** How many photos there have been, so nobody gets the same pose twice in a row. */
  private taken = 0;
  constructor(toss: Toss, hooks: Hooks) {
    this.toss = toss;
    this.hooks = hooks;
  }
  get busy() {
    return this.streams.length + this.scents.length + this.photos.length + this.visits.length > 0;
  }
  /** Everybody else in their row who can be seen, from left to right. In a wide window the ticket's boxes are beside the ones up front, and they're a row of their own: smaller, and not next to anybody up front. */
  private row(t: Tub): Tub[] {
    const { toss } = this, { k, y } = t.spot, all = [...toss.tubs.values()].filter((o) => o === t || (o.id !== toss.indoors && toss.inView(o) && Math.abs(o.spot.y - y) < 90 * k && Math.abs(o.spot.k / k - 1) < 0.2)).sort((a, b) => a.spot.x - b.spot.x);
    const near = (i: number) => !!all[i] && !!all[i + 1] && all[i + 1].spot.x - all[i].spot.x < 330 * k;
    let from = all.indexOf(t), to = from;
    while (near(from - 1)) from--;
    while (near(to)) to++;
    return all.slice(from, to + 1).filter((o) => o !== t);
  }
  /** Whoever is right beside them, on the left and on the right. */
  private beside(t: Tub): [Tub | null, Tub | null] {
    const row = this.row(t);
    return [row.findLast((o) => o.spot.x < t.spot.x) ?? null, row.find((o) => o.spot.x > t.spot.x) ?? null];
  }

  // ===== Champagne =====

  /** The cork goes, and then all of it, over everybody. */
  spray(t: Tub) {
    const { toss } = this, { k } = t.spot;
    // There's a full one, with its cork in, a while after.
    t.stock.gone = toss.clock + TAKES.spray - WHEN.spray + 1.3;
    const [x, y] = this.mouthOf(t);
    this.hooks.word?.(x, y - 34 * k, "Pop!");
    if (toss.still) return;
    t.squashV += 6;
    toss.prop({ kind: "cork", x, y, size: k * 1.15, vx: toss.between(60, 190), vy: -toss.between(900, 1080), spin: toss.between(9, 15) });
    // Fast enough to come down on whoever is the furthest away.
    const far = Math.max(230 * k, ...this.row(t).map((o) => Math.abs(o.spot.x - t.spot.x) + 30 * k));
    this.streams.push({ id: toss.newId(), of: t.id, kind: "champagne", at: toss.clock, way: 1, fast: Math.sqrt(Math.min(far, 950) * FALLS), sides: this.sides(t) });
  }
  /** It isn't waved about much on a side where there's nobody. */
  private sides(t: Tub): readonly [number, number] {
    const row = this.row(t), on = (way: 1 | -1) => row.some((o) => Math.sign(o.spot.x - t.spot.x) === way);
    return row.length ? [on(-1) ? 1 : 0.16, on(1) ? 1 : 0.16] : [0.5, 0.5];
  }
  sidesOf = (t: Tub): readonly [number, number] => this.streams.find((j) => j.of === t.id && j.kind === "champagne")?.sides ?? [1, 1];
  /** Where the mouth of an open bottle is, or the nozzle of the perfume, wherever the arm has it `s` seconds after it was tapped. */
  private mouthOf(t: Tub, s = this.toss.since(t.act)): Pt {
    const { toss } = this;
    if (t.hand === "perfume") return toss.drawnAt(t, this.wayOf(t) < 0 ? 7 : 113, 69);
    const a = toss.armNow(t, s), r = (a.turn * Math.PI) / 180, [dx, dy] = [111.6 - 97, 72 - 116];
    return toss.drawnAt(t, 97 + dx * Math.cos(r) - dy * Math.sin(r), 116 - a.up + dx * Math.sin(r) + dy * Math.cos(r));
  }

  // ===== Perfume =====

  /** One squeeze, at whoever is beside them, or at themselves when nobody is. */
  puff(t: Tub) {
    const { toss } = this, on = this.forWhom(t), way = this.wayOf(t);
    if (!toss.still && on !== t) {
      const gap = Math.max(60 * t.spot.k, Math.min(Math.abs(on.spot.x - t.spot.x) - 62 * t.spot.k, 150 * t.spot.k));
      this.streams.push({ id: toss.newId(), of: t.id, kind: "perfume", at: toss.clock, way, fast: gap / HANGS, sides: [1, 1] });
    }
    const id = on.id;
    toss.later(toss.still ? 0 : HANGS * 0.7, () => {
      const o = toss.tubs.get(id);
      if (!o) return;
      this.scents = [...this.scents.filter((s) => s.on !== id), { on: id, at: toss.clock }];
      if (toss.still || o === t) return;
      // It takes them by surprise.
      o.rockV += way * 3;
      o.aweTill = toss.clock + 0.9;
    });
  }
  /** Who somebody's perfume is for, since they last tapped it. The phone it was tapped on says so to the others (`landsOn`, toss.ts), so it's the same person on every one. */
  private aims = new Map<string, string>();
  aim(t: Tub, to?: string) {
    this.aims.set(t.id, to !== undefined && this.toss.tubs.has(to) ? to : this.nextTo(t).id);
  }
  forWhom = (t: Tub): Tub => this.toss.tubs.get(this.aims.get(t.id) ?? t.id) ?? t;
  /** Which side it's held out to: where whoever gets it is. */
  wayOf = (t: Tub): 1 | -1 => (this.forWhom(t).spot.x < t.spot.x ? -1 : 1);
  private nextTo(t: Tub): Tub {
    const [l, r] = this.beside(t), far = (o: Tub | null) => (o ? Math.abs(o.spot.x - t.spot.x) : Infinity);
    return (far(l) < far(r) - 20 * t.spot.k ? l : (r ?? l)) ?? t;
  }

  // ===== A camera phone =====

  /** They lean in, and there's a photo for each flash. */
  pose(t: Tub) {
    const { toss } = this, who = this.beside(t), set: Pose[] = who[0] && who[1] ? [...POSES] : who[0] || who[1] ? ["lean", "close", "upside", "away"] : ["close", "upside"];
    const { id } = t, names: Photo["who"] = [who[0]?.id ?? null, id, who[1]?.id ?? null];
    CLICKS.forEach((at, i) => toss.later(at - WHEN.selfie, () => {
      const now = toss.tubs.get(id);
      // They've put it down since.
      if (now?.act?.trick !== "selfie") return;
      const { k } = now.spot, { w } = toss.room, size = clamp(150 * k, 92, 190) / 84, wide = 84 * size, [mid, top] = toss.at(now, 60, toss.headOf(now));
      // One to either side of them, and then a bigger one in the middle, all on the page.
      const big = i === 2 ? 1.14 : 1, side = [-1, 1, 0][i], half = (wide * big) / 2 + 8 * size, out = Math.min(wide * 0.95, Math.max(0, w / 2 - half)), x = clamp(clamp(mid, out + half, w - out - half) + side * out, half, w - half);
      this.photos = [...this.photos, { id: toss.newId(), pose: set[this.taken++ % set.length], who: names, x, y: Math.max(56 * size, top - (i === 2 ? 62 : 46) * size), turn: [-9, 9, 2][i], size: size * big, born: toss.clock, left: 1 }];
      toss.stale = true;
    }));
  }
  /** Which way somebody leans to be in the photo that whoever is beside them is taking, or 0. */
  leans(t: Tub): number {
    if (this.toss.still) return 0;
    for (const o of this.toss.tubs.values()) {
      if (o === t || o.act?.trick !== "selfie") continue;
      const s = this.toss.since(o.act);
      if (s > 0.12 && s < CLICKS[2] + 0.3 && this.beside(o).includes(t)) return Math.sign(o.spot.x - t.spot.x);
    }
    return 0;
  }

  // ===== A croissant =====

  /** The second bite leaves crumbs on the ground, and a pigeon has seen them: the one on their head, or one that flies in. One at a time. */
  feed(t: Tub) {
    const { toss } = this, { k } = t.spot;
    if (toss.still || this.visits.some((v) => v.of === t.id)) return;
    // On whichever side there's room for it.
    const [x, y] = toss.at(t, 60, 144 + t.raised), way = x + 175 * k < toss.room.w ? 1 : -1, mid: Pt = [x + way * 66 * k, y];
    const own = t.worn === "pigeon", to: Pt = [mid[0] + way * 58 * k, y], from: Pt = own ? toss.perchOf(t).at : [to[0] + way * 260 * k, y - 330 * k];
    this.visits = [...this.visits, { id: toss.newId(), of: t.id, own, x: from[0], y: from[1], k, face: way > 0 ? -1 : 1, doing: "comes", since: toss.clock + 0.5, from, to, crumbs: CRUMBS, mid, turn: 0, left: 1 }];
    toss.stale = true;
  }

  // ===== Time =====

  tick(dt: number) {
    const { toss } = this, { clock } = toss;
    if (!this.busy) return;
    // Somebody who has gone takes it with them.
    const here = (id: string) => toss.tubs.has(id), many = this.photos.length + this.visits.length;
    this.streams = this.streams.filter((j) => here(j.of) && clock - j.at < (j.kind === "champagne" ? SPRAYS - WHEN.spray + 1.4 : PUFFS + CLOSES));
    this.scents = this.scents.filter((s) => here(s.on) && clock - s.at < WAFTS);
    for (const j of this.streams) if (j.kind === "champagne") this.soak(j, dt);
    for (const p of this.photos) {
      const s = clock - p.born - STAYS;
      if (s > 0) p.left = 1 - s / FLOATS;
    }
    this.photos = this.photos.filter((p) => p.left > 0);
    for (const v of this.visits) {
      this.move(v);
      // It's back where it sits, or they've put something else on.
      const t = v.left > 0 ? undefined : toss.tubs.get(v.of);
      if (v.own && t) t.hat.out = false;
    }
    this.visits = this.visits.filter((v) => v.left > 0 && here(v.of));
    if (this.photos.length + this.visits.length !== many) toss.stale = true;
  }

  /** Where all of a stream is now. */
  fingers = (j: Stream): Finger[] => {
    const t = this.toss.tubs.get(j.of);
    return t ? (j.kind === "champagne" ? this.jet(j, t) : this.splash(j, t)) : [];
  };
  /** One stream, worked out from which way the bottle was pointing when each part of it came out, so it whips around behind it. Then what runs off the underside of that. */
  private jet(j: Stream, t: Tub): Finger[] {
    const { toss } = this, { k } = t.spot, s = toss.clock - j.at, stops = SPRAYS - WHEN.spray, from = Math.max(0, s - stops);
    const [x, y] = this.mouthOf(t, WHEN.spray + s - from), people = this.row(t), foot = toss.at(t, 0, 143 + t.raised)[1], line: Pt[] = [], ages: number[] = [];
    // About as long as any of it is in the air.
    const last = Math.min(s, 1.3);
    let hit = false;
    for (let i = 0; i <= STEPS && !hit; i++) {
      const age = from + ((last - from) * i) / STEPS;
      if (age < from) break;
      // It comes out hard, and there's less and less behind it at the end.
      const out = s - age, a = (aimOf(WHEN.spray + out, j.sides) * Math.PI) / 180, v = j.fast * (1 - 0.45 * ease((out - stops + 0.4) / 0.4));
      const p: Pt = [x + Math.sin(a) * v * age, y - Math.cos(a) * v * age + (FALLS * age * age) / 2];
      line.push(p);
      ages.push(age);
      if (p[1] > foot) break;
      // It ends at the first one it comes down on.
      if (FALLS * age > Math.cos(a) * v) hit = [t, ...people].some((o) => this.catches(o, p));
    }
    const n = line.length - 1;
    if (n < 2) return [];
    // How wide it is there: more the longer it has been in the air, and rounded off at the end of it.
    const wide = ages.map((age, i) => (NARROW + (WIDE - NARROW) * ease(age / 0.34)) * Math.min(from > 0 ? clamp(0.15 + i / (n * 0.4)) : 1, 0.42 + 0.58 * clamp((n - i) / (n * 0.3))) * k);
    return [{ line, wide, hit }, ...runsOff(line, wide, ages, s, k)];
  }
  /** A squeeze of perfume, all of it out in a moment. */
  private splash(j: Stream, t: Tub): Finger[] {
    const { k } = t.spot, s = this.toss.clock - j.at, from = Math.max(0, s - PUFFS), [x, y] = this.mouthOf(t), gone = ease((s - PUFFS) / CLOSES);
    return SPLASH.flatMap(([aside, speed, lives]): Finger[] => {
      const last = Math.min(s, HANGS * lives), a = (j.way * (82 + aside) * Math.PI) / 180, v = j.fast * speed;
      // The last of it catches up with the front, so it gets shorter, and never thin.
      const back = from + (last - from) * gone;
      if (last - back < 0.02) return [];
      const ages = Array.from({ length: 11 }, (_, i) => back + ((last - back) * i) / 10);
      return [{
        line: ages.map((age): Pt => [x + Math.sin(a) * v * age, y - Math.cos(a) * v * age + 210 * k * age * age]),
        wide: ages.map((age, i) => (1.2 + 3.2 * Math.min(1, age / 0.11) ** 0.8) * k * Math.min(from > 0 ? clamp(0.3 + i / 3) : 1, clamp((10 - i) / 1.6 + 0.72)) * (1 - 0.3 * gone)),
        hit: false,
      }];
    });
  }
  /** Whether somebody's box, or what's on it, is there. */
  catches(o: Tub, [x, y]: Pt): boolean {
    const [left, top] = this.toss.at(o, 14, this.toss.headOf(o) + 7), [right, foot] = this.toss.at(o, 106, 143 + o.raised);
    return x > left && x < right && y > top && y < foot;
  }
  /** Whoever it comes down on gets wet, but not whoever is spraying. */
  private soak(j: Stream, dt: number) {
    const { toss } = this, t = toss.tubs.get(j.of);
    if (!t) return;
    for (const [i, f] of this.fingers(j).entries()) {
      const end = f.line.at(-1)!;
      if (f.hit) {
        const o = this.row(t).find((o) => this.catches(o, end));
        if (o) toss.drench(o, Math.sign(o.spot.x - t.spot.x));
      }
      // It splashes where it ends, and drips here and there on the way.
      if (toss.between(0, 1) < dt * (i ? 2.5 : 16)) toss.prop({ kind: "fizz", x: end[0], y: end[1], size: t.spot.k * toss.between(0.8, 1.4), doing: "down", vx: toss.between(-170, 170), vy: -toss.between(120, 330) });
    }
  }

  private move(v: Visit) {
    const { toss } = this, s = toss.clock - v.since, go = (doing: Visit["doing"], from: Pt, to: Pt) => Object.assign(v, { doing, since: toss.clock, from, to, turn: 0 });
    const along = (u: number, over = 0): Pt => [v.from[0] + (v.to[0] - v.from[0]) * u, v.from[1] + (v.to[1] - v.from[1]) * u - over];
    const t = v.own ? toss.tubs.get(v.of) : undefined;
    if (v.own && t?.worn !== "pigeon") return void (v.left = 0);
    if (s < 0) return;
    if (t && !t.hat.out && v.doing === "comes") {
      // It's been knocked off, or it has popcorn in its beak. The crumbs can wait.
      if (!t.hat.on || t.lick) return void (v.since = toss.clock + 0.3);
      // Off it gets, from wherever they are by now, facing the way it's going.
      const [x, y] = toss.perchOf(t).at;
      Object.assign(v, { since: toss.clock, from: [x, y], x, y, face: v.to[0] > x ? 1 : -1 });
      t.hat.out = true;
      return;
    }
    // Every time, in case their box has been made again meanwhile.
    if (t) t.hat.out = true;
    /** How high your own goes on the way down and back up, so it isn't only dropping off their head. */
    const hop = (u: number) => (t ? Math.sin(Math.PI * u) * 60 * v.k : 0);
    if (v.doing === "comes") {
      // Down in a curve, and it puts its feet out at the end.
      const u = clamp(s / COMES), e = 1 - (1 - u) ** 1.9;
      [v.x, v.y] = [along(e)[0], along(ease(u) * 0.35 + u * 0.65)[1] - hop(u)];
      v.turn = 0.32 * (1 - u) - 0.24 * ease((u - 0.6) / 0.25) * (1 - ease((u - 0.88) / 0.12));
      // It turns back to the crumbs as it lands.
      if (u >= 1 && t) v.face = v.mid[0] > v.x ? 1 : -1;
      if (u >= 1) go("walks", [v.x, v.to[1]], [v.mid[0] - v.face * 25 * v.k, v.to[1]]);
    } else if (v.doing === "walks") {
      const u = clamp(s / WALKS);
      [v.x, v.y] = along(u);
      if (u >= 1) go("pecks", [v.x, v.y], [v.x, v.y]);
    } else if (v.doing === "pecks") {
      v.crumbs = Math.max(0, CRUMBS - Math.floor((s / PECKING) * (CRUMBS + 0.4)));
      if (s >= PECKING) go("looks", [v.x, v.y], [v.x, v.y]);
    } else if (v.doing === "looks") {
      if (s < LOOKS) return;
      go("goes", [v.x, v.y], t ? toss.perchOf(t).at : [v.x - v.face * 300 * v.k, v.y - 380 * v.k]);
      v.face = v.face > 0 ? -1 : 1;
    } else if (t) {
      // Back up to where it sits, which may have moved, and it lands the way it sits there.
      const u = clamp(s / GOES), { at, turn } = toss.perchOf(t);
      v.to = at;
      [v.x, v.y] = [along(ease(u))[0], along(ease(u))[1] - hop(u)];
      if (u > 0.8) v.face = 1;
      v.turn = u > 0.8 ? turn : -0.3 * ease(u / 0.3);
      if (u < 1) return;
      v.left = 0;
      t.squashV += 5;
    } else {
      const u = clamp(s / GOES);
      [v.x, v.y] = [along(u ** 1.5)[0], along(u ** 1.15)[1]];
      v.turn = -0.3 * ease(u / 0.3);
      v.left = clamp((1 - u) / 0.22);
    }
  }
  /** How far into what it's doing it is, for drawing. */
  since = (v: Visit) => Math.max(0, this.toss.clock - v.since);

  // ===== Looking =====

  /** What somebody has their eyes on: the end of a stream, whoever is taking their photo, a photo, or a pigeon. */
  seenBy(t: Tub): { x: number; y: number } | null {
    const { toss } = this, wet = this.streams.find((j) => j.kind === "champagne"), by = wet && toss.tubs.get(wet.of);
    if (wet && by) {
      const end = by === t || Math.abs(by.spot.y - t.spot.y) > 400 * t.spot.k ? undefined : this.fingers(wet)[0]?.line.at(-1);
      if (end) return { x: end[0], y: end[1] };
    }
    const photo = this.photos.at(-1), shot = [...toss.tubs.values()].find((o) => o.act?.trick === "selfie" && toss.since(o.act) < CLICKS[2] + 0.2 && (o === t || this.beside(o).includes(t)));
    if (shot) { const [x, y] = toss.at(shot, 110, 50); return { x, y }; }
    if (photo?.who.includes(t.id)) return photo;
    const pigeon = this.visits.find((v) => v.of === t.id && toss.clock > v.since) ?? this.visits.find((v) => toss.clock > v.since && (v.doing !== "comes" || toss.clock - v.since > 0));
    return pigeon ? { x: pigeon.x, y: pigeon.y - 20 * pigeon.k } : null;
  }
}
