import { Art } from "./art.tsx";
import { COAST } from "./beach.ts";
import { CAMP } from "./camp.ts";
import { HULL, INSIDE, canoeAt } from "./canoe.ts";
import { CREAM, DARK, HAIR, LINE, RED, THIN, bit, inkOf, looseArt, mix, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { BARK, FERN, KHAKI, LEAF, LIME, crabArt, leaf, split } from "./outlast.ts";
import { Outline } from "./outline.tsx";
import type { Dressed } from "./parts.ts";
import { Box, Fronts, Sitting } from "./popcorn.tsx";
import { drawRaft } from "./raft.ts";
import { drawn } from "./raster.tsx";
import { tint } from "./tint.ts";
import { fullHeap } from "../../shared/pile.ts";
import { hairOf } from "../../shared/outfit.ts";
import type { Light } from "../../shared/daylight.ts";
import { CRABS, FAR, HALF, type Kind, type Sea, STROKE, TIES, blockAt, over, waveAt, wavesIn, whiteAt } from "../../shared/race.ts";
import type { Look } from "../../shared/toss.ts";

// The sea that's raced over (shared/race.ts), as it's seen from up behind somebody's canoe or raft, with the beach behind them. It's drawn on a canvas, because all of it moves in every frame. What floats in
// it and grows by it are the same kind of drawings as everywhere else, made into pictures once (`artFor`), and the water, the waves, the canoe, the rafts (raft.ts) and the paddles are drawn as they are.
//
// Two kinds of units: the sea's own, and a drawing's, which are a tenth of those (`K`), so somebody in a canoe is as wide as they are to the rules.

const K = 0.1;
/** How far behind a canoe it's seen from, how far down the page the horizon and that canoe are, and how much of the sea fits across and down a page. */
const BACK = 110, HORIZON = 0.2, MINE = 0.64, ACROSS = 80, DOWN = 112;
/** How far down the page the canoe it's seen from is, in pixels, when there's something over the bottom of it from `free` on. */
export const footOf = (wide: number, high: number, free: number) => Math.max(high * 0.25, Math.min(high * MINE, free - unitOf(wide, high) * 5 - 34));
/** How far out anything can be seen, but for the drop. */
const SEEN = 560;

/** How high a wave is, one that isn't white and one that is. */
const SWELL = 1.7, BREAKS = 6.4;
/** Where the sand ends, how far from there the water is shallow, and where it's deep. */
/** How loose the canoe's paddle is once it shows. Before that it looks as good as it is, or it would seem broken all the time. */
const WOBBLES = 0.65;
const SAND = -10, SHALLOW = 62, DEEP = 190;
/** How high up the drop hangs under its parachute before the start, when there's room for that above it. */
const HANGS = 175;

const WOOD = "#C98B4B", STONE = "#8C8279", PALE = "#A79C8F", MOSS = "#7FA052";

// ===== What's in it =====

const { shine: SHINE } = COAST.day;
const RIPPLES = (half: number, y: number) => pen(`M${-half - 14} ${y}Q${num(-half * 0.5)} ${y + 15} 0 ${y + 15}Q${num(half * 0.5)} ${y + 15} ${half + 14} ${y}`, 5, SHINE);
/** Each is around its own middle, where the water is, with its foot closer than that. */
const ROCKS = [
  RIPPLES(66, 20) + solid("M-68 20Q-78 -18 -50 -44Q-24 -74 12 -64Q50 -60 64 -26Q76 0 62 20Q0 36 -68 20Z", STONE) + bit("M-48 -38Q-20 -66 12 -57Q40 -52 50 -32Q20 -22 -4 -30Q-26 -24 -48 -38Z", PALE) + pen("M-14 -14L-2 0L-10 14M30 -12L38 -2", 2.6, mix(STONE, DARK, 0.4)) + bit("M-68 20Q-74 2 -64 -14Q-50 -8 -44 6Q-34 12 -34 26Q-54 26 -68 20Z", MOSS),
  RIPPLES(66, 20) + solid("M-66 20Q-74 -8 -60 -26Q-52 -58 -16 -58Q4 -78 30 -58Q60 -52 62 -20Q74 0 66 20Q0 36 -66 20Z", PALE) + bit("M-50 -28Q-40 -50 -14 -50Q6 -68 26 -51Q8 -40 -12 -40Q-30 -36 -50 -28Z", mix(PALE, "#ffffff", 0.3)) + pen("M10 -24Q4 -10 14 2M-30 -8Q-22 0 -26 10", 2.6, mix(PALE, DARK, 0.4)) + bit("M66 20Q72 0 60 -14Q44 -8 42 8Q30 16 34 26Q54 26 66 20Z", MOSS),
];
/** One as big as a house, with something growing on it. */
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

/** Islands far away, with their foot at 0, and room between them to see the drop. */
const ISLANDS =
  bit("M-900 0Q-880 -60 -800 -76Q-760 -132 -690 -120Q-640 -150 -590 -104Q-520 -96 -500 -50Q-440 -40 -420 0Z", "#8DC4B4") + bit("M420 0Q440 -34 500 -40Q530 -96 600 -92Q650 -140 710 -108Q780 -112 806 -62Q870 -50 890 0Z", "#8DC4B4") +
  bit("M-760 0Q-750 -44 -690 -54Q-660 -88 -610 -70Q-560 -78 -540 -40Q-490 -32 -480 0Z", "#6FAE93") + bit("M250 0Q258 -40 292 -50Q312 -92 346 -84Q384 -88 392 -46Q424 -36 432 0Z", "#6FAE93") + bit("M250 0Q256 -16 292 -18Q340 -8 392 -20Q424 -16 432 0Z", "#C9C19C");
const CLOUD = bit("M-90 0Q-116 -2 -108 -24Q-96 -44 -70 -38Q-58 -72 -20 -66Q14 -84 36 -50Q74 -58 84 -28Q112 -24 104 -4Q100 0 90 0Z", "#F4FBFB");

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
        <Sitting.Provider value><Box of={sits} size="100%" view={SAT} look={{ ...look, doing: doing === "goes" ? null : doing }} /></Sitting.Provider>
      </svg>,
      Math.ceil(w * dots), Math.ceil(h * dots),
    ),
    x: x - 60, y: y - 146, w, h,
  });
  return { goes: await one("goes"), ouch: await one("ouch"), laugh: await one("laugh") };
}

export interface Pictures { rocks: Pic[]; boulder: Pic; log: Pic; crate: Pic; opened: Pic; canopy: Pic; palm: Pic; ferns: Pic; tree: Pic; corn: Pic[]; islands: Pic; cloud: Pic; crabs: Faces[]; colors: ReturnType<typeof colorsIn> }
/** The colors of the sea and the sand, and of what's only here. */
const colorsIn = (light: Light) => ({ ...COAST[light], quick: tint("#5DB4BA", light), surf: tint("#BFE6E2", light), track: tint("#BE9C64", light), wave: tint("#4FA9AD", light), swell: tint("#267685", light) });
/** How sharp the pictures have to be on this screen, in dots for each unit of a drawing. */
const dotsFor = (wide: number, high: number) => Math.min(3, Math.max(1, unitOf(wide, high) * K * Math.min(2, devicePixelRatio) * 1.4));
const unitOf = (wide: number, high: number) => Math.min(wide / ACROSS, high / DOWN);
/** Everything in the sea and by it, in the light there is. Whoever is racing is as bright as ever, crabs too, and so is popcorn. What nobody runs into has no outline, so what they can is easy to see. */
export async function artFor(wide: number, high: number, light: Light): Promise<Pictures> {
  const dots = dotsFor(wide, high), bright = (svg: string, view: string, outline = 0, by = 1) => pic(svg, view, dots * by, outline), one: typeof bright = (svg, ...rest) => bright(tint(svg, light), ...rest);
  const crab = async (kind: (typeof CRABS)[number]): Promise<Faces> => { const at = await bright(turn("translate(0 -52)", crabArt({ kind, pose: "proud", lead: 1, k: 3.6 })), "-90 -150 180 160", 3); return { goes: at, ouch: at, laugh: at }; };
  const crabs = Promise.all(CRABS.map(crab));
  const [r1, r2, boulder, log, shut, opened, canopy, palm, ferns, tree, c1, c2, islands, cloud] = await Promise.all([
    ...ROCKS.map((r) => one(r, "-92 -92 184 142", 4)), one(BOULDER, "-290 -230 580 350", 5), one(LOG, "-150 -120 300 170", 4), one(crate(false), "-120 -110 240 170", 4), one(crate(true), "-150 -180 300 240", 4), one(CANOPY, "-216 -420 432 350", 4),
    one(CAMP.palm.svg, CAMP.palm.view), one(CAMP.ferns.svg, CAMP.ferns.view), one(CAMP["crab-tree"].svg, CAMP["crab-tree"].view), bright(looseArt("butter", 0), "-16 -16 32 32", 2.5, 2), bright(looseArt("butter", 1), "-16 -16 32 32", 2.5, 2),
    // They're far away, and about the same size on any screen.
    pic(tint(ISLANDS, light), "-910 -160 1820 162", 1.2), pic(CLOUD.replace(COAST.day.cloud, COAST[light].cloud), "-120 -90 240 94", 1.6),
  ]);
  return { rocks: [r1, r2], boulder, log, crate: shut, opened, canopy, palm, ferns, tree, corn: [c1, c2], islands, cloud, crabs: await crabs, colors: colorsIn(light) };
}
export const facesOf = (of: Dressed, wide: number, high: number) => faces(of, dotsFor(wide, high));

// ===== Drawing it =====

/** Somebody as they are right now. `lag` is how long ago the last stroke was, in seconds, and `side` which side that was on. A paddle that's `loose` (from 0 to 1) wobbles before long, and one that's in two pieces needs `apart` more taps. */
export interface Boat { kind: Kind; loose: number; apart: number; key: string; name: string | null; color: string; x: number; y: number; turn: number; speed: number; side: -1 | 0 | 1; lag: number; doing: Doing; faces: Faces | null }
/** Something small in the air or on the water: popcorn, or a drop of water. `z` is how high it is. */
interface Speck { x: number; y: number; z: number; vx: number; vy: number; vz: number; v: number; wet: boolean; until: number }
/** What's drawn in one frame. `s` is the time, in seconds, `at` who it's seen from behind, and `foot` how far down the page they are (`footOf`). The race has gone on for `raced` seconds, which is less than 0
 * before the start: the waves go by that, because they're the same on every phone. The drop is still coming down at `up`, from 1 to 0. Its crate is `open` once somebody got to it. */
export interface Frame { s: number; raced: number; sea: Sea; boats: Boat[]; at: { x: number; y: number }; foot: number; up: number; open: boolean }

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

/** How high the wave under something is, `up` as `over` says. */
const heightOf = (white: number) => SWELL + (BREAKS - SWELL) * white;

/** Draws the sea, and keeps what flies about over it. */
export class Scene {
  private specks: Speck[] = [];
  private last = 0;
  private art: Pictures;
  private calm: boolean;
  /** The last white wave each canoe went over, and whether the drop has come down. */
  private met = new Map<string, number>();
  private down = true;
  constructor(art: Pictures, calm: boolean) { this.art = art; this.calm = calm; }

  /** Popcorn that's knocked out of somebody's box. */
  spill(x: number, y: number, many: number) { this.throwUp(x, y, 9, many, 16, false); }
  splash(x: number, y: number, many: number) { this.throwUp(x, y, 0, many, 9, true); }
  /** What's in the crate, all over the place. */
  burst(sea: Sea) { this.throwUp(sea.drop.x, sea.drop.y, 9, 90, 30, false); }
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
  draw(c: CanvasRenderingContext2D, wide: number, high: number, { s, raced, sea, boats, at, foot, up, open }: Frame) {
    this.move(s);
    const u = unitOf(wide, high), sky = Math.min(high * HORIZON, foot * 0.5), deep = foot - sky;
    /** Where something on the water is on the page, and how many pixels each unit of the sea is there. */
    const place = (x: number, y: number) => {
      const k = BACK / Math.max(8, y - at.y + BACK);
      return { x: wide / 2 + (x - at.x) * u * k, y: sky + deep * k, k: u * k };
    };
    const stamp = (p: Pic, x: number, y: number, k: number) => c.drawImage(p.of, x + p.x * k, y + p.y * k, p.w * k, p.h * k);
    const line = (points: { x: number; y: number }[]) => points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    /** The closest that can be seen, at the bottom of the page, and how far to each side of `at` it goes there and further out. */
    const from = at.y - BACK + (BACK * deep) / (high - sky + 40), side = (y: number) => (wide / 2 / u) * Math.max(8, y - at.y + BACK) / BACK + 4;
    /** Everything closer than that, with an edge that goes in and out. */
    const closer = (y: number, wavy: (x: number) => number) => {
      const all = side(y + 12), n = 40, edge = Array.from({ length: n + 1 }, (_, i) => { const x = at.x - all + (2 * all * i) / n; return place(x, y + wavy(x)); });
      c.beginPath(); line([{ x: -9, y: high + 9 }, ...edge, { x: wide + 9, y: high + 9 }]); c.closePath();
    };
    c.lineCap = c.lineJoin = "round";

    // The sky, with the sun, some clouds and islands far away, which all but stay where they are.
    const { islands, cloud, colors: of } = this.art, by = Math.max(0.42, Math.min(1, wide / 900)), slides = wide / 2 - at.x * u * 0.1;
    c.fillStyle = of.sky; c.fillRect(0, 0, wide, sky + 2);
    c.fillStyle = of.sun; c.beginPath(); c.arc(slides - wide * 0.24, sky - 8 * by, 74 * by, 0, Math.PI * 2); c.fill();
    const drift = this.calm ? 0 : s * 1.5;
    for (const [x, y, k] of [[0.1, 0.62, 0.62], [0.36, 0.3, 0.44], [0.62, 0.5, 0.7], [0.9, 0.24, 0.5]] as const) stamp(cloud, ((((x * (wide + 260) + drift * k - at.x * 0.6) % (wide + 260)) + wide + 260) % (wide + 260)) - 130, sky - sky * y, by * k * 1.15);
    stamp(islands, slides, sky + 2, by * 0.8);

    // The water, lighter where it's shallow.
    c.fillStyle = of.water; c.fillRect(0, sky, wide, high - sky);
    for (const [y, color, off] of [[DEEP, of.middle, 0], [SHALLOW, of.light, 2]] as const) if (y + 8 > from) { closer(y, (x) => 5 * Math.sin(x / 21 + off) + 3 * Math.sin(x / 9 + off)); c.fillStyle = color; c.fill(); }

    // Where the water runs out to sea, with arrows that go the way it does.
    for (const r of sea.rips) {
      if (r.to < from || r.from > at.y + SEEN) continue;
      const steps = Array.from({ length: 11 }, (_, i) => r.from + ((r.to - r.from) * i) / 10), half = (i: number) => r.half * (0.55 + 0.45 * Math.sin((Math.PI * (i + 1.5)) / 13));
      c.beginPath();
      line([...steps.map((y, i) => place(r.x - half(i), Math.max(from, y))), ...steps.map((y, i) => place(r.x + half(i), Math.max(from, y))).reverse()]);
      c.closePath();
      c.fillStyle = of.quick; c.fill();
      for (let i = 0; i < 5; i++) {
        const far = ((s * 33) / 70 + i / 5) % 1, y = r.from + 4 + far * (r.to - r.from - 14);
        if (y < from) continue;
        const [a, b, d] = [place(r.x - 6, y), place(r.x, y + 7), place(r.x + 6, y)];
        c.globalAlpha = Math.min(1, 6 * far, 6 * (1 - far));
        c.beginPath(); line([a, b, d]);
        c.strokeStyle = of.foam; c.lineWidth = 1.6 * b.k; c.stroke();
      }
      c.globalAlpha = 1;
    }
    // Marks on the water, which goes out by itself.
    c.strokeStyle = of.shine;
    const gone = s * 9;
    for (let i = Math.floor((Math.max(from, SAND + 6) - gone) / 15); i * 15 + gone < at.y + 330; i++) {
      const row = i * 15 + gone, all = Math.min(300, side(row));
      for (let j = Math.floor((at.x - all) / 32); j * 32 < at.x + all; j++) {
        const y = row + chance(i * 3 + j) * 13, x = j * 32 + chance(i * 7 + j * 31) * 32, half = 2.5 + chance(i * 5 + j) * 4;
        if (y < SAND + 8) continue;
        const [a, b, d] = [place(x - half, y), place(x, y + 1.2), place(x + half, y)];
        c.lineWidth = 0.55 * b.k;
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(b.x, b.y - 0.8 * b.k, d.x, d.y); c.stroke();
      }
    }
    // The beach, where the last of each wave runs up the sand and back.
    if (from < SAND + 8) {
      const runs = this.calm ? 0 : 2.4 * Math.sin(s * 1.1), shore = (x: number) => 2.6 * Math.sin(x / 17 + 1) + 1.4 * Math.sin(x / 7);
      for (const [off, color] of [[4.4 + runs, of.foam], [2.8 + runs, of.surf], [2.2, of.wet], [-3.4, of.sand]] as const) { closer(SAND + off, shore); c.fillStyle = color; c.fill(); }
      // Where the canoe was pushed down to the water.
      const top = Math.max(from, SAND - 40), wavy = (y: number) => 1.2 * Math.sin(y / 9);
      if (top < SAND - 6) for (const [half, color] of [[3.4, of.wet], [1.3, of.track]] as const) {
        const ys = Array.from({ length: 9 }, (_, i) => top + ((SAND - 4 - top) * i) / 8);
        c.beginPath(); line([...ys.map((y) => place(wavy(y) - half, y)), ...ys.map((y) => place(wavy(y) + half, y)).reverse()]); c.closePath();
        c.fillStyle = color; c.fill();
      }
      c.fillStyle = of.wet;
      for (let i = 0; i < 90; i++) { const p = place((chance(i) - 0.5) * 190, SAND - 7 - chance(i + 0.5) * 44); c.beginPath(); c.ellipse(p.x, p.y, 0.5 * p.k, 0.26 * p.k, 0, 0, Math.PI * 2); c.fill(); }
    }
    // What a canoe leaves behind it, longer when it's going faster.
    c.strokeStyle = of.foam;
    for (const b of boats) for (const w of [-1, 1]) {
      const long = Math.min(17, b.speed * 0.5), back = (far: number, out: number) => place(b.x - Math.sin(b.turn) * far + w * out, b.y - far), [p, q, r] = [back(5, 7.4), back(5 + long / 2, 8.6), back(5 + long, 11.5)];
      if (long < 3 || b.y - 24 < Math.max(from, SAND)) continue;
      c.lineWidth = 0.7 * p.k;
      c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(q.x, q.y, r.x, r.y); c.stroke();
    }

    // Everything that stands up, from the furthest to the closest.
    const all: { y: number; draw: () => void }[] = [];
    const add = (x: number, y: number, draw: (x: number, y: number, k: number) => void) => {
      if (y < from - 14 || y > at.y + SEEN) return;
      all.push({ y, draw: () => { const p = place(x, y); c.globalAlpha = Math.min(1, (at.y + SEEN - y) / 60); draw(p.x, p.y, p.k * K); c.globalAlpha = 1; } });
    };
    // On the sand, and big rocks further to the side than anybody can go.
    for (let i = 0; from < SAND && i < 14; i++) for (const w of [-1, 1]) {
      const n = i * 2 + (w + 1) / 2, p = n % 5 === 4 ? this.art.tree : n % 3 === 1 ? this.art.ferns : this.art.palm;
      add(w * (37 + i * 14 + chance(n) * 7), SAND - 4 - chance(n + 0.4) * 24, (px, py, k) => stamp(p, px, py, k * (p === this.art.ferns ? 0.8 : 1.05 + chance(n + 0.7) * 0.35)));
    }
    for (let i = Math.max(2, Math.floor((from - 20) / 46)); i * 46 < at.y + SEEN; i++) for (const w of [-1, 1]) {
      const n = i * 2 + (w + 1) / 2 + sea.drop.x;
      if (chance(n) < 0.17) add(w * (HALF + 74 + chance(n + 0.3) * 190), i * 46 + chance(n + 0.6) * 30, (px, py, k) => stamp(this.art.boulder, px, py, k * (0.7 + chance(n + 0.9) * 0.8)));
    }
    // The waves, each a face of water that comes this way with foam along the top where it breaks.
    for (const w of wavesIn(sea, raced, Math.max(from, SAND + 4), at.y + SEEN)) {
      const y = waveAt(w, 0, raced);
      if (y < SAND + 6) continue;
      // It gets lower as it runs up to the beach.
      const low = Math.min(1, (y - SAND - 4) / 30);
      add(0, y, () => {
        const all = side(y + 6), n = Math.ceil(Math.min(120, Math.max(24, wide / 12))), top: { x: number; y: number; k: number; white: number }[] = [], foot: { x: number; y: number }[] = [];
        for (let i = 0; i <= n; i++) {
          const x = at.x - all + (2 * all * i) / n, white = whiteAt(w, x), p = place(x, waveAt(w, x, raced));
          top.push({ x: p.x, y: p.y - heightOf(white) * low * p.k, k: p.k, white });
          foot.push(place(x, waveAt(w, x, raced) - 3.5 - white * 2));
        }
        c.beginPath(); line([...top, ...foot.reverse()]); c.closePath();
        c.fillStyle = y < SHALLOW ? of.wave : of.swell; c.fill();
        c.strokeStyle = of.shine; c.lineWidth = 0.5 * top[0].k; c.beginPath(); line(top); c.stroke();
        // Foam, with a ragged edge that keeps moving.
        for (let i = 0; i <= n; i++) if (top[i].white) i = this.foam(c, top, i, n, w.n, this.calm ? 0 : s);
      });
    }
    /** How far a wave lifts something, and how white it is there. */
    const lifted = (x: number, y: number) => { const w = over(sea, x, y, raced); return w ? { ...w, by: w.up * heightOf(w.white) * 0.85 } : null; };
    sea.blocks.forEach((b, i) => {
      const x = blockAt(b, s);
      if (b.kind === "log") return add(x, b.y, (px, py, k) => stamp(this.art.log, px, py + Math.sin(s * 2 + i) * 3 * k - ((lifted(x, b.y)?.by ?? 0) / K) * k, k));
      const p = b.r > 12 ? this.art.boulder : this.art.rocks[i % 2], size = b.r > 12 ? b.r / 23 : b.r / 6.6;
      add(x, b.y, (px, py, k) => stamp(p, px, py, k * size));
    });
    const bob = this.calm ? 0 : Math.sin(s * 2.2);
    if (up <= 0 && !this.down) this.splash(sea.drop.x, sea.drop.y, 16);
    this.down = up <= 0;
    // It can be seen from the start, bigger than it is, or nobody would know where they're going.
    const drop = place(sea.drop.x, sea.drop.y + 2), k = drop.k * K * (1.25 + 1.5 * Math.max(0, 1 - drop.k / u)), high0 = Math.min(up * HANGS * drop.k, up * Math.max(0, drop.y - 12 - 404 * k)) + (lifted(sea.drop.x, sea.drop.y)?.by ?? 0) * drop.k, sways = bob + (this.calm ? 0 : Math.sin(s * 1.3) * 7 * Math.min(1, up * 4));
    all.push({ y: sea.drop.y + 2, draw: () => {
      const y = drop.y - high0;
      stamp(this.art.canopy, drop.x + (bob * 5 + sways * 4) * k, y + bob * 3 * k, k);
      stamp(open ? this.art.opened : this.art.crate, drop.x + sways * 3 * k, y + bob * 4 * k, k);
    } });
    for (const b of boats) {
      const wave = lifted(b.x, b.y);
      if (wave && wave.white > 0.5 && this.met.get(b.key) !== wave.n) { this.met.set(b.key, wave.n); if (raced > 0) this.splash(b.x, b.y + 5, 9); }
      add(b.x, b.y, (x, y, k) => this.craft(c, x, y - ((wave?.by ?? 0) / K) * k, k, b, s));
    }
    for (const p of this.specks) add(p.x, p.y, (x, y, k) => {
      const up = y - (p.z / K) * k, corn = this.art.corn[p.v % 2];
      if (!p.wet) return stamp(corn, x, up, k * 1.5);
      c.fillStyle = of.foam; c.beginPath(); c.arc(x, up, Math.max(1.2, (4 + (p.v % 4) * 1.6) * k), 0, Math.PI * 2); c.fill();
    });
    all.sort((a, b) => b.y - a.y).forEach((it) => it.draw());

    // Who's who, under each of them and over everything, but never over somebody closer or another name.
    const taken: { x: number; y: number; half: number; tall: number }[] = [];
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const b of [...boats].sort((p, q) => p.y - q.y)) {
      if (b.y < from - 4 || b.y > at.y + 420) continue;
      const p = place(b.x, b.y), size = Math.max(12, Math.min(20, p.k * 2.6)), y = p.y + 4.4 * p.k + size * 0.9;
      c.font = `700 ${size}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`;
      const half = c.measureText(b.name ?? "").width / 2 + size * 0.5;
      const free = taken.every((t) => Math.abs(t.x - p.x) >= t.half + half || Math.abs(t.y - y) >= t.tall + size * 0.75);
      taken.push({ x: p.x, y: p.y - 5 * p.k, half: 8 * p.k, tall: 9 * p.k });
      if (!b.name || !free) continue;
      taken.push({ x: p.x, y, half, tall: size * 0.75 });
      c.fillStyle = "#FFF7E0"; c.beginPath(); c.roundRect(p.x - half, y - size * 0.75, half * 2, size * 1.5, size); c.fill();
      c.fillStyle = DARK; c.fillText(b.name, p.x, y + size * 0.06);
    }
  }

  /** One white part of a wave's top, from its `i`th point. It answers with the last of them. */
  private foam(c: CanvasRenderingContext2D, top: { x: number; y: number; k: number; white: number }[], i: number, n: number, wave: number, s: number): number {
    let j = i;
    while (j < n && top[j + 1].white) j++;
    const part = top.slice(i, j + 1);
    c.fillStyle = this.art.colors.foam;
    c.beginPath();
    part.forEach((p, a) => { const y = p.y - 0.7 * p.k * p.white; if (a) c.lineTo(p.x, y); else c.moveTo(p.x, y); });
    // Down the front of it, in drips.
    for (let a = part.length - 1; a >= 0; a--) { const p = part[a], drips = 2.6 + 1.5 * Math.sin(p.x / (2.4 * p.k) + wave * 3 + s * 2.2); c.lineTo(p.x, p.y + drips * p.k * p.white); }
    c.closePath(); c.fill();
    return j;
  }
  /** A canoe or a raft, whoever is on it, and their paddle. */
  private craft(c: CanvasRenderingContext2D, x: number, y: number, k: number, b: Boat, s: number) {
    const turned = 90 + (b.turn * 180) / Math.PI, stroke = b.side && b.lag >= 0 ? b.lag / STROKE : 9, bob = this.calm ? 0 : Math.sin(s * 2.4 + b.x) * 2, lean = b.side * Math.max(0, Math.sin(Math.min(1, stroke) * Math.PI)) * 0.07;
    const draw = (path: Path2D, fill: string | null, ink: string, width: number) => { if (fill) { c.fillStyle = fill; c.fill(path); } c.strokeStyle = ink; c.lineWidth = width; c.stroke(path); };
    const rider = (y: number) => {
      if (!b.faces) return;
      const p = b.faces[b.doing];
      c.save();
      c.translate(0, y);
      c.rotate(lean + (b.doing === "ouch" && !this.calm ? Math.sin(s * 40) * 0.05 : 0));
      c.drawImage(p.of, p.x, p.y, p.w, p.h);
      c.restore();
    };
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    // The water around it.
    c.strokeStyle = this.art.colors.shine; c.lineWidth = 5; c.beginPath(); c.ellipse(0, b.kind === "raft" ? 14 : 6, b.kind === "raft" ? 108 : 92, 34, 0, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
    c.translate(0, bob);
    if (b.kind === "raft") {
      // It never lies quite flat.
      c.rotate(this.calm ? 0 : Math.sin(s * 1.7 + b.x) * 0.035);
      c.save(); c.scale(0.92, 0.92); drawRaft(c, turned, b.color); c.restore();
      rider(-2);
    } else {
      const { back, front } = hullAt(turned), grain = mix(HULL, DARK, 0.35);
      draw(back[0], CREAM, CREAM, THIN + 7);
      draw(back[0], INSIDE, inkOf(INSIDE), THIN);
      rider(-16);
      draw(front[0], CREAM, CREAM, LINE + 7);
      draw(front[0], HULL, INK, LINE);
      draw(front[1], null, grain, 2.2);
      draw(front[2], null, grain, 2.6);
      draw(front[4], null, mix(HULL, DARK, 0.5), 1.7);
      // Its edge is their color, so it's clear whose it is from far away.
      c.save(); c.clip(front[0]); draw(front[3], null, b.color, 15); c.restore();
    }
    if (b.apart) this.pieces(c, b, s); else this.paddle(c, b, stroke, s);
    c.restore();
  }
  private paddle(c: CanvasRenderingContext2D, b: Boat, stroke: number, s: number) {
    const w = b.side || 1, ease = (t: number) => t * t * (3 - 2 * t);
    /** From up in front of them, through the water, and back up again. All of it is beside them, so their face can be seen. */
    const [fx, fy] = stroke < 0.7 ? [104 + 10 * Math.sin((stroke / 0.7) * Math.PI), -58 + 96 * ease(stroke / 0.7)] : ((t) => [104 + 6 * t, 38 - 92 * ease(t)])(Math.min(1, (stroke - 0.7) / 0.9));
    const top = { x: w * 44, y: -108 }, end = { x: w * fx, y: fy }, long = Math.hypot(end.x - top.x, end.y - top.y), a = Math.atan2(end.y - top.y, end.x - top.x);
    c.save();
    c.translate(top.x, top.y);
    c.rotate(a);
    if (b.kind === "canoe") { this.stick(c, long); const wobbles = Math.max(0, b.loose - WOBBLES) / (1 - WOBBLES); this.board(c, long, this.calm ? wobbles * 0.35 : wobbles * 0.55 * Math.sin(s * 13), wobbles); } else {
      const shape = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(long - 26, 0); }, blade = () => { c.beginPath(); c.roundRect(long - 30, -13, 50, 26, 12); };
      for (const [color, wide] of [[CREAM, 15], [PADDLE_INK, 9.5], [PADDLE, 5.5]] as const) {
        c.strokeStyle = color; c.lineWidth = wide; shape(); c.stroke();
        blade();
        if (wide === 5.5) { c.fillStyle = PADDLE; c.fill(); c.save(); c.clip(); c.fillStyle = b.color; c.fillRect(long - 6, -20, 40, 40); c.restore(); } else { c.lineWidth = wide - 5.5; c.stroke(); }
      }
    }
    this.hands(c, b, long);
    c.restore();
  }
  // The canoe's paddle: a branch, with a piece of a crate tied to the end of it.
  private stick(c: CanvasRenderingContext2D, long: number) {
    const end = long - 16;
    for (const [color, wide] of [[CREAM, 16], [inkOf(BARK), 10.5], [BARK, 6.5]] as const) {
      c.strokeStyle = color; c.lineWidth = wide;
      c.beginPath(); c.moveTo(-6, 3); c.quadraticCurveTo(end * 0.3, -7, end * 0.55, 1); c.quadraticCurveTo(end * 0.8, 7, end, 0); c.moveTo(end * 0.55, 1); c.lineTo(end * 0.55 + 10, -11); c.stroke();
    }
  }
  /** The piece of crate, turned by `a` around where it's tied, with rope that has come off a bit when it's `loose`. */
  private board(c: CanvasRenderingContext2D, long: number, a: number, loose: number) {
    c.save();
    c.translate(long - 26, 0);
    c.rotate(a);
    const shape = () => { c.beginPath(); c.moveTo(-9, -15); c.lineTo(36, -18); c.lineTo(41, -9); c.lineTo(37, 1); c.lineTo(42, 14); c.lineTo(-8, 16); c.closePath(); };
    shape(); c.strokeStyle = CREAM; c.lineWidth = 10; c.stroke();
    shape(); c.fillStyle = WOOD; c.fill(); c.strokeStyle = inkOf(WOOD); c.lineWidth = 3; c.stroke();
    c.strokeStyle = mix(WOOD, DARK, 0.4); c.lineWidth = 2; c.beginPath(); c.moveTo(12, -8); c.lineTo(33, -9); c.moveTo(14, 7); c.lineTo(31, 7); c.stroke();
    c.restore();
    c.strokeStyle = KHAKI; c.lineWidth = 4.5;
    c.beginPath(); c.moveTo(long - 32, -14); c.lineTo(long - 18, 13); c.moveTo(long - 18, -14); c.lineTo(long - 32, 13);
    if (loose > 0) { c.moveTo(long - 25, 13); c.quadraticCurveTo(long - 30, 22, long - 20, 30); }
    c.stroke();
  }
  /** In two: they hold the branch across in front of them, and the piece of crate hangs off it by the rope. Each tap pulls it closer and puts another turn of rope around it. */
  private pieces(c: CanvasRenderingContext2D, b: Boat, s: number) {
    const tied = 1 - b.apart / TIES, hangs = 26 * (1 - tied), swings = (this.calm ? 0.3 : Math.sin(s * 7) * 0.45) * (1 - tied), long = 128, off = Math.sin(swings) * 22;
    c.save();
    c.translate(-52, -46);
    c.rotate(0.05);
    this.stick(c, long);
    c.strokeStyle = KHAKI; c.lineWidth = 4.5; c.beginPath(); c.moveTo(long - 22, 0); c.quadraticCurveTo(long - 22 + 12 * (1 - tied), hangs / 2, long - 22 - off, hangs); c.stroke();
    c.save();
    c.translate(long - 22 - off, hangs);
    c.rotate((Math.PI / 2) * (1 - tied) + swings);
    this.board(c, 26, 0, 0);
    c.restore();
    c.strokeStyle = KHAKI; c.lineWidth = 4.5; c.beginPath();
    for (let i = 0; i < TIES - b.apart; i++) { const x = long - 38 + i * 7; c.moveTo(x, -15); c.lineTo(x + 5, 16); }
    c.stroke();
    this.hands(c, b, long);
    c.restore();
  }
  private hands(c: CanvasRenderingContext2D, b: Boat, long: number) {
    for (const far of [0.06, 0.46]) { c.beginPath(); c.arc(long * far, 0, 7, 0, Math.PI * 2); c.fillStyle = b.color; c.fill(); c.strokeStyle = inkOf(b.color); c.lineWidth = HAIR + 0.6; c.stroke(); }
  }
}
/** How far along somebody is, from 0 to 1. */
export const along = (y: number) => Math.min(1, Math.max(0, y / FAR));
