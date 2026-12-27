import { type Lch, contrast, hexToLch, lchToHex } from "./color.ts";

// The colors a show's or game's page is drawn in, from two colors of its picture. Whatever the picture, everything can be read:
// each color is moved until it stands off the page, and server/test/look.test.ts tries it on many.

export interface Look {
  page: string;
  /** Everything read on the page. */
  ink: string;
  /** The name, in the big letters, and the solid shadow under it. */
  title: string;
  shade: string;
  /** Cards and quiet buttons on the page. `ink` reads on it too. */
  soft: string;
  /** Set into the page, such as the window where what everyone says is. `ink` reads on it too. */
  well: string;
  main: string;
  onMain: string;
}
/** What's kept for a picture: its main color, and the one that stands out most from it, if there is one. */
export type Colors = [main: string, accent: string | null];

/** For anything with no picture: a game, or something typed in. */
const STAND_INS: Colors[] = [
  ["#2C1650", "#FFD27A"], ["#1C3D26", "#D6EC93"], ["#3A1430", "#FFB84D"], ["#10425A", "#FFCB61"],
  ["#BBA8EC", null], ["#F4814C", null], ["#8E1730", "#FFD05A"], ["#A9CBE0", null],
];
export function standIn(name: string): Colors {
  let h = 7;
  for (const x of name.toLowerCase()) h = (h * 31 + x.codePointAt(0)!) >>> 0;
  // Mixed first. On its own the last step of the sum hardly moves which of eight it lands on. `>>> 0` keeps it positive.
  return STAND_INS[((h ^ (h >>> 9) ^ (h >>> 17)) >>> 0) % STAND_INS.length];
}

const GOLD: Lch = hexToLch("#FFD27A");
/** Yellow and the greens beside it, which go muddy when they're dark. */
const muddy = (h: number) => h > 75 && h < 125;

/** Lighter or darker, a little at a time, until it stands `min` off the page. */
function apart(color: Lch, from: string, min: number, lighter: boolean): string {
  for (let l = color.l; ; l += lighter ? 0.01 : -0.01) {
    if (l <= 0 || l >= 1) return lighter ? "#ffffff" : "#000000";
    const hex = lchToHex({ ...color, l });
    if (contrast(hex, from) >= min) return hex;
  }
}
/** Halfway between two hues, the short way round. */
const between = (a: number, b: number) => (a + (((b - a + 540) % 360) - 180) / 2 + 360) % 360;

export function look([main, accent]: Colors): Look {
  const { l, c, h } = hexToLch(main);
  // A pale or bright picture keeps its color as a page with dark writing. Anything else is a dark page.
  if ((l > 0.68 && c > 0.04) || (l > 0.55 && c > 0.06 && muddy(h))) {
    const ink = lchToHex({ l: 0.2, c: 0.045, h });
    const page = apart({ l: Math.max(l, 0.74), c: Math.min(c, 0.15), h }, ink, 7, true);
    const at = hexToLch(page);
    const soft = lchToHex({ l: Math.min(0.97, at.l + 0.1), c: at.c * 0.55, h });
    const well = lchToHex({ l: at.l - 0.06, c: at.c, h });
    return { page, ink, title: ink, shade: soft, soft, well, main: ink, onMain: lchToHex({ l: 0.95, c: 0.03, h }) };
  }
  // Black, white and gray have no hue of their own, so they get the app's own dark plum.
  const gray = c < 0.03;
  const hue = gray ? 350 : h;
  const page = lchToHex({ l: Math.min(0.35, Math.max(0.24, l)), c: gray ? 0.04 : Math.min(muddy(h) ? 0.05 : 0.13, Math.max(0.05, c)), h: hue });
  const at = hexToLch(page);
  const bright = accent ? hexToLch(accent) : GOLD;
  const title = apart({ l: Math.max(0.82, bright.l), c: Math.min(0.15, bright.c), h: bright.h }, page, 7, true);
  const soft = lchToHex({ l: at.l + 0.09, c: at.c, h: hue });
  const well = lchToHex({ l: at.l - 0.09, c: at.c, h: hue });
  return { page, ink: apart({ l: 0.94, c: 0.04, h: 85 }, soft, 6, true), title, shade: lchToHex({ l: 0.54, c: 0.16, h: between(hue, bright.h) }), soft, well, main: title, onMain: page };
}
