import { CREAM, CYAN, DARK, HAIR, RED, ROSE, THIN, bit, inkOf, mix, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import type { IdOf } from "../../shared/outfit.ts";

// What's on somebody's feet, and the short legs that come with it (the owner's choice, 28 December 2026, over only the toes showing under the box, and shoes on its corners).
// These are the everyday ones. The ones for a show are with the rest of its set, and use the pieces at the top here. Boots taped up with silver tape were turned down.

/**
 * One foot from the side, pointing right, with its ankle at 0, 0, the ground 15 down, and its leg going up behind the box to -20. `side` is -1 for the one on the left, which
 * is turned around. `skin` is the color of who it is, for whatever a shoe leaves bare: fill all of that in, or what's behind them shows through the gap.
 */
export type Shoe = (skin: string, side: -1 | 1) => string;
/** Both, where they go under what holds the popcorn. */
export const feet = (shoe: Shoe, skin: string) => ([-1, 1] as const).map((side) => turn(`translate(${60 + side * 14} 155.4) scale(${side} 1)`, shoe(skin, side))).join("");

export const BARELEG = (skin: string) => solid("M-4 -20V6H4V-20Z", skin, THIN);
export const BAREFOOT = (skin: string) =>
  solid("M-4 -20V-3Q-7.8 1.6 -7.6 9Q-7.4 14.6 -3 14.6H15.4Q20.6 14.6 19.8 9.8Q18.6 6 12 4.6Q5 2.6 4 -3V-20Z", skin, THIN) + pen("M15.4 9.6Q16.4 8.6 17.8 9M13.6 13.2V11.6", 1.3, inkOf(skin));
/** A boot that stops at the ankle. */
export const boot = (c: string) => {
  const sole = mix(c, DARK, 0.4);
  return solid("M-8 8V15H-.4L1 9Z", sole, THIN) + solid("M1 11.4H19V15H1Z", sole, THIN) +
    solid("M-7.4 -10.6Q0 -8.4 7.4 -10.6V-1Q17.6 .6 20 8Q20.6 12 17.6 12H2Q-1 9.6 -8 9.6Q-9 0 -7.4 -10.6Z", c, THIN) + bit("M-3.6 -8.4H3.6L2.4 1.4H-2.4Z", mix(c, DARK, 0.3)) + pen("M13.4 3.4Q16 5 16.8 8", 1.6, mix(c, CREAM, 0.5));
};

/** With its heel, its toe and its cuff in `trim`. */
const sock = (c: string, trim: string, pattern: string) =>
  solid("M-6.6 -13H6.6V-1.8Q8 2 14 3Q21 4.4 20.4 9.8Q19.6 14.8 14 14.8H-2.4Q-8.2 14.6 -7.8 8.4Q-7 2 -6.6 -13Z", c, THIN) + pattern +
  bit("M-6.8 6.6Q-1.8 7.6 -2 13.7H-2.8Q-7.2 13.4 -6.8 6.6ZM15.2 4.5Q19.6 5.8 19.3 9.8Q18.6 13.7 14.2 13.7Q12.6 9 15.2 4.5Z", trim) + solid(tile(-7.8, -15.6, 15.6, 4.8, 2), trim, THIN);
const STRIPES = "M-5.7 -8.4H5.7V-5.2H-5.9ZM-6 -2.4H5.7Q6 -.6 7 1H-6.3ZM8.6 2.7Q10 3.1 11.6 3.4Q9.4 9 10.6 13.8H7.2Q6.2 8 8.6 2.7Z";
const DOTS = ([[-3, -7], [3, -4], [-2.6, -0.4], [2.6, 3.4], [8.4, 7.4], [3.4, 10.4]] as const).map(([x, y]) => oval(x, y, 1.7)).join("");
const FUR = "#FFF4F6", FLUFF = "#B07BF2", CLOG = "#3FB46B", NAVY = "#35477A", BLUE = "#5B7DFF";
const ear = (x: number, y: number, turned: number) => turn(`translate(${x} ${y}) rotate(${turned})`, solid("M-2.8 1Q-5 -11 -.6 -13.4Q4 -11.4 2.8 1Z", FUR, THIN) + bit("M-1 -1Q-2 -8 -.4 -10Q1.6 -8 1 -1Z", ROSE));

export const SHOES = {
  sneakers: (skin) =>
    BARELEG(skin) + solid("M-7.6 -8.8Q0 -6.6 6.8 -9L8.2 -2.6Q10 1.4 15 2.6Q20.2 4.6 20.2 11.4H-8.6Q-9.4 1 -7.6 -8.8Z", RED, THIN) + solid("M13 11.4Q12.8 5.6 16.4 3.2Q20.6 5.4 20.2 11.4Z", CREAM, HAIR) +
    pen("M2.4 -5L7.6 -5.6M3.4 -1.2L9 -2M6 2.2L11.4 .8", 1.8, CREAM) + solid(tile(-9.4, 10.6, 30.4, 4.6, 2.2), CREAM, THIN) + pen("M-7 13H18.6", 1.2, RED),
  "striped-socks": () => sock(CREAM, BLUE, bit(STRIPES, BLUE)),
  // The left one never matches.
  "odd-socks": (_, side) => (side < 0 ? sock("#1FB5A6", "#FFCB3D", bit(DOTS, CREAM)) : sock(ROSE, "#8E3FA8", bit(STRIPES, "#C43D8E"))),
  "bunny-slippers": (skin) =>
    BARELEG(skin) + ear(7.4, 0.6, -34) + ear(11.4, -0.4, -8) + solid("M-8.8 9Q-9.6 3 -5 2.2Q-.6 .6 3.4 2.2Q7 -3 13.4 -1.4Q21.6 .8 21.4 8.4Q21.2 15 14.6 15H-3.6Q-8.8 14.8 -8.8 9Z", FUR, THIN) +
    bit(oval(13, 4.6, 1.5) + oval(18.6, 4.4, 1.3)) + solid("M15.2 7.2H18.6L16.9 9.2Z", ROSE, 1) + bit(oval(11, 8.4, 1.8, 1.2), ROSE),
  "fluffy-slippers": (skin) =>
    BAREFOOT(skin) + solid("M3 12.6Q.4 9.4 3.4 6.8Q2.6 2.8 6.8 2.4Q8.6 -1.4 12.4 .8Q16.4 -.8 18 3Q22.2 4 21.2 7.6Q23.4 10.4 20.6 12.8Z", FLUFF, THIN) +
    pen("M7 6.4q1.4 -2 3 -1M13 4.4q1.8 -1.4 3 .2M10.6 9.6q1.6 -1.6 3 -.4", 1.4, "#D9BCFB") + solid(tile(-9, 11.6, 30.6, 3.6, 1.8), "#8653C4", THIN),
  clogs: (skin) =>
    BARELEG(skin) + solid("M-8.8 11.6Q-9.4 6.4 -6.6 5.2Q-.6 6.4 3.4 1.2Q8 -3.4 14 -1Q21 2.4 21 11.6Z", CLOG, THIN) + solid(tile(-9.4, 10.4, 31, 4.8, 2.2), mix(CLOG, CREAM, 0.24), THIN) +
    bit(oval(8.4, 2.6, 1.3) + oval(12.6, 1.8, 1.3) + oval(16.2, 4.6, 1.3) + oval(11.4, 6, 1.3) + oval(15.4, 8, 1.2), mix(CLOG, DARK, 0.6)) + strap("M3 3.8Q-4.6 -2.2 -8.2 4.4", 2.8, CLOG, HAIR) + solid(oval(3, 4, 1.9), CREAM, 1.2),
  "flip-flops": (skin) => BAREFOOT(skin) + solid(tile(-9.4, 11.8, 31, 3.4, 1.7), "#FF8A34", THIN) + strap("M15.6 7.8Q9.4 4.4 1.6 11.8", 2.6, CYAN, HAIR) + strap("M15.6 7.8Q16.4 10 16 11.6", 2, CYAN, HAIR),
  "socks-and-slides": () =>
    sock(CREAM, "#C9CDD6", pen("M-5.6 -8H5.6M-5.6 -5H5.6", 1.4, RED)) + solid(tile(-9.4, 11.6, 31, 3.8, 1.8), NAVY, THIN) + solid("M3 12.4L5.4 1Q12 .8 17.4 3.6L19 12.4Z", NAVY, THIN) + pen("M5.6 8.6Q11 6.8 17.2 9", 2, CREAM),
} satisfies Partial<Record<IdOf<"shoes">, Shoe>>;
