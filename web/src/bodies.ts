import { DARK, LINE, THIN, bit, inkOf, mix, num, pen, solid, turn } from "./draw.ts";
import { BAG } from "./paris.ts";
import type { Outfit } from "../../shared/outfit.ts";

// What holds the popcorn: a box, a tub and two bags (the owner's choice, 27 December 2026). These are what came of a few of each. Turned down were a
// pail with a handle, a tub with a rounded bottom, which didn't look like it was standing on anything, a box seen from its corner, and a paper bag as
// wide as the others, because one of the four should be slim. A show can bring one of its own: the designer bag is Emily in Paris's (paris.ts).
//
// They all stand on the same ground, 143 down, and leave the face where it is. How wide each is to popcorn that hits it is `half` in shared/outfit.ts.

export type Body = Outfit["body"];
type Side = [left: number, right: number];
interface Shell {
  /** Its front, under the rim. */
  front: string;
  /** How far to the left the edge of its front is, at a few places on the way down. The other side is the same. It's for what goes around it (`Cloth`). */
  sides: readonly (readonly [y: number, left: number])[];
  /** How far across a pattern goes, at the top of the front and at the bottom. */
  edges: [top: Side, bottom: Side];
  /** What can be seen of the inside of it, over the front. */
  inside: string;
  /** Folds and seams, which go over a pattern and under clothes. */
  over?: (c: string) => string;
  /** What goes over the top edge of the front, if anything does, and what shuts it. */
  rim?: (c: string) => string;
  lid: (c: string) => string;
}

/** A fold, and the side of a bag that's turned away. */
const crease = (c: string) => mix(c, DARK, 0.4), shade = (c: string) => mix(c, DARK, 0.16);

/** A paper bag from `l` to as far on the other side, with its top edge cut in points. */
function paperBag(l: number): Shell {
  const r = 120 - l, points = Math.round((r - l) / 7.2), x = (d: number) => num(l + d), z = (d: number) => num(r - d);
  const cut = (from: number, to: number, h: number) => `l${num((to - from) / points / 2)} ${-h}l${num((to - from) / points / 2)} ${h}`.repeat(points);
  /** The fold down its left side. */
  const fold = (c: string) =>
    bit(`M${x(-6)} 56H${x(7.4)}Q${x(9)} 74 ${x(7.8)} 88Q${x(7.2)} 106 ${x(9.4)} 125L${x(2)} 146H${x(-6)}Z`, shade(c)) +
    pen(`M${x(2.4)} 86L${x(7.8)} 88M${x(9.4)} 125L${x(3)} 141M${x(9.4)} 125Q${x(7.2)} 106 ${x(7.8)} 88Q${x(9)} 76 ${x(7.8)} 63`, 1.6, crease(c));
  return {
    front: `M${x(-1)} 66${cut(l - 1, r + 1, 6.5)}Q${z(0)} 77 ${z(2.4)} 86Q${z(0)} 100 ${z(0.4)} 117Q${z(0.8)} 130 ${z(2.6)} 138.6Q${z(3.8)} 143 ${z(8)} 143H${x(8)}Q${x(3.8)} 143 ${x(2.6)} 138.6Q${x(0.8)} 130 ${x(0.4)} 117Q${x(0)} 100 ${x(2.4)} 86Q${x(0)} 77 ${x(-1)} 66Z`,
    sides: [[86, l + 2.4], [101, l + 0.6], [117, l + 0.4], [130, l + 1], [138.6, l + 2.6]],
    edges: [[l + 3.2, r - 3.2], [l + 3.2, r - 3.2]],
    inside: `M${x(1)} 65Q60 44 ${z(1)} 65Z`,
    over: (c) => fold(c) + turn("translate(120 0) scale(-1 1)", fold(c)),
    lid: (c) => solid(`M${x(1)} 50Q${x(1)} 45.6 ${x(5.4)} 45.6H${z(5.4)}Q${z(1)} 45.6 ${z(1)} 50L${z(-2.4)} 71${cut(r + 2.4, l - 2.4, -6.5)}Z`, c),
  };
}

/** The little lines pressed into a sealed edge, `n` of them from `a` to `b`, each from `top` down by `h`. */
const crimps = (c: string, a: number, b: number, n: number, top: (x: number) => number, h: number) =>
  pen(Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)).map((x) => `M${num(x)} ${num(top(x))}v${h}`).join(""), 1.6, crease(c));

export const BODIES: Record<Body, Shell> = {
  box: {
    front: "M20 66H100L90.4 143H29.6Z",
    sides: [[66, 20], [143, 29.6]],
    edges: [[22, 98], [31.2, 88.8]],
    inside: "M22 64Q60 40 98 64Z",
    rim: (c) => solid("M15 60H105L102 77L92.5 71L83 78L71.5 71L60 78L48.5 71L37 78L27.5 71L18 77Z", c),
    lid: (c) => solid("M15 60L28 46H92L105 60L102 72H18Z", c) + pen("M16 60H104", 2.6, inkOf(c)) + pen("M44 46L52 60M76 46L68 60", THIN, inkOf(c)),
  },
  tub: {
    front: "M16.2 62H103.8L100.4 137.6Q100 143 94.6 143H25.4Q20 143 19.6 137.6Z",
    sides: [[62, 16.2], [137.6, 19.6]],
    edges: [[16.8, 103.2], [20.2, 99.8]],
    inside: "M19 62Q60 40 101 62Z",
    rim: (c) => solid("M17.5 57Q60 67.4 102.5 57Q107.6 56 108 61.2Q108 66 103.4 67.4Q60 79 16.6 67.4Q12 66 12 61.2Q12.4 56 17.5 57Z", c),
    lid: (c) =>
      solid("M17 60Q18 50.4 30 48Q60 42.4 90 48Q102 50.4 103 60Q60 74 17 60Z", c) +
      pen("M31 53.4Q60 47.4 89 53.4", THIN, inkOf(c)) +
      solid("M14.5 57.6Q60 71.6 105.5 57.6Q109.6 57 109.6 61.6V66Q109.4 70 105 71.6Q60 86 15 71.6Q10.6 70 10.4 66V61.6Q10.4 57 14.5 57.6Z", c),
  },
  "paper-bag": paperBag(27),
  // Puffed up, with a seam along the bottom, and another along the top until it's been opened.
  "microwave-bag": {
    front: "M15 57L22 61L29 56.6L38 62.4L47 58.4L56 63.6L65 59.2L74 63.6L83 58.2L91 61.8L98 56.6L105 58.4Q104 66 99.6 72.4Q108.6 84 108.6 102Q108.4 122 100.4 134L103.6 145.4Q60 140.6 16.4 145.4L19.6 134Q11.6 122 11.4 102Q11.4 84 20.4 72.4Q16 66 15 57Z",
    sides: [[72.4, 20.4], [80, 15.6], [90, 12.4], [102, 11.4], [111.5, 12], [120, 13.6], [127.5, 16.1], [134, 19.6], [145, 16.4]],
    edges: [[21, 99], [21, 99]],
    inside: "M18 64Q60 42 102 64Z",
    over: (c) =>
      pen("M25 84Q19.4 98 21.6 115M95 84Q100.6 98 98.4 115M20.4 72.4Q26 75.6 33 76M99.6 72.4Q94 75.6 87 76", 1.8, crease(c)) +
      pen("M19.6 134Q60 128.6 100.4 134", THIN, inkOf(c)) +
      crimps(c, 25, 95, 12, (x) => 132.6 + 4 * ((x - 60) / 40) ** 2, 5),
    lid: (c) =>
      solid("M14.4 49Q14.4 46.6 17 46.6H103Q105.6 46.6 105.6 49V60Q104.4 67 99.6 72.4Q60 78 20.4 72.4Q15.6 67 14.4 60Z", c) +
      pen("M14.4 61Q60 65.4 105.6 61", THIN, inkOf(c)) +
      crimps(c, 24, 96, 13, () => 50.6, 7),
  },
  "designer-bag": BAG,
};

/** How far to the left its edge is, that far down. */
export function leftOf(body: Body, y: number): number {
  const { sides } = BODIES[body], next = sides.findIndex(([at]) => at > y), i = next < 0 ? sides.length - 1 : Math.max(1, next), [y0, a] = sides[i - 1], [y1, b] = sides[i];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

/** The line around its front goes over what's on it, which is cut to it (`Shared`, popcorn.tsx). */
export const front = (c: string, on: string, body: Body) =>
  `${bit(BODIES[body].front, c)}<g clip-path="url(#front-${body})">${on}</g><path d="${BODIES[body].front}" fill="none" stroke="${inkOf(c)}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
export const inside = (body: Body) => solid(BODIES[body].inside, "#4A2233");
