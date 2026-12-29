import { BOX, CREAM, type Cloth, DARK, EY, type Face, GOLD, HAIR, type Hat, type Held, RED, ROSE, type Scene, type ShowTitle, THIN, type Worn, ball, bit, cheek, creamOver, goldOver, heartD, inkOf, mix, num, oval, pair, pen, scatter, solid, starD, strap, tile, turn } from "./draw.ts";
import type { Outfit } from "../../shared/outfit.ts";
import { BARELEG, type Shoe, boot } from "./shoes.ts";

// What was made for Emily in Paris (shared/outfit.ts), its title, and where it's shown who was right (the owner's choice, 28 December 2026, from sketches). All of it is from
// what the show is in any season, and nothing from what happens in the one that's on.
//
// The owner picked what else there is to wear and hold on 29 December 2026, from sketches. Turned down were a puffer jacket, ski goggles, croissant crumbs on their face, an
// Eiffel Tower charm in their hand, and snow boots.

const deep = (t: string, k = 0.2) => mix(t, DARK, k), light = (t: string, k = 0.45) => mix(t, CREAM, k);
const part = (name: string, svg: string, shown = true) => `<g class="${name}"${shown ? "" : ` opacity="0"`}>${svg}</g>`;
const hidden = (name: string, svg: string) => part(name, svg, false);

// ===== The bag that holds the popcorn =====

// It's nobody's in particular, with no logo on it (the owner's choice, 28 December 2026, over a quilted one on a chain and a shopping bag with a ribbon).

/** A handle of rolled leather, with where it's sewn on. */
const handle = (d: string, c: string) => strap(d, 4.6, deep(c, 0.26), THIN) + pen(d, 1.3, light(c, 0.35), 0.75);
const tabs = (c: string) => [39, 81].map((x) => solid(tile(x - 4.4, 58, 8.8, 13, 3), deep(c, 0.26), HAIR) + bit(oval(x, 66.6, 1.5), goldOver(c))).join("");
/** The lock in the middle, and the padlock that hangs from it when it's shut. */
const lock = (c: string, shut: boolean) => { const g = goldOver(c);
  return solid(tile(52, 67.4, 16, 8.6, 1.8), g, HAIR) + (shut ? "" : solid(oval(60, 71.7, 2.7), light(g, 0.5), 1.3)) + (shut ? strap("M56.6 75.4V71.4Q56.6 68.2 60 68.2Q63.4 68.2 63.4 71.4V75.4", 1.7, light(g, 0.4), 1.3) + solid(tile(53.6, 74, 12.8, 10.4, 2.2), g, HAIR) + bit(oval(60, 78.2, 1.5) + "M59.3 78.4H60.7L61.1 81.6H58.9Z", inkOf(g)) : ""); };
const FLAP = "M20.6 57H99.4L100.6 74.6Q100.6 78.6 96.6 78.6H88L85.4 73.4H72L69.4 78.6H50.6L48 73.4H34.6L32 78.6H23.4Q19.4 78.6 19.4 74.6Z";
const belt = (c: string) => solid(tile(15.4, 68.4, 89.2, 6.6, 2.4), deep(c, 0.26), THIN) + [27, 93].map((x) => solid(tile(x - 3.4, 67.2, 6.8, 9, 1.6), goldOver(c), HAIR)).join("");
export const BAG = {
  front: "M21.6 60H98.4L103.4 136.4Q103.8 143 97.4 143H22.6Q16.2 143 16.6 136.4Z",
  sides: [[60, 21.6], [136.4, 16.6]] as [number, number][],
  edges: [[20.6, 99.4], [16.8, 103.2]] as [[number, number], [number, number]],
  inside: "M22 62Q60 42 98 62Z",
  over: (c: string) => bit("M10 134.6H110V150H10Z", deep(c, 0.16)) + pen("M16 134.6H104", 1.5, deep(c, 0.4)) + pen("M24.6 82L21.6 129.6M95.4 82L98.4 129.6", 1.4, light(c, 0.5), 0.8),
  rim: (c: string) => handle("M39 62C37 17 83 17 81 62", c) + solid(FLAP, c) + tabs(c) + belt(c) + lock(c, false),
  lid: (c: string) => handle("M39 52C37 16 83 16 81 52", c) + solid("M25 46H95L99.4 58H20.6Z", deep(c, 0.12)) + solid(FLAP, c) + tabs(c) + belt(c) + lock(c, true),
};

// ===== Its patterns =====

/** A small Eiffel Tower, 14 high, around 0, 0. */
const towerD = "M-.45 -10H.45L.9 -5.4L1.5 -5.2V-4L1.2 -3.8Q1.7 .2 2.9 2.4H3.7V3.8H3.4Q4.4 6.2 6.4 8.4H3.1Q2.4 4.9 0 4.9Q-2.4 4.9 -3.1 8.4H-6.4Q-4.4 6.2 -3.4 3.8H-3.7V2.4H-2.9Q-1.7 .2 -1.2 -3.8L-1.5 -4V-5.2L-.9 -5.4Z";

export const PRINTS = {
  "eiffel-towers": (ink: string, b: Outfit["body"]) =>
    [[32.6, 83, 10], [87.4, 83, -10], [35.4, 107, -8], [84.6, 107, 8], [43.4, 130, 8], [76.6, 130, -8], [60, 130.6, 0]].map(([x, y, turned]) => turn(`translate(${scatter(b, x, y).join(" ")}) rotate(${turned}) scale(1.12)`, bit(towerD, ink) + pen("M0 -9V-4", 0.9, ink))).join(""),
  houndstooth: (ink: string) =>
    [0, 1, 2].flatMap((r) => Array.from({ length: 11 }, (_, i) => turn(`translate(${num(7.5 + i * 9.6)} ${num(117.4 + r * 9.6)}) scale(.4)`, bit("M0 18h6l6-6v6h6l-6 6H0ZM24 18v6h-6ZM24 0l-6 6h-6l6-6ZM12 0v6L0 18v-6l6-6H0V0Z", ink)))).join("") + pen("M12 117H108", 1.4, ink),
  hearts: (ink: string, b: Outfit["body"]) =>
    [[33, 80, 5], [87, 80, 5], [36.5, 104, 4.2], [83.5, 104, 4.2], [43, 130, 5.4], [77, 130, 5.4], [60, 131, 5.4]].map(([x, y, r]) => bit(heartD(...scatter(b, x, y), r), ink)).join(""),
};

// ===== On their head =====

// Gray, green and purple, like the ones in any city.
const PIG = { body: "#A7B1C6", wing: "#C3CBDB", bars: "#59637C", head: "#7B88A6", neck: "#3E9C90", bib: "#9B74C4", feet: "#EC7F86", beak: "#F3C24B" };
type Eye = "open" | "shut" | "set" | "up";
const EYES: Record<Eye, string> = {
  open: bit(oval(16.4, -33.6, 3.9), "#FF8A34") + bit(oval(16.9, -33.6, 1.9)),
  shut: pen("M12.6 -33Q16.4 -37 20.2 -33", 2.2),
  // Set on getting there: a flat lid over the top of it.
  set: bit(oval(16.4, -33.2, 3.9), "#FF8A34") + bit(oval(17.6, -32.8, 1.9)) + bit("M11.4 -38.6L21.4 -35.4L21 -33.4L11.4 -35.8Z", PIG.head) + pen("M11.6 -36L21.2 -33.2", 2.2),
  up: bit(oval(16.4, -33.6, 3.9), "#FF8A34") + bit(oval(17, -35, 1.9)),
};
const BEAK = solid("M22 -34.6L31.4 -31Q30.6 -28.2 22 -28.8Z", PIG.beak, HAIR);
const GAPE = solid("M20 -36L32.6 -41.4Q32.4 -36.6 24 -32.6Z", PIG.beak, HAIR) + solid("M21 -30.6L31 -27.4Q28.6 -24 20.6 -26.4Z", PIG.beak, HAIR);
/** A wing that's open, from its shoulder at 0, 0. */
const wing = (tone = PIG.wing) => solid("M-6 2C-10 -10 -17 -23 -30 -32Q-24 -34 -19.6 -32.4Q-18.6 -37 -14 -39.4Q-10.6 -36.4 -9.4 -33Q-5.6 -37 -1 -37.6C8 -24 11 -11 8 2Q1 5 -6 2Z", tone, THIN);
const OPEN = wing() + pen("M-14.6 -24Q-6 -26.6 4 -23.4M-10.4 -14.6Q-2 -17 7 -14", 3, PIG.bars);
const SHUT = solid("M-24 -6C-17 -18 -4 -19 7 -14C9 -6 2 -1 -8 -1.4C-14 -1.6 -19 -3 -24 -6Z", PIG.wing, THIN) + pen("M-8.4 -15.4Q-4.4 -9 -7.6 -3.6M-1.6 -15.6Q3 -9.4 -.4 -4.2", 3, PIG.bars);
/** Its body with its head on: how far its chest is out, where its head has gone from where it is when it sits, and how that's turned. Its neck is drawn from there back to its body. */
const bust = ({ chest = 0, at: [hx, hy, turned = 0] = [0, 0], gape = false, eye = "open" }: { chest?: number; at?: [x: number, y: number, turn?: number]; gape?: boolean; eye?: Eye } = {}) => {
  const top = (x: number, y: number) => `${num(x + hx)} ${num(y + hy)}`;
  return (
    solid(`M-20 -8C-17 -20 -3 -21 6 -22C${17 + chest} -22 ${num(23.4 + chest * 1.3)} -14 ${19 + chest} -6C15 2 3 4 -6 2.4C-14 1 -20 -3 -20 -8Z`, PIG.body) +
    solid(`M1.6 -18C5 -23 ${top(6.4, -26)} ${top(6.6, -30)}L${top(23.6, -29)}C${top(22.6, -25)} ${num(24.4 + chest * 1.4)} -20 ${22 + chest} -14C${16 + chest} ${num(-8 + chest * 0.5)} 5.4 -10.4 1.6 -18Z`, PIG.neck, THIN) +
    bit(`M3.8 -17.8Q12 -14.6 ${num(22.6 + chest * 1.15)} -18.4Q${num(22.8 + chest * 1.1)} -15.6 ${num(21.4 + chest)} -14C${16 + chest} ${num(-9.4 + chest * 0.5)} 6.8 -11.6 3.8 -17.8Z`, PIG.bib) +
    turn(`translate(${hx} ${hy}) rotate(${turned} 14 -30)`, (gape ? GAPE : BEAK) + solid(oval(15, -32, 9.6, 9.2), PIG.head) + (gape ? "" : bit(oval(23, -34, 2.7, 2.1), CREAM)) + EYES[eye])
  );
};
const leg = (x: number) => strap(`M${x} 0V6M${x} 6L${x - 4} 8.4M${x} 6L${x + 4.4} 8.4`, 1.6, PIG.feet, HAIR), tucked = (x: number) => strap(`M${x} 1Q${x - 5} 4 ${x - 10} 4.6M${x - 10} 4.6L${x - 14} 2.6M${x - 10} 4.6L${x - 13.6} 7`, 1.6, PIG.feet, HAIR);
/** A pigeon in every way it holds itself, which are groups with names (pigeon.tsx, and styles.css). As it is, it's sitting down and looking ahead. A pigeon moves in jerks, so its head goes from one way to the next with nothing in between. */
export const PIGEON =
  hidden("wing-far", turn("translate(4 -17) rotate(20) scale(.94)", part("beats", wing(mix(PIG.wing, DARK, 0.14))))) +
  part("fantail", solid("M-2 -10L-13 -11L-35 -13Q-38 -9.6 -35.6 -4.6L-12 -1.6L-2 -2Z", PIG.wing, THIN) + bit("M-29.6 -12.4L-34 -12.9Q-36.8 -9.6 -34.8 -4.9L-30.2 -4Z", PIG.bars)) +
  hidden("legs-down", [-3, 7].map(leg).join("")) + hidden("legs-back", [-3, 7].map(tucked).join("")) +
  part("head-on", bust()) +
  hidden("head-coo", bust({ chest: 5, at: [-1, 2, -6], eye: "shut" })) +
  hidden("head-peck", bust({ at: [4, 3, 34] })) +
  hidden("head-gape", bust({ at: [5, -7, -28], gape: true, eye: "up" })) +
  hidden("head-tuck", bust({ at: [-1, 1, -10], eye: "shut" })) +
  hidden("head-off", bust({ at: [7, 6, 4], eye: "set" })) +
  part("wing-shut", SHUT) +
  hidden("wing-wash", turn("translate(-3 -12) rotate(-14) scale(.86)", OPEN)) +
  hidden("wing-up", turn("translate(-2 -14) rotate(-10)", part("beats", OPEN))) +
  // It's hard work to get away from a vacuum.
  hidden("strain", [[2, -40, 1], [-12, -30, 0.8]].map(([x, y, k], i) => part(`sweat${i}`, turn(`translate(${x} ${y}) rotate(-62) scale(${k})`, solid("M0 -6C3.4 -1.6 4.4 .6 4.4 2.6A4.4 4.4 0 0 1 -4.4 2.6C-4.4 .6 -3.4 -1.6 0 -6Z", "#8FD3F2", 1.6)))).join(""));
/** One of its feathers. */
export const FEATHER = solid("M0 -9C6 -5 6 4 0 9C-5 4 -5 -5 0 -9Z", PIG.wing, 1.6) + pen("M0 -5Q1 2 0 12", 1.4, PIG.bars);
const INKY = "#43304F";
/** Something fluffy, with its edge around all of it. */
const fluffy = (x: number, y: number, r: number, c: string) => {
  const p = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i * 2 * Math.PI) / 7; return [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.74, r * 0.52] as const; });
  return p.map(([a, b, q]) => bit(oval(num(a), num(b), num(q + THIN)), inkOf(c))).join("") + p.map(([a, b, q]) => bit(oval(num(a), num(b), num(q)), c)).join("") + bit(oval(x, y, r * 0.62, r * 0.74), c) + pen(`M${num(x - r * 0.4)} ${num(y - r * 0.5)}q${num(r * 0.3)} ${num(-r * 0.3)} ${num(r * 0.6)} 0M${num(x - r * 0.1)} ${num(y + r * 0.3)}q${num(r * 0.3)} ${num(-r * 0.24)} ${num(r * 0.56)} 0`, 1.7, light(c, 0.62));
};
export const HATS = {
  beret: {
    tint: true,
    // The band is the bottom of the same shape, so that nothing sticks out under it, and the cloth hangs over on the left.
    draw: ({ tint: t }) =>
      turn("translate(0 1) rotate(-8)",
        strap("M-2 -27Q-2 -32 2 -35.6", 3.2, t, THIN) +
        solid("M-25 5C-39 5.6 -46 -5 -41 -14.6C-35 -26 -15 -31.4 3 -30C22 -28.6 34.6 -21.6 33.4 -10.6C32.6 -2 29.4 3.6 24 4.4Q0 8.4 -25 5Z", t) +
        bit("M-24.4 -.6Q2 4 30.4 -3.6Q28 2.6 23.8 3.2Q0 7 -24.6 3.7Q-26.6 1.6 -24.4 -.6Z", deep(t, t === CREAM ? 0.14 : 0.26)) + pen("M-26 -.8Q2 4 31 -3.8", 1.7, inkOf(t)) +
        pen("M-37.4 -9.6Q-35.4 -17.8 -25.6 -22", 2.8, t === CREAM ? "#FFFFFF" : light(t, 0.55))),
  },
  // Sitting down, so its feet don't show.
  pigeon: { draw: () => turn("translate(0 4)", PIGEON) },
  "bucket-hat": {
    tint: true,
    draw: ({ tint: t }) => {
      const pale = t === CREAM ? deep(t, 0.24) : light(t, 0.6);
      return turn("translate(0 1) rotate(-6)",
        solid("M-24.6 -6Q-26 -22 -21.6 -27Q-18.6 -30.6 0 -30.6Q18.6 -30.6 21.6 -27Q26 -22 24.6 -6Z", t) + pen("M-20.4 -25.4Q0 -21.4 20.4 -25.4", 1.6, inkOf(t)) + pen("M-20.6 -13.4Q-21 -18.6 -19.4 -21.4", 2.6, pale) + [-3, 2].map((x) => bit(oval(18.4 + x * 0.3, -16 + x, 1.1), inkOf(t))).join("") +
        solid("M-25.2 -10.6Q0 -4.4 25.2 -10.6Q30 -5 34.6 3.4Q35.6 6 32.6 6.6Q0 13.4 -32.6 6.6Q-35.6 6 -34.6 3.4Q-30 -5 -25.2 -10.6Z", t) + pen("M-27.4 -4.4Q0 1.8 27.4 -4.4M-30.4 .8Q0 7 30.4 .8", 1.5, pale));
    },
  },
  // With black and white stripes around it, and a feather.
  "big-black-hat": {
    draw: () =>
      turn("translate(0 1) rotate(-9)",
        solid("M-21 -4Q-23 -25 -15 -29Q0 -33.4 15 -29Q23 -25 21 -4Z", INKY) + solid("M-21.6 -13Q0 -7.6 21.6 -13L21.4 -3Q0 2.4 -21.4 -3Z", CREAM, HAIR) + bit([-15, -6, 3, 12].map((x) => `M${x} ${num(-10.6 + Math.abs(x) * -0.06)}h4.4v9h-4.4Z`).join(""), INKY) +
        solid("M-47 -1Q-28 -9.6 0 -4.6Q28 -9.6 47 -1Q47.6 5.4 38 8Q0 13.6 -38 8Q-47.6 5.4 -47 -1Z", INKY) + pen("M-40 .6Q-22 -4 -4 -1.4", 2.2, light(INKY, 0.4)) +
        solid("M17 -7Q11 -24 21 -36Q30 -46 42 -41Q49 -35 43 -29.6Q47 -23 38 -20.6Q38 -13.6 29.6 -12.4Q24 -6 17 -7Z", CREAM, THIN) + pen("M18.6 -8.6Q20 -26 38 -36M24 -23L34 -20M28 -30L40 -28.6M22 -20Q20 -26 21.6 -31", 1.6, inkOf(CREAM), 0.75) + solid(oval(18, -8, 4), GOLD, HAIR)),
  },
  earmuffs: {
    tint: true,
    whole: true,
    draw: ({ tint: t, at: [x], mood: m, wide: [l], on }) => {
      const near = m === "in" ? 0 : l - BOX[0], L = 18 + near, R = 102 - near, cy = 76;
      const top = m === "in" ? Math.min(...[-24, -12, 0, 12, 24].map((d) => on.top(x + d))) - 1 : 24, bend = num(cy - (cy - top) * 0.72);
      return strap(`M${L} ${cy - 6}C${L - 6} ${bend} 31 ${num(top)} 60 ${num(top)}C89 ${num(top)} ${R + 6} ${bend} ${R} ${cy - 6}`, 4.6, "#D9DEE8", 2.6) + fluffy(L - 1, cy, 14.6, t) + fluffy(R + 1, cy, 14.6, t);
    },
  },
} satisfies Record<string, Hat>;

// ===== On the front =====

/** A band of cloth around them, from `top` to `low` at the sides and lower in the middle: all of it, a line along it that far under its top edge, and where it turns the corner on each side. */
function wrap(left: (y: number) => number, top: number, low: number) {
  const DIP = 11, l = num(left(top) - 3), r = num(120 - +l), a = num(left(low) - 3), b = num(120 - +a), bend = (x: number | string) => num(60 - (60 - +x) * 0.5);
  const down = (y: number, x: number) => `M${num(x)} ${num(y)}Q${bend(x)} ${num(y + DIP)} 60 ${num(y + DIP)}Q${num(120 - +bend(x))} ${num(y + DIP)} ${num(120 - x)} ${num(y)}`;
  return {
    whole: `M${l} ${top}Q${bend(l)} ${top + DIP} 60 ${top + DIP}Q${num(120 - +bend(l))} ${top + DIP} ${r} ${top}Q${num(+r + 2.6)} ${num((top + low) / 2)} ${b} ${low}Q${num(120 - +bend(a))} ${low + DIP} 60 ${low + DIP}Q${bend(a)} ${low + DIP} ${a} ${low}Q${num(+l - 2.6)} ${num((top + low) / 2)} ${l} ${top}Z`,
    line: (under: number) => down(top + under, left(top + under) - 3),
    turned: (c: string) => [1, -1].map((s) => { const x = (y: number, d: number) => num(60 - s * (60 - left(y) - d)); return pen(`M${x(top, 3)} ${top + 3.4}Q${x(top, 0.6)} ${num((top + low) / 2 + 1)} ${x(low, 3)} ${low + 0.6}`, 1.5, c); }).join(""),
  };
}
/** One puff of feathers, `r` from the middle, turned by `a` so that no two look the same. */
const puff = (x: number, y: number, r: number, a: number) => {
  const n = 9, d = Array.from({ length: n }, (_, i) => { const t = (a + (i * 360) / n) * Math.PI / 180, u = (a + ((i + 0.5) * 360) / n) * Math.PI / 180, q = i % 2 ? r * 1.18 : r; return `${i ? "Q" : "M"}${i ? `${num(x + Math.cos(t - 0.42) * r * 0.78)} ${num(y + Math.sin(t - 0.42) * r * 0.78)} ` : ""}${num(x + Math.cos(t) * q)} ${num(y + Math.sin(t) * q)}Q${num(x + Math.cos(u) * r * 0.98)} ${num(y + Math.sin(u) * r * 0.98)} ${num(x + Math.cos(u) * r * 0.8)} ${num(y + Math.sin(u) * r * 0.8)}`; }).join("") + "Z";
  return { line: `<path d="${d}" fill="none" stroke-linejoin="round" stroke-width="4.4" stroke="INK"/>`, fill: d };
};
/** A string of them. The edges are under all of them, so it's one long thing and not a row of balls. */
const feathers = (c: string, at: readonly (readonly [number, number, number, number])[]) => {
  const all = at.map((p) => puff(...p)), white = c === CREAM;
  return all.map((p) => p.line.replace("INK", inkOf(c))).join("") + all.map((p, i) => bit(p.fill, (i >> 1) % 2 ? c : white ? deep(c, 0.07) : light(c, 0.16))).join("") +
    at.map(([x, y, r, a]) => turn(`translate(${x} ${y}) rotate(${a})`, pen(`M${num(-r * 0.5)} ${num(-r * 0.3)}q${num(r * 0.5)} ${num(-r * 0.4)} ${num(r)} 0`, 1.5, white ? deep(c, 0.26) : light(c, 0.6)))).join("");
};

const TICKS = [[33, 120.4], [27.5, 124.6], [39, 121.6], [44.6, 127.4], [50, 134], [24, 119.6], [51.4, 141.4], [21.6, 126]];
export const CLOTHES = {
  // It starts a bit higher than the everyday clothes do, so there's room for its buttons and pockets.
  "tweed-jacket": {
    own: ["#F7A8C4", "#5B2E52"],
    draw: (c, trim) => {
      const half = (s: number) => {
        const x = (v: number) => num(60 - s * (60 - v));
        return TICKS.map(([a, y], i) => pen(`M${x(a - 1.9)} ${y}H${x(a + 1.9)}M${x(a)} ${y - 1.9}V${y + 1.9}`, 1.4, i % 2 ? mix(c, CREAM, 0.72) : mix(c, trim, 0.4))).join("") +
          solid(tile(s > 0 ? 32.6 : 73.4, 130, 14, 9.6, 1.4), mix(c, CREAM, 0.22), HAIR) + pen(`M${x(33.4)} 130.6H${x(45.8)}`, 3.2, trim) + bit(oval(+x(39.6), 135.6, 1.6), goldOver(c));
      };
      return solid("M14 115.4L40 113.6Q45 127.4 60 129.6Q75 127.4 80 113.6L106 115.4V152H14Z", c) + half(1) + half(-1) +
        pen("M40 114.4Q45 128.2 60 130.4Q75 128.2 80 114.4", 4.2, trim) + pen("M60 130V150", 4.6, trim) +
        [134.4, 140.4].map((y) => bit(oval(55.2, y, 1.9), goldOver(c)) + bit(oval(64.8, y, 1.9), goldOver(c))).join("");
    },
  },
  "checked-trench": {
    own: ["#F4A3C0", "#7B4637"],
    draw: (c, check) => {
      const lines = [[24, 116], [35, 115.6], [46, 122], [74, 122], [85, 115.6], [96, 116]].map(([x, y]) => `M${x} ${y}V152`).join(""), rows = `M14 122.4H45M75 122.4H106M14 131H54M66 131H106M14 143.6H106`;
      const lapel = (s: number) => { const x = (v: number) => num(60 - s * (60 - v)); return solid(`M${x(38)} 112L${x(43)} 111.4L${x(60)} 134L${x(50.4)} 129.4L${x(50.8)} 125.6L${x(39)} 121.6Z`, light(c, 0.34), THIN); };
      return solid("M14 114L40 111.6L60 135L80 111.6L106 114V152H14Z", c) + pen(lines + rows, 4.6, check, 0.42) + pen(lines + rows, 1.3, CREAM, 0.75) + lapel(-1) + lapel(1) +
        solid(tile(12, 134, 96, 6, 0.6), check, HAIR) + solid(tile(53.6, 132.6, 12.8, 9, 1.8), goldOver(check), HAIR) + bit(tile(56.8, 135.4, 6.4, 3.4, 0.6), check) +
        [48.6, 71.4].map((x) => bit(oval(x, 145.4, 1.9), check)).join("");
    },
  },
  // White with black stripes, a bare top, a black skirt that's open in front, and a train.
  "striped-gown": {
    own: [INKY],
    draw: (c) => {
      const NECKLINE = "M14 118Q28 113 42 114.6Q54 116 60 124Q66 116 78 114.6Q92 113 106 118", at = (s: number, v: number) => num(60 - s * (60 - v));
      const skirt = (s: number) => solid(`M${at(s, 14)} 124L${at(s, 29)} 127Q${at(s, 42)} 130 ${at(s, 46)} 152H${at(s, 10)}Z`, c, THIN) + pen(`M${at(s, 26)} 131Q${at(s, 32)} 137 ${at(s, 33.6)} 146`, 1.5, light(c, 0.35));
      // Each stripe starts at the neckline, so it's a bit higher on one side.
      const stripe = (s: number, i: number, inner: number, outer: number) => { const a = 60 - i * 12.4, b = 60 - i * 9; return `M${at(s, a + 3)} ${inner}L${at(s, a - 3)} ${outer}L${at(s, b - 2.4)} 152H${at(s, b + 2.4)}Z`; };
      return solid(`${NECKLINE}V152H14Z`, creamOver(c)) + bit(stripe(1, 0, 121.6, 121.6) + [1, -1].map((s) => stripe(s, 1, 117.4, 115.2) + stripe(s, 2, 114.4, 114.6) + stripe(s, 3, 115.4, 116.6)).join(""), c) + pen(NECKLINE, 4, c) + skirt(1) + skirt(-1);
    },
    back: (c) => solid("M27 104Q18 122 3 133Q-6 139 -2 145H122Q126 139 117 133Q102 122 93 104Z", c) + pen("M20 123Q15 132 5 138.6M100 123Q105 132 115 138.6M22 131Q20 138 15 141.4M98 131Q100 138 105 141.4", 1.7, light(c, 0.32)),
  },
  "striped-shirt": {
    own: [RED],
    draw: (c) =>
      solid("M18 119Q60 129 102 119V150H18Z", creamOver(c)) +
      [126, 134].map((y) => bit(`M18 ${y}Q60 ${y + 10} 102 ${y}V${y + 4}Q60 ${y + 14} 18 ${y + 4}Z`, c)).join(""),
  },
  // It goes around them and is tied in front. Cut to the front as a jacket is, a scarf looked like it was painted on (the owner said so, 29 December 2026), and so did the feathers.
  "silk-scarf": {
    own: [RED, "#A8203A"],
    draw: () => "",
    around: (left, c, trim) => {
      const pale = creamOver(c), band = wrap(left, 112.4, 124.4);
      return solid(band.whole, c) + pen(band.line(9), 1.6, pale) + band.turned(deep(c, 0.34)) + pen("M41 124.6Q36 121 29.6 120.4M56.4 127.4Q63 124.6 70 125.6M57 130.6Q62 129 67 129.4", 1.4, deep(c, 0.34)) +
        solid("M45.6 129Q35 131 29.6 138.6L38 145.4Q46 139.6 49 132Z", c, THIN) + solid("M49.4 131Q56 136 54.4 147L66 144.6Q65 134 53.4 128Z", c, THIN) +
        pen("M32.2 137.2L39.2 142.8M55.8 143.4L64.4 141.4", 1.4, pale) + bit(oval(40.4, 136.4, 1.4) + oval(44.6, 134.2, 1.2) + oval(57.2, 135.4, 1.4) + oval(60.6, 138.8, 1.3), pale) +
        solid("M43.6 126.4Q49 123.2 54.4 126.8Q56 131.6 53 134.6Q47 137 43.6 133Q42 129.4 43.6 126.4Z", trim, THIN) + pen("M46.6 128.4Q48.8 130 48.6 132.6", 1.3, light(trim, 0.5));
    },
  },
  "feather-boa": {
    own: ["#FF8CC3"],
    draw: () => "",
    // Down over both sides first, and then across the front.
    around: (left, c) => {
      const side = [[137.4, 6.8, 70], [129.4, 7.8, 25], [120.8, 8.2, 60]].flatMap(([y, r, a]) => [1, -1].map((s) => [60 - s * (60 - left(y) - 1), y, r, a + (s < 0 ? 40 : 0)] as const));
      const l = left(113) + 1, across = [0, 0.2, 0.42, 0.68].flatMap((t, i) => [1, -1].map((s) => [60 - s * (60 - l) * (1 - t), 113 + 13.4 * (1 - (1 - t) ** 2), 7.9, 15 + i * 35 + (s < 0 ? 20 : 0)] as const));
      return feathers(c, [...side, ...across, [60, 126.8, 8.2, 0]]);
    },
  },
  "chefs-jacket": {
    own: ["#FFFDF6"],
    draw: (c) => {
      const line = deep(c, 0.26);
      return solid("M14 116L41 113Q60 130 79 113L106 116V152H14Z", c) + pen("M44 118Q52 128 51 150", 2, line) +
        [[51.6, 131], [68.4, 131], [51.6, 139], [68.4, 139]].map(([x, y]) => bit(oval(x, y, 2.3), mix(c, "#1B1630", 0.78))).join("") +
        solid("M39.6 111.4Q60 126 80.4 111.4L82.6 117.4Q60 134.4 37.4 117.4Z", c, THIN) + pen("M39.4 114.4Q50 121.8 60 122.2", 2.1, "#4468C8") + pen("M60 122.2Q70 121.8 80.6 114.4", 2.1, RED) +
        pen("M75.6 129.4H84.6", 2, line) + pen("M80 128.6V124.8", 2.6, "#4468C8") + pen("M82.6 128.6V126", 1.8, RED);
    },
  },
} satisfies Record<string, Cloth>;

// ===== On their face =====

/** What's seen through a lens: darker on top. */
const lens = (d: string, low: string, c: string) => bit(d, c) + bit(low, light(c, 0.26));
/** A bit of light on a lens. */
const shine = (x: number, y: number, tall = 7) => pen(`M${x} ${y}l${num(tall * 0.42)} ${-tall}`, 1.7, CREAM, 0.7);
const both = (draw: (at: (x: number) => number) => string) => draw((x) => x) + draw((x) => 120 - x);
/** Three pairs (the owner asked for some, with pictures, 28 December 2026). Nobody can see through them, and none has a brand on it. */
export const GLASSES = {
  "cream-shades": () =>
    solid(`M28.6 ${EY - 13.4}Q36 ${EY - 10.6} 45 ${EY - 10.4}Q54 ${EY - 10} 60 ${EY - 6.6}Q66 ${EY - 10} 75 ${EY - 10.4}Q84 ${EY - 10.6} 91.4 ${EY - 13.4}Q92 ${EY + 11} 74 ${EY + 11}Q64.4 ${EY + 11} 62.4 ${EY}Q60 ${EY - 2} 57.6 ${EY}Q55.6 ${EY + 11} 46 ${EY + 11}Q28 ${EY + 11} 28.6 ${EY - 13.4}Z`, "#FFF4D6", THIN) +
    both((x) => lens(`M${x(35.2)} ${EY - 5.4}Q${x(36.4)} ${EY - 7.2} ${x(45)} ${EY - 7}Q${x(54.6)} ${EY - 6.8} ${x(55.2)} ${EY - 2}Q${x(54.6)} ${EY + 7.4} ${x(46)} ${EY + 7.4}Q${x(35.4)} ${EY + 7.4} ${x(35.2)} ${EY - 5.4}Z`, `M${x(36.6)} ${EY + 1.4}H${x(54.8)}Q${x(53)} ${EY + 7.4} ${x(46)} ${EY + 7.4}Q${x(38.6)} ${EY + 7.4} ${x(36.6)} ${EY + 1.4}Z`, "#6E4330")) +
    shine(41.6, EY + 3) + shine(69.4, EY + 3),
  "gold-shades": () =>
    solid(`M28.8 ${EY - 12}L57.4 ${EY - 7.6}H62.6L91.2 ${EY - 12}L85.8 ${EY + 7.8}Q85.2 ${EY + 9.8} 83 ${EY + 9.8}H69Q67 ${EY + 9.8} 66.4 ${EY + 7.8}L64 ${EY - 1}H56L53.6 ${EY + 7.8}Q53 ${EY + 9.8} 51 ${EY + 9.8}H37Q34.8 ${EY + 9.8} 34.2 ${EY + 7.8}Z`, "#2F1B2C", THIN) +
    both((x) => lens(`M${x(35)} ${EY - 7}L${x(54.8)} ${EY - 4}L${x(51.2)} ${EY + 6.6}H${x(38.4)}Z`, `M${x(37)} ${EY + 0.8}H${x(53.2)}L${x(51.2)} ${EY + 6.6}H${x(38.4)}Z`, "#54405A")) +
    strap(`M29.6 ${EY - 11.7}L57.4 ${EY - 7.6}H62.6L90.4 ${EY - 11.7}`, 2, GOLD, HAIR) + shine(41.8, EY + 3) + shine(69.4, EY + 3),
  "oval-shades": () =>
    solid(`M60 ${EY - 5}Q65 ${EY - 11.4} 74 ${EY - 11.4}C83.6 ${EY - 11.4} 88.6 ${EY - 6.4} 88.6 ${EY}C88.6 ${EY + 6.4} 83.6 ${EY + 11.4} 74 ${EY + 11.4}Q65 ${EY + 11.4} 62 ${EY + 4.4}Q60 ${EY + 2.6} 58 ${EY + 4.4}Q55 ${EY + 11.4} 46 ${EY + 11.4}C36.4 ${EY + 11.4} 31.4 ${EY + 6.4} 31.4 ${EY}C31.4 ${EY - 6.4} 36.4 ${EY - 11.4} 46 ${EY - 11.4}Q55 ${EY - 11.4} 60 ${EY - 5}Z`, "#9C2743", THIN) +
    both((x) => lens(oval(x(46), EY, 9.8, 6.9), `M${x(36.6)} ${EY + 1.6}H${x(55.4)}Q${x(53)} ${EY + 6.9} ${x(46)} ${EY + 6.9}Q${x(39)} ${EY + 6.9} ${x(36.6)} ${EY + 1.6}Z`, "#5B5468")) +
    pen(`M36 ${EY - 5.8}Q39.6 ${EY - 9} 44.6 ${EY - 9.2}`, 1.6, "#E0748C") + shine(42, EY + 2.6, 6) + shine(70, EY + 2.6, 6),
  hearts: () => pen(`M57 ${EY - 2}H63`, 2.2, "#C2456B") + pair((x) => solid(heartD(x, EY, 9), "#F0559A", HAIR) + bit(heartD(x, EY, 5.2), "#8E2F50")),
  // Their eyes show through it, so a shut one still does.
  "lace-mask": ({ mood: m, x: gx, y: gy, lid = 0 }: Face) =>
    solid(`M26 ${EY - 17}Q34 ${EY - 11.6} 46 ${EY - 13}Q55 ${EY - 13.6} 60 ${EY - 7.4}Q65 ${EY - 13.6} 74 ${EY - 13}Q86 ${EY - 11.6} 94 ${EY - 17}Q94.6 ${EY + 2} 85 ${EY + 8.6}Q72 ${EY + 14} 64 ${EY + 5}Q60 ${EY + 2} 56 ${EY + 5}Q48 ${EY + 14} 35 ${EY + 8.6}Q25.4 ${EY + 2} 26 ${EY - 17}Z`, "#3A2C44", THIN) +
    both((x) => pen(`M${x(30)} ${EY - 10}Q${x(33)} ${EY - 3} ${x(38.6)} ${EY - 4.4}Q${x(40.6)} ${EY - 8.4} ${x(36.6)} ${EY - 8}M${x(32)} ${EY + 1.4}Q${x(36)} ${EY + 7} ${x(41)} ${EY + 8}`, 1.4, "#D9BFE6") + bit([[43.6, EY - 10], [49, EY - 10.6], [54, EY - 9]].map(([a, b]) => oval(x(a), b, 1.1)).join(""), "#D9BFE6")) +
    solid(oval(60, EY - 3.4, 2.6, 3.2), GOLD, 1.3) +
    pair((x) => (m === "out" || lid > 0.5 ? pen(`M${x - 4.4} ${EY}Q${x} ${EY + 4} ${x + 4.4} ${EY}`, 2.3, CREAM) : ball(x, EY, 5.8, gx * 2.2, gy * 1.9, 2.6))),
};

const LIPS = "#C4123F";
const kiss = solid("M-7 .2Q-3.6 -5.4 0 -2.9Q3.6 -5.4 7 .2Q3.4 -.6 0 .5Q-3.4 -.6 -7 .2ZM-6.2 1.5Q-3 1 0 2.1Q3 1 6.2 1.5Q3.8 6.4 0 6.4Q-3.8 6.4 -6.2 1.5Z", LIPS, 1.1);
export const FACES = {
  "kiss-marks": () => turn(`translate(${cheek(-1, 21.6)} 107) rotate(-18)`, kiss) + turn(`translate(${cheek(1, 22)} 105.4) rotate(14)`, kiss),
};

// ===== In their hand =====

const GLASS = "#D8F0F2", BAKED = "#E8A24A", CRISP = "#B8672A", GREEN = "#2F6B4A", FOIL = "#F2BE3A", LABEL = "#FFF1CF";
const CASE = { gray: "#C7CFDA", skin: "#4A3440", lens: "#2F3E63" };

/** Where one wrap of a croissant goes under the next: where it starts on top, how it bends, and where it ends on the inside. */
type Seam = readonly [top: readonly [number, number], bend: readonly [number, number], end: readonly [number, number]];
const SEAMS: Seam[] = [[[-26.6, -13.4], [-28, -3.4], [-19.8, 4.8]], [[-9.4, -27.6], [-19, -13.6], [-10, -4]], [[19.4, -23.6], [24, -12], [14.4, -3.2]], [[30, -10], [30.6, -1.6], [23.2, 5.4]]];
const along = ([p, q, r]: Seam, u: number) => [0, 1].map((k) => (1 - u) ** 2 * p[k] + 2 * u * (1 - u) * q[k] + u * u * r[k]) as [number, number];
/** The same, `by` further over, and a little uneven, because it's made of flakes. */
const flaky = (seam: Seam, by: number, start = 0, stop = 1) =>
  "M" + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const [x, y] = along(seam, start + ((stop - start) * i) / 8); return `${num(x + by + [0, 0.5, 0.9, -0.3, 0.3, 0.8, -0.2, 0.5, 0][i] * Math.sign(by || 1))} ${num(y)}`; }).join("L");
/** The layers in the wrap between two seams: how far over from the first each is, where along it it starts and stops, and whether it's a dark one. The top of the wrap is `rise` higher in the middle. */
const layers = (from: Seam, to: Seam, rise: number, at: readonly (readonly [over: number, start: number, stop: number, dark?: 1])[]) =>
  [0, 1].map((dark) => pen(at.filter((l) => !!l[3] === !!dark).map(([t, start, stop]) => {
    const between = from.map((p, k) => p.map((v, xy) => v + (to[k][xy] - v) * t - (xy && k < 2 ? rise * Math.sin(Math.PI * t) * (k ? 0.5 : 1) : 0))) as unknown as Seam;
    return "M" + [0, 0.25, 0.5, 0.75, 1].map((n) => along(between, start + (stop - start) * n).map(num).join(" ")).join("L");
  }).join(""), dark ? 1.4 : 1.5, dark ? CRISP : "#FFDC9A", dark ? 0.9 : 1)).join("");
/** A croissant with that many bites out of it. It's one shape with a few uneven wraps in it: made of one roll after another, it looked like the same shape pasted over and over. The owner asked for it to be flaky, so it has layers and ragged edges. */
const croissant = (bites: 0 | 1 | 2) => {
  const ink = inkOf(BAKED), toasted = (d: string) => bit(d, CRISP, 0.62), soft = (d: string) => bit(d, "#FFEBC0") + pen(d, 1.2, CRISP, 0.8);
  // From the top of the middle to the inside, down one side and back up the other.
  const right = bites ? "M17.6 -26.4Q12.4 -19.4 19.4 -14.8Q11.6 -11.4 14.8 -3.4C11 -5 7.4 -5.7 3.6 -5.8" : "M19.4 -23.6C23 -23.6 25.8 -22.2 27.8 -20L29.6 -20.4C31.6 -17 31.4 -13 30 -10C33 -8.4 34.8 -5.4 35.6 -2.2L37 -1.6C37.2 2.4 36 5.6 33.6 8.6C30.4 13 25.6 11.4 24 7C21 -.6 13 -5.4 3.6 -5.8";
  const left = bites > 1 ? "C-1.4 -6 -6 -5.4 -10 -4Q-7.4 -10.6 -13.6 -14.4Q-6 -18.6 -10.4 -26.8" : "C-8 -6.2 -17.4 -.8 -21 7.4C-23.6 12.4 -29 14 -32 9.6C-34.6 6 -35.6 2 -35.4 -1.8L-36.6 -2.8C-35 -7.8 -31.6 -11.2 -26.6 -13.4C-26.4 -17 -25 -20 -22.8 -22.4L-23.4 -24.2C-19.4 -27.4 -14.4 -28.4 -9.4 -27.6";
  const whole = `${right}${left}${bites > 1 ? "C-6.4 -30.6 -2.6 -32.4 1.6 -32.8L2.8 -34.2C8.6 -34 14 -31 17.6 -26.4" : bites ? "C-5.8 -31.2 -2 -32.9 2.2 -33.1L3.4 -34.5C9 -34 14 -31 17.6 -26.4" : "C-5.8 -31.2 -2 -33.1 2.4 -33.3L3.8 -34.9C11.4 -34.6 17 -30 19.4 -23.6"}Z`;
  const [a, b, c, d] = SEAMS;
  /** Where a wrap ends, with the layers under it showing past it, each a step further. */
  const edge = (seam: Seam, side: number) => pen(flaky(seam, side * 2.4, 0.12, 0.92), 3, "#FFE0A6") + pen(flaky(seam, side * 2.5, 0.1, 0.9), 1, CRISP) + pen(flaky(seam, side * 4.4, 0.24, 0.82), 1.2, CRISP, 0.8) + pen(flaky(seam, 0), 1.9, ink);
  /** Where the top layer has come off, with the paler one under it showing and what's left curling up along one side. */
  const patch = (x: number, y: number, turned: number, k = 1) =>
    turn(`translate(${x} ${y}) rotate(${turned}) scale(${k})`, bit("M-5.4 -.4L-3.4 -2.6L-.6 -2L1.6 -3.4L5.6 -1.6L4.4 .8L5 2.4L1.4 2.2L-1 3.4L-3.4 2Z", "#FFE6B4") + pen("M-5.4 -.4L-3.4 -2.6L-.6 -2L1.6 -3.4L5.6 -1.6", 1.5, ink) + pen("M-3 .4Q0 -.6 3 .4", 1.1, CRISP, 0.8));
  return turn("translate(-1.4 .8) rotate(-9) scale(.77)",
    solid(whole, BAKED, THIN) +
    toasted(bites ? "M-4 -29.6C0 -32.4 8 -32 13.4 -27.6C12 -24.4 6 -24.4 2 -25.4C-2 -26.4 -4.4 -27.4 -4 -29.6Z" : "M-5 -30C1 -33.6 11 -32.4 15.6 -26C13 -23 7 -24 2 -25.4C-2.4 -26.6 -5.4 -27.6 -5 -30Z") +
    (bites > 1 ? "" : toasted("M-24.4 -16.4C-23 -22 -17.6 -26 -12 -25.6C-13.4 -21.6 -18.4 -17 -24.4 -16.4Z M-33.6 -2C-33.4 -7 -30.4 -10.6 -27.4 -11.4C-27 -7.6 -29.6 -3.4 -33.6 -2Z")) +
    (bites ? "" : toasted("M21.6 -21.6C26 -20.6 28.8 -17 28.6 -12.6C24.6 -13.8 21.8 -17 21.6 -21.6Z M30.6 -7.8C33.6 -6 35 -2.6 34.8 .4C32 -1 30.2 -4.2 30.6 -7.8Z")) +
    layers(b, c, 6.6, bites ? [[0.24, 0.1, 0.86], [0.38, 0.34, 0.86, 1], [0.54, 0.16, 0.7], [0.68, 0.36, 0.88, 1]] : [[0.14, 0.12, 0.6], [0.26, 0.3, 0.86, 1], [0.4, 0.1, 0.78], [0.54, 0.34, 0.88, 1], [0.68, 0.14, 0.84], [0.84, 0.3, 0.86, 1]]) +
    (bites > 1 ? "" : layers(a, b, 4.6, [[0.3, 0.12, 0.6], [0.52, 0.3, 0.86, 1], [0.76, 0.1, 0.5]]) + pen("M-33 .6Q-32.6 5.6 -28.6 9.6M-29.6 -5.4Q-29.6 1.6 -25.4 7.6", 1.4, "#FFDC9A")) +
    (bites ? "" : layers(c, d, 4, [[0.34, 0.14, 0.62], [0.66, 0.3, 0.86, 1]]) + pen("M34.4 3.4Q33.6 6.4 31.4 8.6", 1.4, "#FFDC9A")) +
    (bites > 1 ? "" : edge(b, -1) + edge(a, -1)) + (bites ? "" : edge(c, 1) + edge(d, 1)) +
    // What's soft inside, where it has been bitten.
    (bites ? soft("M17.6 -26.4Q12.4 -19.4 19.4 -14.8Q11.6 -11.4 14.8 -3.4L10.4 -4.9Q6.4 -11.4 13 -15.6Q7.4 -20.4 13 -29.6Z") : "") +
    (bites > 1 ? soft("M-10.4 -26.8Q-6 -18.6 -13.6 -14.4Q-7.4 -10.6 -10 -4L-5.4 -5.2Q-3 -11 -8 -14.8Q-1.6 -19.4 -5.6 -29.6Z") : "") +
    patch(bites ? 3 : 5.4, -23.4, 8) + (bites > 1 ? "" : patch(-20.6, -13.4, -56, 0.86)) + (bites ? "" : patch(26.6, -14, 62, 0.62)) +
    pen(whole, THIN, ink));
};

const heart = (x: number, y: number, r: number, c = RED) => solid(heartD(x, y, r), c, HAIR);
/** The back of it is made to look like an old camera. */
const PHONE = turn("rotate(8)",
  strap("M-10 -8Q-21 2 -14 13Q-9 19 -6 10", 2, "#8A4B3A", HAIR) +
  solid(tile(4, -49.5, 8, 5, 1.6), GOLD, HAIR) +
  solid(tile(-12.5, -46, 27, 48, 5.4), CASE.gray) + bit(tile(-11, -35.4, 24, 27.4, 0.5), CASE.skin) +
  pen("M-11 -35.6H13M-11 -7.8H13", 1.5, inkOf(CASE.gray)) +
  solid(tile(-8.6, -43, 8.4, 5.4, 1.4), GLASS, 1.4) + solid(oval(8.4, -40.2, 2.6), RED, 1.3) +
  solid(oval(1, -21.6, 10.4), CASE.gray, THIN) + solid(oval(1, -21.6, 6.8), CASE.lens, HAIR) + bit(oval(-1.4, -24.2, 2), CREAM) + bit(oval(3, -19.4, 1), CREAM, 0.7) +
  pen("M-6.4 -3.2H8.4", 1.8, deep(CASE.gray, 0.3)) +
  hidden("flash", solid(starD(-4.4, -40.4, 15, 0.36), "#FFF6D6", THIN)));

const NECK = "M-4.4 -31V-22Q-10.6 -17 -10.6 -9V9Q-10.6 12.6 -7 12.6H8Q11.6 12.6 11.6 9V-9Q11.6 -17 5.4 -22V-31Z";
const CORK = solid("M-3.6 -38.4Q-3.8 -42 -6 -43.4Q-6 -48.6 .5 -48.6Q7 -48.6 7 -43.4Q4.8 -42 4.6 -38.4Z", "#D9A56B", THIN) + pen("M-3 -45.4Q.5 -47 4 -45.4", 1.5, "#F0CD9A");
/** With its cork in, and how it is once that has gone (`cork`, toss.tsx). */
const BOTTLE = turn("rotate(12) translate(0 -13) scale(.94)",
  part("cork", CORK) + solid(NECK, GREEN) + pen("M-6.6 -13Q-7.4 -10 -7.2 -5", 2.4, "#6FAE86") +
  solid("M-5.2 -39H6.2L7 -25Q7 -21.4 .5 -20Q-6 -21.4 -6 -25Z", FOIL, THIN) + pen("M-5.6 -33.6H6.6", 1.5, deep(FOIL, 0.4)) +
  solid("M-10.6 -10.4Q.5 -7.6 11.6 -10.4V4.4Q.5 7 -10.6 4.4Z", LABEL, HAIR) + heart(0.5, -2.8, 4.4, ROSE) +
  hidden("froth", solid(oval(-4.6, -40.6, 4.4) + oval(5.6, -41, 4.6) + oval(0.4, -44.6, 5.2), "#FFF6D6", HAIR) + bit(oval(-4.6, -40.6, 4) + oval(5.6, -41, 4.2) + oval(0.4, -44, 4.8), "#FFF6D6")));

/**
 * The big bottle in the tray (tools.tsx), lying flat with its mouth to the left, at `MOUTH` from the middle (shared/bubbly.ts). Its cork goes when it's taken out, and it foams while it sprays.
 * Its heart is the right way up when it's held.
 */
export const BUBBLY =
  part("cork", solid("M-52 -4.8H-58Q-60 -9 -65.4 -9Q-71 -9 -71 0Q-71 9 -65.4 9Q-60 9 -58 4.8H-52Z", "#D9A56B", THIN) + pen("M-67 -4.6Q-68.6 0 -67 4.6", 2, "#F0CD9A")) +
  solid("M-8 -18H40Q50 -18 50 -9V9Q50 18 40 18H-8Q-20 17 -27 8L-50 6.6V-6.6L-27 -8Q-20 -17 -8 -18Z", GREEN) + pen("M-9 -11.4Q-16 -10.6 -21 -5.6M41 -11.6H36", 3.2, "#6FAE86") +
  solid("M-50 -7.8L-27 -9.4Q-21.6 0 -27 9.4L-50 7.8Z", FOIL, THIN) + solid(tile(-55, -8.4, 7, 16.8, 2.4), light(FOIL, 0.4), HAIR) + pen("M-41 -7.6V7.6", 2, deep(FOIL, 0.4)) +
  solid("M0 -18H32Q28.4 0 32 18H0Q-3.6 0 0 -18Z", LABEL, THIN) + pen("M3.6 -14.4Q.8 0 3.6 14.4M27.4 -14.4Q25 0 27.4 14.4", 1.5, FOIL) + turn("translate(14.6 0) rotate(-90)", heart(0, 0, 8.4, ROSE)) +
  hidden("froth", solid(oval(-56, -7, 6.2) + oval(-56, 7.4, 6) + oval(-62, 0, 6.8), "#FFF6D6", THIN) + bit(oval(-56, -7, 5.6) + oval(-56, 7.4, 5.4) + oval(-61, 0, 6.6), "#FFF6D6"));

const SCENT = "#F58CB8";
const BULB = solid(oval(-15.4, -27, 7, 8), ROSE, THIN) + bit(oval(-17.8, -30, 1.8, 2.2), CREAM, 0.85);
const PINCHED = solid("M-15 -34.6Q-9.4 -33.6 -10.6 -29.6Q-13 -27 -10.4 -24Q-9.4 -19.6 -15.4 -19Q-21.6 -19.6 -20.4 -24Q-17.8 -27 -20.2 -29.6Q-21 -33.6 -15 -34.6Z", ROSE, THIN);
/** A cut-glass bottle, with a bulb that's squeezed. It sprays to the right. */
const PERFUME = turn("translate(2 -2)",
  strap("M-1 -37.4Q-11 -43 -15 -35", 2.4, GOLD, HAIR) +
  // The tassel, then the bulb.
  pen("M-16.4 -18L-18.4 -9.6M-15.4 -18V-8.8M-14.4 -18L-12.4 -9.6", 2, "#B4356F") + solid(oval(-15.4, -18.4, 2.2), GOLD, 1.3) +
  part("bulb", BULB) + hidden("pinched", PINCHED) +
  solid("M-3 -34H7V-29H-3Z", GOLD, HAIR) + solid("M-3.4 -40.6H8L12.6 -39V-36.4L8 -34.8H-3.4Z", GOLD, HAIR) +
  solid("M-6 -30H10L17 -22V-3L12 2H-8L-13 -3V-22Z", GLASS) +
  bit("M-10.6 -17.6Q-4 -20 2 -17.6T14.6 -17.6V-4.2L11 -.6H-7L-10.6 -4.2Z", SCENT) + pen("M-6 -28.4L-10.8 -22.6V-4M-10.8 -22.6H14.8M14.8 -22.6L10 -28.4", 1.4, "#8FB6C4") +
  solid(heartD(2, -10, 5.6), LABEL, HAIR) + pen("M-7.2 -14V-7", 2, CREAM));
/** What has popped off the bottle on Now (props.tsx). */
export const POPPED = turn("translate(-.5 43.5)", CORK);
/** One of the crumbs that a pigeon comes for, so big. */
export const flake = (r: number) => solid(`M${num(-r)} ${num(r * 0.3)}L${num(-r * 0.4)} ${num(-r * 0.8)}L${num(r * 0.7)} ${num(-r * 0.6)}L${num(r)} ${num(r * 0.4)}L${num(-r * 0.2)} ${num(r * 0.8)}Z`, BAKED, 1.4);
/** The colors of what comes out of the two bottles: all of it, its edge, where the light is on it, and where it's deeper. */
export const WET = { champagne: ["#FFE291", "#9A6A1C", "#FFFBE6", "#F7C95C"], perfume: ["#FFC4DC", "#B94F87", "#FFF2F8", "#F48DB9"] } as const;
/** The same for a ribbon of scent: the ones in front, and the soft ones. */
export const AIRY = { front: ["#F7A9CB", "#C2568C"], soft: ["#FBC3DB", "#D57BA6"] } as const;
/** An omelette, folded over, with herbs in it. */
export const OMELETTE = solid("M-12.9 .6Q-10.5 -10 1.5 -9.6Q12.9 -8.6 13.1 2Q12.9 9 1.5 6.6Q-13.9 11 -12.9 .6Z", "#FFD24A", THIN) + pen("M-9.5 2.6Q.5 -1.4 10.1 1.6", 1.8, "#E09A22") + pen("M-5.5 -4l2 -1.6M1.5 -5.4l2.2 1.4M6.9 -2.6l1.6 -1.8M-1.9 4l2 1M4.5 3.6l1.8 -1.2", 1.7, "#4F9440");
const macaron = (y: number, c: string, tip: number) =>
  turn(`translate(1 ${y}) rotate(${tip})`, solid("M-13.4 6.4Q-15 1.4 -11.6 1.6H11.6Q15 1.4 13.4 6.4Q0 8.6 -13.4 6.4Z", c, THIN) + solid("M-12.4 -.6H12.4V2.6H-12.4Z", light(c, 0.72), 1.3) + solid("M-14 -.4Q-14.6 -9.8 0 -9.8Q14.6 -9.8 14 -.4Q12 1 10 -.2Q7.6 1.2 5 0Q2.4 1.2 0 0Q-2.4 1.2 -5 0Q-7.6 1.2 -10 -.2Q-12 1 -14 -.4Z", c, THIN) + pen("M-8.6 -5Q-5.4 -7.4 -1 -7.4", 1.8, light(c, 0.66)));
const STACK = [[-9, "#A4D07A", 0], [-25, "#F59AC1", -4], [-41, "#B79AF0", 5]] as const;
const macarons = (n: number) => turn("translate(0 -1)", STACK.slice(0, n).map(([y, c, tip]) => macaron(y, c, tip)).join(""));
/** Each of them by itself, from the bottom one to the top one, on its way to a mouth. */
export const MACARONS = STACK.map(([, c, tip]) => turn("translate(-1 1.4)", macaron(0, c, tip)));
const noteHead = (x: number, y: number, c: string) => turn(`translate(${x} ${y}) rotate(-20)`, solid(oval(0, 0, 5.6, 4.3), c, THIN));
/** What comes up out of a microphone. */
export const NOTES = [
  strap("M2.6 7V-12Q4.6 -5.6 10 -3", 2.6, RED, THIN) + noteHead(-2, 8, RED),
  strap("M-5 8V-10L10 -13V5", 2.6, "#5B7DFF", THIN) + strap("M-5 -9.4L10 -12.4", 4.4, "#5B7DFF", THIN) + noteHead(-9.4, 9, "#5B7DFF") + noteHead(5.6, 6, "#5B7DFF"),
  strap("M4 8V-12", 2.6, "#1FB5A6", THIN) + noteHead(-0.6, 9, "#1FB5A6"),
];
export const HANDS = {
  champagne: { draw: () => BOTTLE },
  perfume: { draw: () => PERFUME },
  "camera-phone": { draw: () => PHONE },
  // What's in the pan flies up when it's flipped, and it's gone from here until it's back.
  "omelette-pan": {
    draw: () =>
      turn("rotate(10)", solid("M-3.4 9V-17H4.4V9Q.5 12 -3.4 9Z", "#8A5A3C", THIN) + bit(oval(0.5, 6, 1.3), CREAM) + solid(oval(0.5, -34.6, 20.4), "#4A4453") + solid(oval(0.5, -34.6, 15.6), "#675F74", HAIR) +
        part("omelette", turn("translate(.5 -37)", OMELETTE))),
  },
  microphone: {
    draw: () =>
      turn("rotate(-16)", solid("M-5 -20H7L4.4 11Q1 13.4 -2.4 11Z", "#5B4A66", THIN) + pen("M-1.4 -15L-.4 6", 1.8, "#A794B4") + solid(tile(-7, -24.6, 16, 6, 2), GOLD, HAIR) + solid(oval(1, -35, 11.4, 12), "#C7CFDA", THIN) +
        pen("M-8.6 -39.6Q1 -34.6 10.6 -39.6M-10 -33.6Q1 -28.4 12 -33.6M-3.6 -45.6Q-7 -35 -3.6 -24.8M5.6 -45.6Q9 -35 5.6 -24.8", 1.4, "#7F8AA0")),
  },
  // Eaten from the top, one at a time.
  macarons: { draw: () => part("slice", part("left0", macarons(3)) + hidden("left1", macarons(2)) + hidden("left2", macarons(1))) },
  baguette: {
    draw: () =>
      turn("rotate(14)", solid("M-6.6 8Q-8 -30 -6 -52Q-4 -61 1 -61Q6.6 -60.6 8 -52Q10 -30 8 8Z", "#E2A04C") + [-52, -41.6, -31.2].map((y) => solid(`M-3.6 ${y + 5.4}Q.6 ${y - 2.4} 6 ${y - 2.6}Q4 ${y + 4.6} -3.6 ${y + 5.4}Z`, "#FBDDA0", 1.4)).join("") +
        solid("M-10 -21L-6.4 -18L-2.6 -22L1 -18L4.6 -22L8.4 -18L12 -21L9.6 11H-7.6Z", CREAM, THIN) + bit("M-9 -8.6H11L10.6 -4.6H-8.7Z", "#4468C8") + bit("M-8.6 -1.4H10.4L10.1 2.6H-8.3Z", RED)),
  },
  // Eaten as the pizza is, so what's left of it has the same names.
  croissant: { draw: () => part("slice", part("left0", croissant(0)) + hidden("left1", croissant(1)) + hidden("left2", croissant(2))) },
} satisfies Record<string, Held>;

// ===== On their feet =====

const PINK = "#E23D8B";
export const SHOES = {
  // The foot goes in first: over the arch and under the strap, that's what shows.
  "platform-heels": (skin) =>
    solid("M-4 -20V-9.4Q-7 -6 -6.6 -.6L-3 9H9V2.8Q5.4 -2.6 4 -9.4V-20Z", skin, THIN) + solid("M-8.4 1L-7.4 15H-2.4L-.6 7.6Z", deep(PINK, 0.18), THIN) + solid(tile(3.4, 11, 16.6, 4.4, 1.8), deep(PINK, 0.18), THIN) +
    solid("M-7 -2.6Q-9.4 3 -6.4 6.6Q1 8.6 5 11.4H18.6Q21.6 11 20.2 7.6Q14 4.6 7.6 -1.6Q1 5 -7 -2.6Z", PINK, THIN) + strap("M-6.4 -6.8Q0 -4.8 6 -7", 2.6, PINK, HAIR) + bit(oval(4.8, -6.6, 1.4), GOLD),
  "ankle-boots": (skin) => BARELEG(skin) + boot("#8A4B3A"),
  "ballet-flats": (skin) =>
    solid("M-4 -20V.6Q-7 3.6 -6.4 9L-4 13H14.6L13.4 7.4Q5.4 5.4 4 -.6V-20Z", skin, THIN) + solid("M-7.6 4.4Q-9.4 11 -7 15H17Q21.4 14.4 19 10.4Q14.6 6.6 9.4 6.8Q2 12 -3.4 5.6Q-5.4 2.6 -7.6 4.4Z", RED, THIN) + pen("M-6.6 14.4H17", 1.6, deep(RED, 0.4)) +
    solid("M11.6 7.4L6.8 4V9.8ZM11.6 7.4L16.4 4.6V10Z", RED, 1.3) + bit(oval(11.6, 7.3, 1.5), deep(RED, 0.4)),
  // Only the right one, and it smells.
  "stepped-in-it": (skin, side) => {
    const c = "#1FB5A6", pump = solid("M-4 -20V-2Q-7 2 -6.4 8L6 12H14V7.4Q5.4 4.6 4 -2V-20Z", skin, THIN) + solid("M-7.6 4.6L-6.6 15H-2.6L-1.4 9Z", deep(c, 0.24), THIN) + solid("M-7.4 1.6Q-9 6.4 -6.8 9.4Q1 10.6 5 15H17Q21.6 14.4 19 10.4Q14 6.2 9.6 6.4Q1.4 11 -7.4 1.6Z", c, THIN);
    if (side < 0) return pump;
    const P = "#8A5A34";
    return turn("translate(0 -5) rotate(-7)", pump) + solid("M-1.4 15Q-4 9.8 2 9.4Q8 7.4 13 9Q19 6 21.4 8.6Q27 8.4 26.6 12Q29.4 15 25 15Z", P, THIN) + pen("M4 12Q9 10.6 13.4 12.4", 1.5, light(P, 0.5)) + pen("M25 4.6q2.6 -2.8 0 -5.6q-2.6 -2.8 0 -5.6M31 6q2.2 -2.4 0 -4.8q-2.2 -2.4 0 -4.8", 1.6, "#7FA648");
  },
} satisfies Record<string, Shoe>;

// ===== Its title, and seeing who was right =====

/** The Eiffel Tower, standing at 0, 0 and 100 high. */
const tower = (c: string) => {
  const beams = deep(c, 0.34);
  return solid("M-29 0Q-9.6 -26 -5 -72L-2.6 -90V-100H2.6V-90L5 -72Q9.6 -26 29 0H15.4Q9 -13 0 -13Q-9 -13 -15.4 0Z", c, THIN) +
    pen("M-20.6 -10.6L-9.4 -19L-14.4 -23.4M20.6 -10.6L9.4 -19L14.4 -23.4M-8.6 -36L6 -44L-6.4 -52L5 -60L-4.6 -68M8.6 -36L-6 -44L6.4 -52L-5 -60L4.6 -68", 1.5, beams) +
    solid(tile(-18.6, -29, 37.2, 5, 1.2), c, HAIR) + solid(tile(-10.4, -74.6, 20.8, 4.4, 1.2), c, HAIR);
};
const BERET = HATS.beret.draw({ tint: RED } as Worn);
export const TITLE: ShowTitle = {
  lines: ["Emily in", "Paris"],
  ground: "#24357A",
  ink: "#FFC6D9",
  bob: 0.9,
  left: turn("translate(-2 26) scale(.53)", tower(GOLD)) + turn("translate(15 -13) rotate(12)", heart(0, 0, 6, ROSE)),
  right: turn("translate(-2 22) scale(.96)", PIGEON) + turn("translate(12 -14.6) rotate(8) scale(.34)", BERET),
};

const EVENING = "#2A3570", STONE = "#665680", LEDGE = "#C9B7D6", ZINC = "#51619A", LAMP = "#FFD98A", IRON = "#241F45", SHUTTER = "#7FA3C7";
/** One of a pair of shutters, `x` across: its slats, and the frame around them. */
const shutter = (x: number, wide: number) => solid(tile(x, -13, wide, 156, 1.6), SHUTTER, THIN) + pen([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `M${x + 4} ${-4 + i * 14}H${x + wide - 4}`).join(""), 2, deep(SHUTTER, 0.4));
const chimney = (x: number, y: number) => solid(tile(x - 19, y, 38, 46, 1), mix(STONE, "#E08A5B", 0.35), THIN) + [-10, 2, 14].map((d) => solid(tile(x + d - 5.4, y - 13, 8, 14, 1.4), "#D9784F", HAIR)).join("");
const attic = (x: number, on: boolean) => solid(`M${x - 16} 348V316Q${x} 296 ${x + 16} 316V348Z`, LEDGE, THIN) + bit(`M${x - 10} 344V319Q${x} 306 ${x + 10} 319V344Z`, on ? LAMP : "#1D2450") + pen(`M${x} 310V344M${x - 10} 328H${x + 10}`, 1.8, LEDGE);
/** The top floors of a building in Paris, in the evening. Everybody is at their own window over a balcony, and whoever is out has the light go off and the shutters pulled to. */
export const SCENE: Scene = {
  ground: EVENING,
  ink: CREAM,
  board: "#FFE3EC",
  letters: "#8E1F4A",
  back:
    [[196, 60], [396, 92], [184, 158], [424, 206], [272, 40], [70, 240], [540, 262], [20, 170], [584, 120], [120, 110], [492, 60]].map(([x, y], i) => bit(starD(x, y, 3.2 + (i % 3), 0.4), "#FFF3CF", 0.8)).join("") +
    bit("M-20 216Q30 198 84 210Q120 188 172 206Q204 202 226 218H-20ZM380 180Q420 162 462 174Q506 156 552 172Q590 166 620 178V190H380Z", light(EVENING, 0.12)) +
    turn("translate(300 306) scale(2.4)", tower(mix(GOLD, STONE, 0.45)) + [[-12, -14], [12, -14], [-7, -34], [7, -34], [0, -47], [-3.4, -60], [3, -68], [0, -84], [-22, -5], [22, -5]].map(([x, y]) => bit(oval(x, y, 1.1), "#FFF6D6")).join("")) +
    [66, 214, 392, 548].map((x, i) => chimney(x, i % 2 ? 272 : 258)).join("") +
    solid("M-20 366V312Q-10 292 10 292H590Q610 292 620 312V366Z", ZINC, THIN) + pen(Array.from({ length: 24 }, (_, i) => `M${i * 27 - 8} 296V364`).join(""), 1.6, deep(ZINC, 0.22)) +
    [30, 120, 210, 300, 390, 480, 570].map((x, i) => attic(x, i % 3 !== 1)).join("") +
    solid("M-20 1100V372H620V1100Z", STONE) + pen(Array.from({ length: 21 }, (_, i) => `M-20 ${408 + i * 32}H620`).join(""), 1.6, deep(STONE, 0.2)) +
    solid("M-20 354H620V372H-20Z", LEDGE, THIN) + pen(Array.from({ length: 33 }, (_, i) => `M${i * 20 - 14} 374V380`).join(""), 5, LEDGE),
  behind:
    solid(tile(-9, -23, 138, 173, 4), LEDGE) + solid(tile(34, -30, 52, 11, 3), LEDGE, THIN) + bit(tile(1, -13, 118, 156, 2), "#1D2450") +
    // Folded back, so what somebody's holding goes in front of them.
    `<g class="lit">${bit(tile(1, -13, 118, 156, 2), LAMP) + shutter(-14, 14) + shutter(120, 14)}</g><g class="won">${bit(tile(1, -13, 118, 156, 2), "#FFF0B8")}</g>`,
  before:
    `<g class="shut">${bit(tile(1, -13, 118, 156, 2), "#141A3D", 0.6) + shutter(-10, 40) + shutter(90, 40)}</g>` +
    strap("M-13 146V128M133 146V128" + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `M${1.5 + i * 13} 129V146`).join(""), 1.8, IRON, 1) +
    pen([0, 2, 4, 6, 8].map((i) => `M${1.5 + i * 13} 141q6.5 -11 13 0`).join(""), 1.8, IRON) + strap("M-15 128H135", 3.4, IRON, HAIR) + solid(tile(-15, 144, 150, 8, 2), LEDGE, THIN) +
    [-7, 127].map((x) => [[-6, 1], [6, 2], [0, -3], [-1, 5]].map(([a, b]) => solid(oval(x + a, 135 + b, 5.2), "#4F9A5B", HAIR)).join("") + [[-5, -2], [4, -4], [0, 3], [7, 3], [-7, 5]].map(([a, b]) => solid(oval(x + a, 133 + b, 3.6), "#F2547D", HAIR)).join("")).join("") +
    `<g class="won">${pen("M-6 -20Q27 -4 60 -13Q93 -4 126 -20", 2, IRON) + [[4, -14], [26, -9], [48, -10.4], [72, -10.4], [94, -9], [116, -14]].map(([x, y], i) => heart(x, y, 6.4, i % 2 ? GOLD : ROSE)).join("")}</g>`,
  falls: [heart(0, 0, 11, ROSE), turn("translate(0 8.4) scale(.42)", croissant(0)), turn("translate(1 5) scale(.32)", BERET)],
};
