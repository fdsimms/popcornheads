import { GRAVITY } from "./hat.ts";
import { type Pt, clamp, ease } from "./paris.ts";
import { LASTS } from "./scenery.ts";
import type { Hooks, Prop, Toss, Tub } from "./toss.ts";

// What a tap on the sofa and on the bar cart in the apartment does to everybody on Now (scenery.ts; the owner found what they did before underwhelming, 29 December 2026).
// On a phone the front row covers most of both, so what happens is over everyone's heads and all over the page. The sofa's springs fling its cushions, and everything that was
// lost between them, over everybody. The bar cart's cork goes, champagne fills the tower, and a glass flies to each of them for a toast. All of it goes by the clock in
// toss.ts. What moves in the drawings themselves is stir.ts, and what flies is drawn in web/src/props.tsx.

/** What was lost in the sofa. The names are only for the drawings (`LOST`, web/src/furniture.ts). */
export const LOST = ["heel", "lipstick", "phone", "beret", "macaron", "sunglasses", "tower", "croissant"] as const;
/** Where the two cushions are on the sofa, and where everything comes out of it, in the units of its drawing. */
const CUSHIONS = [[-52, -60], [54, -59]] as const, SEAT = -44;
/** When the first of it goes, and how long it takes to get back, in seconds. */
const FLINGS = 0.16, HOPS = 0.55;

/** Where the mouth of the bottle in the bucket is, and each glass in the tower, from the top one down. */
const BOTTLE = [-28.8, -169] as const, GLASSES = [[24, -152], [13, -131], [35, -131], [2, -110], [24, -110], [46, -110]] as const;
/** The cork goes, champagne comes out until, the glasses leave, everyone raises theirs, drinks, has finished, and the glasses go back, in seconds. */
export const TOAST = { pops: 0.5, pours: 1.75, leaves: 1.95, raises: 2.95, drinks: 3.35, empty: 3.85, back: 4.25 } as const;
/** How long a glass is on its way, how much later the next one goes, and how many people get one. */
const FLIES = 0.62, NEXT = 0.07, MOST = 12;

/** One that's on its way to somebody or back, or in their hand: which it is in the tower, and which side of them it's on. */
interface Glass { p: Prop; i: number; to: string; side: 1 | -1; leaves: number; back: number; from: Pt | null }
/** Something off the sofa, while it's in the air. Once it lands it stays there (litter.ts). `home` is where on the sofa that goes back to, `hit` when it has bounced off somebody, and `size` how big it is over everyone's heads. */
interface Flung { p: Prop; home: readonly [number, number]; hit: boolean; size: number; back: number | null; from: Pt }

export class Furniture {
  private flung: Flung[] = [];
  private flungAt = 0;
  private glasses: Glass[] = [];
  private toastAt: number | null = null;
  private toss: Toss;
  private hooks: Hooks;
  constructor(toss: Toss, hooks: Hooks) {
    this.toss = toss;
    this.hooks = hooks;
  }
  get busy() {
    return this.toastAt !== null || this.flung.length + this.glasses.length > 0;
  }
  /** The parts of the drawing that aren't there, because they're flying about on the page. */
  away(id: string): ReadonlySet<string> {
    if (id === "sofa") return new Set([...this.flung.map(({ p }) => p), ...this.toss.litter.props].flatMap((p) => (p.kind === "cushion" ? [p.v ? "flops" : "tosses"] : [])));
    if (id === "champagne-cart" && this.toastAt !== null) return new Set(["pops", ...this.glasses.filter(({ p }) => p.left > 0).map(({ i }) => `glass${i}`)]);
    return NONE;
  }
  /** What everyone looks at, or null. */
  seen(t: Tub): Pt | null {
    const own = this.glasses.find((g) => g.to === t.id);
    if (own) return [own.p.x, own.p.y];
    const up = this.flung.slice().sort((a, b) => Math.abs(a.p.x - t.spot.x) - Math.abs(b.p.x - t.spot.x))[0];
    if (up) return [up.p.x, up.p.y];
    return this.toastAt !== null && this.toss.clock - this.toastAt < TOAST.leaves ? this.on("champagne-cart", GLASSES[0]) : null;
  }
  /** Where a place in one of the drawings is on the page, or null once that has been put away. */
  private on(id: "sofa" | "champagne-cart", [x, y]: readonly [number, number]): Pt | null {
    const s = this.toss.standing(id);
    return s && [s.x + x * s.way * s.k, s.y + y * s.k];
  }
  /** Everybody who can be seen, from left to right. */
  private everyone(): Tub[] {
    const { toss } = this;
    return [...toss.tubs.values()].filter((t) => t.id !== toss.indoors && toss.inView(t)).sort((a, b) => a.spot.x - b.spot.x);
  }

  // ===== The sofa =====

  fling() {
    const { toss } = this, seat = this.on("sofa", [0, SEAT]);
    // With some of it still lying about, this time it all jumps back instead.
    if (!seat || this.flung.length || toss.litter.home()) return;
    this.flungAt = toss.clock;
    const all = this.everyone(), k = Math.max(0.5, ...all.map((t) => t.spot.k)), { k: small } = toss.standing("sofa")!;
    toss.later(FLINGS, () => {
      this.hooks.word?.(seat[0], seat[1] - 40 * small, "Boing!");
      // Everyone jumps.
      for (const t of all) [t.squashV, t.hopAt] = [t.squashV + 5, toss.clock];
    });
    // The cushions go to somebody each, and the rest go everywhere.
    const heads = [...all].sort(() => toss.between(-1, 1)), wide = clamp(toss.room.w - 60, 200, 900);
    const things = [...CUSHIONS.map((home, v) => ({ kind: "cushion" as const, v, home, at: FLINGS + v * 0.07 })), ...LOST.map((_, v) => ({ kind: "lost" as const, v, home: [-66 + v * 19, SEAT] as const, at: FLINGS + 0.05 + v * 0.075 }))];
    things.forEach(({ kind, v, home, at }, n) => toss.later(at, () => {
      const from = this.on("sofa", home), head = heads[n % Math.max(1, heads.length)];
      if (!from) return;
      // As high as the page goes, and down on whoever that is, or anywhere between the edges of the page.
      const high = clamp(from[1] - 90, 120, 420) * toss.between(0.72, 1), vy = -Math.sqrt(2 * GRAVITY * high), aimed = head && n % 3 < 2, middle = clamp(from[0], wide / 2 + 30, toss.room.w - wide / 2 - 30);
      const to = aimed ? head.spot.x + toss.between(-22, 22) * k : middle + ((v + 0.5) / LOST.length - 0.5) * wide, down = aimed ? toss.at(head, 60, 40)[1] : from[1], takes = -vy / GRAVITY + Math.sqrt((2 * Math.max(20, down - from[1] + high)) / GRAVITY);
      const p = toss.prop({ kind, v, x: from[0], y: from[1], vx: (to - from[0]) / takes, vy, size: small * 0.6, turn: toss.between(-0.5, 0.5), spin: toss.between(4, 11) * (n % 2 ? 1 : -1) });
      this.flung.push({ p, home, hit: false, size: k * (kind === "cushion" ? 1.2 : 0.95), back: null, from });
    }));
  }
  /** Jumps back into the sofa from wherever it is. */
  send(p: Prop, home: Flung["home"], size: number) {
    const { toss } = this;
    Object.assign(p, { doing: "up", since: toss.clock });
    toss.props = [...toss.props, p];
    this.flung.push({ p, home, hit: true, size, back: toss.clock, from: [p.x, p.y] });
    toss.stale = true;
  }
  private falls(f: Flung, dt: number) {
    const { toss } = this, { p } = f, { floor, w } = toss.room, r = (p.kind === "cushion" ? 22 : 13) * f.size, home = this.on("sofa", f.home);
    if (f.back !== null) {
      // It jumps back in between the others, or it's gone if somebody has put the sofa away.
      const u = clamp((toss.clock - f.back) / HOPS), small = toss.standing("sofa")?.k ?? 0;
      if (!home) return void (p.left = 1 - u);
      const far = Math.hypot(home[0] - f.from[0], home[1] - f.from[1]);
      [p.x, p.y] = [f.from[0] + (home[0] - f.from[0]) * u, f.from[1] + (home[1] - f.from[1]) * u - (40 + far * 0.35) * 4 * u * (1 - u)];
      p.turn += (Math.round(p.turn / (Math.PI * 2)) * Math.PI * 2 - p.turn) * Math.min(1, dt * 12);
      p.size = f.size + (small * (p.kind === "cushion" ? 0.78 : 0.4) - f.size) * ease(u);
      if (u >= 1) p.left = 0;
      return;
    }
    if (!home) p.left -= dt * 3;
    // It gets bigger on its way out, because everyone is nearer than the sofa.
    p.size += (f.size - p.size) * Math.min(1, dt * 7);
    p.vy += GRAVITY * dt * (p.kind === "cushion" ? 0.8 : 1);
    [p.x, p.y, p.turn] = [p.x + p.vx * dt, p.y + p.vy * dt, p.turn + p.spin * dt];
    if (p.x < r || p.x > w - r) [p.x, p.vx] = [clamp(p.x, r, w - r), -p.vx * 0.6];
    if (!f.hit && p.vy > 0) this.lands(f, r);
    if (p.y < floor - r) return;
    p.y = floor - r;
    if (p.vy > 190) return void Object.assign(p, { vy: -p.vy * (p.kind === "cushion" ? 0.24 : 0.42), vx: p.vx * 0.6, spin: p.spin * 0.5 });
    p.size = f.size;
    toss.litter.add(p, { home: f.home, size: f.size });
  }
  /** On somebody's head. It's only a cushion, so it's never a hit. */
  private lands(f: Flung, r: number) {
    const { toss } = this, { p } = f, soft = p.kind === "cushion", on = this.everyone().find((t) => toss.paris.catches(t, [p.x, p.y + r * 0.7]));
    if (!on) return;
    const way = Math.sign(p.x - on.spot.x) || 1;
    f.hit = true;
    Object.assign(p, { vy: -p.vy * (soft ? 0.34 : 0.5), vx: way * toss.between(70, 190), spin: -p.spin });
    on.squashV += soft ? 9 : 5;
    on.rockV -= way * (soft ? 3 : 1.6);
    on.ouchTill = toss.clock + 0.45;
    on.hat.nudge(-way * (soft ? 3.5 : 1.8));
    if (!soft) return;
    this.hooks.word?.(p.x, p.y - 10, "Poof!");
    for (let i = 0; i < 2; i++) this.hooks.feathers?.(p.x + (i ? 14 : -14), p.y);
  }

  // ===== The bar cart =====

  toast() {
    const { toss } = this;
    if (this.toastAt !== null || !this.on("champagne-cart", BOTTLE)) return;
    this.toastAt = toss.clock;
    toss.later(TOAST.pops, () => {
      const mouth = this.on("champagne-cart", BOTTLE), { way, k } = toss.standing("champagne-cart") ?? { way: 1, k: 0 };
      if (mouth) toss.bubbly.uncork(mouth, [way * 0.35, -0.94], 0.9, 215 * k);
    });
    toss.later(TOAST.leaves - 0.05, () => this.hand());
    toss.later(TOAST.raises, () => {
      const all = this.toasting(), k = Math.max(...all.map((t) => t.spot.k)), front = all.filter((t) => t.spot.k > k * 0.9);
      if (!all.length) return;
      const x = (front[0].spot.x + front.at(-1)!.spot.x) / 2, top = Math.min(...front.map((t) => toss.at(t, 60, toss.headOf(t))[1]));
      this.hooks.word?.(x, top - 16, "Santé!", 1.5);
      for (const t of all) [t.hopAt, t.squashV] = [toss.clock, t.squashV + 4];
    });
    toss.later(TOAST.drinks, () => { for (const t of this.toasting()) t.chewTill = toss.clock + TOAST.empty - TOAST.drinks + 0.25; });
    toss.later(TOAST.empty, () => {
      for (const { p } of this.glasses) p.v = 1;
      toss.stale = true;
    });
    // It goes to somebody's head.
    toss.later(TOAST.empty + 0.5, () => {
      const all = this.toasting(), t = all[Math.floor(toss.between(0, all.length))];
      if (!t) return;
      this.hooks.word?.(...toss.at(t, 60, toss.headOf(t) - 4), "Hic!");
      [t.squashV, t.hopAt] = [t.squashV + 8, toss.clock];
    });
  }
  private toasting = () => this.everyone().filter((t) => this.glasses.some((g) => g.to === t.id));
  /** Every glass goes to somebody. With fewer people than glasses, some of them get another. */
  private hand() {
    const { toss } = this, all = this.everyone().slice(0, MOST), many = all.length && Math.max(GLASSES.length, all.length), { k } = toss.standing("champagne-cart") ?? { k: 0 };
    if (!k) return;
    for (let n = 0; n < Math.min(many, all.length * 2); n++) {
      const t = all[n % all.length], i = n % GLASSES.length, [x, y] = this.on("champagne-cart", GLASSES[i])!;
      // What somebody is holding is on their right.
      const p = toss.prop({ kind: "coupe", x, y, size: k, on: t.id });
      this.glasses.push({ p, i, to: t.id, side: n < all.length ? -1 : 1, leaves: this.toastAt! + TOAST.leaves + n * NEXT, back: this.toastAt! + TOAST.back + n * NEXT * 0.7, from: null });
    }
  }
  private moveGlass(g: Glass) {
    const { toss } = this, { clock } = toss, { p, side } = g, t = toss.tubs.get(g.to), home = this.on("champagne-cart", GLASSES[g.i]), small = toss.standing("champagne-cart")?.k ?? 0, s = clock - this.toastAt!;
    if (!t || !home) return void (p.left -= 0.06);
    const k = t.spot.k * 1.7, up = 16 * ease((s - TOAST.raises + 0.15) / 0.2) * (1 - ease((s - TOAST.drinks) / 0.15)), sip = ease((s - TOAST.drinks) / 0.2) * (1 - ease((s - TOAST.empty) / 0.2));
    // Beside their face, then up, and then to their mouth.
    const held = toss.drawnAt(t, 60 + side * (56 - 25 * sip), 92 - up + 6 * sip), tilt = -side * 1.15 * sip + side * 0.16 * (up / 16);
    const between = (a: Pt, b: Pt, u: number, high: number): Pt => { const e = ease(u); return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - high * 4 * e * (1 - e)]; };
    if (clock < g.leaves) return void Object.assign(p, { x: home[0], y: home[1], size: small });
    if (clock < g.back) {
      const u = clamp((clock - g.leaves) / FLIES), far = Math.hypot(held[0] - home[0], held[1] - home[1]);
      [p.x, p.y] = between(home, held, u, 46 + far * 0.22);
      return void Object.assign(p, { size: small + (k - small) * ease(u), turn: u < 1 ? side * 0.4 * Math.sin(Math.PI * u) : tilt });
    }
    // Empty, it can go around on its way back.
    g.from ??= [p.x, p.y];
    const u = clamp((clock - g.back) / FLIES), way = Math.sign(home[0] - g.from[0]) || 1;
    [p.x, p.y] = between(g.from, home, u, 60 + Math.abs(home[0] - g.from[0]) * 0.2);
    Object.assign(p, { size: k + (small - k) * ease(u), turn: way * Math.PI * 2 * ease(u) });
    if (u >= 1) p.left = 0;
  }

  // ===== Time =====

  tick(dt: number) {
    if (!this.busy) return;
    const { toss } = this;
    for (const f of this.flung) this.falls(f, dt);
    this.flung = this.flung.filter(({ p }) => p.left > 0 && p.doing !== "lies");
    if (this.toastAt === null) return;
    const s = toss.clock - this.toastAt;
    if (s > TOAST.pops && s < TOAST.pours) this.fill(s);
    for (const g of this.glasses) this.moveGlass(g);
    this.glasses = this.glasses.filter(({ p }) => p.left > 0);
    if (s > LASTS["champagne-cart"] && !this.glasses.length) this.toastAt = null;
  }
  /** Out of the bottle in a high curve and down into the top glass, and over the side of all the others. */
  private fill(s: number) {
    const { toss } = this, from = this.on("champagne-cart", BOTTLE), into = this.on("champagne-cart", [GLASSES[0][0] + Math.sin(s * 9) * 3, GLASSES[0][1] - 6]), { k } = toss.standing("champagne-cart") ?? { k: 0 };
    if (!from || !into) return;
    // The most of it comes at first, and less and less at the end.
    const high = (118 + 62 * (1 - ease((s - TOAST.pops) / 0.5)) - 60 * ease((s - TOAST.pours + 0.35) / 0.35)) * k, vy = -Math.sqrt(2 * GRAVITY * high), takes = -vy / GRAVITY + Math.sqrt((2 * Math.max(1, high + into[1] - from[1])) / GRAVITY);
    toss.bubbly.pour("cart", from, [(into[0] - from[0]) / takes, vy], k * 0.72, { into });
  }
}
const NONE: ReadonlySet<string> = new Set();
