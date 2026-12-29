import { GUEST_BOX, type Mood } from "../../shared/boxes.ts";
import { type Hair, type Outfit, shapeOf } from "../../shared/outfit.ts";
import { type Flavor, crest } from "../../shared/pile.ts";

// How everything in the app is drawn: flat, bright pieces, each with a line around it in a darker shade of its own color (the owner's choice, 26
// December 2026, over heavy black lines, which looked like an old Flash cartoon, and over cut paper). This is one piece, a strip, a line, and
// popcorn. The box itself is in bodies.ts, what it can wear is in parts.ts, and popcorn.tsx puts it together.
//
// A drawing is a string of SVG, for `Art` (art.tsx), and says nothing in a `style`, which this app's pages don't allow.

export const DARK = "#2B1020", CREAM = "#FFF9E8", RED = "#E23D4E", GOLD = "#F9C22E", CYAN = "#3FB4DE", ROSE = "#F78CBB";
/** What goes on somebody's own color, in cream, which wouldn't show on a guest's white one. */
export const creamOn = (box: number) => (box === GUEST_BOX ? "#C9D3DC" : CREAM);
/** Something cream on cloth. On white cloth it wouldn't show, so there it's a darker shade of that. */
export const creamOver = (cloth: string, cream = CREAM) => (cloth === CREAM || cloth === creamOn(GUEST_BOX) ? mix(cloth, DARK, 0.3) : cream);
/** A gold button or clasp, which wouldn't show on cloth that's yellow. */
export const goldOver = (cloth: string) => (cloth === GOLD ? CREAM : GOLD);
/**
 * Something to wear. `own` is its colors until another is picked, the main one first, and `draw` is given them in that order, or the same shades of another. `draw` is cut to the front, with its edge
 * over it. `back` is what hangs behind the box, and `around` what goes around it, so it's over the edge, or a scarf looks like it's painted on. `left` is how far to the left the edge is, that far down.
 */
export interface Cloth { own: readonly string[]; draw: (...colors: string[]) => string; back?: (...colors: string[]) => string; around?: (left: (y: number) => number, ...colors: string[]) => string }
export const TINTS: Record<Outfit["tint"], string> = { red: RED, yellow: "#FFCB3D", teal: "#1FB5A6", blue: "#5B7DFF", pink: "#F78CBB", white: CREAM, plum: "#6A3F86" };

/** Hair on a face. Black is lighter than `DARK`, so a mouth still shows on a beard of it. */
export const HAIRS: Record<Outfit["hairColor"], string> = { black: "#4F3A3C", brown: "#7A4A2C", ginger: "#D9662B", blond: "#E9B54A", gray: "#C9CDD6" };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const to = rgb(b);
  return `#${rgb(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const BUTTER = "#FFF3CF";
/** The line around something that color. A dark cream would be gray, so what's pale gets brown. */
export const inkOf = (c: string) => (c === CREAM || c === BUTTER ? "#775843" : mix(c, DARK, 0.62));
export const num = (v: number) => +v.toFixed(2);

// ===== Pieces =====

/** How wide the line is around something big, something small, and something tiny. What's smaller than that is a `bit`. */
export const LINE = 3, THIN = 2.2, HAIR = 1.7;
/** Moved, turned or resized. */
export const turn = (at: string, svg: string) => `<g transform="${at}">${svg}</g>`;
/** Something with a line around it. */
export const solid = (d: string, c: string, line = LINE) => `<path d="${d}" fill="${c}" stroke="${inkOf(c)}" stroke-width="${line}" stroke-linejoin="round"/>`;
/** One with a hole in it: its outside, then the hole. */
export const ring = (d: string, c: string, line = HAIR) => `<path d="${d}" fill="${c}" fill-rule="evenodd" stroke="${inkOf(c)}" stroke-width="${line}" stroke-linejoin="round"/>`;
/** A long narrow one. */
export const strap = (d: string, w: number, c: string, line = LINE) => (line ? pen(d, num(w + line * 1.6), inkOf(c)) : "") + pen(d, w, c);
/** A line drawn on something: a smile, a shut eye, a stitch. */
export const pen = (d: string, w = 2.3, c = DARK, alpha = 1) =>
  `<path d="${d}" fill="none" stroke="${c}"${alpha < 1 ? ` stroke-opacity="${alpha}"` : ""} stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A flat bit with no line around it. */
export const bit = (d: string, c = DARK, alpha = 1) => `<path d="${d}" fill="${c}"${alpha < 1 ? ` fill-opacity="${alpha}"` : ""}/>`;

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

/** The same drawing in grays, for a prize that hasn't been won (screens/Dress.tsx). */
export const grayOf = (svg: string) =>
  svg.replace(/#[0-9a-f]{6}/gi, (c) => {
    const [r, g, b] = rgb(c);
    return mix("#5E4A55", "#D8CCCB", Math.min(1, Math.max(0, (r * 0.3 + g * 0.59 + b * 0.11 - 40) / 190)));
  });

// ===== A pattern =====

/** How much further from the middle what's scattered goes on each bag, and how much lower, from 0 at its top to 1 at the bottom row. That keeps it between the folds of one, and off the seam of the other. */
const SPREAD: Partial<Record<Outfit["body"], (d: number) => [out: number, down: number]>> = { "paper-bag": (d) => [0.72 + 0.28 * d * d, 0], "microwave-bag": (d) => [1.14 + 0.16 * d, 3 - 10 * d] };
export const scatter = (body: Outfit["body"], x: number, y: number): [x: number, y: number] => {
  const [out, down] = SPREAD[body]?.((y - 80) / 50) ?? [1, 0];
  return [num(60 + (x - 60) * out), num(y + down)];
};

// ===== An outline =====

/** How much bigger or smaller a `transform` makes something. */
export function scaleOf(at = ""): number {
  const by = /scale\((-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/.exec(at);
  return by ? Math.sqrt(Math.abs(+by[1] * +(by[2] ?? by[1]))) || 1 : 1;
}
const said = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
/**
 * A drawing as only the outline around it, `wide` past its edges and all one color, to go behind it (outline.tsx). Its groups stay as they are, so
 * whatever moves in the drawing moves in this too. What's cut to the front of a box never reaches the edge, and what can be seen through isn't outlined.
 */
export function outlineOf(svg: string, wide: number, color = CREAM): string {
  const scales = [1];
  let cut = 0;
  return svg.replace(/<(\/?)(g|path|svg)\b[^>]*>/g, (tag, end: string, name: string) => {
    if (name === "svg") {
      // Half a piece of popcorn is cut to this, so it's made bigger by as much.
      if (end) return tag;
      const [x, y, w, h] = said(tag, "viewBox")!.split(" ").map(Number), at = `${num(x - wide)}" y="${num(y - wide)}" width="${num(w + wide * 2)}" height="${num(h + wide * 2)}"`;
      return `<svg x="${at} viewBox="${num(x - wide)} ${num(y - wide)} ${num(w + wide * 2)} ${num(h + wide * 2)}">`;
    }
    if (name === "g") {
      if (cut || said(tag, "clip-path")?.startsWith("url(#front-")) return (cut += end ? -1 : 1), "";
      if (end) scales.pop();
      else scales.push(scales.at(-1)! * scaleOf(said(tag, "transform")));
      // The frog's throat is cut to what's outside of it, and that does reach the edge.
      return tag.replace(/ clip-path="[^"]*"/, "");
    }
    if (cut || /-opacity="/.test(tag)) return "";
    const line = said(tag, "stroke") ? +(said(tag, "stroke-width") ?? 1) : 0, hole = said(tag, "fill-rule");
    return `<path d="${said(tag, "d")}" fill="${said(tag, "fill") === "none" ? "none" : color}"${hole ? ` fill-rule="${hole}"` : ""} stroke="${color}" stroke-width="${num(line + (wide * 2) / scales.at(-1)!)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
}

// ===== Popcorn =====

/** What color each is, and the crease on it. A mix has a crease for each of its colors. */
const CHEDDAR = { color: "#FF7A00", crease: "#C23C00" }, CARAMEL = { color: "#D98F45", crease: "#8A4A17" };
// Two of each in turn, because only every other piece has a crease drawn on it, and both kinds need some.
const BOTH = [CHEDDAR, CHEDDAR, CARAMEL, CARAMEL];
const FLAVORS: Record<Flavor, { colors: readonly string[]; crease: string | readonly string[] }> = {
  butter: { colors: [BUTTER], crease: "#EDB84C" },
  cheddar: { colors: [CHEDDAR.color], crease: CHEDDAR.crease },
  caramel: { colors: [CARAMEL.color], crease: CARAMEL.crease },
  "cheddar-caramel": { colors: BOTH.map((f) => f.color), crease: BOTH.map((f) => f.crease) },
  chocolate: { colors: ["#8E5638"], crease: "#D9A27C" },
  "cotton-candy": { colors: ["#FFC6DF"], crease: "#E4619B" },
  "blue-raspberry": { colors: ["#9AD6FF"], crease: "#3479CC" },
  "sour-apple": { colors: ["#CBE77F"], crease: "#6F9A25" },
  rainbow: { colors: ["#FFC6DF", "#FFE38A", "#A5E3F2", "#C9B6FF", "#BDEBA0", "#FFB48F"], crease: "#FFFFFF" },
  burnt: { colors: ["#3B302D"], crease: "#B9773F" },
};

const creaseOf = (crease: string | readonly string[], i: number) => (typeof crease === "string" ? crease : crease[i % crease.length]);

/** One piece, around 0, 0. All of a heap's lines go under all of its popcorn, so it has one line around it and none inside. */
export interface Puff { line: string; corn: string }
const puffsOf = (sizes: readonly number[], flavor: Flavor, line: number): Puff[] => {
  const { colors, crease } = FLAVORS[flavor];
  return sizes.map((r, i) => {
    const c = colors[i % colors.length];
    return {
      line: bit(oval(0, 0, r + line), inkOf(c)),
      corn: bit(oval(0, 0, r), c) + (i % 2 ? "" : pen(`M${num(-r * 0.45)} ${num(r * 0.1)}q${num(r * 0.45)} ${num(-r * 0.75)} ${num(r * 0.9)} 0`, 2.8, creaseOf(crease, i))),
    };
  });
};
/** A few together somewhere besides a heap: a beard, or a bag of it. */
export function clump(at: readonly (readonly [x: number, y: number, r: number])[], flavor: Flavor): string {
  const puffs = puffsOf(at.map((p) => p[2]), flavor, THIN);
  const all = (k: keyof Puff) => at.map(([x, y], i) => turn(`translate(${x} ${y})`, puffs[i][k])).join("");
  return all("line") + all("corn");
}
const heaps = new Map<string, Puff[]>();
/** The pieces of someone's own heap, by the id each has in it (shared/pile.ts). */
export function heapArt(shape: Hair, flavor: Flavor): Puff[] {
  const key = `${shape} ${flavor}`, { back, front = [] } = shapeOf(shape);
  let made = heaps.get(key);
  if (!made) heaps.set(key, (made = [back, front].flatMap((p) => puffsOf(p.map(([, , r]) => r), flavor, LINE))));
  return made;
}
const LOOSE = [
  [[-5.5, -1.8, 5.6], [2.5, -4.2, 6], [6.3, 3, 5.2], [-1.6, 4.4, 6]],
  [[-6, 0.8, 5.6], [-0.4, -5, 5.6], [6, -1.6, 5.6], [2, 5, 5.6]],
] as const;
/** One loose piece, about 10 across from the middle. `v` picks which. */
export function looseArt(flavor: Flavor, v: number): string {
  // Each loose piece of rainbow is one color.
  const { colors, crease } = FLAVORS[flavor];
  return looseIn(colors[v % colors.length], creaseOf(crease, v), v);
}
/** One in any color, with `crease` for the mark on it. */
export function looseIn(c: string, crease: string, v: number): string {
  const lobes = LOOSE[v % 2].map(([x, y, r]) => oval(x, y, r)).join("");
  return `<path d="${lobes}" fill="${inkOf(c)}" stroke="${inkOf(c)}" stroke-width="3" stroke-linejoin="round"/>` + bit(lobes + oval(0, 0, 5), c) + pen("M-3.4 .8q3.4 -5 6.6 -.8", 2.2, crease);
}
/** One that hasn't popped. */
export const KERNEL = solid("M0 -10C7 -6 9 2 7 7Q0 13 -7 7C-9 2 -7 -6 0 -10Z", "#EDB84C", 2.6) + pen("M-3 -2q1 -3 3 -4", 2.2, BUTTER);
/** Behind a blade as it's swung, from the hand it's in. It's only there during a swing (`arm`, toss.tsx). */
export const swish = () => `<g class="swish" opacity="0">${bit("M0 -56A56 56 0 0 1 54 -14Q40 -30 0 -22Z", CREAM, 0.9) + bit("M0 -44A44 44 0 0 1 40 -16Q26 -27 0 -27Z", "#C9D3DC", 0.8)}</g>`;
/** Half a loose piece, after a blade: the left (-1) or the right (1) of it, cut straight, and lighter along the cut. It goes a little past the middle, or it's a sliver. */
export function halfArt(popped: boolean, flavor: Flavor, v: number, half: -1 | 1): string {
  const { colors } = FLAVORS[flavor], c = popped ? colors[v % colors.length] : "#EDB84C", x = half * -2.5;
  // How far up and down the piece goes there.
  const ends = LOOSE[v % 2].filter(([at, , r]) => Math.abs(x - at) < r).map(([at, y, r]) => [y, Math.sqrt(r * r - (x - at) ** 2)]);
  const [top, bottom] = popped ? [Math.min(...ends.map(([y, h]) => y - h)), Math.max(...ends.map(([y, h]) => y + h))] : [-8.4, 9.2];
  const inside = bit(`M${x} ${num(top)}Q${num(x + half * 5.4)} 0 ${x} ${num(bottom)}Z`, mix(c, CREAM, 0.75));
  const left = half < 0 ? -13 : x;
  return turn(
    `translate(${half * -4.5} 0)`,
    `<svg x="${left}" y="-13" width="15.5" height="26" viewBox="${left} -13 15.5 26">${popped ? looseArt(flavor, v) : KERNEL}${inside}</svg>` + pen(`M${x} ${num(top)}V${num(bottom)}`, 2.6, inkOf(c)),
  );
}

// ===== Faces =====

/** What a face is doing by itself (moves.ts). With none of it, it's how it always is. */
export interface Stir {
  /** How far shut the eyes are, from 0 to 1, and for eyes with eyelids, how far those have come down. */
  lid?: number;
  droop?: number;
  /** How far down the eyebrows have moved. Less than 0 is up. */
  brow?: number;
  /** For eyes that are something else: how big it is, and how far it has turned, in degrees. */
  size?: number;
  spin?: number;
  /** How far around rolling eyes have gone, how far open a winking one is, and how far down a drop of sweat has run. */
  roll?: number;
  open?: number;
  drop?: number;
  /** How far one of the shut eyes of somebody who can't is open. */
  peek?: number;
}
/** How a face is: their answer, and where it's looking, each way from -1 to 1. `skin` is the color of the box. */
export interface Face extends Stir { mood: Mood; x: number; y: number; skin: string }
/** How far down the eyes and the mouth are. */
export const EY = 97, MY = 109;
/** Something for each eye. `s` is -1 for the left one and 1 for the right. */
export const pair = (draw: (x: number, s: number) => string) => draw(49.5, -1) + draw(70.5, 1);
export const ball = (x: number, y: number, r = 7, px = 0, py = 0, pr = 2.9) => solid(oval(x, y, r), CREAM, THIN) + bit(oval(x + px, y + py, pr));
/** Something for each cheek. `cheek` is that far to one side of the middle. */
export const cheeks = (draw: (s: number) => string) => draw(1) + draw(-1);
export const cheek = (s: number, x: number) => 60 + s * x;

export const OPEN = `M54.4 ${MY - 2.6}Q60 ${MY - 1.8} 65.6 ${MY - 2.6}Q67 ${MY - 2.8} 66.6 ${MY - 1}Q65.4 ${MY + 5} 60 ${MY + 5}Q54.6 ${MY + 5} 53.4 ${MY - 1}Q53 ${MY - 2.8} 54.4 ${MY - 2.6}Z`;
const flat = () => pen(`M56.5 ${MY}H63.5`);
export const sad = () => pen(`M55.5 ${MY + 1.6}Q60 ${MY - 2} 64.5 ${MY + 1.6}`);
/** A mouth. `now` is for when they're in, and `still` is what's there when they aren't. */
export const say = (now: () => string, still: (mood: Mood) => string = () => "") => (mood: Mood) => (mood === "in" ? now() : (mood === "wait" ? flat() : sad()) + still(mood));

// ===== What someone wears and holds =====

/** The hand over whatever it's holding. */
export const fist = (c: string) => solid(oval(100, 114, 6.4), c);

/** What a hat is drawn from. `at` is where it sits: x, y and how far it's turned. `tip` is how much further that is while it wobbles. `wide` is how far the popcorn goes to each side there when none has been taken. */
export interface Worn { tint: string; at: [x: number, y: number, turn: number]; tip: number; mood: Mood; wide: Sides; on: Under; /** It has come off, so there's nothing under it. */ alone?: true }
/**
 * Drawn with the middle of its brim at 0, 0. One that's `whole` is drawn in place, because it follows the popcorn or reaches down over the
 * box, and one that's also `behind` grows out from behind the popcorn. One with `tint` comes in colors.
 */
export interface Hat { tint?: true; whole?: true; behind?: true; draw: (w: Worn) => string }
/** Drawn with the hand at 0, 0. One that `floats` is up beside the popcorn, in front of it. */
/** `worn` is for something that goes over the hand instead of in it. */
export interface Held { floats?: true; worn?: true; draw: (flavor: Flavor, mood: Mood) => string }

/**
 * A show's title, over its things (titles.tsx): its name a line at a time, what's drawn at each end, around 0, 0 and about 60 high, and how crooked the
 * letters are, which is 1 for most. `ink` is their color. It has to be light: the line around them is a darker shade of it, and closes up dark ones.
 */
export interface ShowTitle { lines: string[]; ground: string; ink: string; bob: number; left: string; right: string }

/**
 * Where it's shown who was right (reveal.tsx), made for a show. `behind` and `before` are around each box, where the box is 120 by 150, and what's in them goes by what it's called:
 * `lit` is there until its person is out, `shut` is there from then on, and `won` is only there for whoever wins.
 */
export interface Scene {
  /** What's behind everything, and the words on that. */
  ground: string;
  ink: string;
  /** The sign, and the words on that. */
  board: string;
  letters: string;
  /** Around everybody, 600 square, with the floor from 500 on down to 1100, for when there's more than one row. A phone shows all of its height and the middle 270 of its width, and a wide window the lower 370. */
  back: string;
  behind: string;
  before: string;
  /** What everybody holds here, whatever they have on. */
  holds?: Outfit["hand"];
  /** What that fires: for whoever is out, for whoever wins the prize, the bang as it goes off, and the light on everything. */
  up?: { out: string; won: string; bang: string; light: string };
  /** For a set where nobody is seen until its doors part: the left one, which is drawn over `back` and has another like it on the right, and what goes with the flashbacks before that. */
  doors?: { side: string; room: string; past: Past[] };
  /** What comes down on the winners with the popcorn, about 26 across. */
  falls: string[];
}

/** A flashback of somebody, whoever it is: what they did ("Ana hugged the wall"), their face while they do it, and what's around them. */
export interface Past { id: string; did: string; mood: Mood; wears: Partial<Outfit>; behind: string; before: string }

/** What's under a hat, as it is right now: popcorn or kernels that people pull off, or the lid. */
export interface Under {
  /** How high it comes at `x`. */
  top: (x: number) => number;
  /** How far it goes to each side at `y`, for something tied around it there. */
  around: (y: number, x: number) => Sides;
  /** Every piece of it, for something that goes around them all. With a lid on there are none. */
  pieces: readonly Round[];
}
export type Sides = [left: number, right: number];
export type Point = [x: number, y: number];
export type Round = { x: number; y: number; r: number };
export const BOX: Sides = [15, 105];
/** The pieces that a line across a heap at `y` goes through, from one edge of each to the other. */
const cross = (heap: readonly Round[], y: number) =>
  heap.filter((p) => Math.abs(p.y - y) < p.r).map((p): Sides => [p.x - Math.sqrt(p.r ** 2 - (p.y - y) ** 2), p.x + Math.sqrt(p.r ** 2 - (p.y - y) ** 2)]);
/** How far popcorn goes to each side at `y`, without a gap, from about `x`. Down at the rim, it's the box. */
export function sidesOf(heap: readonly Round[], y: number, x: number): Sides {
  if (y >= 58) return BOX;
  const runs: Sides[] = [];
  for (const [l, r] of cross(heap, y).sort((a, b) => a[0] - b[0])) {
    const last = runs.at(-1);
    if (last && l <= last[1] + 1) last[1] = Math.max(last[1], r);
    else runs.push([l, r]);
  }
  const away = ([l, r]: Sides) => Math.max(l - x, x - r, 0);
  return runs.sort((a, b) => away(a) - away(b))[0] ?? [x - 16, x + 16];
}
/** What's pulled tight around all of these: its corners, in order around it. */
export function wrapOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: Point[]) => {
    const kept: Point[] = [];
    for (const [x, y] of from) {
      for (let [a, b] = kept.slice(-2); b && (b[0] - a[0]) * (y - a[1]) <= (b[1] - a[1]) * (x - a[0]); [a, b] = kept.slice(-2)) kept.pop();
      kept.push([x, y]);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** `heap` is what's there now, `full` is all of it, and `box` is how far the box goes to each side without popcorn. */
export function underOf(heap: readonly Round[], full: readonly Round[], mood: Mood, box: Sides): Under {
  // Kernels don't come out past the box, and with a lid on there's only that.
  if (mood !== "in") return { top: (x) => (mood === "wait" ? crest(heap, x) : 47), around: () => box, pieces: heap };
  return {
    top: (x) => crest(heap, x),
    around: (y, x) => {
      const [l, r] = sidesOf(full, y, x), left = cross(heap, y).filter((s) => s[1] > l && s[0] < r);
      return y >= 58 || !left.length ? [l, r] : [Math.min(...left.map((s) => s[0])), Math.max(...left.map((s) => s[1]))];
    },
    pieces: heap,
  };
}
