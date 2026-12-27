import { CREAM, CYAN, GOLD, HAIR, RED, THIN, bit, looseArt, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { GRIPPING } from "./outlast.ts";
import { hatAlone } from "./parts.ts";
import type { Mood } from "../../shared/boxes.ts";
import { type Outfit, hairOf, sitsOf } from "../../shared/outfit.ts";
import { type Flavor, seatOf } from "../../shared/pile.ts";
import { TIPPED, type Toss } from "../../shared/toss.ts";

// What the hand vacuum looks like, with whatever is in it. Where it is and what a finger does with it is in tools.tsx, and what it does to the
// popcorn is in shared/toss.ts. It's drawn lying flat with its mouth at 0, 0. Taken hold of, it tips: its mouth is below the finger and to the left,
// pointing down at the popcorn, so what it's taking can be seen.

/** The air going in. */
export const WIND = ["M-8 -9q-5 -2 -9 -6", "M-10 0q-6 0 -11 0", "M-8 9q-5 2 -9 6"].map((d) => pen(d, 2.6, CREAM));
const HANDLE = strap("M54 -15C54 -35 85 -33 82 -8", 7, "#6A3F86", THIN);
const NOZZLE = solid("M0 -13Q-3 0 0 13L27 9V-9Z", "#6A3F86", THIN) + pen("M5 -8V8", 2, "#2B1020", 0.45);
const CUP = solid(tile(24, -16, 30, 32, 9), "#BFE9F7", THIN);
/** What can be seen through it. */
const GLASS = `<clipPath id="cup"><path d="${tile(26, -14, 26, 28, 7)}"/></clipPath>`;
const SHINE = pen("M30 -10h9", 3, CREAM);
const MOTOR = solid("M50 -17H70Q84 -15 84 0Q84 15 70 17H50Z", RED) + bit(oval(64, -7, 3.4), GOLD) + pen("M62 4h12M62 9h9", 2.2, "#2B1020", 0.45) + solid(tile(48, -17, 7, 34, 3), CYAN, HAIR);
/** Where each piece it has taken sits in the cup. */
const INSIDE = [[31, 8], [41, 9], [48, 6], [34, 0], [44, 0], [39, -6], [47, -6]] as const;

/** Where hats sit in the cup, in front of the popcorn: one, two or three of them. Any more than that aren't seen. */
const HATS = [[[39, 0]], [[33, 3], [45, -3]], [[32, 4], [46, 4], [39, -5]]] as const;
/** How wide and how tall one can be in there. */
const ROOMY = [23, 23] as const;
export interface Hatted { outfit: Outfit; mood: Mood }
const kept = (hats: Hatted[]) => {
  const seen = hats.slice(0, HATS.length);
  const drawn = seen.map(({ outfit, mood }, i) => {
    // They can have put on something else just now, and then theirs is about to be gone from here.
    const { size } = sitsOf(outfit.hat);
    if (!size) return "";
    const fits = Math.min(ROOMY[0] / (size[0] * 2), ROOMY[1] / size[1]) * (seen.length > 1 ? 0.7 : 1);
    // Upright while the vacuum is tipped.
    return turn(`translate(${HATS[seen.length - 1][i].join(" ")}) rotate(${TIPPED}) scale(${num(fits)})`, hatAlone(outfit, seatOf(hairOf(outfit), mood)[2]));
  }).join("");
  return drawn && `${GLASS}<g clip-path="url(#cup)">${drawn}</g>`;
};

/** `hats` are the ones inside it, and `clinging` the hands of whatever hangs from its rim, which go in front of it. */
export const vacuumArt = (inside: { flavor: Flavor; popped: boolean }[], hats: Hatted[], clinging: Toss["clinging"]) =>
  HANDLE + NOZZLE + CUP + inside.map((p, i) => turn(`translate(${INSIDE[i].join(" ")}) scale(.55)`, p.popped ? looseArt(p.flavor, i) : bit(oval(0, 0, 8), GOLD))).join("") + kept(hats) + SHINE + MOTOR + clinging.map(({ along, k }) => turn(`translate(0 ${along}) scale(${num(k)})`, GRIPPING)).join("");
