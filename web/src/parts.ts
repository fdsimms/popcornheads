import type { ItemId } from "../../shared/weekly.ts";
import { PASSED, USED } from "./passed.ts";
import { BOXES, type Mood, boxColor } from "../../shared/boxes.ts";
import { shadesIn } from "../../shared/color.ts";
import { middleOf } from "../../shared/hat.ts";
import { type IdOf, type Outfit, type ShowId, hairOf, sitsOf, tuckOf } from "../../shared/outfit.ts";
import { type Flavor, type Piece, fullHeap, seatOf } from "../../shared/pile.ts";
import { BODIES, type Body, front } from "./bodies.ts";
import * as loveisblind from "./loveisblind.ts";
import * as magnolia from "./magnolia.ts";
import * as outlast from "./outlast.ts";
import * as paris from "./paris.ts";
import { SHOES as EVERYDAY, type Shoe, feet } from "./shoes.ts";
import { BOX, CREAM, CYAN, type Cloth, DARK, EY, type Face, GOLD, HAIR, HAIRS, type Hat, type Held, LINE, MY, OPEN, RED, ROSE, type ShowTitle, type Sides, THIN, TINTS, type Worn, ball, bit, cheek, cheeks, clump, creamOn, creamOver, fist, goldOver, grayOf, heartD, inkOf, mix, num, oval, pair, pen, ring, sad, say, sidesOf, solid, starD, strap, swish, tile, turn, underOf } from "./draw.ts";

// Everything a box can wear and hold, drawn with draw.ts. shared/outfit.ts has the names and the order, and an id there without a
// drawing here doesn't compile. What was made for one show is in a file of its own.

// ===== On the front of the box: patterns, then clothes =====

/** A stripe down a body, which gets narrower where that does. `a` and `b` are how far across it is, from 0 to 1. */
const strip = (body: Body, a: number, b: number, y0 = 50, y1 = 150) => {
  const [[tl, tr], [bl, br]] = BODIES[body].edges;
  const at = (t: number, y: number) => {
    const k = (y - 65) / 78, l = tl + (bl - tl) * k, r = tr + (br - tr) * k;
    return num(l + t * (r - l));
  };
  return `M${at(a, y0)} ${y0}L${at(b, y0)} ${y0}L${at(b, y1)} ${y1}L${at(a, y1)} ${y1}Z`;
};
/** How much further from the middle what's scattered goes on each bag, and how much lower, from 0 at its top to 1 at the bottom row. That keeps it between the folds of one, and off the seam of the other. */
const SPREAD: Partial<Record<Body, (d: number) => [out: number, down: number]>> = { "paper-bag": (d) => [0.72 + 0.28 * d * d, 0], "microwave-bag": (d) => [1.14 + 0.16 * d, 3 - 10 * d] };
const scatter = (body: Body, x: number, y: number): [x: number, y: number] => {
  const [out, down] = SPREAD[body]?.((y - 80) / 50) ?? [1, 0];
  return [num(60 + (x - 60) * out), num(y + down)];
};
export const PRINTS: Record<IdOf<"print">, (ink: string, body: Body) => string> = {
  stripes: (ink, b) => bit(strip(b, 0.11, 0.245), ink) + bit(strip(b, 0.755, 0.89), ink),
  plain: () => "",
  thin: (ink, b) => [0.06, 0.155, 0.795, 0.89].map((a) => bit(strip(b, a, a + 0.05), ink)).join(""),
  dots: (ink, b) =>
    [[31, 78], [33, 95], [36, 112], [89, 78], [87, 95], [84, 112], [44, 78], [76, 78], [41, 129], [60, 130], [79, 129]].map(([x, y]) => bit(oval(...scatter(b, x, y), tuckOf(b) ? 3.2 : 3.8), ink)).join(""),
  checks: (ink) =>
    [0, 1, 2].flatMap((r) => Array.from({ length: 12 }, (_, i) => ((i + r) % 2 ? "" : bit(`M${num(8.8 + i * 8.6)} ${num(125 + r * 8.6)}h8.6v8.6h-8.6Z`, ink)))).join("") +
    pen("M12 124.5H108", 1.4, ink),
  zigzag: (ink) => bit("M9 121L18 130L27 121L36 130L45 121L54 130L63 121L72 130L81 121L90 130L99 121L108 130V150H9Z", ink),
  stars: (ink, b) =>
    [[33, 80, 6], [87, 80, 6], [37, 104, 5], [83, 104, 5], [43, 130, 6.5], [77, 130, 6.5], [60, 131, 6.5]].map(([x, y, r]) => bit(starD(...scatter(b, x, y), r), ink)).join(""),
  hearts: (ink, b) =>
    [[33, 80, 5], [87, 80, 5], [36.5, 104, 4.2], [83.5, 104, 4.2], [43, 130, 5.4], [77, 130, 5.4], [60, 131, 5.4]].map(([x, y, r]) => bit(heartD(...scatter(b, x, y), r), ink)).join(""),
  ...outlast.PRINTS,
};
/** The patterns that come in colors. The rest have their own. */
export const INKED = new Set<IdOf<"print">>(["stripes", "thin", "dots", "checks", "zigzag", "stars", "hearts"]);
const INKS: Record<Exclude<IdOf<"dye">, "own">, string> = {
  white: CREAM, yellow: BOXES[0].color, orange: BOXES[4].color, red: BOXES[7].color, pink: BOXES[2].color, purple: BOXES[6].color, blue: BOXES[3].color, teal: BOXES[1].color, green: BOXES[5].color, plum: TINTS.plum, black: "#4B4350",
};
/** The color of a pattern, or of what's worn over it, on somebody's box. One that's the same as the box wouldn't show, so it's a darker shade there. */
export const inkOn = (ink: keyof typeof INKS, box: number) => (ink === "white" ? creamOn(box) : INKS[ink] === boxColor(box) ? mix(INKS[ink], DARK, 0.3) : INKS[ink]);

/**
 * What's worn over the pattern, and over what's painted on a face, so mud and the like go behind it (the owner's choice, 27 December 2026). All of it
 * comes in colors, so a drawing takes them in the order of its `own`, and says `creamOver` for anything cream that's on the cloth itself.
 */
export const CLOTHES: Record<IdOf<"clothes">, Cloth> = {
  none: { own: [], draw: () => "" },
  // The everyday ones start low and are open at the neck, so that a mouth and most of what's painted on a face still show.
  "t-shirt": {
    own: ["#3F8F6B", "#2F6E52"],
    draw: (c, neck) =>
      solid("M14 118L40 116Q60 136 80 116L106 118V152H14Z", c) +
      pen("M40 116.5Q60 136 80 116.5", 3.4, neck),
  },
  hoodie: {
    own: ["#8D8794", "#A7A1AE"],
    draw: (c, hood) =>
      solid("M14 116Q30 112 42 115Q60 134 78 115Q90 112 106 116V152H14Z", c) +
      solid("M36 112Q42 112 45 117Q60 132 75 117Q78 112 84 112Q82 128 60 135Q38 128 36 112Z", hood, THIN) +
      [52, 68].map((x) => pen(`M${x} 131V140`, 2, creamOver(c)) + bit(oval(x, 141, 1.8), creamOver(c))).join(""),
  },
  sweater: {
    own: ["#B8483E", "#8F332C"],
    draw: (c, neck) =>
      solid("M14 118L40 115Q60 137 80 115L106 118V152H14Z", c) +
      pen("M40 116Q60 136 80 116", 4, neck) +
      pen("M20 134L26 129L32 134L38 129L44 134L50 139L55 136L60 141L65 136L70 139L76 134L82 129L88 134L94 129L100 134", 2.2, creamOver(c)),
  },
  pajamas: {
    own: ["#8FB8E8", "#B9D4F2", "#3F5F93"],
    draw: (c, collar, button) =>
      solid("M14 117L42 115L60 134L78 115L106 117V152H14Z", c) +
      [24, 34, 86, 96].map((x) => pen(`M${x} 121V148`, 1.6, creamOver(c, "#FFFFFF"), 0.7)).join("") +
      solid("M41 112L60 134L48 135L37 118Z", collar, THIN) +
      solid("M79 112L60 134L72 135L83 118Z", collar, THIN) +
      bit(oval(60, 139, 2.4), button),
  },
  bathrobe: {
    own: ["#D8A7C4", "#EBCBDD", "#B97FA0"],
    draw: (c, collar, belt) =>
      solid("M14 114L38 112L60 139L82 112L106 114V152H14Z", c) +
      strap("M39 113L63 142M81 113L68 128", 6, collar, THIN) +
      solid(tile(14, 133, 92, 6.5, 2), belt, THIN) +
      strap("M58 138L54 148M63 138L67 147", 3, belt, 1.7) +
      solid(oval(60.5, 136.5, 4.8, 4.2), belt, THIN),
  },
  "striped-shirt": {
    own: [RED],
    draw: (c) =>
      solid("M18 119Q60 129 102 119V150H18Z", creamOver(c)) +
      [126, 134].map((y) => bit(`M18 ${y}Q60 ${y + 10} 102 ${y}V${y + 4}Q60 ${y + 14} 18 ${y + 4}Z`, c)).join(""),
  },
  // Low on purpose, with straps that go up the very edges, so that face paint shows.
  overalls: {
    own: ["#4F78B8", "#6A90CE", "#C5D3E6"],
    draw: (c, pocket, stitch) =>
      strap("M39.5 123L23 103L3 72M80.5 123L97 103L117 72", 5.5, c, THIN) +
      solid("M16 124Q28 122 41 123H79Q92 122 104 124L106 150H14Z", c) +
      pen("M41.5 126.5H78.5", 1.2, stitch) +
      bit("M52 130H68V134Q68 139 60 139Q52 139 52 134Z", pocket) +
      [39.5, 80.5].map((x) => bit(oval(x, 123, 3), goldOver(c))).join(""),
  },
  tuxedo: {
    own: ["#43304F"],
    draw: (c) =>
      bit("M46 117H74L60 146Z", CREAM) +
      solid("M18 113Q34 121 46 116L60 146L74 116Q86 121 102 113V152H18Z", c) +
      bit("M60 124L49 118.5V130Z M60 124L71 118.5V130Z", RED) +
      bit(tile(57, 121, 6, 6.4, 2), mix(RED, DARK, 0.25)),
  },
  cape: {
    own: [RED, mix(RED, DARK, 0.3)],
    // Only what ties it on. The rest hangs behind the box.
    draw: (c) => strap("M14 112Q34 128 60 129Q86 128 106 112", 4.5, c, THIN) + solid(oval(60, 129, 6), goldOver(c), THIN),
    back: (c, fold) =>
      solid("M24 90Q10 116 0 140Q11 135 18 144Q28 136 38 145H82Q92 136 102 144Q109 135 120 140Q110 116 96 90Z", c) +
      pen("M19 112Q14 126 14 136M101 112Q106 126 106 136", 2.4, fold),
  },
  ...outlast.CLOTHES,
  ...paris.CLOTHES,
};
/** What color something to wear is on somebody's box: what they picked, or its own. */
export const dyeOn = (dye: IdOf<"dye">, clothes: IdOf<"clothes">, box: number) => (dye === "own" ? CLOTHES[clothes].own[0] : inkOn(dye, box));

// ===== Eyes. Everyone's look up while they haven't said, and shut when they can't. What makes them theirs stays. =====

const dot =
  ({ x: gx, y: gy }: Face, dy = 0) =>
  (x: number) =>
    bit(oval(x + gx * 2, EY + dy + gy * 1.6, 2.8, 3.5));
const shut = () => pair((x) => pen(`M${x - 4} ${EY}Q${x} ${EY + 4} ${x + 4} ${EY}`));
/** Eyes that are on their way shut (`lid`). All the way is a line, because one that's only squashed is a smudge. */
const lidded = ({ lid = 0 }: Face, eyes: string) =>
  lid < 0.02 ? eyes : lid > 0.8 ? pair((x) => pen(`M${x - 4.6} ${EY + 0.6}Q${x} ${EY + 3} ${x + 4.6} ${EY + 0.6}`, 2.4)) : turn(`translate(0 ${num(EY * lid)}) scale(1 ${num(1 - lid)})`, eyes);
/** Looking away, with a brow up. Glasses take the place of the brow. */
const lookAway = (f: Face, worn: boolean) => lidded(f, pair(dot(f))) + (worn ? "" : pair((x) => pen(`M${x - 3} ${num(EY - 9 + (f.brow ?? 0))}q4 -2.6 7.2 -.4`, 1.9)));
/** Shut, or with the left one open a crack (`peek`) and its brow up. */
const shutOr = (f: Face) => {
  const { peek = 0 } = f;
  if (peek < 0.12) return shut();
  return pen(`M66.5 ${EY}Q70.5 ${EY + 4} 74.5 ${EY}`) + cracked(peek, ball(49.5, EY, 6.6, f.x * 3.4, 0, 3)) + pen(`M43.6 ${num(EY - 4 * peek)}Q49.5 ${num(EY - 6 * peek)} 55.4 ${num(EY - 4 * peek)}`, 2);
};
const cracked = (peek: number, eye: string) => turn(`translate(0 ${num(EY * (1 - peek * 0.62))}) scale(1 ${num(peek * 0.62)})`, eye);
const balls = (f: Face) => pair((x) => ball(x, EY, 7, f.x * 2.9, f.y * 2.6));
/** `now` is for when they're in. `away` is for while they haven't said, when it isn't plain dots. */
const eyes =
  (now: (f: Face) => string, away: (f: Face, worn: boolean) => string = lookAway, always: (f: Face, worn: boolean) => string = () => "") =>
  (f: Face, worn: boolean) =>
    (f.mood === "in" ? lidded(f, now(f)) : f.mood === "wait" ? (away === lookAway ? away(f, worn) : lidded(f, away(f, worn))) : shutOr(f)) + always(f, worn);
const shiny = (f: Face) => pair((x) => bit(oval(x + f.x * 1.2, EY + f.y, 5, 6)) + bit(oval(x + 1.7 + f.x * 1.4, EY - 2.2 + f.y * 1.9, 1.6), CREAM));
/** An eyelid over a `ball`, down to `h` below its middle, and turned: more than 0 is lower on the right. Turned all the way round, it's the one underneath. */
const eyelid = (x: number, h: number, tilt: number, { skin }: Face) => {
  const w = num(Math.sqrt(7.4 ** 2 - h ** 2));
  return turn(`rotate(${num(tilt)} ${x} ${EY})`, bit(`M${x - w} ${EY + h}A7.4 7.4 0 ${h > 0 ? 1 : 0} 1 ${x + w} ${EY + h}Z`, mix(skin, DARK, 0.2)) + pen(`M${num(x - w - 0.2)} ${EY + h}H${num(x + w + 0.2)}`, 1.5));
};
/** A mood keeps its eyebrows whatever someone's answer is. They go up a little while they haven't said, as everyone's do. */
const brow = (draw: (x: number, s: number) => string) => ({ mood, brow: by = 0 }: Face) => turn(`translate(0 ${num((mood === "wait" ? -1.6 : 0) + by)})`, pair(draw));
/** Out from the middle in half circles, each bigger than the last, twice around. */
const spiral = (x: number, s: number) => `M${x} ${EY}${[1, 2.1, 3.2, 4.3].map((r, i) => `a${r} ${r} 0 0 ${s > 0 ? 1 : 0} ${num((i % 2 ? -2 : 2) * r * s)} 0`).join("")}`;
const TEAR = "#8ED4F7";
/** A drop of sweat, `down` from where it starts (0) to where it's gone (1). */
const sweat = (down: number, worn: boolean) => tear(num((worn ? 89 : 81.6) + down * 3), num(EY - (worn ? 12 : 9.4) + down * 15), num(2.2 * Math.min(1, Math.max(0.1, (1 - down) * 5))));
/** A tear with its point up, `r` across from the middle. */
export const tear = (x: number, y: number, r: number) => solid(`M${x} ${num(y - r * 2)}Q${num(x + r * 1.3)} ${num(y - r * 0.3)} ${num(x + r)} ${num(y + r * 0.35)}A${r} ${r} 0 0 1 ${num(x - r)} ${num(y + r * 0.35)}Q${num(x - r * 1.3)} ${num(y - r * 0.3)} ${x} ${num(y - r * 2)}Z`, TEAR, 1.4);
/** `worn` is whether there are glasses over them. */
export const EYES: Record<IdOf<"eyes">, (f: Face, worn: boolean) => string> = {
  dots: eyes((f) => pair(dot(f))),
  big: eyes(shiny, shiny),
  wide: eyes((f) => pair((x) => ball(x, EY, 7.4, f.x * 3, f.y * 2.8)), balls),
  lashes: eyes(
    (f) => pair(dot(f)),
    lookAway,
    ({ mood, y }) =>
      pair((x, s) => {
        if (mood === "out") return pen(`M${x + s * 4} ${EY + 1}l${s * 2.8} 1.9M${x + s * 1.6} ${EY + 2.8}l${s * 1.4} 2.8`, 1.7);
        const up = num(y * 1.5),
          out = mood === "wait" ? 0.6 : 0;
        return pen(`M${num(x + s * (2.4 + out))} ${num(EY - 2.6 + up)}l${s * 3.4} -2.3M${num(x + s * (3 + out))} ${num(EY + up)}l${s * 3.6} -.6`, 1.7);
      }),
  ),
  sleepy: eyes((f) => pair((x) => ball(x, EY, 7, f.x * 2.6, 2.4) + eyelid(x, num(Math.min(6.4, 0.4 + (f.droop ?? 0))), 0, f)), balls),
  smiling: eyes(() => pair((x) => pen(`M${x - 4.4} ${EY + 1.6}Q${x} ${EY - 4.6} ${x + 4.4} ${EY + 1.6}`, 2.5))),
  wink: eyes((f) => dot(f)(49.5) + ((f.open ?? 0) > 0.3 ? turn(`translate(0 ${num(EY * (1 - f.open!))}) scale(1 ${num(f.open!)})`, dot(f)(70.5)) : pen(`M66 ${EY + 1.4}Q70.5 ${EY - 4} 75 ${EY + 1.4}`, 2.5))),
  "side-eye": eyes((f) => pair((x) => ball(x, EY, 7, f.x || f.y ? f.x * 3.6 : 3.6, 0.6)) + pen(`M42 ${EY - 3.6}H57M63 ${EY - 3.6}H78`, 2.1), balls),
  brows: (f) =>
    (f.mood === "out" ? (f.peek ? shutOr(f) : pair((x) => pen(`M${x - 4} ${EY + 1.4}Q${x} ${EY + 5.4} ${x + 4} ${EY + 1.4}`))) : lidded(f, pair(dot(f, 1)))) +
    pair((x, s) =>
      turn(`translate(${x + s * 0.6} ${num(EY - (f.mood === "wait" ? 10.5 : 7.5) + (f.brow ?? 0))}) rotate(${s * (f.mood === "out" ? 16 : f.mood === "wait" ? -6 : 4)})`, solid("M-6.5 1.6Q-3 -2.8 6.5 -1Q6.5 1.8 5.5 2Q-1 1 -5.5 3Z", DARK, HAIR)),
    ),
  starry: eyes(({ spin = 0, size = 1 }) => pair((x, s) => turn(`translate(${x} ${EY}) rotate(${num(spin * s)}) scale(${num(size)})`, solid(starD(0, 0, 8.4, 0.52), "#F6CF63", THIN)))),
  love: eyes(({ size = 1 }) => pair((x) => solid(oval(x, EY, 7.6), CREAM, THIN) + bit(heartD(x, EY + 0.4, num(4.6 * size)), RED))),
  laughing: eyes(
    () => pair((x) => pen(`M${x - 5} ${EY + 2.4}Q${x} ${EY - 7} ${x + 5} ${EY + 2.4}`, 2.7)),
    lookAway,
    ({ mood }) => (mood === "in" ? pair((x, s) => turn(`rotate(${s * -38} ${x + s * 9.4} ${EY + 2})`, tear(x + s * 9.4, EY + 2, 2.3))) : ""),
  ),
  teary: eyes(
    // Shiny ones, half full of tears.
    ({ x: gx, y: gy }) =>
      pair((x) => {
        const cx = num(x + gx), cy = num(EY + gy), low = num(cy + 3);
        return (
          bit(oval(cx, cy, 6, 7)) +
          bit(`M${num(cx - 5.4)} ${low}Q${cx} ${num(cy + 0.6)} ${num(cx + 5.4)} ${low}A6 7 0 0 1 ${num(cx - 5.4)} ${low}Z`, TEAR) +
          bit(oval(x + 1.9 + gx * 1.3, EY - 2.8 + gy * 1.7, 2), CREAM) +
          bit(oval(x - 2.4 + gx * 1.2, EY - 0.4 + gy * 1.4, 1), CREAM)
        );
      }),
    (f) => pair(dot(f)),
    brow((x, s) => pen(`M${x - s * 3.4} ${EY - 11.6}Q${x + s * 1.6} ${EY - 11} ${x + s * 5} ${EY - 8.2}`, 1.9)),
  ),
  crying: eyes(
    () => pair((x) => pen(`M${x - 4.8} ${EY - 1.6}Q${x} ${EY + 4} ${x + 4.8} ${EY - 1.6}`, 2.6)),
    (f) => pair(dot(f)),
    // Pouring down when they're in, and a single one otherwise.
    (f) =>
      (f.mood === "in" ? pair((x, s) => solid(`M${num(x + s * 0.2 - 2.4)} ${EY + 2.6}h4.8L${num(x + s * 3.4 + 2.8)} ${EY + 17}a2.8 2.8 0 0 1 -5.6 0Z`, TEAR, 1.5)) : tear(77.6, EY + 8.4, 2.4)) +
      brow((x, s) => pen(`M${x - s * 4} ${EY - 9.6}Q${x + s} ${EY - 9} ${x + s * 5} ${EY - 5.8}`, 1.9))(f),
  ),
  worried: eyes(
    (f) => pair((x) => ball(x, EY, 6.4, f.x * 2.6, f.y * 2.4, 2.4)),
    balls,
    brow((x, s) => pen(`M${x - s * 5} ${EY - 13}L${x + s * 5} ${EY - 8.8}`, 2.5)),
  ),
  scared: eyes(
    (f) => pair((x) => ball(x, EY, 8.2, f.x * 4.6, f.y * 4.4, 1.6)),
    (f) => pair((x) => ball(x, EY, 8.2, f.x * 4.6, f.y * 4.4, 1.6)),
    // Glasses would cover half of the sweat, so it's further out beside them.
    (f, worn) => brow((x, s) => pen(`M${x - s * 3.6} ${EY - 13.4}Q${x + s * 1.4} ${EY - 14} ${x + s * 5} ${EY - 11}`, 1.9))(f) + sweat(f.drop ?? 0, worn),
  ),
  angry: eyes(
    (f) => pair((x, s) => ball(x, EY, 7, f.x * 2.6, 1.6 + f.y * 1.6) + eyelid(x, -1.6, s * -20, f)),
    (f) => pair((x, s) => ball(x, EY, 7, f.x * 2.6, 0.6 + f.y * 1.6) + eyelid(x, -3.4, s * -20, f)),
    brow((x, s) => pen(`M${x - s * 7} ${EY - 4.4}L${x + s * 6} ${EY - 10}`, 3.2)),
  ),
  suspicious: eyes(
    (f) => pair((x) => ball(x, EY, 7, f.x * 3.6, 0.4, 2.7) + eyelid(x, -1.8, 0, f) + eyelid(x, -2.6, 180, f)),
    (f) => pair((x) => ball(x, EY, 7, f.x * 3.6, -0.6, 2.7) + eyelid(x, -3, 0, f) + eyelid(x, -2.6, 180, f)),
  ),
  doubtful: eyes(
    (f) => ball(49.5, EY, 7, f.x * 2.6, 1.4) + eyelid(49.5, -0.6, 0, f) + ball(70.5, EY, 7, f.x * 2.9, f.y * 2.6),
    balls,
    brow((x, s) => (s < 0 ? pen(`M${x - 6} ${EY - 7.8}L${x + 6} ${EY - 6}`, 2.7) : pen(`M${x - 5.6} ${EY - 11.6}Q${x + 0.6} ${EY - 17} ${x + 6.4} ${EY - 11.4}`, 2.7))),
  ),
  "eye-roll": eyes((f) => pair((x) => ball(x, EY, 7, num(1.4 + f.x + Math.sin(f.roll ?? 0) * 4), num(Math.cos(f.roll ?? 0) * -4)) + eyelid(x, num(-4.4 + (f.droop ?? 0)), 0, f)), balls),
  dizzy: eyes(({ spin = 0 }) => pair((x, s) => solid(oval(x, EY, 7.8), CREAM, THIN) + turn(`rotate(${num(spin * s)} ${x} ${EY})`, pen(spiral(x, s), 1.4))), balls),
  one: (f) => {
    const { lid = 0, peek = 0 } = f, eye = ball(60, EY - 2, 9.6, f.x * 3.8, f.y * 3.8, 4.2);
    if (f.mood === "out") return peek < 0.12 ? pen(`M52 ${EY - 1}Q60 ${EY + 6} 68 ${EY - 1}`, 2.6) : cracked(peek, eye);
    return lid < 0.02 ? eye : lid > 0.8 ? pen(`M51 ${EY - 1}Q60 ${EY + 4} 69 ${EY - 1}`, 2.6) : turn(`translate(0 ${num((EY - 2) * lid)}) scale(1 ${num(1 - lid)})`, eye);
  },
};
/** Hit by something. */
export const squeezed = (eye: IdOf<"eyes">) =>
  pen(eye === "one" ? `M53 ${EY - 8}L68 ${EY - 2}L53 ${EY + 4}` : `M45 ${EY - 4.5}L53 ${EY}L45 ${EY + 4.5}M75 ${EY - 4.5}L67 ${EY}L75 ${EY + 4.5}`, 2.6);
/** Somebody whose popcorn is all gone. */
export const shocked = (eye: IdOf<"eyes">, f: Face) => (eye === "one" ? EYES.one(f, false) : pair((x) => ball(x, EY, 7.4, f.x * 3, f.y * 3, 2.3)));
const blushing = () => cheeks((s) => bit(oval(cheek(s, 20), 107, 4.6, 3.6), "#EE8C84"));
/** Somebody who has just had a heart fly to them. Blushing, too. */
export const smitten = (eye: IdOf<"eyes">) =>
  (eye === "one" ? solid(heartD(60, EY - 1, 10), RED, THIN) + bit(oval(55.6, EY - 5, 2), "#FFDCE9") : pair((x) => solid(heartD(x, EY + 0.4, 7), RED, HAIR) + bit(oval(x - 3, EY - 2.6, 1.4), "#FFDCE9"))) +
  blushing();

const frame = (d: string, c: string) => ring(d, c, 0.9);
const glint = (x: number, y: number) => bit(`M${x} ${y}l3 -6h2.2l-3 6Z`, "#8B7484");
export const GLASSES: Record<IdOf<"glasses">, (f: Face) => string> = {
  none: () => "",
  round: () => pen(`M58.5 ${EY - 1}Q60 ${EY - 2.6} 61.5 ${EY - 1}`, 2.2) + pair((x) => frame(oval(x, EY, 9.6) + oval(x, EY, 7.3), DARK)),
  square: () => pen(`M58 ${EY - 2}H62`, 2.4) + pair((x) => frame(tile(x - 9.4, EY - 8, 18.8, 16, 3) + tile(x - 7, EY - 5.7, 14, 11.4, 2), "#7A4A2C")),
  "cat-eye": () =>
    pen(`M57 ${EY - 2}Q60 ${EY - 4} 63 ${EY - 2}`, 2.4, RED) +
    frame(
      `M35 ${EY - 10.5}Q46 ${EY - 8.5} 58.5 ${EY - 6}Q60 ${EY + 8} 49 ${EY + 8}Q39 ${EY + 8} 35 ${EY - 10.5}Z` +
        `M40.5 ${EY - 6}Q41 ${EY + 5.6} 49 ${EY + 5.6}Q56.5 ${EY + 5.6} 56 ${EY - 3.8}Q48 ${EY - 5.6} 40.5 ${EY - 6}Z`,
      RED,
    ) +
    frame(
      `M85 ${EY - 10.5}Q74 ${EY - 8.5} 61.5 ${EY - 6}Q60 ${EY + 8} 71 ${EY + 8}Q81 ${EY + 8} 85 ${EY - 10.5}Z` +
        `M79.5 ${EY - 6}Q79 ${EY + 5.6} 71 ${EY + 5.6}Q63.5 ${EY + 5.6} 64 ${EY - 3.8}Q72 ${EY - 5.6} 79.5 ${EY - 6}Z`,
      RED,
    ),
  "3d": () =>
    solid(`M35.5 ${EY - 8}H84.5L83 ${EY + 5.5}L80.5 ${EY + 7.5}H68.5L63.5 ${EY + 1.5}H56.5L51.5 ${EY + 7.5}H39.5L37 ${EY + 5.5}Z`, CREAM) +
    bit(`M41 ${EY - 4.8}H55.5L54.5 ${EY + 1}L51 ${EY + 4.5}H42.5Z`, RED) +
    bit(`M79 ${EY - 4.8}H64.5L65.5 ${EY + 1}L69 ${EY + 4.5}H77.5Z`, CYAN),
  shades: () =>
    solid(`M37 ${EY - 7.5}H83L82 ${EY + 1}Q80.5 ${EY + 8} 72 ${EY + 8}Q64 ${EY + 8} 62.5 ${EY - 1.5}H57.5Q56 ${EY + 8} 48 ${EY + 8}Q39.5 ${EY + 8} 38 ${EY + 1}Z`, DARK) +
    glint(43, EY + 2.6) +
    glint(66, EY + 2.6),
  hearts: () => pen(`M57 ${EY - 2}H63`, 2.2, "#C2456B") + pair((x) => solid(heartD(x, EY, 9), "#F0559A", HAIR) + bit(heartD(x, EY, 5.2), "#8E2F50")),
  stars: () => pen(`M57 ${EY}H63`, 2.2, "#A87A1C") + pair((x) => solid(starD(x, EY, 12, 0.58), GOLD, HAIR) + bit(starD(x, EY, 6.6, 0.62), "#7A5516")),
  visor: () => solid(tile(27, EY - 7, 66, 13, 6), "#2FC4B2") + bit(tile(32, EY - 4.2, 26, 2.6, 1.3), "#A5E0D8"),
  mask: ({ mood: m, x: gx, y: gy, lid = 0 }) =>
    solid(
      `M31 ${EY - 9}Q46 ${EY - 12} 60 ${EY - 6.5}Q74 ${EY - 12} 89 ${EY - 9}Q90 ${EY + 9} 73 ${EY + 9}Q65 ${EY + 8.5} 60 ${EY + 3}Q55 ${EY + 8.5} 47 ${EY + 9}Q30 ${EY + 9} 31 ${EY - 9}Z`,
      "#6A3F86",
    ) + pair((x) => (m === "out" || lid > 0.5 ? pen(`M${x - 4.4} ${EY}Q${x} ${EY + 4} ${x + 4.4} ${EY}`, 2.3, CREAM) : ball(x, EY, 5.8, gx * 2.2, gy * 1.9, 2.6))),
  monocle: () => pen(`M78 ${EY + 6}Q85 ${EY + 14} 82 ${EY + 26}`, 1.2, "#A87A1C") + frame(oval(70.5, EY, 10) + oval(70.5, EY, 7.6), GOLD),
  "eye-patch": () =>
    strap(`M27 ${EY - 13}L94 ${EY + 1}`, 1.6, DARK, HAIR) +
    solid(`M62 ${EY - 7}Q71 ${EY - 9} 80 ${EY - 5}Q81 ${EY + 8} 71 ${EY + 8.5}Q61 ${EY + 8} 62 ${EY - 7}Z`, DARK, THIN),
  ...paris.GLASSES,
};

// ===== Mouths are small. The popcorn already says what their answer is. =====

const lips = (w: number, h: number) =>
  solid(`M${60 - w} ${MY}Q${60 - w * 0.5} ${MY - h} 60 ${num(MY - h * 0.5)}Q${60 + w * 0.5} ${MY - h} ${60 + w} ${MY}Q60 ${num(MY + h * 1.5)} ${60 - w} ${MY}Z`, RED, HAIR) + pen(`M${60 - w + 2} ${MY}Q60 ${num(MY + h * 0.3)} ${60 + w - 2} ${MY}`, 1.3, "#7E1F22");
const nose = () => bit(`M57.2 ${MY - 7}H62.8L60 ${MY - 3.6}Z`, ROSE);
/** Its line is pink, lighter than the plum that `solid` would pick (the owner's choice, 27 December 2026). */
export const gum = (r: number) => bit(oval(60, MY - 1 + r, r), "#F2A0C4") + pen(oval(60, MY - 1 + r, r), 2, "#B04A78") + bit(oval(60 - r * 0.32, MY - 1 + r * 0.62, num(r * 0.22)), "#FBD6E5");
/** The lips of a kiss, and the heart that comes from them, which is let go of when they blow one (moves.ts). Where it is before that is `KISS`. */
export const pucker = () => pen(`M58.4 ${MY - 3.6}Q63.4 ${MY - 3.8} 62.6 ${MY - 0.8}Q62 ${MY + 0.4} 59.8 ${MY + 0.4}Q63.6 ${MY + 0.4} 63 ${MY + 3.2}Q62 ${MY + 5.4} 58.4 ${MY + 4.4}`, 2.3);
export const blown = (x: number, y: number, r: number) => solid(heartD(x, y, r), RED, 1.4);
export const KISS = [73, MY - 1, 3.4] as const;
const frown = () => pen(`M51.6 ${MY + 4}Q60 ${MY - 6} 68.4 ${MY + 4}`, 2.7);
/** A glad one is only there when they're in. One that isn't can stay whatever the answer is, because that's never told by the mouth alone. */
export const MOUTHS: Record<IdOf<"mouth">, (m: Mood) => string> = {
  happy: say(() => bit(OPEN) + bit(`M56.6 ${MY + 3.8}Q60 ${MY + 0.8} 63.4 ${MY + 3.8}Q62 ${MY + 5} 60 ${MY + 5}Q58 ${MY + 5} 56.6 ${MY + 3.8}Z`, "#D9756F")),
  smile: say(() => pen(`M54.5 ${MY - 2}Q60 ${MY + 3.6} 65.5 ${MY - 2}`)),
  toothy: say(
    () =>
      solid(`M51.5 ${MY - 3.5}Q60 ${MY - 2} 68.5 ${MY - 3.5}Q68 ${MY + 5} 60 ${MY + 5}Q52 ${MY + 5} 51.5 ${MY - 3.5}Z`, CREAM, HAIR) +
      pen(`M56 ${MY - 2.4}V${MY + 4}M60 ${MY - 2.2}V${MY + 4.6}M64 ${MY - 2.4}V${MY + 4}`, 0.9),
  ),
  "buck-teeth": say(
    () => solid(`M56 ${MY}H64V${MY + 6}H56Z`, CREAM, HAIR) + pen(`M60 ${MY + 0.6}V${MY + 6}`, 0.9) + pen(`M53 ${MY - 2.4}Q60 ${MY + 2.6} 67 ${MY - 2.4}`),
    () => bit(`M57 ${MY + 0.8}H63V${MY + 5.8}H57Z`, CREAM) + pen(`M60 ${MY + 1}V${MY + 5.8}`, 0.9),
  ),
  tongue: say(
    () =>
      solid(`M58.5 ${MY}H66V${MY + 4.5}Q66 ${MY + 8.6} 62.2 ${MY + 8.6}Q58.5 ${MY + 8.6} 58.5 ${MY + 4.5}Z`, ROSE, HAIR) +
      pen(`M53.5 ${MY - 2.4}Q60 ${MY + 2.6} 66.5 ${MY - 2.4}`),
  ),
  smirk: say(() => pen(`M54 ${MY + 0.6}Q61 ${MY + 3} 66 ${MY - 3}M64.4 ${MY - 4.6}L67.6 ${MY - 2.4}`)),
  cat: say(
    () => pen(`M54.5 ${MY - 0.5}Q55.5 ${MY + 2.8} 58 ${MY + 2.4}Q60 ${MY + 2} 60 ${MY - 2}Q60 ${MY + 2} 62 ${MY + 2.4}Q64.5 ${MY + 2.8} 65.5 ${MY - 0.5}`, 2) + nose(),
    nose,
  ),
  fangs: say(
    () => bit(OPEN) + bit(`M54.6 ${MY - 2.7}H58.2L56.6 ${MY + 1.6}Z M61.8 ${MY - 2.4}H65.4L63.4 ${MY + 1.6}Z`, CREAM),
    (m) => bit(m === "wait" ? `M57 ${MY + 1}h2.4l-1.2 3.4Z M60.8 ${MY + 1}h2.4l-1.2 3.4Z` : `M56.6 ${MY + 0.6}l2.4 -1l-.6 3.6Z M63.4 ${MY + 0.6}l-2.4 -1l.6 3.6Z`, CREAM),
  ),
  braces: say(
    () =>
      solid(`M51.5 ${MY - 3.5}Q60 ${MY - 2} 68.5 ${MY - 3.5}Q68 ${MY + 5} 60 ${MY + 5}Q52 ${MY + 5} 51.5 ${MY - 3.5}Z`, CREAM, HAIR) +
      pen(`M53 ${MY + 0.6}Q60 ${MY + 1.8} 67 ${MY + 0.6}`, 0.9, "#7F8CA0") +
      [55.4, 60, 64.6].map((x) => bit(tile(x - 1.4, MY - 0.4, 2.8, 2.8, 0.6), CYAN)).join(""),
  ),
  lipstick: (m) =>
    m === "in"
      ? lips(7.5, 4.6)
      : m === "wait"
        ? lips(5.6, 3.6)
        : solid(`M53.5 ${MY + 3}Q57 ${MY - 4} 60 ${MY - 2}Q63 ${MY - 4} 66.5 ${MY + 3}Q60 ${MY - 0.6} 53.5 ${MY + 3}Z`, RED, HAIR),
  ooh: say(() => bit(oval(60, MY + 0.6, 3.6, 4.4))),
  laughing: say(
    () =>
      bit(`M48.5 ${MY - 4.6}Q60 ${MY - 2.6} 71.5 ${MY - 4.6}Q73 ${MY + 11} 60 ${MY + 11}Q47 ${MY + 11} 48.5 ${MY - 4.6}Z`) +
      bit(`M50.6 ${MY - 3}Q60 ${MY - 1.2} 69.4 ${MY - 3}L69 ${MY + 0.4}Q60 ${MY + 2.2} 51 ${MY + 0.4}Z`, CREAM) +
      bit(`M53 ${MY + 8.2}Q60 ${MY + 2.4} 67 ${MY + 8.2}Q64.6 ${MY + 11} 60 ${MY + 11}Q55.4 ${MY + 11} 53 ${MY + 8.2}Z`, "#D9756F"),
  ),
  gasp: say(() => bit(oval(60, MY + 3, 6.2, 8)) + bit(`M55.4 ${MY + 8.4}Q60 ${MY + 3.6} 64.6 ${MY + 8.4}Q62.8 ${MY + 11} 60 ${MY + 11}Q57.2 ${MY + 11} 55.4 ${MY + 8.4}Z`, "#D9756F")),
  serious: () => pen(`M51.5 ${MY + 0.6}H68.5`, 2.6),
  wobbly: () => pen(`M50.4 ${MY + 0.8}Q52.8 ${MY - 3.4} 55.2 ${MY + 0.8}T60 ${MY + 0.8}T64.8 ${MY + 0.8}T69.6 ${MY + 0.8}`),
  gritted: () => solid(tile(49, MY - 3.6, 22, 9, 3), CREAM, THIN) + pen(`M50 ${MY + 0.9}H70M54.4 ${MY - 3}V${MY + 4.8}M60 ${MY - 3}V${MY + 4.8}M65.6 ${MY - 3}V${MY + 4.8}`, 1),
  frown,
  pout: () =>
    solid(`M54.4 ${MY + 1.4}Q60 ${MY - 1.4} 65.6 ${MY + 1.4}Q66 ${MY + 6.4} 60 ${MY + 6.4}Q54 ${MY + 6.4} 54.4 ${MY + 1.4}Z`, ROSE, HAIR) + pen(`M52.6 ${MY + 2.8}Q60 ${MY - 3.6} 67.4 ${MY + 2.8}`),
  wailing: (m) =>
    m === "wait"
      ? frown()
      : bit(`M48.6 ${MY + 9.6}Q46.8 ${MY - 4.6} 60 ${MY - 4.6}Q73.2 ${MY - 4.6} 71.4 ${MY + 9.6}Q60 ${MY + 5.8} 48.6 ${MY + 9.6}Z`) +
        bit(`M52.4 ${MY + 7.6}Q55 ${MY + 2.6} 60 ${MY + 3.4}Q65 ${MY + 2.6} 67.6 ${MY + 7.6}Q60 ${MY + 5.4} 52.4 ${MY + 7.6}Z`, "#D9756F"),
  kiss: say(() => pucker() + blown(...KISS)),
  gum: (m) => (m === "out" ? sad() + bit(oval(64.5, MY + 4.4, 2.3), "#F2A0C4") : gum(m === "in" ? 7.4 : 4)),
};
const wide = () =>
  bit(`M49 ${MY - 6}Q60 ${MY - 4.6} 71 ${MY - 6}Q73 ${MY + 13} 60 ${MY + 13}Q47 ${MY + 13} 49 ${MY - 6}Z`) +
  bit(`M52.6 ${MY + 9.4}Q60 ${MY + 2.4} 67.4 ${MY + 9.4}Q65 ${MY + 13} 60 ${MY + 13}Q55 ${MY + 13} 52.6 ${MY + 9.4}Z`, "#D9756F");
/** What any mouth does while popcorn is flying (`Doing`, shared/toss.ts). */
export const DOING = {
  open: wide,
  laugh: wide,
  bite: () => pen(`M52 ${MY - 1.4}Q60 ${MY + 4.6} 68 ${MY - 1.4}`),
  chew: () => pen(`M54.5 ${MY + 1.6}Q60 ${MY - 3} 65.5 ${MY + 1.6}`),
  ouch: () => pen(`M52.5 ${MY + 2}L57 ${MY - 2}L61.5 ${MY + 2}L67 ${MY - 2}`),
  bare: () => bit(oval(60, MY + 1, 3.6, 4)),
};

/** A mustache, which is darker than a beard when it's black: there's no mouth on it to lose. */
const lip = (hair: IdOf<"hairColor">) => (hair === "black" ? DARK : HAIRS[hair]);
/** Where each bit of stubble is, around the mouth and along the jaw. */
const STUBBLE = [[38, 103], [42, 108], [37.5, 110], [46, 113], [40, 115.5], [44, 120], [50, 117.5], [49.5, 123.5], [55, 121], [60, 125], [60, 119.5], [65, 121], [70.5, 123.5], [70, 117.5], [76, 120], [74, 113], [80, 115.5], [78, 108], [82.5, 110], [82, 103], [54, 126], [66, 126], [55, 102.5], [59, 101.5], [65, 102.5]];
export const FACES: Record<IdOf<"face">, (flavor: Flavor, hair: IdOf<"hairColor">) => string> = {
  none: () => "",
  blush: blushing,
  freckles: () =>
    cheeks((s) =>
      [[17, 105], [20.5, 107.5], [16.5, 109.5]].map(([x, y]) => bit(oval(cheek(s, x), y, 1.1), "#8A4A30")).join(""),
    ),
  "beauty-mark": () => bit(oval(69.5, 107, 1.5)),
  whiskers: () => cheeks((s) => pen(`M${cheek(s, 14)} 106L${cheek(s, 25)} 103.5M${cheek(s, 14)} 109.5L${cheek(s, 25)} 110.5`, 1.6)),
  bandage: () =>
    turn("translate(39 107) rotate(-26)", solid(tile(-7.5, -3.4, 15, 6.8, 3.4), "#E9B98C", THIN) + bit(tile(-2.6, -2.6, 5.2, 5.2, 1), "#F7DDC0")),
  "game-face": () =>
    cheeks(
      (s) =>
        bit(`M${cheek(s, 15)} 103.5L${cheek(s, 25)} 102V105L${cheek(s, 15)} 106.5Z`, DARK) +
        bit(`M${cheek(s, 15)} 108.5L${cheek(s, 25)} 107V110L${cheek(s, 15)} 111.5Z`, DARK),
    ),
  stars: () => cheeks((s) => solid(starD(cheek(s, 20), 107, 4.8), GOLD, HAIR)),
  mustache: (_, hair) => solid("M60 102.5Q53.5 99.8 48 105.6Q54.5 107.5 60 104.8Q65.5 107.5 72 105.6Q66.5 99.8 60 102.5Z", lip(hair), THIN),
  "curled-mustache": (_, hair) =>
    solid(
      "M60 102.8Q54.5 99.8 50.5 103.6Q46.5 106.4 43.6 102.4Q43.8 108.4 50 107.8Q56.5 107.2 60 105Q63.5 107.2 70 107.8Q76.2 108.4 76.4 102.4Q73.5 106.4 69.5 103.6Q65.5 99.8 60 102.8Z",
      lip(hair),
      THIN,
    ),
  goatee: (f) => clump([[54.5, 118, 6], [65.5, 118, 6], [60, 123, 6.5]], f),
  beard: (f) => clump([[41, 106, 6], [79, 106, 6], [44, 115, 7], [76, 115, 7], [52, 121, 7.5], [68, 121, 7.5], [60, 124, 8]], f),
  "full-beard": (_, hair) => solid("M33 96Q36 99 39 100Q41 110 49 107Q54 101 60 103.5Q66 101 71 107Q79 110 81 100Q84 99 87 96Q89 118 76 126Q69 134 60 131Q51 134 44 126Q31 118 33 96Z", HAIRS[hair]),
  stubble: (_, hair) => STUBBLE.map(([x, y], i) => pen(`M${x} ${y}l${[-0.6, 0.5, 0][i % 3]} 1.8`, 1.8, lip(hair), 0.7)).join(""),
  ...outlast.FACES,
  ...paris.FACES,
};
/** Beards grow under the mouth. Anything else goes over the whole face. */
export const UNDER = new Set<IdOf<"face">>(["goatee", "beard", "full-beard", "stubble"]);

// ===== Hats =====

/** Fuzzy, on top of a beanie. */
const POMPOM = oval(0, -34, 7.5);
const deep = (t: string, k = 0.2) => mix(t, DARK, k),
  pale = (t: string) => (t === CREAM ? RED : CREAM);
const CAP = "M-26 1.5C-30 -19 -17 -28 -3 -28C12 -28 22 -21 24.5 -8.5Q41 -8 50 0Q53 4.5 47 5Q29 0 8 4Q-9 -1.5 -26 1.5Z";
/** One on each side of the popcorn, standing where it comes to there. `one` is the right one, drawn with the middle of what the popcorn hides at 0, 0. */
const pairOn = ({ at: [x], mood, wide: [l, r], on }: Worn, one: string) => {
  const mid = mood === "in" ? (l + r) / 2 : x, apart = Math.max(9, Math.min(23, (r - l) * 0.4));
  return [-1, 1].map((s) => turn(`translate(${num(mid + s * apart)} ${num(on.top(mid + s * apart) + 1)}) scale(${s} 1) rotate(16)`, one)).join("");
};

export const HATS: Record<IdOf<"hat">, Hat> = {
  none: { draw: () => "" },
  usher: {
    tint: true,
    draw: ({ tint: t }) =>
      solid("M-22 0L-24 -21Q0 -28 24 -21L22 0Q0 6 -22 0Z", t) +
      solid("M-23 -10L-22 -2.5Q0 3.5 22 -2.5L23 -10Q0 -4 -23 -10Z", GOLD, THIN) +
      solid(oval(0, -14.5, 3), GOLD, HAIR),
  },
  cap: {
    tint: true,
    draw: ({ tint: t, at: [, , lean] }) => {
      const line = inkOf(t);
      // The brim points down a slope, and anywhere else away from what they're holding.
      return turn(
        `scale(${lean > 0 ? 1 : -1} 1)`,
        bit(CAP, t) +
        bit("M8 4Q12 -7 24.5 -8.5Q41 -8 50 0Q53 4.5 47 5Q29 0 8 4Z", deep(t, 0.16)) +
        pen("M-3 -28Q-17 -17 -14 .5M-3 -28Q8 -21 11 -3", 1.4, deep(t, 0.3)) +
        pen("M8 4Q12 -7 24.5 -8.5", THIN, line) +
        pen(CAP, LINE, line) +
        solid(oval(-3, -28.5, 3), t, HAIR),
      );
    },
  },
  beanie: {
    tint: true,
    draw: ({ tint: t }) =>
      solid(POMPOM, pale(t)) +
      solid("M-26 -3Q-28 -32 0 -32Q28 -32 26 -3Z", t) +
      bit("M-13 -4Q-16 -20 -8 -30L-3 -31.5Q-10 -20 -7 -4Z M13 -4Q16 -20 8 -30L3 -31.5Q10 -20 7 -4Z", deep(t, 0.16)) +
      solid(tile(-29, -9, 58, 12, 5), pale(t)),
  },
  party: {
    tint: true,
    draw: ({ tint: t }) =>
      solid("M-19 1L1 -45L20 1Q0 7 -19 1Z", t) +
      solid("M-15.5 -7Q0 -1 17 -7L15 -12Q0 -6 -13.2 -12Z M-9.8 -20Q1 -15 11.5 -20L9.5 -25Q1 -20 -7.6 -25Z", pale(t), HAIR) +
      solid(starD(1, -46, 9), GOLD, THIN),
  },
  crown: {
    draw: () =>
      solid("M-25 1L-29 -25L-14 -12L0 -32L14 -12L29 -25L25 1Q0 7 -25 1Z", GOLD) +
      solid(oval(0, -7, 3.6), RED, HAIR) +
      solid(oval(-14, -5.5, 2.7), CYAN, HAIR) +
      solid(oval(14, -5.5, 2.7), CYAN, HAIR),
  },
  bow: {
    tint: true,
    draw: ({ tint: t }) =>
      solid("M0 -9Q-19 -27 -29 -19Q-32 -6 -27 4Q-16 7 0 -9Z", t) +
      solid("M0 -9Q19 -27 29 -19Q32 -6 27 4Q16 7 0 -9Z", t) +
      bit("M-5 -10L-22 -13L-21 -5Z M5 -10L22 -13L21 -5Z", deep(t)) +
      solid(tile(-6, -17, 12, 15, 5), deep(t, 0.1)),
  },
  flower: {
    tint: true,
    whole: true,
    draw: ({ tint: t, at: [x, y], mood: m, wide: [, right], on }) => {
      const to = Math.min(x + 20, right - 5);
      return turn(
        `translate(${num(to)} ${num(m === "in" ? on.top(to) + 9 : y - 2)})`,
        solid("M-4 5Q-18 16 -26 4Q-15 -4 -4 5Z", "#7FA648") +
          [36, 108, 180, 252, 324].map((a) => turn(`rotate(${a})`, solid("M0 0Q-10 -8 -5 -16Q0 -20 5 -16Q10 -8 0 0Z", t, THIN))).join("") +
          solid(oval(0, 0, 5), t === TINTS.yellow ? "#8A5439" : GOLD, THIN),
      );
    },
  },
  headphones: {
    tint: true,
    whole: true,
    draw: ({ tint: t, at: [x], mood: m, wide: [l], on }) => {
      // How much closer the cups are when there's no popcorn between them, only a narrow box.
      const near = m === "in" ? 0 : l - BOX[0];
      // A round band, resting on the popcorn wherever it's highest.
      const L = 18 + near, R = 102 - near, cy = 76;
      const top = m === "in" ? Math.min(...[-24, -12, 0, 12, 24].map((d) => on.top(x + d))) - 1 : 24;
      const bend = num(cy - (cy - top) * 0.72), shell = deep(t, 0.3);
      const band = `M${L} ${cy - 6}C${L - 6} ${bend} 31 ${num(top)} 60 ${num(top)}C89 ${num(top)} ${R + 6} ${bend} ${R} ${cy - 6}`;
      // Each cup, with its cushion against the box. `s` is -1 for the left one and 1 for the right.
      const cup = (cx: number, s: number) =>
        solid(tile(cx - s * 2 - 6, cy - 14, 12, 28, 6), "#3E2A3A", 2.6) +
        solid(oval(cx + s * 4.5, cy, 9.5, 14), t) +
        bit(oval(cx + s * 5.5, cy, 5, 8.5), shell) + bit(oval(cx + s * 4, cy - 5, 1.6, 2.6), pale(t));
      return (
        strap(band, 5, shell, 2.6) +
        strap(`M42 ${num(top + 2.6)}Q60 ${num(top - 3)} 78 ${num(top + 2.6)}`, 9, t, 2.6) +
        pen(`M48 ${num(top - 1.6)}Q60 ${num(top - 4)} 72 ${num(top - 1.6)}`, 1.6, mix(t, CREAM, 0.6)) +
        cup(L, -1) + cup(R, 1)
      );
    },
  },
  cowboy: {
    draw: () =>
      solid("M-22 -4L-19 -28Q-9 -36 0 -27Q9 -36 19 -28L22 -4Z", "#B8783F") +
      solid("M-22.5 -11Q0 -4 22.5 -11L22 -3Q0 2 -22 -3Z", "#6E452B", HAIR) +
      solid("M-44 -9Q-28 0 0 -1Q28 0 44 -9Q32 8 0 8Q-32 8 -44 -9Z", "#C78A50"),
  },
  "top-hat": {
    tint: true,
    draw: ({ tint: t }) =>
      solid("M-21 0L-23 -40Q0 -46 23 -40L21 0Z", "#43304F") +
      solid("M-22 -14Q0 -8 22 -14L21.5 -3Q0 2 -21.5 -3Z", t, HAIR) +
      solid("M-35 -4Q0 1 35 -4Q35 6 0 6.5Q-35 6 -35 -4Z", "#4E3A5A"),
  },
  wizard: {
    tint: true,
    draw: ({ tint: t }) =>
      solid("M-20 0Q-10 -28 -3 -42Q8 -54 25 -42Q14 -42 13 -34Q17 -16 21 0Z", t) +
      solid(starD(1, -18, 6), t === TINTS.yellow ? CREAM : GOLD, HAIR) +
      [[9, -31], [-8, -10], [12, -9]].map(([x, y]) => bit(oval(x, y, 1.7), t === TINTS.yellow ? CREAM : GOLD)).join("") +
      solid("M-37 -4Q0 1 37 -4Q34 7 0 7Q-34 7 -37 -4Z", deep(t, 0.12)),
  },
  "cat-ears": {
    tint: true,
    whole: true,
    behind: true,
    draw: (w) => pairOn(w, solid("M-13 12Q-12 -14 3 -27Q14 -11 14 12Z", w.tint) + bit("M-6 8Q-5 -9 3 -17Q9 -7 9 8Z", w.tint === TINTS.pink ? CREAM : ROSE)),
  },
  horns: {
    whole: true,
    behind: true,
    draw: (w) => pairOn(w, solid("M-10 12Q-10 -4 0 -9Q9 -15 6 -29Q19 -17 14 -2Q11 7 10 12Z", RED) + pen("M2 -3Q10 -4 14 -9M8 -11Q12 -12 13.5 -17", 1.3, "#9C2C2C")),
  },
  halo: {
    whole: true,
    // It clears everything it floats over, so it's higher above two buns than between them.
    draw: ({ at: [x, y, lean], on }) => turn(`translate(${x} ${num(Math.min(y - 23, ...[-24, -12, 0, 12, 24].map((d) => on.top(x + d) - 10)))}) rotate(${num(lean / 2)})`, ring(oval(0, 0, 25, 8.4) + oval(0, 0, 19.5, 4.6), GOLD)),
  },
  propeller: {
    draw: () =>
      solid("M-25 2Q-28 -25 0 -26Q28 -25 25 2Q0 -3 -25 2Z", GOLD) +
      solid("M-10 -.5Q-13 -17 0 -26Q13 -17 10 -.5Q0 -2.2 -10 -.5Z", RED, HAIR) +
      strap("M0 -27V-34", 2.4, DARK, HAIR) +
      `<g class="whirl">${solid("M0 -35Q-10 -43 -23 -38Q-20 -31 0 -35Q10 -43 23 -38Q20 -31 0 -35Z", "#5B7DFF", THIN)}</g>` +
      bit(oval(0, -35.5, 2), CREAM),
  },
  ...outlast.HATS,
  ...paris.HATS,
};

// ===== In their hand =====

/** A slice of pizza, held by its crust, with none, one and two bites out of it: the cheese, and what's on it. */
const SLICES: readonly (readonly [string, readonly (readonly [number, number, number])[]])[] = [
  ["M2 -42L19 -6Q1 1 -15 -6Z", [[2.2, -26, 3.2], [-4.5, -13, 3.5], [8.5, -14, 3.2]]],
  ["M-4.6 -28Q-2.4 -21 1.4 -23.4Q5.6 -20 8.6 -28L19 -6Q1 1 -15 -6Z", [[-4.5, -13, 3.5], [8.5, -14, 3.2]]],
  ["M-10.4 -16Q-8.4 -8.6 -3.6 -11.4Q1.2 -6.6 5.4 -11.6Q11 -8 14.4 -16L19 -6Q1 1 -15 -6Z", []],
];
/** All that's left after the third bite. */
export const CRUST = solid("M-17.5 -8Q1 4 21 -8Q24.5 -3 19.5 1.2Q1 12 -15.6 1.2Q-21 -3 -17.5 -8Z", "#C98A4C") + pen("M-11 0.6Q-7 2.6 -3 3.4M9.6 2.4Q12.6 1.4 14.6 .2", 1.8, "#E3AE72");

export const HANDS: Record<IdOf<"hand">, Held> = {
  none: { draw: () => "" },
  soda: {
    draw: () =>
      strap("M3 -24L8 -41L15 -43", 2.8, ROSE) +
      solid("M-10 -24H14L10.5 10H-6.5Z", CREAM) +
      bit("M-4 -23H1.5L1 9.5H-2.5Z M8 -23H12.5L9.3 9.5H6.3Z", RED) +
      solid(tile(-12.5, -28.5, 29, 6, 2.4), CREAM) +
      `<g class="foam" opacity="0">${solid("M-13 -24Q-20 -27 -16.5 -32.5Q-17 -39 -9.5 -38.5Q-6 -45 1 -42Q7 -46.5 12 -40.5Q19.5 -41 19 -34Q24 -29.5 18 -24.5Q18.5 -15 14.5 -15Q11.5 -15.5 11.8 -22.5Q8.5 -20.5 5 -23Q5.5 -9.5 .5 -9.5Q-3.5 -10 -3 -22Q-6 -20.5 -8.5 -23Q-8.5 -17.5 -11.5 -17.5Q-14 -18 -13 -24Z", "#FFDCE9", THIN)}${bit(oval(-6, -33, 2.6) + oval(5, -36, 3.2) + oval(12, -31, 2), ROSE)}</g>`,
  },
  popcorn: {
    draw: (f) =>
      solid(oval(2, -16.5, 13.4, 5.6), "#4A2233", THIN) +
      `<g class="handful">${clump([[-6, -20, 6.5], [10, -20, 6.5], [2, -26, 7], [2, -18, 7]], f)}</g>` +
      solid("M-12 -16a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0L11.5 10H-7.5Z", RED) +
      bit("M-6 -17H-1.5L-.5 9.5H-3.5Z M10 -17H5.5L4.5 9.5H7.5Z", CREAM),
  },
  pizza: {
    draw: () =>
      turn(
        "rotate(8)",
        `<g class="slice">` +
          SLICES.map(([cheese, on], i) => `<g class="left${i}" opacity="${i ? 0 : 1}">${solid(cheese, "#FFC94A")}${on.map(([x, y, r]) => bit(oval(x, y, r), RED)).join("")}</g>`).join("") +
          `${CRUST}</g>`,
      ),
  },
  ticket: {
    draw: () =>
      turn(
        "rotate(14)",
        solid("M-9 -36H13V-20A4 4 0 0 0 13 -12V5H-9V-12A4 4 0 0 0 -9 -20Z", GOLD) +
          pen("M-4 -16H8", 1.3, "#8F6417") +
          solid(starD(2, -26.5, 5.5), RED, HAIR),
      ),
  },
  remote: {
    draw: () =>
      turn(
        "rotate(12)",
        solid(tile(-7, -36, 17, 43, 5), "#54424F") +
          `<g class="led">${bit(oval(1.5, -28.5, 2.8), RED)}</g><g class="beam" opacity="0">${strap("M-4 -42Q1.5 -47 7 -42", 2.4, GOLD, 1.7)}${strap("M-8.5 -48Q1.5 -56.5 11.5 -48", 2.4, GOLD, 1.7)}</g>` +
          [-20, -13].map((y) => bit(oval(-2, y, 1.7), CREAM) + bit(oval(5, y, 1.7), CREAM)).join(""),
      ),
  },
  controller: {
    draw: () =>
      turn(
        "translate(-1 -9) rotate(-8)",
        solid("M-12 -15H14Q23 -14 23 1Q23 18 15 18Q10 18 8 11H-6Q-8 18 -13 18Q-21 18 -21 1Q-21 -14 -12 -15Z", CREAM) +
          pen("M-13 -4H-5M-9 -8V0", 2.8) +
          `<g class="jump">${bit(oval(9, -7, 2.9), RED)}</g>` +
          bit(oval(15, -1.5, 2.7), "#5B7DFF") +
          // Its two sticks.
          bit(oval(-3, 6, 2.6), "#8B7C88") + bit(oval(5, 6, 2.6), "#8B7C88"),
      ),
  },
  clapperboard: {
    draw: () =>
      turn(
        "translate(0 -6) rotate(6)",
        solid(tile(-14, -16, 34, 24, 2), "#43304F") +
          pen("M-9 -7H14M-9 -1H6", 1.4, CREAM) +
          `<g class="stick" transform="rotate(-14 -14 -18)">${solid("M-14 -26H20V-18H-14Z", CREAM) + bit("M-8 -26H-2L-6 -18H-12Z M4 -26H10L6 -18H0Z M16 -26H20V-22L18 -18H12Z", "#43304F")}</g>`,
      ),
  },
  // A whole hand with its fingers spread (the owner's choice, 27 December 2026). One finger up by itself looked rude, however it was drawn. It's called a hand
  // everywhere but in its id.
  "foam-finger": {
    worn: true,
    draw: () =>
      turn(
        "rotate(8)",
        solid("M-9.5 3L-10.6 -7L-18.6 -13.4A4.7 4.7 0 0 1 -12.8 -20.8L-9.6 -18.4L-12.2 -34.6A4.8 4.8 0 0 1 -2.7 -36.2L-1 -26.5L0.4 -40.4A4.9 4.9 0 0 1 10.1 -39.6L9 -25.8L13.4 -33.8A4.7 4.7 0 0 1 21.6 -29.4L14.4 -13.6L11.6 3Z", RED) +
          // The foot makes it as heavy on one side as on the other, so it sits in the middle of the palm.
          turn("translate(1.6 -11.4) scale(0.86)", bit("M-6 -5.4L-0.4 -9.6H2.9V5.4H6.6V9.6H-6.2V5.4H-2V-3.4L-4 -1.9Z", CREAM)),
      ),
  },
  balloon: {
    floats: true,
    draw: () =>
      `<g class="string">${pen("M0 0Q15 -30 12 -62", 1.5, "#775843")}</g>` +
      `<g class="skin">${solid("M12 -65L7.5 -58.5H16.5Z", mix(RED, DARK, 0.2), THIN) + solid(oval(12, -83, 16, 19), RED) + bit("M2 -87Q3 -94 9 -97Q7 -92 5.5 -86Z", "#F39A97")}</g>`,
  },
  wand: { draw: () => strap("M-4 11L9 -26", 3.6, CREAM) + solid(starD(11, -33, 13), GOLD) },
  sword: {
    draw: () =>
      turn(
        "rotate(10)",
        swish() +
          solid("M-5 -11V-43L0 -52L5 -43V-11Z", "#C9D3DC") +
          bit("M0 -51L5 -43V-11H0Z", "#A9B7C4") +
          solid(tile(-3.2, -9, 6.4, 20, 2), "#7A4A2C", THIN) +
          solid(tile(-13, -14, 26, 6, 2.4), GOLD),
      ),
  },
  ...outlast.HANDS,
  ...loveisblind.HANDS,
  ...magnolia.HANDS,
  ...paris.HANDS,
};

// ===== On their feet =====

const SHOES: Record<Exclude<IdOf<"shoes">, "none">, Shoe> = { ...EVERYDAY, ...outlast.SHOES, ...paris.SHOES };

// ===== The title of each show =====

export const TITLES: Record<ShowId, ShowTitle> = { outlast: outlast.TITLE, "love-is-blind": loveisblind.TITLE, "magnolia-motel": magnolia.TITLE, "emily-in-paris": paris.TITLE };

// ===== All of it =====

/** Someone's box, or anything else that says what color it is and what it's wearing. */
export interface Dressed { box: number; outfit: Outfit; /** What it's holding is in gray, because it hasn't been won. */ gray?: boolean; /** What's been passed to them, for their other hand. */ left?: ItemId; /** They've used it, which only the scroll can be. */ spent?: true; /** They're having a nap (hut.tsx). */ asleep?: true }

/** A hat that has come off, by itself with the middle of it at 0, 0. `lean` is how far it's turned when it's on, which the cap's brim goes by. */
export function hatAlone({ hat, tint }: Outfit, lean: number) {
  const { size } = sitsOf(hat);
  if (!size) return "";
  return turn(`translate(0 ${num(middleOf(size))})`, HATS[hat].draw({ tint: TINTS[tint], at: [0, 0, lean], tip: 0, mood: "in", wide: [0, 0], on: underOf([], [], "in", BOX), alone: true }));
}
/** Somebody's box in one mood, as layers from the back. The popcorn goes between them, because each piece of it can be pulled off. */
export function dress({ box, outfit, gray, left, spent }: Dressed, mood: Mood) {
  const skin = boxColor(box);
  const hat = HATS[outfit.hat], held = HANDS[outfit.hand], face = FACES[outfit.face](outfit.flavor, outfit.hairColor), under = UNDER.has(outfit.face);
  const { over, rim, lid } = BODIES[outfit.body], folds = over?.(skin) ?? "", tuck = tuckOf(outfit.body), sides: Sides = [BOX[0] + tuck, BOX[1] - tuck];
  const hair = hairOf(outfit), [x, y, lean] = seatOf(hair, mood), full = fullHeap(hair, mood, outfit.body), wide = mood === "in" ? sidesOf(full, y, x) : sides;
  const drawn = turn("translate(101 113)", held.draw(outfit.flavor, mood)), holding = gray ? grayOf(drawn) : drawn;
  const covered = !under && outfit.clothes !== "none";
  const cloth = CLOTHES[outfit.clothes], colors = outfit.dye === "own" || outfit.clothes === "none" ? cloth.own : shadesIn(dyeOn(outfit.dye, outfit.clothes, box), cloth.own);
  return {
    skin,
    back: cloth.back?.(...colors) ?? "",
    /** Their legs, and what's on them. Nobody has any with nothing on their feet. */
    feet: outfit.shoes === "none" ? "" : feet(SHOES[outfit.shoes], skin),
    front: front(skin, PRINTS[outfit.print](inkOn(outfit.ink, box), outfit.body) + folds + (covered ? face : "") + cloth.draw(...colors).replaceAll(CREAM, creamOn(box)), outfit.body) + (mood === "out" ? lid(skin) : (rim?.(skin) ?? "")),
    /** Under the mouth, and over it. */
    beard: under ? face : "",
    face: under || covered ? "" : face,
    /** The hat and where it goes, when it has come down that far with the popcorn, which is `heap` now, and tipped over by `tip` degrees. It rolls on what it's on. */
    hat: (down: number, heap: readonly Piece[], tip: number): { svg: string; at?: string } => {
      if (outfit.hat === "none") return { svg: "" };
      const worn = { tint: TINTS[outfit.tint], at: [x, y + down, lean] as [number, number, number], tip, mood, wide, on: underOf(heap, full, mood, sides) };
      return hat.whole ? { svg: hat.draw(worn) } : { svg: hat.draw(worn), at: `translate(${x} ${num(y + down)}) rotate(${lean})${tip ? ` rotate(${tip} 0 12)` : ""}` };
    },
    /** What opens over it: what goes behind the popcorn, and what goes in front. */
    shade: outfit.hand === "coconut" ? [outlast.STICK, outlast.UMBRELLA] : null,
    /** Whether the hat goes behind the popcorn. */
    ears: !!hat.behind,
    floating: held.floats ? holding : "",
    other: left ? turn("translate(23 113)", spent ? USED : PASSED[left]) + turn("translate(-78 0)", fist(skin)) : "",
    hand: outfit.hand === "none" ? "" : held.floats ? fist(skin) : held.worn ? fist(skin) + holding : holding + fist(skin),
  };
}
