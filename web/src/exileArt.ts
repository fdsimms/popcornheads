import { frondD } from "./backdrop.ts";
import { CREAM, DARK, HAIR, THIN, bit, mix, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { crabArt } from "./outlast.ts";
import { gust } from "./wind.ts";
import { type WayOut, WAYS_OUT } from "../../shared/exile.ts";

// Drawings for voting somebody off the island (shared/exile.ts): the island in the distance, the helicopter that takes them there, and the scroll.

// ===== The island =====

const SAND = "#EFD59B", SEA = "#6DB7B3", FOAM = "#C4EAE0", LEAVES = ["#6F9A44", "#5D8A44", "#93B455"], TRUNK = "#A9825A";
const frond = (a: number, l: number, c: string, way: 1 | -1) => turn(`scale(${way} 1) rotate(${a})`, solid(frondD(l), c, HAIR));
/** The shark's. It swims to the right, so its tip points back to the left. */
export const fin = (name: "front" | "behind") => `<g class="fin ${name}">${solid("M11 0Q6 -17 -9 -20Q-4 -9 -10 0Z", "#6C7F90", HAIR)}${pen("M-17 1q5 -3 9 0M8 1q5 -3 10 0", 1.8, "#D6F0E8")}</g>`;
/** The clearing between the trees, which is where the sea shows (camp.ts). */
export const CLEARING = "M196 -170C160 -300 214 -430 330 -452C410 -500 530 -470 560 -392C604 -320 596 -240 566 -170Z";
/**
 * Everything on the water's side of the trees on the right, which are in front of whoever flies out from behind them. Only that edge counts, or a balloon
 * somebody is holding would be cut off at the top.
 */
const OPEN: [x: number, y: number][] = [[-3000, -3000], [534, -3000], [534, -432], [546, -420], [554, -407], [560, -392], [604, -320], [596, -240], [566, -170], [566, 2000], [-3000, 2000]];
/** That as a `clip-path`, for something that has been moved, turned and made smaller: `at` is where a point of the picture is for it. */
export function openFor(at: (x: number, y: number) => [number, number]) {
  const p = OPEN.map(([x, y]) => at(x, y).map((n) => n.toFixed(1)).join(" "));
  return `path("M${p.slice(0, 6).join("L")}C${p.slice(6, 9).join(" ")}L${p.slice(9).join("L")}Z")`;
}
/** Rings that the wind makes on the water (wind.ts). */
export const rings = ({ x, y }: WayOut) => [0, 1, 2].map(() => turn(`translate(${x} ${y})`, `<g class="ripple" opacity="0">${pen(oval(0, 0, 100, 15), 2.6, FOAM)}</g>`)).join("");
/** The island, for behind the camp on Now. It's out of sight until somebody is on their way there, and then it comes up out of the water (ride.ts). */
export const isle = ({ x, y }: WayOut) =>
  `<clipPath id="risen${-y}"><path d="M${x - 250} -620H${x + 300}V${y + 18}H${x - 250}Z"/></clipPath><g clip-path="url(#risen${-y})"><g class="isle">` +
  turn(
    `translate(${x} ${y})`,
    fin("behind") + bit(oval(0, 7, 96, 13), "#A6DAD0") +
      solid("M-82 6Q-62 -10 -22 -13Q22 -17 52 -8Q76 -2 82 6Q44 16 0 16Q-48 16 -82 6Z", SAND, THIN) + pen("M-52 4q9 -3 18 0M34 6q9 -3 18 0M-8 10q8 -3 16 0", 1.8, mix(SAND, DARK, 0.25)) +
      strap("M-46 -6Q-32 -54 -44 -104", 8, TRUNK, THIN) + pen("M-44 -22l8 -1M-41 -42l8 0M-41 -62l7 1M-43 -82l7 2", 1.8, mix(TRUNK, DARK, 0.4)) +
      turn("translate(-45 -106)", ([[30, 46, 1, -1], [-6, 54, 0, -1], [30, 50, 1, 1], [-2, 62, 0, 1], [-46, 48, 2, 1], [-42, 44, 2, -1]] as const).map(([a, l, c, way], i) => gust(frond(a, l, LEAVES[c], way), 0, 0, way * (17 + i * 2), true)).join("")) +
      solid(oval(-49, -100, 5.5), "#6E4630", HAIR) + solid(oval(-39, -99, 5.5), "#6E4630", HAIR),
  ) + `</g></g>`;
/** The sea that comes up in the clearing, with the island. */
export const VIEW =
  `<clipPath id="clearing"><path d="${CLEARING}"/></clipPath><g clip-path="url(#clearing)"><g class="sea">` +
  bit("M150 -334H620V-160H150Z", SEA) + bit("M150 -334H620V-327H150Z", "#A6DAD0") +
  pen("M214 -304q12 -5 24 0M262 -278q12 -5 24 0M310 -318q10 -4 20 0M520 -312q12 -5 24 0M548 -270q11 -5 22 0M330 -254q12 -5 24 0M452 -250q12 -5 24 0", 2.4, FOAM) +
  rings(WAYS_OUT.jungle) + `</g></g>` + isle(WAYS_OUT.jungle);

// ===== Whoever is on the way there =====

const drip = (i: 0 | 1) => {
  const x = i ? 78 : 42;
  return `<g class="tear t${i}">${solid(`M${x} 98Q${x + 4} 104 ${x + 3.4} 107.5a3.6 3.6 0 0 1 -6.8 0Q${x - 4} 104 ${x} 98Z`, "#8ED4F7", 1.4)}</g>`;
};
export const TEARS = drip(0) + drip(1);
/** How far apart their hands are on a rung, each from the middle, in the units of a popcornhead. */
export const FIST = 15;
/** Both of them, at the top. How far down they are goes by how tall that person is with what they have on (ride.ts). */
export const fists = (skin: string) => [-1, 1].map((way) => solid(oval(60 + way * FIST, 0, 7.4), skin)).join("");

// ===== The helicopter =====

// Its nose is to the left, and 0, 0 is where the ladder hangs from. A crab flies it.
const RED = "#D9473A", GLASS = "#BFE6F2", STEEL = "#8C8279";
export const ROPE = "#E2C791", RUNG = "#A46A3C";
/** What turns has its middle in `data-at`. */
const spinner = (x: number, y: number, r: number) => bit(oval(x, y, r), "#ffffff", 0.45) + `<g class="tail" data-at="${x} ${y}">${pen(`M${x} ${y - r}V${y + r}`, 3.4, mix(STEEL, DARK, 0.3))}</g>`;
export const COPTER =
  pen("M-32 -14L-37 4M14 -14L19 4", 4.4, mix(STEEL, DARK, 0.35)) + strap("M-58 0Q-56 6 -47 6H36", 5.4, STEEL, THIN) +
  solid("M26 -62L108 -60Q114 -58 113 -52L34 -28Z", RED) + solid("M94 -57L104 -86Q116 -90 120 -81L114 -52Z", "#F5C04A", THIN) + spinner(113, -62, 13) +
  solid(tile(-14, -90, 20, 18, 5), STEEL, THIN) +
  solid("M-64 -38Q-64 -69 -28 -76Q10 -81 36 -65Q50 -56 50 -42Q46 -18 14 -9Q-14 -4 -42 -10Q-63 -17 -64 -38Z", RED) +
  bit("M-62 -28Q-16 -16 48 -35Q45 -27 39 -22Q-6 -8 -56 -18Z", CREAM) +
  solid("M-60 -42Q-58 -66 -28 -70.5Q-15 -72 -13 -68V-37Q-34 -32 -59 -36Z", GLASS, THIN) + turn("translate(-34 -45)", crabArt({ kind: "rusty", pose: "climb", lead: 1, k: 1.05 })) + pen("M-54 -48Q-52 -60 -40 -64", 2.6, "#ffffff") +
  solid(oval(15, -53, 11), GLASS, THIN) + pen("M9 -55Q11 -60 16 -60.5", 2.2, "#ffffff") +
  bit(oval(-4, -94, 98, 6), "#ffffff", 0.45) + `<g class="rotor" data-at="-4 -94">${strap("M-100 -94H92", 4, mix(STEEL, DARK, 0.15), HAIR)}</g>` + solid(tile(-10, -99, 12, 10, 4), STEEL, THIN);
/** How big it is next to a popcornhead. */
export const COPTER_SIZE = 1.12;

// ===== The scroll =====

const PAPER = "#F4E2B4", CURL = mix(PAPER, "#C79A52", 0.35), WAX = "#C8203A", ROD = "#8A5733";
/** What it's rolled onto, at the top and the bottom of it when it's open (scroll.tsx). */
export const ROLL = solid(tile(3, 9, 334, 12, 6), ROD, THIN) + solid(tile(17, 3, 306, 24, 11), mix(PAPER, "#C79A52", 0.32), THIN) + pen("M34 10H306", 2.4, CREAM) + pen("M30 21H310", 2, mix(PAPER, DARK, 0.3));
/** In a hand (passed.ts): rolled up with its seal on, and torn open and crossed once it has been used. */
export const SEALED = turn(
  "rotate(-16)",
  solid(tile(-8.5, -44, 17, 56, 5), PAPER) + solid(oval(0, -43, 8.5, 4.2), CURL, THIN) + pen("M-3.4 -43q3.4 -2.6 6.4 .2", 1.7, mix(PAPER, DARK, 0.5)) + pen("M-4.4 -36V6", 2, CREAM) +
    solid(tile(-9.4, -24, 18.8, 6, 1.5), WAX, HAIR) + solid("M0 -29.5Q5 -32 6.5 -27Q11 -24 8 -20Q9 -14.5 3.5 -14.5Q-1 -10.5 -4 -14.5Q-9.5 -15 -8 -20Q-11 -24.5 -6.3 -27Q-4.5 -32 0 -29.5Z", WAX, THIN) + pen("M-3 -24L3 -18M3 -24L-3 -18", 2, "#F59AA6"),
);
export const USED = turn(
  "rotate(-10)",
  solid("M-15 -36Q-4 -41 14 -37L13 4Q-2 0 -16 5Z", PAPER) + pen("M-7 -27q4 -2 13 -1", 2, mix(PAPER, DARK, 0.35)) + pen("M-7 -20Q0 -13 7 -7M7 -21Q0 -14 -7 -6", 3.2, WAX) +
    solid(tile(-18, -43, 36, 9, 4.5), CURL, THIN) + solid(tile(-19, 0, 37, 9, 4.5), CURL, THIN) + pen("M-13 -40H12M-14 3H12", 1.6, CREAM),
);
/** What comes off it when it's tapped. */
export const CROSS = pen("M-6 -6L6 6M6 -6L-6 6", 6.4, mix(WAX, DARK, 0.62)) + pen("M-6 -6L6 6M6 -6L-6 6", 3.4, WAX);
