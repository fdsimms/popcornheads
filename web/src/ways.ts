import { DARK, THIN, mix, oval, solid, tile, turn } from "./draw.ts";
import { FERN, LEAF, LIME, leaf, split } from "./outlast.ts";
import type { WithWay } from "../../shared/scenery.ts";

// What a new show is covered up with until it's unveiled (shared/unveil.ts), drawn for web/src/unveiling.tsx. A place gets a way in of its own, drawn along with
// its scenery and taken from what it's like to arrive there. Until it has one, and for a show without scenery, there's the curtain.

/** Every way in has a sign of its own for its button, the curtain too (the owner's choice, 29 December 2026). */
export interface Sign {
  /** Stretched to the button's size. */
  art: string;
  ink: string;
  /** Under the words, to stand them off the sign. */
  shadow?: string;
  /** How far down the picture it hangs, and the room around the words. */
  top: string;
  padding: string;
}
/** Its lines stay as thick however far it's stretched. */
const signArt = (wide: number, high: number, art: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}" preserveAspectRatio="none">${art.replace(/<(path|rect) /g, '<$1 vector-effect="non-scaling-stroke" ')}</svg>`;
export interface WayIn {
  /** What the button says, and what it says once they've been. */
  go: string;
  again: string;
  /** What's behind all of it, so nothing shows through. */
  deep: string;
  /** Its halves are doors, which are knocked on and then swing open on hinges at the sides of the screen, for everyone to walk in between them. Without it they're pushed through and go by. */
  swings?: true;
  /** What the button looks like on Now: a sign drawn like the rest of the way in. */
  sign: Sign;
  /** From the furthest away to the closest: the left half of each and the right half, which are moved apart to go through. Both are `ACROSS` wide for a phone, twice that for a wide window, and `UP` high with their bottom at 0. */
  rows: (wide: boolean) => readonly (readonly [left: string, right: string])[];
}
export const ACROSS = 320, UP = 740;

/** Leaves from both sides, that reach past the middle. The ones further away are bigger and plainer, or there'd be too much to look at. */
function thicket(wide: boolean): ReturnType<WayIn["rows"]> {
  const all = wide ? ACROSS * 2 : ACROSS;
  const one = (art: string, x: number, y: number, a: number, k: number, side: -1 | 1) => turn(`translate(${side < 0 ? x : all - x} ${y}) scale(${-side * k} ${k}) rotate(${a})`, art);
  const long = [LEAF, FERN, LIME].map((c) => leaf(0, 0, 0, 100, 34, c)), broad = [LEAF, FERN].map((c) => split(0, 0, 0, 100, c));
  const half = (row: number, side: -1 | 1, from = 0): string => {
    const r = (side > 0 ? 1 : 0) + from / (ACROSS / 2), leaves = Array.from({ length: [15, 12, 9][row] }, (_, i) =>
      row === 0 ? one(long[(i + r) % 3], from - 6 + (i % 3) * 8, -UP + i * 56 + (r % 2) * 22, 56 + ((i * 29) % 40), 2.1, side)
      : row === 1 ? one(broad[(i + r) % 2], from + 64 + ((i * 37) % 5) * 9, -UP + 20 + i * 70 + (r % 2) * 30, 52 + ((i * 31) % 46), 1.02, side)
      : one(broad[(i + 1 + r) % 2], from + 10 + (i % 2) * 14, -UP + 50 + i * 88 + (r % 2) * 40, 40 + ((i * 23) % 50), 1, side) + one(long[(i + 1) % 3], from - 10, -UP + 80 + i * 88 + (r % 2) * 16, 64 + ((i * 17) % 38), 1.35, side),
    ).join("");
    // In a wide window there are more of them, closer to the middle and under these.
    return (wide && !from ? half(row, side, ACROSS / 2) : "") + leaves;
  };
  // Further away is darker.
  const far = (svg: string, row: number) => svg.replace(/#[0-9a-f]{6}/gi, (c) => mix(c, DARK, [0.3, 0.14, 0][row]));
  return [0, 1, 2].map((row) => [far(half(row, -1), row), far(half(row, 1), row)] as const);
}
const BARK = "#4A2E1C";
/** A plank that's nailed up, with its ends split. */
const PLANK: Sign = {
  art: signArt(120, 48, `<path d="M6 5 40 3 82 5 115 3 111 14 117 24 112 34 115 44 78 46 36 44 4 46 8 34 3 25 9 15Z" fill="#B57B45" stroke="${BARK}" stroke-width="3" stroke-linejoin="round"/><path d="M16 13H46M70 36H102M22 37H40M80 12H98" stroke="#8A5A30" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="24" r="2.6" fill="${BARK}"/><circle cx="105" cy="24" r="2.6" fill="${BARK}"/>`),
  ink: "#FFF3D6", shadow: BARK, top: "0.5rem", padding: "0.6rem 2.5rem",
};
const WOOD = "#F6E9C8", RECESS = "#EADBB2", GILT = "#F2C14E";
/** The apartment's tall double doors, with a molded panel above, one in the middle and one below, and a gilt handle. Between the lower two is where the handle is, which has to show over the front row on Now and under the nameplate there, so on a phone it's low. */
function doors(wide: boolean): ReturnType<WayIn["rows"]> {
  const half = (wide ? ACROSS * 2 : ACROSS) / 2, rail = wide ? -168 : -96;
  const panel = (y: number, to: number) => solid(tile(24, y, half - 48, to - y, 8), WOOD) + solid(tile(36, y + 12, half - 72, to - y - 24, 5), RECESS, THIN);
  const door = solid(tile(0, -UP - 60, half, UP + 120, 0), WOOD) + panel(-UP + 40, -450) + panel(-420, rail - 26) + panel(rail + 26, -26) +
    solid(oval(half - 18, rail - 6, 11), GILT) + solid(oval(half - 18, rail - 6, 4), WOOD, 1.6) + solid(tile(half - 22, rail + 9, 8, 18, 4), GILT, THIN);
  return [[door, turn(`translate(${half * 2} 0) scale(-1 1)`, door)]];
}
const NAMEPLATE: Sign = {
  art: signArt(96, 36, `<rect x="1.5" y="1.5" width="93" height="33" rx="9" fill="${GILT}" stroke="#735039" stroke-width="3"/><rect x="4.5" y="4.5" width="87" height="27" rx="6.5" fill="none" stroke="#FBE0A0" stroke-width="2"/>`),
  ink: "#3A1C12", top: "0.4rem", padding: "0.45rem 1.6rem",
};
/** Only drawn when there's something to go into. */
const once = (draw: WayIn["rows"]): WayIn["rows"] => {
  const drawn = new Map<boolean, ReturnType<WayIn["rows"]>>();
  return (wide) => drawn.get(wide) ?? (drawn.set(wide, draw(wide)), drawn.get(wide)!);
};
export const WAYS: Record<WithWay, WayIn> = {
  jungle: { go: "Go in", again: "Go in again", deep: "#24381F", rows: once(thicket), sign: PLANK },
  // Picked from three sketches (the owner's choice, 28 December 2026, over coming up out of the Métro and going out through a window's shutters). What shows in the crack is the light inside.
  paris: { go: "Go in", again: "Go in again", deep: "#FFE3A3", swings: true, rows: once(doors),
    // Its sign is a gilt nameplate, like the handles (the owner's choice from a mock, 29 December 2026, over a full-width button under the picture).
    sign: NAMEPLATE },
};

const VELVET = "#C8203A", DARK_VELVET = "#5F1426", FRINGE = "#F9C22E", DARK_FRINGE = "#8A5A14";
const BRASS = "#8A5A14";
/** What there is for a place without a way in of its own. Its sign is a ticket. */
export const CURTAIN: Pick<WayIn, "go" | "again" | "sign"> = {
  go: "Open the curtain", again: "Open the curtain again",
  sign: {
    art: signArt(140, 48, `<path d="M4 4H136V16A8 8 0 0 0 136 32V44H4V32A8 8 0 0 0 4 16Z" fill="#F9C22E" stroke="${BRASS}" stroke-width="3" stroke-linejoin="round"/><path d="M14 10H126V38H14Z" fill="none" stroke="${BRASS}" stroke-width="1.5" stroke-dasharray="4 3"/>`),
    ink: "#5F1426", top: "1rem", padding: "0.4rem 2.2rem",
  },
};
/** The left half of the curtain, which ends in the middle: 172 by 640, stretched to whatever shape the window is. The other half is the other way around. */
export const DRAPE = (() => {
  let edge = "M-4 -10H168";
  for (let y = -10; y < 650; y += 66) edge += `q${(y + 10) % 132 ? -7 : 7} 33 0 66`;
  const folds = [22, 54, 86, 118, 148];
  return `<path d="${edge}V660H-4Z" fill="${VELVET}" stroke="${DARK_VELVET}" stroke-width="4"/>` +
    folds.map((x, i) => `<path d="M${x} -10Q${x + (i % 2 ? 5 : -5)} 320 ${x} 660" fill="none" stroke="${DARK_VELVET}" stroke-opacity=".55" stroke-width="${i % 2 ? 4 : 6}"/>`).join("") +
    folds.map((x) => `<path d="M${x + 13} -10V660" fill="none" stroke="#E8506A" stroke-opacity=".7" stroke-width="5"/>`).join("");
})();
/** What hangs along the top of it, 74 high. It goes on far past both sides of its 320, for a wide window. */
export const VALANCE = (() => {
  const from = -1155, to = 1485;
  let swags = `M${from} 34`;
  for (let x = from; x < to; x += 55) swags += "q27.5 44 55 0";
  return `<path d="${swags}V-10H${from}Z" fill="#A91A32" stroke="${DARK_VELVET}" stroke-width="4"/><path d="${swags}" fill="none" stroke="${DARK_FRINGE}" stroke-width="10"/><path d="${swags}" fill="none" stroke="${FRINGE}" stroke-width="6"/>`;
})();
