import { CREAM, DARK, GOLD, HAIR, RED, ROSE, THIN, bit, heartD, mix, oval, pen, ring, solid, strap, tile, turn } from "./draw.ts";
import { part } from "./outlast.ts";
import { HANDS, HATS } from "./paris.ts";
import type { LOST } from "../../shared/furniture.ts";
import type { ThingId } from "../../shared/scenery.ts";

// What stands in the apartment for Emily in Paris (apartment.ts), each with its foot at 0, 0 and a `part` that moves when it's tapped (shared/stir.ts), around its own 0, 0.
// On a phone the front row covers everything below their popcorn, so what's here is tall and narrow, or goes under the painting.
//
// What stands on something is drawn right down to it, and what's in something is drawn before it. Nothing covers a part that says what a thing is (the owner's word, 28 December 2026).

const hidden = (name: string, svg: string) => `<g class="${name}" opacity="0">${svg}</g>`;
const BRASS = "#E3B23C", VELVET = "#2F9E86", BLUSH = "#F9C3D6", STALK = "#3F7D4E", LEAFY = "#5F9E57", MARBLE = "#F4EFE6", SUN = "#FFCB3D", SEA = "#1FB5A6", INK = "#3A2A3C", BUBBLY = "#FFE08A", GLASS = "#DDF1F4";
const legs = (x: number, y: number, c = BRASS) => [1, -1].map((s) => strap(`M${s * x} ${y}Q${s * (x + 9)} ${y * 0.5} ${s * (x + 1)} -2`, 6, c, THIN)).join("");
/** Cloth gathered in a ruffle: from `w0` wide at the top to `w1` at its hem, which has `n` scallops. */
const ruffle = (y0: number, w0: number, y1: number, w1: number, n: number, c: string) => {
  const step = (w1 * 2) / n, hem = Array.from({ length: n }, () => `q${step / 2} ${step * 0.62} ${step} 0`).join("");
  return solid(`M${-w0} ${y0}Q${-w1 * 0.96} ${(y0 + y1) / 2 - 4} ${-w1} ${y1}${hem}Q${w1 * 0.96} ${(y0 + y1) / 2 - 4} ${w0} ${y0}Z`, c, THIN) +
    pen(Array.from({ length: n - 1 }, (_, i) => { const u = (i + 1) / n - 0.5; return `M${(u * 2 * w1).toFixed(1)} ${y1}L${(u * 2 * (w0 + (w1 - w0) * 0.45)).toFixed(1)} ${(y0 + (y1 - y0) * 0.5).toFixed(1)}`; }).join(""), 1.6, mix(c, DARK, 0.24));
};

// ===== A velvet sofa =====

const BACK = "M-104 -36C-116 -84 -92 -98 -62 -86Q-34 -104 0 -104Q34 -104 62 -86C92 -98 116 -84 104 -36Z";
const heel = solid("M-21 9Q-23 2 -13 0Q-3 -3 4 -13Q9 -20 17 -18Q21 -11 18 -4L19 10H15L13 -2Q7 0 2 6Q-1 10 -8 10H-19Q-21 10 -21 9Z", "#E0407E", THIN) + bit("M-11 .6Q-2 -3 5 -13Q9 -18 15 -17Q14 -9 6 -4Q-2 1 -11 .6Z", "#8E2352") + bit(heartD(-13, 2, 3.4), CREAM);
/** The two cushions, each around its middle. They fly off over everybody (shared/furniture.ts). */
export const CUSHIONS = [
  solid(tile(-16, -15, 32, 30, 8), BLUSH, THIN) + pen("M-9 -13.6V13.6M-3 -13.6V13.6M3 -13.6V13.6M9 -13.6V13.6", 2.4, "#E2607F"),
  solid(tile(-17, -15, 34, 30, 8), SUN, THIN) + bit([[-9, -7], [2, -9], [10, -1], [-2, 2], [-10, 6], [7, 8]].map(([x, y]) => oval(x, y, 2.7, 2.1)).join(""), "#7A5520"),
] as const;
const lens = (x: number) => solid(oval(x, 1, 9.6, 8.6), "#3A2A3C", THIN) + pen(`M${x - 5} -.6Q${x - 4.4} -4 ${x - 1} -4.6`, 2, "#A89AB0");
/** What people have lost in it, each around its middle. */
export const LOST_ART: Record<(typeof LOST)[number], string> = {
  heel,
  lipstick: solid("M-5 -6V-15Q-1 -21 5 -17V-6Z", RED, THIN) + solid(tile(-6.4, -7, 12.8, 9, 1.5), GOLD, HAIR) + solid(tile(-8, 1, 16, 17, 2.5), INK, THIN) + pen("M-4 5V14", 2, "#8B7690"),
  phone: solid(tile(-11, -19, 22, 38, 5), "#E2607F", THIN) + bit(tile(-8, -15.4, 16, 28, 2), "#CFEFF5") + bit(heartD(0, -2, 6), RED) + bit(oval(0, 15.6, 1.6), CREAM),
  beret: turn("translate(0 10) scale(.6)", HATS.beret.draw({ tint: RED } as Parameters<typeof HATS.beret.draw>[0])),
  macaron: solid("M-15 -2Q-15 -12 0 -12Q15 -12 15 -2Z", "#BFE3A8", THIN) + solid("M-15 4H15Q15 13 0 13Q-15 13 -15 4Z", "#BFE3A8", THIN) + solid(tile(-14, -3, 28, 7.6, 3.6), CREAM, HAIR) + pen("M-9 -6.4Q-7 -9 -2 -9.4", 2, "#E9F7DC"),
  sunglasses: pen("M-3 -1Q0 -4 3 -1", 3, INK) + lens(-11.4) + lens(11.4),
  // A little one, on a ring for keys.
  tower: ring(oval(0, -20, 5) + oval(0, -20, 2.6), GOLD, HAIR) + solid("M-1.6 -15H1.6L3.6 0L6.4 10L12 19H4.4Q0 11 -4.4 19H-12L-6.4 10L-3.6 0Z", "#B98A5A", THIN) + solid(tile(-6, -1.4, 12, 3.6, 1), "#B98A5A", 1.4) + solid(tile(-9, 8.4, 18, 3.8, 1), "#B98A5A", 1.4),
  croissant: turn("translate(0 13) scale(.72)", HANDS.croissant.draw()),
};
/** One of the springs that comes up through the seat, with its foot at 0, 0. */
const coil = pen("M-7 0Q0 -5 7 -3Q0 -9 -7 -8Q0 -13 7 -12Q0 -18 -7 -17Q0 -22 7 -21Q0 -27 -7 -26Q0 -31 7 -30", 5.4, "#6B7A88") + pen("M-7 0Q0 -5 7 -3Q0 -9 -7 -8Q0 -13 7 -12Q0 -18 -7 -17Q0 -22 7 -21Q0 -27 -7 -26Q0 -31 7 -30", 2.6, "#E3EBF1");
/** The seat goes down and up in two pieces, its top and its front, so what's inside can come out between them. */
const seat = (svg: string) => turn("translate(0 -34)", part("bounces", svg));
const sofa = turn("scale(.9)",
  legs(92, -26) + legs(34, -24) + solid(BACK, BRASS) + turn("translate(0 -4.6) scale(.92 .88)", solid(BACK, VELVET, THIN)) +
  solid("M-20 -101Q-12 -114 0 -114Q12 -114 20 -101Q0 -96 -20 -101Z", BRASS, THIN) + bit(heartD(0, -105, 4.6), ROSE) +
  pen("M-62 -78L-31 -66L0 -82L31 -66L62 -78M-62 -78L-84 -66M62 -78L84 -66", 1.8, mix(VELVET, DARK, 0.3)) + bit([[-31, -66], [0, -82], [31, -66]].map(([x, y]) => oval(x, y, 3)).join(""), mix(VELVET, DARK, 0.42)) +
  seat(solid(tile(-90, -24, 180, 20, 7), mix(VELVET, "#ffffff", 0.32), THIN)) +
  [-46, 2, 48].map((x, i) => turn(`translate(${x} -46) rotate(${(i - 1) * 9})`, hidden("coils", coil))).join("") +
  solid("M-106 -36H106L102 -20Q84 -14 68 -21Q34 -12 0 -20Q-34 -12 -68 -21Q-84 -14 -102 -20Z", BRASS, THIN) +
  seat(solid(tile(-90, -12, 180, 15, 6), mix(VELVET, "#ffffff", 0.14), THIN)) +
  [1, -1].map((s) => turn(`scale(${s} 1)`, solid("M88 -30Q84 -62 100 -66Q118 -68 116 -50Q114 -36 108 -26H90Z", VELVET, THIN) + solid(oval(103, -57, 7.6), BRASS, HAIR))).join("") +
  turn("translate(-58 -66)", part("tosses", turn("rotate(-12)", CUSHIONS[0]))) +
  turn("translate(60 -65.6)", part("flops", turn("rotate(10)", CUSHIONS[1]))));

// ===== A rack of clothes =====

const RAIL = -214;
const hook = pen("M0 8V-3.6Q-.4 -5.8 -3.2 -5.4", 2.2, INK) + pen("M-15 15L0 7L15 15", 2.6, "#A9713F");
const hung = (i: number, x: number, svg: string) => turn(`translate(${x} ${RAIL})`, part(`swings${i}`, hook + svg));
const coat = solid("M-17 14Q0 8 17 14Q22 18 23 30L27 128Q0 134 -27 128L-23 30Q-22 18 -17 14Z", SUN, THIN) + solid("M-8 11L0 40L8 11L15 20L5 54H-5L-15 20Z", mix(SUN, "#ffffff", 0.35), HAIR) + solid(tile(-24.6, 65, 49.2, 6.4, 1), "#E58E2C", HAIR) + solid(tile(-5, 63, 10, 10, 2), GOLD, HAIR) + pen("M0 74V128", 1.8, mix(SUN, DARK, 0.3)) + bit([86, 100, 114].map((y) => oval(-5, y, 2.4)).join(""), "#8A5A18") + pen("M-20 86H-12M20 86H11", 2, mix(SUN, DARK, 0.3));
const tulle = solid("M-11 16Q-6 24 0 20Q6 24 11 16L10 50H-10Z", "#E0407E", THIN) + pen("M-10 16L-6 9M10 16L6 9", 2, "#E0407E") + ruffle(88, 25, 122, 31, 6, ROSE) + ruffle(66, 17, 98, 28, 5, BLUSH) + ruffle(48, 10, 74, 22, 4, ROSE) + solid(tile(-11, 45, 22, 7, 3), "#E0407E", HAIR);
const checks = [0, 1, 2, 3, 4, 5].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ((r + c) % 2 ? "" : tile(-17.5 + c * 7, 24 + r * 7, 7, 7, 0.5)))).join("");
const jacket = ruffle(62, 15, 100, 19, 5, INK) + solid("M-15 14Q0 8 15 14Q21 17 21 26L20 68H-20L-21 26Q-21 17 -15 14Z", CREAM, THIN) + bit(checks, INK) + bit(tile(-18.8, 63.4, 37.6, 3.6, 0.5), INK) + pen("M0 16V65", 3.4, INK) + bit([28, 40, 52].map((y) => oval(-5, y, 2.4) + oval(5, y, 2.4)).join(""), GOLD);
const dots = solid("M-12 15Q0 22 12 15L13 48H-13Z", RED, THIN) + ruffle(46, 12, 104, 28, 5, RED) + bit([[-6, 25], [5, 30], [-4, 37], [-9, 63], [6, 61], [-14, 80], [0, 78], [14, 82], [-7, 96], [9, 98], [20, 99], [-20, 97]].map(([x, y]) => oval(x, y, 2.6)).join(""), CREAM) + solid("M0 47L-12 41V53ZM0 47L12 41V53Z", CREAM, HAIR) + solid(oval(0, 47, 3), CREAM, HAIR);
const box = (x: number, y: number, w: number, h: number, c: string, band: string) => solid(tile(x - w / 2, y - h, w, h, 3), c, THIN) + bit(tile(x - 4, y - h + 1.6, 8, h - 2.8, 0), band) + solid(tile(x - w / 2 - 3, y - h - 7, w + 6, 10, 3), mix(c, "#ffffff", 0.3), THIN) + bit(tile(x - 4, y - h - 5.8, 8, 7.6, 0), band);
const rack =
  solid(oval(-64, -5, 6) + oval(64, -5, 6), INK, HAIR) + strap(`M-66 -14V${RAIL + 2}M66 -14V${RAIL + 2}`, 6, BRASS, THIN) + strap("M-72 -14H72", 8, BRASS, THIN) +
  box(-32, -18, 46, 26, BLUSH, "#E2607F") + box(-32, -51, 34, 18, SEA, CREAM) + box(29, -18, 52, 22, "#8E6BC0", SUN) +
  strap(`M-78 ${RAIL}H78`, 6, BRASS, THIN) + solid(oval(-80, RAIL, 6) + oval(80, RAIL, 6), GOLD, HAIR) + hung(0, -50, coat) + hung(1, -17, tulle) + hung(2, 17, jacket) + hung(3, 50, dots) +
  // On the lid of the box.
  turn("translate(32 -52.6)", part("hops", turn("rotate(11) scale(.62)", HATS.beret.draw({ tint: RED } as Parameters<typeof HATS.beret.draw>[0]))));

// ===== A gown on a dress form =====

const gown = (c: string, sash: string) =>
  ruffle(-74, 42, -22, 58, 8, mix(c, DARK, 0.12)) + ruffle(-106, 30, -56, 52, 7, c) + ruffle(-138, 14, -88, 43, 6, mix(c, "#ffffff", 0.22)) +
  solid("M-21 -186Q-12 -198 0 -187Q12 -198 21 -186Q20 -160 14 -136H-14Q-20 -160 -21 -186Z", c, THIN) + pen("M-9 -186Q-10 -160 -6 -144M9 -186Q10 -160 6 -144", 1.8, mix(c, DARK, 0.28)) +
  strap("M5 -137Q-3 -120 -8 -106M9 -137Q15 -122 17 -104", 4.4, sash, HAIR) + solid(tile(-15.4, -143, 30.8, 8, 3), sash, HAIR) + solid("M7 -139L27 -150Q31 -139 27 -128ZM7 -139L-13 -150Q-17 -139 -13 -128Z", sash, THIN) + solid(oval(7, -139, 4.8), sash, HAIR);
const LINEN = "#EBD9BC";
const mannequin =
  strap("M0 -124V-12", 6, "#9A6238", THIN) + strap("M-26 0Q-14 -10 0 -10Q14 -10 26 0", 6, "#9A6238", THIN) +
  // All of it's there under the gown, for when that's side on.
  solid("M-13 -118Q-15 -128 -10 -140Q-17 -160 -20 -184C-34 -198 -22 -206 -9 -208L-8 -222H8L9 -208C22 -206 34 -198 20 -184Q17 -160 10 -140Q15 -128 13 -118Q0 -113 -13 -118Z", LINEN, THIN) + pen("M0 -219V-190", 1.6, mix(LINEN, DARK, 0.3)) + solid(oval(0, -223, 9.4, 3.8), "#9A6238", HAIR) + solid(oval(0, -231, 5.4), GOLD, HAIR) +
  part("twirls", part("red", gown("#E23D4E", SUN)) + hidden("blue", gown("#5B7DFF", BLUSH))) + solid([[-9.6, -205], [-6.4, -201.6], [-2.2, -199.8], [2.2, -199.8], [6.4, -201.6], [9.6, -205]].map(([x, y]) => oval(x, y, 2.3)).join(""), CREAM, 1.2);

// ===== A cart with a tower of champagne =====

const coupe = (full: boolean) => pen("M0 -11V-2", 2.4, "#8FB4BE") + solid(oval(0, -1.4, 6.4, 1.9), GLASS, 1.4) + solid("M-11 -21H11Q10 -10.6 0 -10.6Q-10 -10.6 -11 -21Z", GLASS, 1.6) + (full ? bit("M-9.8 -17.6H9.8Q8 -11.6 0 -11.6Q-8 -11.6 -9.8 -17.6Z", BUBBLY) : "");
/** A glass that's flying to somebody, around its middle: full, and once it's empty. */
export const COUPES = [true, false].map((full) => turn("translate(0 11)", coupe(full)));
/** Where each of them stands in the tower, from the top one down (`GLASSES`, shared/furniture.ts). */
const TOWER = [[0, -42], [-11, -21], [11, -21], [-22, 0], [0, 0], [22, 0]] as const;
/** What runs over the sides of the ones on top. */
const spilt = solid("M-9.6 -59.4H9.6Q13.4 -58.6 13.2 -53Q13 -49 10.8 -49Q8.8 -49 8.6 -52.6Q8 -55 5.4 -54.4Q3.4 -53.6 3.6 -46Q3.4 -41.6 .8 -41.6Q-1.8 -41.6 -1.8 -46.4Q-1.6 -54 -4.4 -54.6Q-7.4 -55 -8 -51Q-8.4 -46 -10.8 -46Q-13 -46 -13.2 -51Q-13.6 -58.4 -9.6 -59.4Z", BUBBLY, 1.5) +
  [-11, 11].map((x, i) => turn(`translate(${x} -21)${i ? " scale(-1 1)" : ""}`, solid("M-10 -17.4H9.6Q7 -14.6 4.6 -14.8Q2.6 -14.4 2.6 -8.4Q2.4 -4.6 .2 -4.6Q-2 -4.6 -2.2 -9Q-2.4 -14.6 -5.6 -14.4Q-7.6 -13.8 -8 -7Q-8.4 -1.4 -11 -1.4Q-13.4 -1.4 -13.6 -8Q-13.8 -16.6 -10 -17.4Z", BUBBLY, 1.5))).join("") +
  pen("M-7.6 -57.4H4M-17 -36.4H-9M9 -36.4H17", 1.8, "#FFF6D6");
const wheel = (x: number) => ring(oval(x, -15, 15) + oval(x, -15, 11), BRASS, HAIR) + pen(`M${x} -28V-2M${x - 12} -15H${x + 12}M${x - 9} -24L${x + 9} -6M${x + 9} -24L${x - 9} -6`, 1.8, mix(BRASS, DARK, 0.25)) + solid(oval(x, -15, 3.4), GOLD, 1.2);
const macaron = (x: number, y: number, c: string) => solid(tile(x - 7, y - 11, 14, 5, 2.5) + tile(x - 7, y - 5, 14, 5, 2.5), c, 1.3) + bit(tile(x - 6.4, y - 6.4, 12.8, 2, 1), CREAM);
/** A bottle standing on the bottom shelf. */
const flask = (x: number, tall: number, c: string) =>
  solid(`M${x - 6.4} -36V${-36 - tall}Q${x - 6.4} ${-42 - tall} ${x - 2.8} ${-44 - tall}V${-55 - tall}H${x + 2.8}V${-44 - tall}Q${x + 6.4} ${-42 - tall} ${x + 6.4} ${-36 - tall}V-36Z`, c, 1.6) + bit(tile(x - 2, -54.2 - tall, 4, 4.6, 0.5), GOLD) + bit(tile(x - 5.6, -36 - tall + 3, 11.2, 10, 0.5), CREAM);
const ice = (x: number, y: number) => solid(tile(x, y, 9, 9, 2), "#F2FAFD", 1.4);
const cart =
  strap("M-56 -33V-96M56 -33V-96", 5, BRASS, THIN) + wheel(-46) + wheel(46) + solid(tile(-62, -36, 124, 9, 4), BRASS, THIN) +
  solid(tile(-46, -40, 50, 4, 2), CREAM, 1.4) + macaron(-36, -41, BLUSH) + macaron(-21, -41, "#BFE3A8") + macaron(-6, -41, "#C9B2EA") + macaron(-28, -53, SUN) + macaron(-13, -53, "#F2A07B") +
  flask(25, 24, "#2F6B4A") + flask(42, 19, "#8E3B52") +
  strap("M-56 -96Q-70 -100 -70 -112", 5, BRASS, THIN) + solid(tile(-62, -100, 124, 9, 4), BRASS, THIN) +
  // The bottle stands in the bucket, with ice around it.
  ice(-50, -136) + ice(-29, -134) + turn("translate(-40 -119)", part("rocks", HANDS.champagne.draw())) + ice(-55, -132) + ice(-31, -131) + solid("M-57 -125H-19L-23 -101H-53Z", "#C9D6E2", THIN) + bit("M-54.8 -119.4H-21.2L-21.7 -116.4H-54.3Z", "#8FA3B8") +
  turn("translate(-28.6 -172)", hidden("pops", solid("M-4 -8H4L3.4 5H-3.4Z", "#D9A56B", 1.6) + pen("M-10 -12L-14 -18M0 -14V-22M10 -12L14 -18", 2.4, CREAM))) +
  turn("translate(24 -100)", part("totters", TOWER.map(([x, y], i) => turn(`translate(${x} ${y})`, part(`glass${i}`, coupe(true)))).reverse().join("") + hidden("spills", spilt)));

// ===== A dressing table =====

/** All the way around but at the bottom, where things stand in front of it. */
const BULBS = Array.from({ length: 9 }, (_, i) => { const a = ((i * 27 + 162) * Math.PI) / 180; return [+(45 * Math.cos(a)).toFixed(1), +(-156 + 49 * Math.sin(a)).toFixed(1)] as const; });
const vanity =
  legs(54, -66, MARBLE) + solid(tile(-60, -84, 120, 24, 5), BLUSH, THIN) + solid(tile(-54, -79, 34, 14, 3) + tile(-17, -79, 34, 14, 3) + tile(20, -79, 34, 14, 3), mix(BLUSH, "#ffffff", 0.4), HAIR) + bit(oval(-37, -72, 2.8) + oval(0, -72, 2.8) + oval(37, -72, 2.8), BRASS) +
  solid("M-6 -112H6L8 -96H-8Z", BRASS, THIN) + solid(tile(-17, -98, 34, 6, 2), BRASS, THIN) + solid(oval(0, -156, 45, 49), "#E2607F") + solid(oval(0, -156, 35, 39), "#CFE8EE", THIN) + bit("M-22 -140L6 -186L18 -182L-12 -130Z", "#FFFFFF", 0.6) +
  BULBS.map(([x, y], i) => solid(oval(x, y, 5.4), "#FFF1C4", 1.5) + turn(`translate(${x} ${y})`, hidden(`glow${i % 3}`, bit(oval(0, 0, 11), "#FFE071", 0.55) + bit(oval(0, 0, 4.4), "#FFFFFF")))).join("") +
  solid(tile(-67, -93, 134, 10, 4), MARBLE, THIN) +
  turn("translate(-47 -93.4) scale(.5)", part("puffs", HANDS.perfume.draw())) + solid("M34.4 -104V-116Q38 -121 40.6 -118V-104Z", RED, 1.4) + solid(tile(33, -106, 9, 13, 1), GOLD, 1.5) +
  pen("M52 -100L49 -124M55 -100V-128M58 -100L62 -123", 2.4, "#A9713F") + solid(oval(48.6, -126, 2.8, 3.8) + oval(55, -130, 3.2, 4.4) + oval(62.4, -125, 2.8, 3.8), ROSE, 1.3) + solid(tile(48, -108, 14, 15, 2), SEA, 1.5) +
  strap("M-18 -18L-22 0M18 -18L22 0", 5, BRASS, THIN) + solid(tile(-26, -42, 52, 23, 9), VELVET, THIN) + solid(tile(-25, -23, 50, 6, 2), SUN, HAIR) + bit(oval(-10, -33, 2.4) + oval(10, -33, 2.4), mix(VELVET, DARK, 0.4));

// ===== A ring light, with a phone in it =====

const selfie = bit(tile(-10, -20, 20, 38, 2), "#A9DDE8") + bit(oval(-5, -5, 4.6) + oval(5, -5, 4.6) + oval(0, -8, 5.6), "#FFF3CF") + bit("M-9 -4H9L7 14H-7Z", RED) + bit("M-4 -4H-1L-1 14H-3.4ZM4 -4H1L1 14H3.4Z", CREAM) + bit(oval(-3.4, 3, 1.2) + oval(3.4, 3, 1.2)) + pen("M-2.4 6.4Q0 8.8 2.4 6.4", 1.3);
const ringLight =
  // Its light is behind all of it, and what holds the phone goes into the ring.
  turn("translate(0 -184)", bit(oval(0, 0, 62), "#FFF3CF", 0.32)) +
  strap("M0 -44L-30 0M0 -44L30 0M0 -44V-4", 5, INK, THIN) + strap("M0 -44V-138", 6, "#6A5870", THIN) + solid(tile(-7, -58, 14, 16, 3), "#E2607F", HAIR) + solid(tile(-6, -104, 12, 10, 2), BRASS, HAIR) +
  turn("translate(0 -184)", strap("M0 34V22", 5, INK, HAIR) + ring(oval(0, 0, 47) + oval(0, 0, 31), "#FFF6DC", THIN) + part("flares", ring(oval(0, 0, 43) + oval(0, 0, 35), "#FFFFFF", 0.1) + bit(Array.from({ length: 12 }, (_, i) => oval(39 * Math.cos((i * Math.PI) / 6), 39 * Math.sin((i * Math.PI) / 6), 1.8)).join(""), "#FFD98A")) +
    solid(tile(-14, -25, 28, 50, 5), "#E2607F", THIN) + selfie + hidden("snaps", bit(tile(-10, -20, 20, 38, 2), "#FFFFFF")) + turn("translate(0 -51)", hidden("likes", solid(tile(-17, -30, 34, 24, 7) + "M-4 -7L0 0L4 -7Z", RED, THIN) + bit(heartD(0, -18, 7), CREAM))));

// ===== Flowers on a marble stand =====

/** Each has a line of its own, all around it, so what's in front of what is plain. */
const peony = (x: number, y: number, r: number, c: string) => {
  const k = r / 20, petals = [0, 60, 120, 180, 240, 300].map((a) => oval(11 * Math.cos((a * Math.PI) / 180), 10 * Math.sin((a * Math.PI) / 180), 10)).join("") + oval(0, 0, 12);
  return turn(`translate(${x} ${y}) scale(${k.toFixed(2)})`, solid(petals, c, +(4 / k).toFixed(1)) + bit(petals, c) + pen([0, 60, 120, 180, 240, 300].map((a) => { const b = ((a + 30) * Math.PI) / 180; return `M${(17 * Math.cos(b)).toFixed(1)} ${(16 * Math.sin(b)).toFixed(1)}L${(12 * Math.cos(b)).toFixed(1)} ${(11 * Math.sin(b)).toFixed(1)}`; }).join(""), 2, mix(c, DARK, 0.3)) + bit(oval(0, 0, 9.6), mix(c, "#ffffff", 0.3)) + pen("M-5 1Q-4 -6 2 -5Q7 -3 4 2Q0 6 -3 2Q-2 -1 1 0", 2, mix(c, DARK, 0.34)));
};
const sprig = (x: number, y: number, a: number, k: number) => turn(`translate(${x} ${y}) rotate(${a}) scale(${k})`, pen("M0 0V-46", 3, STALK) + [-10, -22, -34].map((h) => solid(`M0 ${h}Q-14 ${h - 2} -15 ${h - 14}Q-3 ${h - 13} 0 ${h}ZM0 ${h}Q14 ${h - 2} 15 ${h - 14}Q3 ${h - 13} 0 ${h}Z`, LEAFY, 1.5)).join("") + solid("M0 -40Q-7 -50 0 -60Q7 -50 0 -40Z", LEAFY, 1.5));
/** From the back one to the front ones, which hang over the rim of the vase. */
const BUNCH = [[0, -66, 18, ROSE], [-20, -48, 18, BLUSH], [22, -48, 18, "#E23D4E"], [-44, -46, 12, SUN], [45, -45, 12, BLUSH], [-1, -31, 18, CREAM], [-34, -24, 17, "#E8537F"], [34, -23, 17, SUN], [-15, -12, 14, "#E23D4E"], [15, -13, 14, ROSE]] as const;
const bouquet =
  solid(tile(-18, -88, 36, 82, 0), MARBLE, THIN) + pen("M-9 -80V-15M0 -80V-15M9 -80V-15", 2.2, "#C9BFB4") + solid(tile(-25, -10, 50, 10, 2), MARBLE, THIN) + solid(tile(-25, -94, 50, 10, 2), MARBLE, THIN) +
  solid("M-15 -132H15L12 -124Q26 -116 18 -103Q14 -97 9 -94H-9Q-14 -97 -18 -103Q-26 -116 -12 -124Z", "#5B8FD0", THIN) + pen("M-18 -110Q0 -102 18 -110", 3, CREAM) + bit(heartD(0, -115, 4), CREAM) + solid(tile(-17, -135, 34, 6, 3), GOLD, HAIR) +
  // It's behind a flower until it lets go.
  turn("translate(16 -145)", part("floats", solid("M0 -8C8 -5 8 5 0 9C-6 4 -6 -4 0 -8Z", ROSE, HAIR))) +
  turn("translate(0 -132)", part("rustles", sprig(-22, -28, -46, 0.95) + sprig(24, -28, 46, 0.95) + sprig(-10, -50, -18, 0.95) + sprig(12, -50, 20, 0.95) + sprig(-20, -14, -80, 0.8) + sprig(20, -14, 80, 0.8) + bit(oval(0, -38, 30, 26), mix(LEAFY, DARK, 0.4)) + BUNCH.map(([x, y, r, c]) => peony(x, y, r, c)).join("")));

export const FURNITURE: Record<Extract<ThingId, "sofa" | "clothes-rack" | "dress-form" | "champagne-cart" | "dressing-table" | "ring-light" | "bouquet">, { svg: string; view: string }> = {
  sofa: { svg: sofa, view: "-112 -112 224 120" },
  "clothes-rack": { svg: rack, view: "-92 -226 184 236" },
  "dress-form": { svg: mannequin, view: "-66 -244 132 254" },
  "champagne-cart": { svg: cart, view: "-80 -188 160 198" },
  "dressing-table": { svg: vanity, view: "-74 -218 148 228" },
  "ring-light": { svg: ringLight, view: "-66 -250 132 260" },
  bouquet: { svg: bouquet, view: "-74 -250 148 260" },
};
