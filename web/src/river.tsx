import { Art } from "./art.tsx";
import { BEHIND, CAMP } from "./camp.ts";
import { HULL, INSIDE, canoeAt } from "./canoe.ts";
import { CREAM, DARK, HAIR, LINE, RED, THIN, bit, inkOf, looseArt, mix, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { BARK, FERN, KHAKI, LEAF, LIME, crabArt, leaf, split } from "./outlast.ts";
import { Outline } from "./outline.tsx";
import type { Dressed } from "./parts.ts";
import { Box, Fronts } from "./popcorn.tsx";
import { drawn } from "./raster.tsx";
import { fullHeap } from "../../shared/pile.ts";
import { hairOf } from "../../shared/outfit.ts";
import { CRABS, FAR, type River, STROKE, blockAt, halfAt } from "../../shared/race.ts";
import type { Look } from "../../shared/toss.ts";

// The river that's raced down (shared/race.ts), as it's seen from up behind somebody's canoe. It's drawn on a canvas, because all of it moves in every frame. What stands along it and floats in it are the same
// kind of drawings as everywhere else, made into pictures once (`artFor`), and the water, the canoes and the paddles are drawn as they are.
//
// Two kinds of units: the river's own, and a drawing's, which are a tenth of those (`K`), so somebody in a canoe is as wide as they are to the rules.

const K = 0.1;
/** How far behind a canoe it's seen from, how far down the page the horizon and that canoe are, and how much of the river fits across and down a page. */
const BACK = 110, HORIZON = 0.2, MINE = 0.64, ACROSS = 80, DOWN = 112;
/** How far down the page the canoe it's seen from is, in pixels, when there's something over the bottom of it from `free` on. */
export const footOf = (wide: number, high: number, free: number) => Math.max(high * 0.25, Math.min(high * MINE, free - unitOf(wide, high) * 5 - 34));
/** How far down the river anything can be seen. */
const SEEN = 560;

const WATER = "#3E7F86", SHINE = "#8CC4BE", FOAM = "#DCEFF5", QUICK = "#5BA3A5", MUD = "#8A6540", LAND = "#74A057", SHORE = "#C9A876", WOOD = "#C98B4B", STONE = "#8C8279", PALE = "#A79C8F", MOSS = "#7FA052";

// ===== What's in it =====

const RIPPLES = (half: number, y: number) => pen(`M${-half - 14} ${y}Q${num(-half * 0.5)} ${y + 15} 0 ${y + 15}Q${num(half * 0.5)} ${y + 15} ${half + 14} ${y}`, 5, SHINE);
/** Each is around its own middle, where the water is, with its foot closer than that. */
const ROCKS = [
  RIPPLES(66, 20) + solid("M-68 20Q-78 -18 -50 -44Q-24 -74 12 -64Q50 -60 64 -26Q76 0 62 20Q0 36 -68 20Z", STONE) + bit("M-48 -38Q-20 -66 12 -57Q40 -52 50 -32Q20 -22 -4 -30Q-26 -24 -48 -38Z", PALE) + pen("M-14 -14L-2 0L-10 14M30 -12L38 -2", 2.6, mix(STONE, DARK, 0.4)) + bit("M-68 20Q-74 2 -64 -14Q-50 -8 -44 6Q-34 12 -34 26Q-54 26 -68 20Z", MOSS),
  RIPPLES(66, 20) + solid("M-66 20Q-74 -8 -60 -26Q-52 -58 -16 -58Q4 -78 30 -58Q60 -52 62 -20Q74 0 66 20Q0 36 -66 20Z", PALE) + bit("M-50 -28Q-40 -50 -14 -50Q6 -68 26 -51Q8 -40 -12 -40Q-30 -36 -50 -28Z", mix(PALE, "#ffffff", 0.3)) + pen("M10 -24Q4 -10 14 2M-30 -8Q-22 0 -26 10", 2.6, mix(PALE, DARK, 0.4)) + bit("M66 20Q72 0 60 -14Q44 -8 42 8Q30 16 34 26Q54 26 66 20Z", MOSS),
];
/** One as big as the end of a beach, with something growing on it. */
const BOULDER =
  RIPPLES(236, 60) + split(-150, -96, -34, 58, FERN) + split(140, -110, 30, 62, LEAF) + solid("M-240 60Q-262 -40 -190 -104Q-130 -170 -40 -150Q30 -196 110 -150Q200 -134 226 -50Q260 10 238 60Q0 108 -240 60Z", STONE, 4) +
  bit("M-180 -96Q-126 -154 -42 -136Q30 -178 104 -138Q160 -128 190 -84Q110 -96 60 -84Q-10 -106 -70 -86Q-130 -100 -180 -96Z", PALE) + pen("M-70 -40L-44 -10L-62 26L-40 54M90 -44L116 -18L104 14M-160 -20L-144 4", 4, mix(STONE, DARK, 0.4)) +
  bit("M-240 60Q-254 6 -232 -34Q-196 -24 -186 10Q-150 30 -150 76Q-200 72 -240 60Z", MOSS) + leaf(-14, -128, -24, 66, 16, LIME) + leaf(6, -126, 10, 78, 17, LEAF) + leaf(24, -124, 42, 60, 15, FERN);
const LOG =
  RIPPLES(120, 14) + solid(tile(-128, -40, 250, 58, 26), BARK) + pen("M-104 -24H-40M-14 -26H50M-90 -6H10M34 -4H84M-60 8H-10", 2.8, mix(BARK, DARK, 0.4)) + solid(oval(112, -11, 13, 27), "#C99A63", THIN) + pen("M112 -26Q104 -10 112 4M113 -17Q109 -10 113 -4", 2, mix("#C99A63", DARK, 0.4)) +
  strap("M-52 -36Q-56 -60 -74 -70", 11, BARK, THIN) + leaf(-74, -68, -54, 34, 10, LIME) + leaf(-72, -70, 4, 36, 10, LEAF);

/** What came down, floating on its two barrels. Its lid is off once somebody has got to it. */
const crate = (open: boolean) =>
  RIPPLES(96, 24) + [-1, 1].map((s) => solid(tile(s * 76 - 17, -34, 34, 66, 14), "#E36A35", THIN) + pen(`M${s * 76 - 15} -16H${s * 76 + 15}M${s * 76 - 15} 12H${s * 76 + 15}`, 2.6, mix("#E36A35", DARK, 0.4))).join("") +
  (open ? turn("translate(62 -126) rotate(38)", solid(tile(-70, -11, 140, 22, 5), WOOD)) + solid("M-60 -88H60V-60H-60Z", INSIDE, THIN) + [[-44, -90, 1.9, 0], [-16, -100, 2.1, 1], [14, -99, 2, 2], [43, -90, 1.9, 3], [-30, -80, 1.9, 1], [2, -82, 2, 0], [30, -80, 1.9, 2]].map(([x, y, k, v]) => turn(`translate(${x} ${y}) scale(${k})`, looseArt("butter", v))).join("") : "") +
  solid(tile(-64, -74, 128, 100, 6), WOOD) + pen("M-62 -42H62M-62 -8H62", 2.8, mix(WOOD, DARK, 0.4)) + solid(tile(-64, -74, 20, 100, 5), mix(WOOD, "#ffffff", 0.24), THIN) + solid(tile(44, -74, 20, 100, 5), mix(WOOD, "#ffffff", 0.24), THIN) +
  bit([[-54, -64], [-54, 16], [54, -64], [54, 16]].map(([x, y]) => oval(x, y, 2.6)).join(""), mix(WOOD, DARK, 0.5)) + turn("translate(0 -25) scale(2.5)", looseArt("butter", 1)) + (open ? "" : solid(tile(-72, -92, 144, 22, 5), mix(WOOD, "#ffffff", 0.12)));
/** Its parachute, still up behind it, so it can be seen from far away. */
const CANOPY =
  pen("M-196 -236L-58 -84M-98 -226L-30 -86M0 -222V-86M98 -226L30 -86M196 -236L58 -84", 3, KHAKI) +
  solid("M-200 -232Q-196 -392 0 -404Q196 -392 200 -232Q174 -258 150 -230Q124 -254 100 -226Q74 -250 50 -222Q24 -246 0 -222Q-24 -246 -50 -222Q-74 -250 -100 -226Q-124 -254 -150 -230Q-174 -258 -200 -232Z", RED, 4) +
  bit("M-100 -228Q-92 -370 -6 -400Q-46 -370 -50 -224Q-74 -250 -100 -228ZM100 -228Q92 -370 6 -400Q46 -370 50 -224Q74 -250 100 -228ZM-196 -238Q-190 -352 -96 -390Q-146 -350 -150 -233Q-174 -258 -196 -238ZM196 -238Q190 -352 96 -390Q146 -350 150 -233Q174 -258 196 -238Z", CREAM);

// ===== Pictures =====

interface Pic { of: HTMLCanvasElement; x: number; y: number; w: number; h: number }
async function pic(svg: string, view: string, dots: number, outline = 0): Promise<Pic> {
  const [x, y, w, h] = view.split(" ").map(Number), art = <Art svg={svg} />;
  return { of: await drawn(<svg xmlns="http://www.w3.org/2000/svg" viewBox={view} width={w * dots} height={h * dots}>{outline ? <Outline wide={outline}>{art}</Outline> : art}</svg>, Math.ceil(w * dots), Math.ceil(h * dots)), x, y, w, h };
}
/** What somebody's face is doing in a canoe. */
export type Doing = "goes" | "ouch" | "laugh";
export type Faces = Record<Doing, Pic>;
/** Room for a hat, and for what sticks out at the sides. Their foot is at 0, 0. */
const SAT = "-46 -78 212 226";
async function faces(of: Dressed, dots: number): Promise<Faces> {
  // Both hands are on the paddle.
  const sits: Dressed = { box: of.box, outfit: { ...of.outfit, hand: "none" } }, [x, y, w, h] = SAT.split(" ").map(Number);
  const look: Look = { heap: fullHeap(hairOf(of.outfit), "in", of.outfit.body), short: false, hat: 0, tip: 0, off: false, crabs: null, licks: 0, wets: false, x: 0, y: 0, doing: null };
  const one = async (doing: Doing): Promise<Pic> => ({
    of: await drawn(
      <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
        <Fronts />
        <Box of={sits} size="100%" view={SAT} look={{ ...look, doing: doing === "goes" ? null : doing }} />
      </svg>,
      Math.ceil(w * dots), Math.ceil(h * dots),
    ),
    x: x - 60, y: y - 146, w, h,
  });
  return { goes: await one("goes"), ouch: await one("ouch"), laugh: await one("laugh") };
}

export interface Pictures { rocks: Pic[]; boulder: Pic; log: Pic; crate: Pic; opened: Pic; canopy: Pic; palm: Pic; ferns: Pic; tree: Pic; corn: Pic[]; far: Pic; crabs: Faces[] }
/** How sharp the pictures have to be on this screen, in dots for each unit of a drawing. */
const dotsFor = (wide: number, high: number) => Math.min(3, Math.max(1, unitOf(wide, high) * K * Math.min(2, devicePixelRatio) * 1.4));
const unitOf = (wide: number, high: number) => Math.min(wide / ACROSS, high / DOWN);
/** Everything along the river and in it. What nobody runs into has no outline, so what they can is easy to see. */
export async function artFor(wide: number, high: number): Promise<Pictures> {
  const dots = dotsFor(wide, high), one = (svg: string, view: string, outline = 0, by = 1) => pic(svg, view, dots * by, outline);
  const crab = async (kind: (typeof CRABS)[number]): Promise<Faces> => { const at = await one(turn("translate(0 -52)", crabArt({ kind, pose: "proud", lead: 1, k: 3.6 })), "-90 -150 180 160", 3); return { goes: at, ouch: at, laugh: at }; };
  const crabs = Promise.all(CRABS.map(crab));
  const [r1, r2, boulder, log, shut, opened, canopy, palm, ferns, tree, c1, c2, far] = await Promise.all([
    ...ROCKS.map((r) => one(r, "-92 -92 184 142", 4)), one(BOULDER, "-290 -230 580 350", 5), one(LOG, "-150 -120 300 170", 4), one(crate(false), "-120 -110 240 170", 4), one(crate(true), "-150 -180 300 240", 4), one(CANOPY, "-216 -420 432 350", 4),
    one(CAMP.palm.svg, CAMP.palm.view), one(CAMP.ferns.svg, CAMP.ferns.view), one(CAMP["crab-tree"].svg, CAMP["crab-tree"].view), one(looseArt("butter", 0), "-16 -16 32 32", 2.5, 2), one(looseArt("butter", 1), "-16 -16 32 32", 2.5, 2),
    // It's far away, and drawn at about the same size on any screen.
    pic(BEHIND.jungle.far, "-560 -640 1840 444", Math.min(2, Math.max(0.8, dots * 0.6))),
  ]);
  return { rocks: [r1, r2], boulder, log, crate: shut, opened, canopy, palm, ferns, tree, corn: [c1, c2], far, crabs: await crabs };
}
export const facesOf = (of: Dressed, wide: number, high: number) => faces(of, dotsFor(wide, high));

// ===== Drawing it =====

/** A canoe as it is right now. `lag` is how long ago the last stroke was, in seconds, and `side` which side that was on. */
export interface Boat { key: string; name: string | null; color: string; x: number; y: number; turn: number; speed: number; side: -1 | 0 | 1; lag: number; doing: Doing; faces: Faces | null }
/** Something small in the air or on the water: popcorn, or a drop of water. `z` is how high it is. */
interface Speck { x: number; y: number; z: number; vx: number; vy: number; vz: number; v: number; wet: boolean; until: number }
/** What's drawn in one frame. `s` is the time, in seconds, `at` who it's seen from behind, and `foot` how far down the page they are (`footOf`). The crate is `open` once somebody got to it. */
export interface Frame { s: number; river: River; boats: Boat[]; at: { x: number; y: number }; foot: number; open: boolean }

/** The river goes around bends, which are only something to look at: to the rules it's straight. */
const bendAt = ({ bends }: River, y: number) => 30 * Math.sin(y / 104 + bends) + 5 * Math.sin(y / 47 + bends * 2);
const slopeAt = (river: River, y: number) => (bendAt(river, y + 1) - bendAt(river, y - 1)) / 2;
/** A number from 0 to 1 that looks picked at random and is always the same for the same place. */
const chance = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const INK = inkOf(HULL), PADDLE = "#D9A860", PADDLE_INK = inkOf(PADDLE);
const shapes = new Map<number, { back: Path2D[]; front: Path2D[] }>();
/** The canoe turned like that, in whole steps of 2 degrees, because it takes a while to work out. */
function hullAt(degrees: number) {
  const turned = Math.round(degrees / 2) * 2;
  let it = shapes.get(turned);
  if (!it) { const { back, front } = canoeAt(turned), paths = (all: string[]) => all.map((d) => new Path2D(d)); shapes.set(turned, (it = { back: paths(back), front: paths(front) })); }
  return it;
}

/** Draws the river, and keeps what flies about over it. */
export class Scene {
  private specks: Speck[] = [];
  private last = 0;
  private art: Pictures;
  private calm: boolean;
  constructor(art: Pictures, calm: boolean) { this.art = art; this.calm = calm; }

  /** Popcorn that's knocked out of somebody's box. */
  spill(x: number, y: number, many: number) { this.throwUp(x, y, 9, many, 16, false); }
  splash(x: number, y: number, many: number) { this.throwUp(x, y, 0, many, 9, true); }
  /** What's in the crate, all over the place. */
  burst(river: River) { this.throwUp(river.drop.x, river.drop.y, 9, 90, 30, false); }
  private throwUp(x: number, y: number, z: number, many: number, hard: number, wet: boolean) {
    if (this.calm) return;
    for (let i = 0; i < many; i++) {
      const a = Math.random() * Math.PI * 2, out = hard * (0.25 + Math.random() * 0.75);
      this.specks.push({ x, y, z, vx: Math.cos(a) * out, vy: Math.sin(a) * out, vz: hard * (0.8 + Math.random() * 0.9), v: i, wet, until: Infinity });
    }
    this.specks = this.specks.slice(-240);
  }
  private move(s: number) {
    const dt = Math.min(0.05, Math.max(0, s - this.last));
    this.last = s;
    for (const p of this.specks) {
      if (p.until < Infinity) { p.y += 9 * dt; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 46 * dt;
      // Popcorn floats for a while. Water is only water again.
      if (p.z <= 0 && p.vz < 0) [p.z, p.until] = [0, p.wet ? s : s + 3.5];
    }
    this.specks = this.specks.filter((p) => p.until > s);
  }

  /** `wide` and `high` are the page's, in pixels. */
  draw(c: CanvasRenderingContext2D, wide: number, high: number, { s, river, boats, at, foot, open }: Frame) {
    this.move(s);
    const u = unitOf(wide, high), sky = Math.min(high * HORIZON, foot * 0.5), deep = foot - sky, slope = slopeAt(river, at.y), bent = bendAt(river, at.y);
    // What's far off is evened out, or a bend there would be a squiggle.
    const even = (y: number) => 1 / (1 + ((y - at.y) / 240) ** 2);
    /** Where something on the water is on the page, and how many pixels each unit of the river is there. */
    const place = (x: number, y: number) => {
      const on = y - at.y, k = BACK / Math.max(8, on + BACK), bend = (bendAt(river, y) - bent - slope * on) * even(y);
      return { x: wide / 2 + (x - at.x + bend) * u * k, y: sky + deep * k, k: u * k };
    };
    const stamp = (p: Pic, x: number, y: number, k: number) => c.drawImage(p.of, x + p.x * k, y + p.y * k, p.w * k, p.h * k);
    const line = (points: { x: number; y: number }[]) => points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.lineCap = c.lineJoin = "round";

    // The jungle far away, which slides along as the river turns, and the ground.
    const { far } = this.art, by = Math.max((sky + 30) / 440, (wide + u * 72 + 60) / 1790);
    c.fillStyle = LAND;
    c.fillRect(0, 0, wide, high);
    stamp(far, wide / 2 - 385 * by - slope * u * 90, sky + 12 + 196 * by, by);

    // The water, from the bottom of the page to as far as anybody can see.
    const from = at.y - BACK + (BACK * deep) / (high - sky + 40), ys: number[] = [];
    for (let d = Math.max(9, from - at.y + BACK); d < 9000; d *= 1.05) ys.push(at.y - BACK + d);
    /** The river, and that far onto the land on each side of it. */
    const water = (past = 0) => {
      const half = (y: number) => 46 + (halfAt(river, y) - 46) * even(y) + past;
      c.beginPath(); line([...ys.map((y) => place(-half(y), y)), ...ys.map((y) => place(half(y), y)).reverse()]); c.closePath();
    };
    for (const [past, color] of [[4.6, inkOf(LAND)], [4, MUD], [1.6, SHORE]] as const) { water(past); c.fillStyle = color; c.fill(); }
    water();
    c.fillStyle = WATER; c.fill();
    c.save();
    water();
    c.clip();

    // Fast water, with arrows that go the way it does.
    for (const r of river.rapids) {
      if (r.to < from || r.from > at.y + SEEN) continue;
      const steps = Array.from({ length: 11 }, (_, i) => r.from + ((r.to - r.from) * i) / 10), half = (i: number) => r.half * (0.55 + 0.45 * Math.sin((Math.PI * (i + 1.5)) / 13));
      c.beginPath();
      line([...steps.map((y, i) => place(r.x - half(i), Math.max(from, y))), ...steps.map((y, i) => place(r.x + half(i), Math.max(from, y))).reverse()]);
      c.closePath();
      c.fillStyle = QUICK; c.fill();
      for (let i = 0; i < 5; i++) {
        const far = ((s * 33) / 70 + i / 5) % 1, y = r.from + 4 + far * (r.to - r.from - 14);
        if (y < from) continue;
        const [a, b, d] = [place(r.x - 6, y), place(r.x, y + 7), place(r.x + 6, y)];
        c.globalAlpha = Math.min(1, 6 * far, 6 * (1 - far));
        c.beginPath(); line([a, b, d]);
        c.strokeStyle = FOAM; c.lineWidth = 1.6 * b.k; c.stroke();
      }
      c.globalAlpha = 1;
    }
    // Marks on the water, which goes along by itself.
    c.strokeStyle = SHINE;
    const gone = s * 9, first = Math.floor((from - gone) / 15);
    for (let i = first; i * 15 + gone < at.y + 330; i++) for (const j of [0, 1, 2]) {
      const y = i * 15 + gone + chance(i * 3 + j) * 13, x = (chance(i * 7 + j * 31) - 0.5) * 96, half = 2.5 + chance(i * 5 + j) * 4, [a, b, d] = [place(x - half, y), place(x, y + 1.2), place(x + half, y)];
      c.lineWidth = 0.55 * b.k;
      c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(b.x, b.y - 0.8 * b.k, d.x, d.y); c.stroke();
    }
    // What a canoe leaves behind it, longer when it's going faster.
    c.strokeStyle = FOAM;
    for (const b of boats) for (const w of [-1, 1]) {
      const long = Math.min(17, b.speed * 0.5), back = (far: number, out: number) => place(b.x - Math.sin(b.turn) * far + w * out, b.y - far), [p, q, r] = [back(5, 7.4), back(5 + long / 2, 8.6), back(5 + long, 11.5)];
      if (long < 3 || b.y - 24 < from) continue;
      c.lineWidth = 0.7 * p.k;
      c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(q.x, q.y, r.x, r.y); c.stroke();
    }
    c.restore();

    // Everything that stands up, from the furthest to the closest.
    const all: { y: number; draw: () => void }[] = [];
    const add = (x: number, y: number, draw: (x: number, y: number, k: number) => void) => {
      if (y < from - 14 || y > at.y + SEEN) return;
      all.push({ y, draw: () => { const p = place(x, y); c.globalAlpha = Math.min(1, (at.y + SEEN - y) / 60); draw(p.x, p.y, p.k * K); c.globalAlpha = 1; } });
    };
    for (let i = Math.floor((from - 20) / 13); i * 13 < at.y + SEEN; i++) for (const w of [-1, 1]) {
      // Closest to the water it's thick, and there's some of it as far as anybody can see to the side.
      const n = i * 2 + (w + 1) / 2 + river.wide * 100, which = chance(n), out = 8 + chance(n + 0.3) ** 2 * 120, y = i * 13 + chance(n + 0.6) * 9, x = w * (halfAt(river, y) + out), big = 0.8 + chance(n + 0.9) * 0.5;
      const p = which < 0.46 ? this.art.ferns : which < 0.72 ? this.art.palm : which < 0.8 ? this.art.tree : null;
      // Nothing grows out of a big rock.
      if (p && !river.blocks.some((b) => b.r > 12 && Math.sign(b.x) === w && Math.abs(b.y - y) < b.r && Math.abs(b.x - x) < b.r + 6)) add(p === this.art.tree ? x + w * 22 : x, y, (px, py, k) => stamp(p, px, py, k * big * (p === this.art.ferns ? 0.7 : 1.15)));
    }
    river.blocks.forEach((b, i) => {
      const x = blockAt(b, s);
      if (b.kind === "log") return add(x, b.y, (px, py, k) => stamp(this.art.log, px, py + Math.sin(s * 2 + i) * 3 * k, k));
      const p = b.r > 12 ? this.art.boulder : this.art.rocks[i % 2], size = b.r > 12 ? b.r / 23 : b.r / 6.6;
      add(x, b.y, (px, py, k) => stamp(p, px, py, k * size));
    });
    const bob = this.calm ? 0 : Math.sin(s * 2.2);
    add(river.drop.x, river.drop.y + 2, (x, y, k) => {
      // Bigger than it is while it's far away, or nobody could see where they're going.
      stamp(this.art.canopy, x + bob * 5 * k, y + bob * 3 * k, k * 1.25);
      stamp(open ? this.art.opened : this.art.crate, x, y + bob * 4 * k, k * 1.25);
    });
    for (const b of boats) add(b.x, b.y, (x, y, k) => this.canoe(c, x, y, k, b, s));
    for (const p of this.specks) add(p.x, p.y, (x, y, k) => {
      const up = y - (p.z / K) * k, corn = this.art.corn[p.v % 2];
      if (!p.wet) return stamp(corn, x, up, k * 1.5);
      c.fillStyle = FOAM; c.beginPath(); c.arc(x, up, Math.max(1.2, (4 + (p.v % 4) * 1.6) * k), 0, Math.PI * 2); c.fill();
    });
    all.sort((a, b) => b.y - a.y).forEach((it) => it.draw());

    // Who's who, under their canoe and over everything.
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const b of boats) {
      if (!b.name || b.y < from - 4 || b.y > at.y + 260) continue;
      const p = place(b.x, b.y), size = Math.max(12, Math.min(20, p.k * 2.6)), y = p.y + 4.4 * p.k + size * 0.9;
      c.font = `700 ${size}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`;
      const half = c.measureText(b.name).width / 2 + size * 0.5;
      c.fillStyle = "#FFF7E0"; c.beginPath(); c.roundRect(p.x - half, y - size * 0.75, half * 2, size * 1.5, size); c.fill();
      c.fillStyle = DARK; c.fillText(b.name, p.x, y + size * 0.06);
    }
  }

  /** A canoe, whoever is in it, and their paddle. */
  private canoe(c: CanvasRenderingContext2D, x: number, y: number, k: number, b: Boat, s: number) {
    const { back, front } = hullAt(90 + (b.turn * 180) / Math.PI), stroke = b.side && b.lag >= 0 ? b.lag / STROKE : 9, bob = this.calm ? 0 : Math.sin(s * 2.4 + b.x) * 2;
    const lean = b.side * Math.max(0, Math.sin(Math.min(1, stroke) * Math.PI)) * 0.07;
    const draw = (path: Path2D, fill: string | null, ink: string, width: number) => { if (fill) { c.fillStyle = fill; c.fill(path); } c.strokeStyle = ink; c.lineWidth = width; c.stroke(path); };
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    // The water around it.
    c.strokeStyle = SHINE; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 6, 92, 34, 0, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
    c.translate(0, bob);
    draw(back[0], CREAM, CREAM, THIN + 7);
    draw(back[0], INSIDE, inkOf(INSIDE), THIN);
    if (b.faces) {
      const p = b.faces[b.doing];
      c.save();
      c.translate(0, -16);
      c.rotate(lean + (b.doing === "ouch" && !this.calm ? Math.sin(s * 40) * 0.05 : 0));
      c.drawImage(p.of, p.x, p.y, p.w, p.h);
      c.restore();
    }
    draw(front[0], CREAM, CREAM, LINE + 7);
    draw(front[0], HULL, INK, LINE);
    const grain = mix(HULL, DARK, 0.35);
    draw(front[1], null, grain, 2.2);
    draw(front[2], null, grain, 2.6);
    draw(front[4], null, mix(HULL, DARK, 0.5), 1.7);
    // Its edge is their color, so it's clear whose it is from far away.
    c.save(); c.clip(front[0]); draw(front[3], null, b.color, 15); c.restore();
    this.paddle(c, b, stroke);
    c.restore();
  }
  private paddle(c: CanvasRenderingContext2D, b: Boat, stroke: number) {
    const w = b.side || 1, ease = (t: number) => t * t * (3 - 2 * t);
    /** From up in front of them, through the water, and back up again. All of it is beside them, so their face can be seen. */
    const [fx, fy] = stroke < 0.7 ? [104 + 10 * Math.sin((stroke / 0.7) * Math.PI), -58 + 96 * ease(stroke / 0.7)] : ((t) => [104 + 6 * t, 38 - 92 * ease(t)])(Math.min(1, (stroke - 0.7) / 0.9));
    const top = { x: w * 44, y: -108 }, end = { x: w * fx, y: fy }, long = Math.hypot(end.x - top.x, end.y - top.y), a = Math.atan2(end.y - top.y, end.x - top.x);
    c.save();
    c.translate(top.x, top.y);
    c.rotate(a);
    const shape = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(long - 26, 0); }, blade = () => { c.beginPath(); c.roundRect(long - 30, -13, 50, 26, 12); };
    for (const [color, wide] of [[CREAM, 15], [PADDLE_INK, 9.5], [PADDLE, 5.5]] as const) {
      c.strokeStyle = color; c.lineWidth = wide; shape(); c.stroke();
      blade();
      if (wide === 5.5) { c.fillStyle = PADDLE; c.fill(); c.save(); c.clip(); c.fillStyle = b.color; c.fillRect(long - 6, -20, 40, 40); c.restore(); } else { c.lineWidth = wide - 5.5; c.stroke(); }
    }
    // Their hands.
    for (const far of [0.06, 0.46]) { c.beginPath(); c.arc(long * far, 0, 7, 0, Math.PI * 2); c.fillStyle = b.color; c.fill(); c.strokeStyle = inkOf(b.color); c.lineWidth = HAIR + 0.6; c.stroke(); }
    c.restore();
  }
}
/** How far along somebody is, from 0 to 1. */
export const along = (y: number) => Math.min(1, Math.max(0, y / FAR));
