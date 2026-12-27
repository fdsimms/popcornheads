import { CREAM, DARK, GOLD, HAIR, THIN, bit, halfArt, inkOf, looseIn, mix, oval, pen, solid, starD, tile, turn } from "./draw.ts";
import { FLARE, flame, part } from "./outlast.ts";
import type { Bit } from "../../shared/toss.ts";

// The ferro rod, and what it sets on fire (shared/fire.ts).

const svg = (body: string) => `<svg viewBox="0 0 1 1" width="1" height="1" overflow="visible">${body}</svg>`;
/** What burns in the air or in a hand has a flame of its own. */
export const FLAME = svg(flame(0, 4, 1.12));
/**
 * A tongue of a bigger fire, one shape at a time: what's around it, the middle, and the bright part. It's the same flame, with every place as "x y" and only in
 * M, L, Q and C, because the page works out where each of them goes (fire.ts).
 */
export const TONGUES = {
  out: "M0 4C-11 4 -12 -8 -5 -14Q-4 -9 -1 -9Q-4 -20 5 -27Q4 -18 9 -13Q14 -4 8 1Q5 4 0 4Z",
  mid: "M1 3C-6 3 -6 -5 -1 -9Q0 -5 3 -7Q3 -12 6 -14Q5 -9 7 -6Q9 1 1 3Z",
  hot: "M1.5 2C-2 2 -2 -2 1.5 -5Q5 -1 1.5 2Z",
} as const;
const EDGE = inkOf(FLARE), INNER = inkOf(GOLD);
/** What a fire is drawn in, from the back. Every line comes before what's inside it, so where two flames meet there's no line between them. */
export const LAYERS: { shape: keyof typeof TONGUES; fill: string; /** How wide its line is. */ line?: number; /** How wide and how high the fire is along the ground, and how far up that is. */ foot?: [number, number, number] }[] = [
  { shape: "out", fill: EDGE, line: 5, foot: [9, 6.5, 2] },
  { shape: "out", fill: FLARE, foot: [9, 6.5, 2] },
  { shape: "mid", fill: INNER, line: 3 },
  { shape: "mid", fill: GOLD },
  { shape: "hot", fill: CREAM },
];

const COAL = "#33211F";
export const ASH = ["#3A2723", "#5B4A46", "#241514"];
/** A piece that has burnt, as big as the one it's drawn over. */
export const coalArt = ({ popped, drawn, half }: Pick<Bit, "popped" | "drawn" | "half">) =>
  svg(turn("scale(1.2)", half ? halfArt(popped, "butter", drawn, half).replace(/#[0-9a-f]{6}/gi, (c) => mix(c, "#2A1917", 0.9)) : popped ? looseIn(COAL, "#7A4A34", drawn) : solid("M0 -10C7 -6 9 2 7 7Q0 13 -7 7C-9 2 -7 -6 0 -10Z", COAL, 2.6)));
export const SPARK = `<svg viewBox="-12 -12 24 24" width="100%" height="100%" overflow="visible">${solid(starD(0, 0, 9), GOLD, HAIR)}</svg>`;

/** Lying flat with the handle to the right, as every tool is (toolArt.ts). The steel goes down the rod when it's struck (tools.tsx). */
export const FERRO =
  pen("M56 -6Q74 -14 72 2Q70 13 57 6", 3.4, "#E8641E") +
  solid(tile(-46, -6, 66, 12, 5), "#6B6E7A", THIN) + pen("M-40 -2H12", 2.4, "#A9ADBA") +
  solid(tile(14, -9, 44, 18, 7), "#E8641E", THIN) + bit(tile(24, -9, 4, 18, 1) + tile(33, -9, 4, 18, 1) + tile(42, -9, 4, 18, 1), "#8A3B12") +
  part("striker", turn("translate(-14 -8) rotate(22)", solid(tile(-7, -17, 14, 27, 3), "#C9CDD8", THIN) + bit(oval(0, -11, 2.4), mix("#C9CDD8", DARK, 0.6)) + pen("M-3.5 -4V5", 1.8, "#ffffff")));
