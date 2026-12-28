import { CREAM, DARK, GOLD, HAIR, RED, ROSE, THIN, bit, heartD, mix, oval, pen, ring, solid, strap, tile, turn } from "./draw.ts";
import { part } from "./outlast.ts";
import { HANDS, HATS } from "./paris.ts";
import type { ThingId } from "../../shared/scenery.ts";

// What stands in the apartment for Emily in Paris (apartment.ts), each with its foot at 0, 0 and a `part` that moves when it's tapped (shared/stir.ts), around its own 0, 0.
// On a phone the front row covers everything below their popcorn, so what's here is tall and narrow enough to stand between a window and the painting, or goes under the painting.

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
const sofa =
  legs(92, -26) + legs(34, -24) + solid(BACK, BRASS) + turn("translate(0 -4.6) scale(.92 .88)", solid(BACK, VELVET, THIN)) +
  solid("M-20 -101Q-12 -114 0 -114Q12 -114 20 -101Q0 -96 -20 -101Z", BRASS, THIN) + bit(heartD(0, -105, 4.6), ROSE) +
  pen("M-62 -72L-31 -56L0 -74L31 -56L62 -72M-62 -72L-84 -58M62 -72L84 -58", 1.8, mix(VELVET, DARK, 0.3)) + bit([[-62, -72], [-31, -57], [0, -74], [31, -57], [62, -72]].map(([x, y]) => oval(x, y, 3)).join(""), mix(VELVET, DARK, 0.42)) +
  turn("translate(24 -50)", hidden("lost", heel)) +
  solid("M-106 -36H106L102 -20Q84 -14 68 -21Q34 -12 0 -20Q-34 -12 -68 -21Q-84 -14 -102 -20Z", BRASS, THIN) +
  turn("translate(0 -34)", part("bounces", solid(tile(-90, -20, 180, 23, 10), mix(VELVET, "#ffffff", 0.14)) + pen("M-76 -13H-30", 2.2, mix(VELVET, "#ffffff", 0.45)))) +
  [1, -1].map((s) => turn(`scale(${s} 1)`, solid("M88 -30Q84 -62 100 -66Q118 -68 116 -50Q114 -36 108 -26H90Z", VELVET, THIN) + solid(oval(103, -57, 7.6), BRASS, HAIR))).join("") +
  turn("translate(-58 -66)", part("tosses", turn("rotate(-12)", solid(tile(-20, -20, 40, 39, 9), BLUSH, THIN) + pen("M-12 -18V17M-4 -19V18M4 -19V18M12 -18V17", 2.6, "#E2607F")))) +
  turn("translate(60 -63) rotate(10)", solid(tile(-20, -17, 40, 35, 9), SUN, THIN) + bit([[-10, -7], [3, -9], [12, 0], [-3, 4], [-12, 8], [9, 10]].map(([x, y]) => oval(x, y, 3, 2.3)).join(""), "#7A5520"));

// ===== A rack of clothes =====

const RAIL = -214;
const hook = pen("M0 0V7M0 0q-4 -1 -3 -5", 2.2, INK) + pen("M-15 15L0 7L15 15", 2.6, "#A9713F");
const hung = (i: number, x: number, svg: string) => turn(`translate(${x} ${RAIL})`, part(`swings${i}`, hook + svg));
const coat = solid("M-17 14Q0 8 17 14Q22 18 23 30L27 128Q0 134 -27 128L-23 30Q-22 18 -17 14Z", SUN, THIN) + solid("M-8 11L0 40L8 11L15 20L5 54H-5L-15 20Z", mix(SUN, "#ffffff", 0.35), HAIR) + strap("M-24 68H24", 6, "#E58E2C", HAIR) + solid(tile(-5, 63, 10, 10, 2), GOLD, HAIR) + pen("M0 74V128", 1.8, mix(SUN, DARK, 0.3)) + bit([86, 100, 114].map((y) => oval(6, y, 2.4)).join(""), "#8A5A18") + pen("M-20 86H-9M20 86H11", 2, mix(SUN, DARK, 0.3));
const tulle = solid("M-11 16Q-6 24 0 20Q6 24 11 16L10 50H-10Z", "#E0407E", THIN) + pen("M-10 16L-6 9M10 16L6 9", 2, "#E0407E") + ruffle(88, 25, 122, 31, 6, ROSE) + ruffle(66, 17, 98, 28, 5, BLUSH) + ruffle(48, 10, 74, 22, 4, ROSE) + solid(tile(-11, 45, 22, 7, 3), "#E0407E", HAIR);
const checks = [0, 1, 2, 3, 4, 5].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ((r + c) % 2 ? "" : tile(-17.5 + c * 7, 24 + r * 7, 7, 7, 0.5)))).join("");
const jacket = solid("M-15 14Q0 8 15 14Q21 17 21 26L20 68H-20L-21 26Q-21 17 -15 14Z", CREAM, THIN) + bit(checks, INK) + strap("M-20 67H20M0 16V67", 3.4, INK, 0) + bit([28, 40, 52].map((y) => oval(-5, y, 2.4) + oval(5, y, 2.4)).join(""), GOLD) + ruffle(66, 15, 100, 19, 5, INK);
const slip = solid("M-9 18Q0 26 9 18L12 44Q8 56 14 70L22 124Q0 130 -22 124L-14 70Q-8 56 -12 44Z", SEA, THIN) + pen("M-9 18L-5 9M9 18L5 9", 2, SEA) + bit([[-4, 34], [5, 40], [-3, 50], [3, 62], [-7, 72], [8, 78], [-1, 86], [-11, 96], [6, 98], [14, 108], [-5, 112], [-14, 116]].map(([x, y]) => oval(x, y, 2)).join(""), "#C9F2EA");
const dots = solid("M-12 15Q0 22 12 15L13 48H-13Z", RED, THIN) + ruffle(46, 12, 104, 28, 5, RED) + bit([[-5, 28], [6, 32], [-3, 42], [-8, 62], [5, 60], [-14, 80], [0, 78], [14, 82], [-7, 96], [8, 98], [20, 100], [-20, 98]].map(([x, y]) => oval(x, y, 2.8)).join(""), CREAM) + solid("M-3 46L-12 41V53ZM3 46L12 41V53Z", CREAM, HAIR);
const box = (x: number, y: number, w: number, h: number, c: string, band: string) => solid(tile(x - w / 2, y - h, w, h, 3), c, THIN) + bit(tile(x - 4, y - h + 1.6, 8, h - 3, 0.5), band) + solid(tile(x - w / 2 - 3, y - h - 7, w + 6, 10, 3), mix(c, "#ffffff", 0.3), THIN);
const rack =
  strap(`M-76 -12V${RAIL + 2}M76 -12V${RAIL + 2}`, 6, BRASS, THIN) + strap("M-84 -14H84", 8, BRASS, THIN) + solid(oval(-76, -5, 6) + oval(76, -5, 6), INK, HAIR) +
  box(-36, -18, 46, 26, BLUSH, "#E2607F") + box(-36, -50, 34, 18, SEA, CREAM) + box(28, -18, 52, 22, "#8E6BC0", SUN) +
  strap(`M-88 ${RAIL}H88`, 6, BRASS, THIN) + hung(0, 54, dots) + hung(1, 30, slip) + hung(2, -56, coat) + hung(3, 2, jacket) + hung(4, -26, tulle) +
  solid(oval(-90, RAIL, 6) + oval(90, RAIL, 6), GOLD, HAIR) + turn(`translate(62 ${RAIL - 4})`, part("hops", turn("scale(.62)", HATS.beret.draw({ tint: RED } as Parameters<typeof HATS.beret.draw>[0]))));

// ===== A gown on a dress form =====

const gown = (c: string, sash: string) =>
  ruffle(-74, 42, -22, 58, 8, mix(c, DARK, 0.12)) + ruffle(-106, 30, -56, 52, 7, c) + ruffle(-138, 14, -88, 43, 6, mix(c, "#ffffff", 0.22)) +
  solid("M-21 -186Q-12 -198 0 -187Q12 -198 21 -186Q20 -160 14 -136H-14Q-20 -160 -21 -186Z", c, THIN) + pen("M-9 -186Q-10 -160 -6 -138M9 -186Q10 -160 6 -138", 1.8, mix(c, DARK, 0.28)) +
  solid(tile(-16, -143, 32, 9, 4), sash, HAIR) + solid("M12 -139L34 -152Q38 -140 33 -128ZM12 -139L-6 -150Q-9 -139 -6 -128Z", sash, THIN) + solid(oval(13, -139, 5), sash, HAIR) + pen("M14 -134Q22 -118 18 -104", 3.4, sash);
const LINEN = "#EBD9BC";
const mannequin =
  strap("M0 -30V-6", 6, "#9A6238", THIN) + strap("M-26 0Q-14 -10 0 -10Q14 -10 26 0", 6, "#9A6238", THIN) +
  solid("M-22 -178C-32 -200 -20 -206 -9 -208L-8 -222H8L9 -208C20 -206 32 -200 22 -178Z", LINEN, THIN) + pen("M0 -220V-190", 1.6, mix(LINEN, DARK, 0.3)) + solid(oval(0, -223, 9.4, 3.8), "#9A6238", HAIR) + solid(oval(0, -231, 5.4), GOLD, HAIR) +
  part("twirls", part("red", gown("#E23D4E", SUN)) + hidden("blue", gown("#5B7DFF", BLUSH))) + pen("M-14 -205Q0 -194 14 -205", 3, CREAM) + bit([[-10, -201], [-4, -198.6], [3, -198.6], [9.6, -201]].map(([x, y]) => oval(x, y, 2.6)).join(""), CREAM);

// ===== A cart with a tower of champagne =====

const coupe = (x: number, y: number) => turn(`translate(${x} ${y})`, pen("M0 -11V-2", 2.4, "#8FB4BE") + solid(oval(0, -1.4, 6.4, 1.9), GLASS, 1.4) + solid("M-11 -21H11Q10 -10.6 0 -10.6Q-10 -10.6 -11 -21Z", GLASS, 1.6) + bit("M-9.8 -17.6H9.8Q8 -11.6 0 -11.6Q-8 -11.6 -9.8 -17.6Z", BUBBLY));
const wheel = (x: number) => ring(oval(x, -15, 15) + oval(x, -15, 11), BRASS, HAIR) + pen(`M${x} -28V-2M${x - 12} -15H${x + 12}M${x - 9} -24L${x + 9} -6M${x + 9} -24L${x - 9} -6`, 1.8, mix(BRASS, DARK, 0.25)) + solid(oval(x, -15, 3.4), GOLD, 1.2);
const macaron = (x: number, y: number, c: string) => solid(tile(x - 7, y - 11, 14, 5, 2.5) + tile(x - 7, y - 5, 14, 5, 2.5), c, 1.3) + bit(tile(x - 6.4, y - 6.4, 12.8, 2, 1), CREAM);
const cart =
  strap("M-56 -28V-96M56 -28V-96", 5, BRASS, THIN) + wheel(-46) + wheel(46) + solid(tile(-62, -36, 124, 9, 4), BRASS, THIN) +
  solid(tile(-46, -40, 50, 4, 2), CREAM, 1.4) + macaron(-36, -41, BLUSH) + macaron(-21, -41, "#BFE3A8") + macaron(-6, -41, "#C9B2EA") + macaron(-28, -53, SUN) + macaron(-13, -53, "#F2A07B") +
  solid(tile(20, -66, 13, 30, 3), "#2F6B4A", 1.6) + solid(tile(23.6, -76, 6, 12, 2), "#2F6B4A", 1.6) + bit(tile(21.4, -56, 10.4, 10, 1), CREAM) + solid(tile(38, -62, 12, 26, 3), "#8E3B52", 1.6) + solid(tile(41, -72, 6, 12, 2), "#8E3B52", 1.6) + bit(tile(39.4, -54, 9.4, 9, 1), CREAM) +
  strap("M-56 -96Q-70 -100 -70 -112", 5, BRASS, THIN) + solid(tile(-62, -100, 124, 9, 4), BRASS, THIN) +
  turn("translate(-36 -132) scale(.84)", part("rocks", HANDS.champagne.draw())) + solid("M-54 -130H-18L-22 -101H-50Z", "#C9D6E2", THIN) + pen("M-53 -123H-19", 2, "#8FA3B8") + bit([-46, -36, -26].map((x) => tile(x - 4, -135, 8, 7, 2)).join(""), "#F2FAFD") + turn("translate(-36 -178)", hidden("pops", solid("M-4 -8H4L3.4 5H-3.4Z", "#D9A56B", 1.6) + pen("M-10 -12L-14 -18M0 -14V-22M10 -12L14 -18", 2.4, CREAM))) +
  turn("translate(24 -100)", part("wobbles", [-22, 0, 22].map((x) => coupe(x, 0)).join("") + [-11, 11].map((x) => coupe(x, -21)).join("") + turn("translate(0 -42)", part("hops", coupe(0, 0)))));

// ===== A dressing table =====

const BULBS = Array.from({ length: 11 }, (_, i) => { const a = ((i * 27 + 45) * Math.PI) / 180 + Math.PI / 2; return [+(45 * Math.cos(a)).toFixed(1), +(-148 + 49 * Math.sin(a)).toFixed(1)] as const; });
const vanity =
  legs(54, -66, MARBLE) + solid(tile(-60, -84, 120, 24, 5), BLUSH, THIN) + solid(tile(-54, -79, 34, 14, 3) + tile(-17, -79, 34, 14, 3) + tile(20, -79, 34, 14, 3), mix(BLUSH, "#ffffff", 0.4), HAIR) + bit(oval(-37, -72, 2.8) + oval(0, -72, 2.8) + oval(37, -72, 2.8), BRASS) +
  solid("M-9 -90L-6 -104H6L9 -90Z", BRASS, THIN) + solid(oval(0, -148, 45, 49), "#E2607F") + solid(oval(0, -148, 35, 39), "#CFE8EE", THIN) + bit("M-22 -132L6 -178L18 -174L-12 -122Z", "#FFFFFF", 0.6) +
  BULBS.map(([x, y], i) => solid(oval(x, y, 5.4), "#FFF1C4", 1.5) + turn(`translate(${x} ${y})`, hidden(`glow${i % 3}`, bit(oval(0, 0, 11), "#FFE071", 0.55) + bit(oval(0, 0, 4.4), "#FFFFFF")))).join("") +
  solid(tile(-67, -93, 134, 10, 4), MARBLE, THIN) +
  turn("translate(-43 -101) scale(.5)", part("puffs", HANDS.perfume.draw())) + solid(tile(29, -106, 9, 13, 1), GOLD, 1.5) + solid("M30.4 -106V-116Q34 -121 36.6 -118V-106Z", RED, 1.4) + solid(tile(45, -108, 13, 15, 2), SEA, 1.5) + pen("M48 -109L45 -124M52 -109V-128M55 -109L60 -123", 2.4, "#A9713F") + bit(oval(45, -126, 3, 4) + oval(52, -130, 3.4, 4.6) + oval(60.6, -125, 3, 4), ROSE) +
  strap("M-18 -14L-22 0M18 -14L22 0", 5, BRASS, THIN) + solid(tile(-27, -40, 54, 24, 10), VELVET, THIN) + pen("M-24 -18v7M-16 -17v8M-8 -17v8M0 -17v8M8 -17v8M16 -17v8M24 -18v7", 2.4, SUN) + bit(oval(-10, -29, 2.4) + oval(10, -29, 2.4), mix(VELVET, DARK, 0.4));

// ===== A ring light, with a phone in it =====

const selfie = bit(tile(-10, -20, 20, 38, 2), "#A9DDE8") + bit(oval(-5, -5, 4.6) + oval(5, -5, 4.6) + oval(0, -8, 5.6), "#FFF3CF") + bit("M-9 -4H9L7 14H-7Z", RED) + bit("M-4 -4H-1L-1 14H-3.4ZM4 -4H1L1 14H3.4Z", CREAM) + bit(oval(-3.4, 3, 1.2) + oval(3.4, 3, 1.2)) + pen("M-2.4 6.4Q0 8.8 2.4 6.4", 1.3);
const ringLight =
  strap("M0 -44L-30 0M0 -44L30 0M0 -44V-4", 5, INK, THIN) + strap("M0 -44V-138", 6, "#6A5870", THIN) + solid(tile(-7, -58, 14, 16, 3), "#E2607F", HAIR) + solid(tile(-6, -104, 12, 10, 2), BRASS, HAIR) +
  turn("translate(0 -184)", bit(oval(0, 0, 62), "#FFF3CF", 0.32) + ring(oval(0, 0, 47) + oval(0, 0, 31), "#FFF6DC", THIN) + part("flares", ring(oval(0, 0, 43) + oval(0, 0, 35), "#FFFFFF", 0.1) + bit(Array.from({ length: 12 }, (_, i) => oval(39 * Math.cos((i * Math.PI) / 6), 39 * Math.sin((i * Math.PI) / 6), 1.8)).join(""), "#FFD98A")) +
    strap("M0 34V24", 5, INK, HAIR) + solid(tile(-14, -25, 28, 50, 5), "#E2607F", THIN) + selfie + hidden("snaps", bit(tile(-10, -20, 20, 38, 2), "#FFFFFF")) + turn("translate(0 -36)", hidden("likes", solid(tile(-17, -30, 34, 24, 7) + "M-4 -7L0 0L4 -7Z", RED, THIN) + bit(heartD(0, -18, 7), CREAM))));

// ===== Flowers on a marble stand =====

const peony = (x: number, y: number, r: number, c: string) =>
  turn(`translate(${x} ${y}) scale(${(r / 20).toFixed(2)})`, solid([0, 60, 120, 180, 240, 300].map((a) => oval(11 * Math.cos((a * Math.PI) / 180), 10 * Math.sin((a * Math.PI) / 180), 10)).join("") + oval(0, 0, 12), c, 0) + pen([0, 60, 120, 180, 240, 300].map((a) => { const b = ((a + 30) * Math.PI) / 180; return `M${(18 * Math.cos(b)).toFixed(1)} ${(17 * Math.sin(b)).toFixed(1)}L${(12 * Math.cos(b)).toFixed(1)} ${(11 * Math.sin(b)).toFixed(1)}`; }).join(""), 2, mix(c, DARK, 0.3)) + bit(oval(0, 0, 9.6), mix(c, "#ffffff", 0.3)) + pen("M-5 1Q-4 -6 2 -5Q7 -3 4 2Q0 6 -3 2Q-2 -1 1 0", 2, mix(c, DARK, 0.34)));
/** Its line goes under all of the flowers, so they're one bunch. */
const under = (x: number, y: number, r: number, c: string) => bit(oval(x, y, r * 1.07 + 2), mix(c, DARK, 0.62));
const sprig = (x: number, y: number, a: number, k: number) => turn(`translate(${x} ${y}) rotate(${a}) scale(${k})`, pen("M0 0V-46", 3, STALK) + [-10, -22, -34].map((h) => solid(`M0 ${h}Q-14 ${h - 2} -15 ${h - 14}Q-3 ${h - 13} 0 ${h}ZM0 ${h}Q14 ${h - 2} 15 ${h - 14}Q3 ${h - 13} 0 ${h}Z`, LEAFY, 1.5)).join("") + solid("M0 -40Q-7 -50 0 -60Q7 -50 0 -40Z", LEAFY, 1.5));
const BUNCH = [[-34, -26, 17, "#E8537F"], [34, -24, 17, SUN], [-20, -48, 18, BLUSH], [22, -48, 18, "#E23D4E"], [0, -66, 18, ROSE], [-2, -30, 19, CREAM], [-44, -46, 11, SUN], [44, -46, 11, BLUSH], [15, -14, 14, ROSE], [-17, -12, 13, "#E23D4E"]] as const;
const bouquet =
  solid(tile(-25, -10, 50, 10, 2), MARBLE, THIN) + solid(tile(-18, -86, 36, 77, 2), MARBLE, THIN) + pen("M-9 -80V-15M0 -80V-15M9 -80V-15", 2.2, "#C9BFB4") + solid(tile(-25, -94, 50, 10, 2), MARBLE, THIN) +
  turn("translate(0 -128)", part("rustles", sprig(-22, -28, -46, 0.95) + sprig(24, -28, 46, 0.95) + sprig(-10, -50, -18, 0.95) + sprig(12, -50, 20, 0.95) + sprig(-20, -10, -84, 0.8) + sprig(20, -10, 84, 0.8) + BUNCH.map(([x, y, r, c]) => under(x, y, r, c)).join("") + BUNCH.map(([x, y, r, c]) => peony(x, y, r, c)).join(""))) +
  solid("M-15 -132H15L12 -124Q26 -116 18 -103Q14 -97 9 -94H-9Q-14 -97 -18 -103Q-26 -116 -12 -124Z", "#5B8FD0", THIN) + pen("M-19 -112Q0 -104 19 -112", 3, CREAM) + bit(heartD(0, -117, 4), CREAM) + solid(tile(-17, -135, 34, 6, 3), GOLD, HAIR) +
  turn("translate(30 -140)", part("floats", solid("M0 -8C8 -5 8 5 0 9C-6 4 -6 -4 0 -8Z", ROSE, HAIR)));

export const FURNITURE: Record<Extract<ThingId, "sofa" | "clothes-rack" | "dress-form" | "champagne-cart" | "dressing-table" | "ring-light" | "bouquet">, { svg: string; view: string }> = {
  sofa: { svg: sofa, view: "-124 -124 248 132" },
  "clothes-rack": { svg: rack, view: "-102 -250 204 262" },
  "dress-form": { svg: mannequin, view: "-66 -244 132 254" },
  "champagne-cart": { svg: cart, view: "-80 -188 160 198" },
  "dressing-table": { svg: vanity, view: "-74 -210 148 220" },
  "ring-light": { svg: ringLight, view: "-66 -250 132 260" },
  bouquet: { svg: bouquet, view: "-70 -246 140 256" },
};
