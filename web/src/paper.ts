import type { Mood } from "../../shared/boxes.ts";
import { type Outfit, shapeOf } from "../../shared/outfit.ts";
import type { Flavor } from "../../shared/pile.ts";

// Everything in the app is cut out of colored paper (the owner's choice, 26 December 2026, over heavy outlines, clay and felt). This is the
// paper: one piece, a strip, a line drawn on it, and popcorn. What a box can wear is in parts.ts, and popcorn.tsx puts it together.
//
// A drawing is a string of SVG, for `Art` (popcorn.tsx), and says nothing in a `style`, which this app's pages don't allow. Nothing uses a
// blur or a filter: a piece's shadow is its own shape again, moved down a little, so a page full of them stays quick on a phone.

export const DARK = "#33202B", CREAM = "#FBF1DC", RED = "#D2473F", GOLD = "#EBB341", CYAN = "#4FB0CC", ROSE = "#E58B9B", SHADE = "#2A0F1C";
export const TINTS: Record<Outfit["tint"], string> = { red: RED, yellow: "#EDB93F", teal: "#33A597", blue: "#6079DB", pink: "#E58BB0", white: CREAM, plum: "#6B4A80" };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const to = rgb(b);
  return `#${rgb(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
/** How light a color is, from 0 to 1. */
const light = (c: string) => {
  const [r, g, b] = rgb(c);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};
/** A bright color, as construction paper. */
export const paper = (c: string) => mix(c, "#7A5A48", 0.15);
export const num = (v: number) => +v.toFixed(2);

// ===== Pieces =====

/** A shadow always falls the same way, however the piece it's from is turned, so turns are kept here and not in a <g>. */
let turned = "";
export function turn(at: string, draw: () => string): string {
  const was = turned;
  turned = `${turned} ${at}`;
  const out = draw();
  turned = was;
  return out;
}
const placed = (first = "") => {
  const t = (first + turned).trim();
  return t ? ` transform="${t}"` : "";
};
interface Cut {
  /** How far it stands off what's behind it. */
  lift?: number;
  /** The path is a ring: its outside, then its hole. */
  ring?: boolean;
  /** Fibers, for a big piece. */
  grain?: boolean;
  /** How pale its cut edge is. */
  edge?: number;
}
/** One piece of paper: its shadow, the paper, and its pale cut edge. */
export function cut(d: string, c: string, { lift = 1, ring, grain, edge = light(c) < 0.32 ? 0.16 : 0.34 }: Cut = {}): string {
  const path = `<path d="${d}"${ring ? ' fill-rule="evenodd"' : ""}`;
  const shadow = lift
    ? `${path} fill="${SHADE}" fill-opacity=".13" stroke="${SHADE}" stroke-opacity=".09" stroke-width="${num(2 * lift)}" stroke-linejoin="round"${placed(`translate(${num(0.9 * lift)} ${num(1.9 * lift)})`)}/>` +
      `${path} fill="${SHADE}" fill-opacity=".2"${placed(`translate(${num(0.5 * lift)} ${num(1.1 * lift)})`)}/>`
    : "";
  return `${shadow}${path} fill="${c}"${edge ? ` stroke="${mix(c, "#ffffff", edge)}" stroke-width=".9" stroke-linejoin="round"` : ""}${placed()}/>${grain && light(c) < 0.88 ? `${path} fill="url(#grain)"${placed()}/>` : ""}`;
}
/** A narrow strip of paper. */
export function strap(d: string, w: number, c: string, lift = 0.8): string {
  const line = (color: string, wide: number, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${num(wide)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
  return line(SHADE, w + 0.8, ` stroke-opacity=".24"${placed(`translate(${num(0.6 * lift)} ${num(1.4 * lift)})`)}`) + line(mix(c, "#ffffff", 0.34), w + 1, placed()) + line(c, w, placed());
}
/** A line drawn on it: a smile, a shut eye, a stitch. */
export const pen = (d: string, w = 2.3, c = DARK, alpha = 1) =>
  `<path d="${d}" fill="none" stroke="${c}"${alpha < 1 ? ` stroke-opacity="${alpha}"` : ""} stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${placed()}/>`;
/** A flat bit with no shadow. */
export const bit = (d: string, c = DARK, alpha = 1) => `<path d="${d}" fill="${c}"${alpha < 1 ? ` fill-opacity="${alpha}"` : ""}${placed()}/>`;

export const oval = (x: number, y: number, rx: number, ry = rx) => `M${num(x - rx)} ${num(y)}A${rx} ${ry} 0 1 1 ${num(x + rx)} ${num(y)}A${rx} ${ry} 0 1 1 ${num(x - rx)} ${num(y)}Z`;
export const tile = (x: number, y: number, w: number, h: number, r = 2) =>
  `M${num(x + r)} ${num(y)}H${num(x + w - r)}Q${num(x + w)} ${num(y)} ${num(x + w)} ${num(y + r)}V${num(y + h - r)}Q${num(x + w)} ${num(y + h)} ${num(x + w - r)} ${num(y + h)}H${num(x + r)}Q${num(x)} ${num(y + h)} ${num(x)} ${num(y + h - r)}V${num(y + r)}Q${num(x)} ${num(y)} ${num(x + r)} ${num(y)}Z`;
export const starD = (x: number, y: number, r: number, k = 0.48) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2, q = i % 2 ? r * k : r;
    return `${num(x + q * Math.cos(a))} ${num(y + q * Math.sin(a))}`;
  }).join("L")}Z`;
export const heartD = (x: number, y: number, r: number) =>
  `M${x} ${num(y + r)}C${num(x - r * 1.7)} ${num(y - r * 0.1)} ${num(x - r * 0.9)} ${num(y - r * 1.25)} ${x} ${num(y - r * 0.4)}C${num(x + r * 0.9)} ${num(y - r * 1.25)} ${num(x + r * 1.7)} ${num(y - r * 0.1)} ${x} ${num(y + r)}Z`;

// ===== Popcorn =====

export const FLAVORS: Record<Flavor, readonly string[]> = {
  butter: ["#FFEFC2"], cheddar: ["#F3A93A"], caramel: ["#D08B47"], chocolate: ["#8A5439"], "cotton-candy": ["#F2AECB"], "blue-raspberry": ["#8DC2E6"], "sour-apple": ["#BCD672"],
  rainbow: ["#F2AECB", "#F4D27A", "#97D0DE", "#BCA9E8", "#B1D88F", "#F0A583"],
};

/** Numbers that look random and are the same every time, so a heap doesn't change when it's drawn again. */
export const scatter = (from: number) => {
  let seed = from * 7919 + 13;
  return () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000;
};
/** The outline of a popped piece: a few lobes, never the same twice. */
export function lump(x: number, y: number, r: number, lobes: number, rand: () => number): string {
  const from = rand() * 6.28;
  const at = Array.from({ length: lobes }, (_, i) => {
    const a = from + ((i + (rand() - 0.5) * 0.55) * 6.283) / lobes, q = r * (0.62 + rand() * 0.2);
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  });
  return `${at.map(([px, py], i) => {
    const [qx, qy] = at[(i + 1) % lobes], round = num(Math.hypot(qx - px, qy - py) * 0.56);
    return `${i ? "" : `M${num(px)} ${num(py)}`}A${round} ${round} 0 0 1 ${num(qx)} ${num(qy)}`;
  }).join("")}Z`;
}
/** Pieces of those sizes, each drawn around 0, 0, in order from the back. */
function pieces(sizes: number[], colors: readonly string[], from: number): string[] {
  const rand = scatter(from);
  return sizes.map((size, i) => {
    const c = colors[i % colors.length], x = (rand() - 0.5) * 3, y = (rand() - 0.5) * 3, r = size * (0.96 + rand() * 0.26), a = -2.2 + (rand() - 0.5) * 1.6;
    const whole = lump(x, y, r, 4 + (i % 3), rand);
    const hull = size > 7 && i % 3 === 1 ? bit(lump(x - Math.cos(a) * r * 0.52, y - Math.sin(a) * r * 0.5, r * 0.3, 3, rand), mix(c, "#6E3410", 0.5)) : "";
    const puff = lump(x + Math.cos(a) * r * 0.26, y + Math.sin(a) * r * 0.26, r * 0.56, 3 + (i % 2), rand), k = size / 12;
    return (
      `<path d="${whole}" fill="${SHADE}" fill-opacity=".22" stroke="${SHADE}" stroke-opacity=".1" stroke-width="${num(1.6 * k)}" transform="translate(${num(0.7 * k)} ${num(1.5 * k)})"/>` +
      cut(whole, i % 2 ? mix(c, "#7A3E12", 0.09) : c, { lift: 0 }) + hull +
      `<path d="${puff}" fill="${SHADE}" fill-opacity=".16" transform="translate(${num(0.5 * k)} ${num(0.9 * k)})"/>` + bit(puff, mix(c, "#FFF3DF", 0.36))
    );
  });
}
/** A few pieces somewhere besides a heap: a beard, or a bag of it. */
export function clump(at: readonly (readonly [x: number, y: number, r: number])[], flavor: Flavor, from: number): string {
  const was = turned;
  turned = "";
  const made = pieces(at.map((p) => p[2]), FLAVORS[flavor], from);
  turned = was;
  return at.map(([x, y], i) => `<g transform="${`${turned} translate(${x} ${y})`.trim()}">${made[i]}</g>`).join("");
}
const heaps = new Map<string, string[]>();
/** The pieces of someone's own heap, by the id each has in it (shared/pile.ts). */
export function heapArt(shape: Outfit["shape"], flavor: Flavor): string[] {
  const key = `${shape} ${flavor}`, { back, front = [] } = shapeOf(shape);
  let made = heaps.get(key);
  if (!made) {
    const from = [...shape].reduce((n, c) => n + c.charCodeAt(0), 0);
    made = [...pieces(back.map((p) => p[2]), FLAVORS[flavor], from), ...pieces(front.map((p) => p[2]), FLAVORS[flavor], from + 20)];
    heaps.set(key, made);
  }
  return made;
}
/** How many different loose pieces there are. */
const LOOSE = 12;
const loose = new Map<Flavor, string[]>();
/** One loose piece, 10 across from the middle. `v` picks which. */
export function looseArt(flavor: Flavor, v: number): string {
  let made = loose.get(flavor);
  if (!made) {
    made = Array.from({ length: LOOSE }, (_, i) => pieces([10], [FLAVORS[flavor][i % FLAVORS[flavor].length]], 30 + i)[0]);
    loose.set(flavor, made);
  }
  return made[v % LOOSE];
}
/** One that hasn't popped. */
export const KERNEL = turn("scale(1.12)", () => cut("M0 -9.5C6 -6 8 1 6.5 6.5Q0 11.5 -6.5 6.5C-8 1 -6 -6 0 -9.5Z", GOLD, { lift: 0.8 }) + bit("M0 -8C2.8 -6 4 -3.5 4.3 -1.5Q0 .5 -4.3 -1.5C-4 -3.5 -2.8 -6 0 -8Z", "#F8DDA0"));

// ===== The box =====

/** Its front, with a scalloped top. */
export const FRONT = `M22 65${"a7.6 7 0 0 1 15.2 0".repeat(5)}L89.5 139Q89 143 85 143H35Q31 143 30.5 139Z`;
export const inside = (c: string) => bit(`M24 68L27 57${"a6.6 6 0 0 1 13.2 0".repeat(5)}L96 68Z`, mix(c, DARK, 0.55));
export const lid = (c: string) => cut("M18 61L31 45H89L102 61L99 72H21Z", mix(c, CREAM, 0.12), { grain: true }) + cut("M18 61H102L99 72H21Z", mix(c, DARK, 0.1), { lift: 0.4, grain: true });
/** The hand over whatever it's holding. */
export const fist = (c: string) => cut(oval(100, 114, 6.4), c);

// ===== Faces =====

/** How a face is: their answer, and where it's looking, each way from -1 to 1. `skin` is the color of the box. */
export interface Face { mood: Mood; x: number; y: number; skin: string }
/** How far down the eyes and the mouth are. */
export const EY = 97, MY = 109;
/** Something for each eye. `s` is -1 for the left one and 1 for the right. */
export const pair = (draw: (x: number, s: number) => string) => draw(49.5, -1) + draw(70.5, 1);
export const ball = (x: number, y: number, r = 7, px = 0, py = 0, pr = 2.9) => cut(oval(x, y, r), CREAM, { lift: 0.5 }) + bit(oval(x + px, y + py, pr));
/** Something for each cheek. `cheek` is that far to one side of the middle. */
export const cheeks = (draw: (s: number) => string) => draw(1) + draw(-1);
export const cheek = (s: number, x: number) => 60 + s * x;

export const OPEN = `M54.4 ${MY - 2.6}Q60 ${MY - 1.8} 65.6 ${MY - 2.6}Q67 ${MY - 2.8} 66.6 ${MY - 1}Q65.4 ${MY + 5} 60 ${MY + 5}Q54.6 ${MY + 5} 53.4 ${MY - 1}Q53 ${MY - 2.8} 54.4 ${MY - 2.6}Z`;
const flat = () => pen(`M56.5 ${MY}H63.5`);
export const sad = () => pen(`M55.5 ${MY + 1.6}Q60 ${MY - 2} 64.5 ${MY + 1.6}`);
/** A mouth. `now` is for when they're in, and `still` is what's there when they aren't. */
export const say = (now: () => string, still: (mood: Mood) => string = () => "") => (mood: Mood) => (mood === "in" ? now() : (mood === "wait" ? flat() : sad()) + still(mood));

// ===== What someone wears and holds =====

export interface Worn { tint: string; /** Where it sits: x, y and how far it's turned. */ at: [x: number, y: number, turn: number]; mood: Mood }
/** Drawn with the middle of its brim at 0, 0. One that's `whole` is drawn in place, because it reaches down over the box. One with `tint` comes in colors. */
export interface Hat { tint?: true; whole?: true; draw: (w: Worn) => string }
/** Drawn with the hand at 0, 0. One that's `behind` is behind the box. */
export interface Held { behind?: true; draw: (flavor: Flavor, mood: Mood) => string }

/** How to cut something thin, something big, and a hat. */
export const low: Cut = { lift: 0.55 }, big: Cut = { lift: 0.7, grain: true }, hatty: Cut = { grain: true };
