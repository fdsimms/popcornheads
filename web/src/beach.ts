import { FROM, TO, across, frondD } from "./backdrop.ts";
import { DARK, THIN, bit, mix, num, oval, pen, solid, starD, turn } from "./draw.ts";
import { isle, rings } from "./exileArt.ts";
import { FERN, LEAF, LIME, leaf } from "./outlast.ts";
import { gust, leans } from "./wind.ts";
import { WAYS_OUT } from "../../shared/exile.ts";

// The beach in The Jungle, for behind the scenery (BACKGROUNDS, shared/scenery.ts): sand with the sea behind it, and the jungle coming down to it on both sides. Like the
// jungle's, all of it is flat, with no lines around what's far away, so what the group puts there stands out.

/** The colors of the sea and the sand, which are the ones they race out from too (sea.tsx). */
export const SKY = "#A9DDE8", WATER = "#2F8797", MIDDLE = "#3F9DA8", LIGHT = "#63B9B8", SHINE = "#8FD0CB", FOAM = "#EAF7F8", SAND = "#EBCF96", WET = "#CFAE76";
const GLOW = "#D3EFEC", SUN = "#FFF3C4", CLOUD = "#F4FBFB", POINT = "#8DC4B4", ISLAND = "#A2D2C6", STAR = "#E8875A", TRUNK = "#A08259", FAR = "#8DB878", TREES = "#74A057", BUSH = "#5A8649";

/** Where the sea ends, far away. */
const HORIZON = -268;
const wavy = (y: number, apart: number, deep: number) => `M${FROM} ${y}${across(apart, () => `q${num(apart / 4)} ${deep} ${num(apart / 2)} 0t${num(apart / 2)} 0`)}V0H${FROM}Z`;
const cloud = (x: number, y: number, k: number) => turn(`translate(${x} ${y}) scale(${k})`, bit("M-90 0Q-116 -2 -108 -24Q-96 -44 -70 -38Q-58 -72 -20 -66Q14 -84 36 -50Q74 -58 84 -28Q112 -24 104 -4Q100 0 90 0Z", CLOUD));

/** How far down the sea comes at `x`: furthest in the middle of the cove, and less along the sand to the trees on each side. */
const CENTER = 398, COVE = 262;
const shoreAt = (x: number) => -184 - 36 * Math.min(1, Math.abs(x - CENTER) / COVE) ** 2.4;
/** The sand, from that far under where the sea ends. */
const sand = (under: number) => `M${FROM} 80${across(30, (x) => `L${x} ${num(shoreAt(x) + under)}`)}L${TO} ${num(shoreAt(TO) + under)}V80Z`;
/** The last of a wave, in rounded pieces that hang down by `deep`. */
const washes = (deep: number, under: number) => `M${FROM} ${-214 + under / 2}${across(46, (x) => `L${x} ${num(shoreAt(x) + under)}Q${x + 23} ${num(shoreAt(x + 23) + under + deep * 2)} ${x + 46} ${num(shoreAt(x + 46) + under)}`)}V${-214 + under / 2}Z`;

/** A palm tree far away, with its foot at `x`, `y`. It leans `lean` to one side. */
const palm = (x: number, y: number, k: number, lean: number, a = TREES, b = BUSH) => {
  const fronds = ([[18, 88, a], [-14, 98, b], [-46, 84, a]] as const).map(([turned, l, c]) => [turned, bit(frondD(l), c)] as const);
  return turn(
    `translate(${x} ${y}) scale(${k})`,
    bit(`M-9 6Q${num(lean * 0.25 - 4)} -110 ${lean - 5} -198H${lean + 5}Q${num(lean * 0.25 + 12)} -110 11 6Z`, TRUNK) +
      turn(`translate(${lean} -196)`, [1, -1].map((s) => turn(`scale(${s} 1)`, gust(fronds.map(([turned, art]) => turn(`rotate(${turned + s * 5})`, art)).join(""), 0, 0, 13))).join("") + bit(oval(-5, 7, 7) + oval(7, 8, 7), TRUNK)),
  );
};
/** Treetops in one color, going to the left, down to the sand. Each `[x, y, r]` is a round one, and past the last of them they go on by themselves. */
const tops = (c: string, first: readonly (readonly [x: number, y: number, r: number])[]) => {
  const all = [...first], [endX, endY] = first.at(-1)!, sizes = [58, 72, 50, 66, 80, 54];
  for (let i = 0, x = endX; x > FROM - 60; i++) {
    const r = sizes[(i + first.length) % sizes.length];
    x -= r * 1.15;
    all.push([num(x), endY + (i % 3) * 13 - 12, r]);
  }
  return leans(bit(all.map(([x, y, r], i) => oval(x, y, r, num(r * 0.86)) + (i ? `M${num(x - r * 0.8)} -196V${y}H${all[i - 1][0]}V-196Z` : oval(x, -208, r * 0.8, 14))).join(""), c), first[0][0], -196, 9);
};
/** The side of the cove on the left, and the one on the right, the other way around. */
const LEFT =
  tops(FAR, [[176, -262, 34], [140, -290, 44], [92, -330, 56], [30, -352, 66]]) + palm(150, -206, 0.86, 74) + palm(28, -210, 1.16, 34, FAR, TREES) +
  tops(TREES, [[150, -232, 26], [112, -250, 38], [56, -274, 48], [-10, -290, 58]]) + palm(-150, -214, 1.3, 40) + palm(-372, -214, 1.12, -26) + palm(-600, -214, 1.34, 36) +
  tops(BUSH, [[122, -217, 17], [90, -226, 26], [44, -232, 34], [-14, -238, 40]]);
const RIGHT =
  tops(FAR, [[132, -246, 28], [100, -272, 40], [62, -314, 50], [22, -362, 58], [-26, -398, 62], [-92, -404, 70]]) + palm(118, -208, 0.68, 58) + palm(62, -210, 1.02, 22, FAR, TREES) +
  tops(TREES, [[104, -226, 22], [70, -242, 34], [18, -262, 46], [-44, -282, 56]]) + palm(-120, -214, 1.26, 32) + palm(-340, -214, 1.4, -20) + palm(-590, -214, 1.16, 40) +
  tops(BUSH, [[78, -216, 15], [50, -223, 24], [8, -228, 32], [-46, -236, 42]]);
const ACROSS = turn(`translate(${CENTER * 2} 0) scale(-1 1)`, RIGHT);

const shell = (x: number, y: number, a: number) => turn(`translate(${x} ${y}) rotate(${a})`, bit("M0 5L-9 -2Q-8 -10 0 -10Q8 -10 9 -2Z", mix(SAND, "#ffffff", 0.6)) + pen("M0 3V-8M-1 3L-5 -6M1 3L5 -6", 1.3, mix(SAND, DARK, 0.3)));
/** `view` is what's out on the water. */
const coast = (view = "") =>
  bit(`M${FROM} 80V-2400H${TO}V80Z`, SKY) + bit(oval(410, -372, 138), GLOW, 0.45) + bit(oval(410, -372, 80), GLOW) + bit(oval(410, -372, 32), SUN) +
  // Far up as well, for a tall phone that's showing the scenery over the whole screen.
  [[250, -436, 0.7], [566, -404, 0.5], [300, -640, 1.1], [660, -760, 1.3], [90, -930, 1.2], [520, -1100, 1], [240, -1330, 1.4], [640, -1560, 1.2], [-190, -520, 1.2], [-520, -470, 0.9], [960, -540, 1.3], [1290, -460, 1]].map(([x, y, k]) => cloud(x, y, k)).join("") +
  // A point of land across the water, and an island further out.
  bit(`M120 ${HORIZON + 3}V-322Q170 -336 206 -316Q244 -320 262 -300Q292 -298 306 -284Q326 -282 340 ${HORIZON + 3}Z`, POINT) + turn(`translate(486 ${HORIZON + 2})`, bit("M-54 0Q-46 -16 -22 -18Q0 -34 20 -20Q48 -18 56 0Z", ISLAND)) +
  bit(`M${FROM} 0V${HORIZON}H${TO}V0Z`, WATER) + bit(wavy(-245, 190, 3), MIDDLE) + bit(wavy(-222, 240, 5), LIGHT) +
  pen("M252 -258h34M340 -253h22M424 -259h40M516 -252h26M272 -235h28M372 -238h44M480 -232h30M556 -243h24", 3, SHINE) + view +
  // The sand is wet where the last wave was, and this one has foam along its edge.
  bit(sand(0), WET) + bit(sand(17), SAND) + bit(washes(7, 2), FOAM) + bit(washes(6, -6), LIGHT) + pen("M262 -216q16 -7 32 0t32 0M364 -207q18 -7 36 0t36 0M482 -215q15 -7 30 0t30 0", 4, FOAM) +
  LEFT + ACROSS +
  across(420, (x) => turn(`translate(${x} 0)`, pen("M60 -140q18 -5 34 0t34 0M300 -146q16 -5 30 0M170 -104q18 -5 34 0t34 0M20 -74q18 -5 34 0M340 -88q18 -5 34 0t34 0M214 -44q18 -5 34 0", 2.8, mix(SAND, DARK, 0.24)))) +
  across(840, (x) => turn(`translate(${x} 0)`, shell(52, -118, -20) + shell(330, -128, 30) + shell(590, -108, 10) + shell(706, -128, -30) + bit(starD(436, -124, 11, 0.5), STAR)));

/** The leaves closest to whoever is looking, at the left edge: a palm's from above, and what grows where the sand ends. */
const NEAR =
  ([[58, 168, FERN], [24, 176, LEAF], [-8, 150, LIME]] as const).map(([turned, l, c]) => turn(`translate(-34 -446) rotate(${turned})`, gust(solid(frondD(l), c, THIN), 0, 0, 14))).join("") + gust(leaf(-14, -168, 40, 78, 20, LIME), -14, -168, 24) + gust(leaf(-12, -160, 68, 66, 18, LEAF), -12, -160, 28);
/** What the canoe is in: some of the sea that has run up around it. */
const POOL = bit(oval(0, 2, 212, 20), FOAM) + bit(oval(0, 2, 204, 15), LIGHT) + pen("M-186 -3Q-160 -9 -140 -3M148 -3Q168 -9 188 -3M-60 11Q-30 6 0 11", 2.6, FOAM);
/** The way out to the island (exileArt.ts). The sea is always there here, so only the island comes up. */
const OUT = `<clipPath id="water"><path d="M150 ${HORIZON}H640V-160H150Z"/></clipPath><g clip-path="url(#water)">${rings(WAYS_OUT.beach)}</g>${isle(WAYS_OUT.beach)}`;
export const BEACH = { far: coast(), sea: coast(OUT), over: ACROSS, near: NEAR, ground: SAND, water: POOL };
