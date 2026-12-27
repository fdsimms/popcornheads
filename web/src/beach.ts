import { FROM, TO, across, again, frondD } from "./backdrop.ts";
import { DARK, THIN, bit, mix, num, oval, pen, solid, starD, turn } from "./draw.ts";
import { isle, rings } from "./exileArt.ts";
import { FERN, LEAF, LIME, leaf } from "./outlast.ts";
import { heaven, tint } from "./tint.ts";
import { gust, leans } from "./wind.ts";
import type { Light } from "../../shared/daylight.ts";
import { WAYS_OUT } from "../../shared/exile.ts";

// The beach in The Jungle, for behind the scenery (BACKGROUNDS, shared/scenery.ts): sand with the sea behind it, and the jungle coming down to it on both sides. Like the
// jungle's, all of it is flat, with no lines around what's far away, so what the group puts there stands out.

/** Its colors in one light. They race out from the same sea and sand (sea.tsx). */
interface Colors {
  sky: string; glow: string; sun: string; cloud: string; point: string; island: string;
  water: string; middle: string; light: string; shine: string; foam: string; sand: string; wet: string; star: string;
  trunk: string; far: string; trees: string; bush: string;
  /** The leaves closest to whoever is looking. */
  near: readonly [string, string, string];
}
export const COAST: Record<Light, Colors> = {
  day: {
    sky: "#A9DDE8", glow: "#D3EFEC", sun: "#FFF3C4", cloud: "#F4FBFB", point: "#8DC4B4", island: "#A2D2C6",
    water: "#2F8797", middle: "#3F9DA8", light: "#63B9B8", shine: "#8FD0CB", foam: "#EAF7F8", sand: "#EBCF96", wet: "#CFAE76", star: "#E8875A",
    trunk: "#A08259", far: "#8DB878", trees: "#74A057", bush: "#5A8649", near: [FERN, LEAF, LIME],
  },
  sunset: {
    sky: "#F2A07B", glow: "#F9C98F", sun: "#FFF0B8", cloud: "#F7BDA0", point: "#A3708A", island: "#B98294",
    water: "#7A5C8C", middle: "#A56F8E", light: "#D98F8C", shine: "#F3B79B", foam: "#FBE3D0", sand: "#D8A67F", wet: "#A97A62", star: "#C9615A",
    trunk: "#5B4654", far: "#8A6A78", trees: "#69556B", bush: "#4F4A5C", near: ["#3D4A48", "#4F5F4C", "#66724F"],
  },
  night: {
    sky: "#27386B", glow: "#3B5088", sun: "#FBF3D2", cloud: "#3D5085", point: "#2D4A6E", island: "#345479",
    water: "#1F3E6B", middle: "#2A5380", light: "#3A6C93", shine: "#6E9CB8", foam: "#B9D3DE", sand: "#8E8A92", wet: "#6E6C7C", star: "#A9697A",
    trunk: "#4A4B5C", far: "#345A62", trees: "#28494F", bush: "#1E393F", near: ["#23443F", "#2F5648", "#3F6A4E"],
  },
};
/** Where the sun is, or the moon, and how big. */
export const SUN: Record<Light, readonly [x: number, y: number, r: number]> = { day: [410, -372, 32], sunset: [410, -304, 38], night: [440, -380, 28] };
/** Stars, as far up as a tall phone sees when it's showing the scenery over the whole screen, and out to the sides for a wide window. */
export const stars = (from: number, to: number, low: number, many: number) => {
  let small = "", big = "";
  for (let i = 0; i < many; i++) {
    const x = num(from + ((i * 0.618034) % 1) * (to - from)), y = num(low - ((i * 0.754878) % 1) ** 1.5 * 1500);
    if (i % 9) small += `M${x} ${y}h.01`;
    else big += starD(x, y, 6, 0.42);
  }
  return pen(small, 3.2, "#C9D6F2") + bit(big, "#FBF3D2");
};

/** Where the sea ends, far away. */
const HORIZON = -268;
const wavy = (y: number, apart: number, deep: number) => `M${FROM} ${y}${across(apart, () => `q${num(apart / 4)} ${deep} ${num(apart / 2)} 0t${num(apart / 2)} 0`)}V0H${FROM}Z`;
const cloud = (x: number, y: number, k: number, c: string) => turn(`translate(${x} ${y}) scale(${k})`, bit("M-90 0Q-116 -2 -108 -24Q-96 -44 -70 -38Q-58 -72 -20 -66Q14 -84 36 -50Q74 -58 84 -28Q112 -24 104 -4Q100 0 90 0Z", c));

/** How far down the sea comes at `x`: furthest in the middle of the cove, and less along the sand to the trees on each side. */
const CENTER = 398, COVE = 262;
const shoreAt = (x: number) => -184 - 36 * Math.min(1, Math.abs(x - CENTER) / COVE) ** 2.4;
/** The sand, from that far under where the sea ends. */
const sand = (under: number) => `M${FROM} 80${across(30, (x) => `L${x} ${num(shoreAt(x) + under)}`)}L${TO} ${num(shoreAt(TO) + under)}V80Z`;
/** The last of a wave, in rounded pieces that hang down by `deep`. */
const washes = (deep: number, under: number) => `M${FROM} ${-214 + under / 2}${across(46, (x) => `L${x} ${num(shoreAt(x) + under)}Q${x + 23} ${num(shoreAt(x + 23) + under + deep * 2)} ${x + 46} ${num(shoreAt(x + 46) + under)}`)}V${-214 + under / 2}Z`;

/** A palm tree far away, with its foot at `x`, `y`. It leans `lean` to one side. */
const palm = (x: number, y: number, k: number, lean: number, trunk: string, a: string, b: string) => {
  const fronds = ([[18, 88, a], [-14, 98, b], [-46, 84, a]] as const).map(([turned, l, c]) => [turned, bit(frondD(l), c)] as const);
  return turn(
    `translate(${x} ${y}) scale(${k})`,
    bit(`M-9 6Q${num(lean * 0.25 - 4)} -110 ${lean - 5} -198H${lean + 5}Q${num(lean * 0.25 + 12)} -110 11 6Z`, trunk) +
      turn(`translate(${lean} -196)`, [1, -1].map((s) => turn(`scale(${s} 1)`, gust(fronds.map(([turned, art]) => turn(`rotate(${turned + s * 5})`, art)).join(""), 0, 0, 13))).join("") + bit(oval(-5, 7, 7) + oval(7, 8, 7), trunk)),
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
/** The side of the cove on the left. */
const leftOf = ({ trunk, far, trees, bush }: Colors) =>
  tops(far, [[176, -262, 34], [140, -290, 44], [92, -330, 56], [30, -352, 66]]) + palm(150, -206, 0.86, 74, trunk, trees, bush) + palm(28, -210, 1.16, 34, trunk, far, trees) +
  tops(trees, [[150, -232, 26], [112, -250, 38], [56, -274, 48], [-10, -290, 58]]) + ([[-150, 1.3, 40], [-372, 1.12, -26], [-600, 1.34, 36]] as const).map(([x, k, lean]) => palm(x, -214, k, lean, trunk, trees, bush)).join("") +
  tops(bush, [[122, -217, 17], [90, -226, 26], [44, -232, 34], [-14, -238, 40]]);
/** The one on the right, the other way around. */
const rightOf = ({ trunk, far, trees, bush }: Colors) => turn(
  `translate(${CENTER * 2} 0) scale(-1 1)`,
  tops(far, [[132, -246, 28], [100, -272, 40], [62, -314, 50], [22, -362, 58], [-26, -398, 62], [-92, -404, 70]]) + palm(118, -208, 0.68, 58, trunk, trees, bush) + palm(62, -210, 1.02, 22, trunk, far, trees) +
    tops(trees, [[104, -226, 22], [70, -242, 34], [18, -262, 46], [-44, -282, 56]]) + ([[-120, 1.26, 32], [-340, 1.4, -20], [-590, 1.16, 40]] as const).map(([x, k, lean]) => palm(x, -214, k, lean, trunk, trees, bush)).join("") +
    tops(bush, [[78, -216, 15], [50, -223, 24], [8, -228, 32], [-46, -236, 42]]),
);

const shell = (x: number, y: number, a: number, sand: string) => turn(`translate(${x} ${y}) rotate(${a})`, bit("M0 5L-9 -2Q-8 -10 0 -10Q8 -10 9 -2Z", mix(sand, "#ffffff", 0.6)) + pen("M0 3V-8M-1 3L-5 -6M1 3L5 -6", 1.3, mix(sand, DARK, 0.3)));
/** `view` is what's out on the water. */
const coast = (of: Colors, light: Light, view: string) => {
  const [sx, sy, r] = SUN[light];
  return (
    bit(`M${FROM} 80V-2400H${TO}V80Z`, of.sky) + (light === "night" ? stars(FROM, TO, HORIZON - 40, 320) : "") +
    heaven(bit(oval(sx, sy, r * 4.3), of.glow, 0.45) + bit(oval(sx, sy, r * 2.5), of.glow) + bit(oval(sx, sy, r), of.sun) + (light === "night" ? bit(oval(sx - 9, sy - 6, 5.5) + oval(sx + 8, sy + 9, 7) + oval(sx + 10, sy - 10, 3.5), mix(of.sun, of.sky, 0.14)) : ""), light === "sunset" ? "sets" : "rises") +
    // Far up as well, for a tall phone that's showing the scenery over the whole screen.
    [[250, -436, 0.7], [566, -404, 0.5], [300, -640, 1.1], [660, -760, 1.3], [90, -930, 1.2], [520, -1100, 1], [240, -1330, 1.4], [640, -1560, 1.2], [-190, -520, 1.2], [-520, -470, 0.9], [960, -540, 1.3], [1290, -460, 1]].map(([x, y, k]) => cloud(x, y, k, of.cloud)).join("") +
    // A point of land across the water, and an island further out.
    bit(`M120 ${HORIZON + 3}V-322Q170 -336 206 -316Q244 -320 262 -300Q292 -298 306 -284Q326 -282 340 ${HORIZON + 3}Z`, of.point) + turn(`translate(486 ${HORIZON + 2})`, bit("M-54 0Q-46 -16 -22 -18Q0 -34 20 -20Q48 -18 56 0Z", of.island)) +
    bit(`M${FROM} 0V${HORIZON}H${TO}V0Z`, of.water) + bit(wavy(-245, 190, 3), of.middle) + bit(wavy(-222, 240, 5), of.light) +
    pen("M252 -258h34M340 -253h22M424 -259h40M516 -252h26M272 -235h28M372 -238h44M480 -232h30M556 -243h24", 3, of.shine) + view +
    // The sand is wet where the last wave was, and this one has foam along its edge.
    bit(sand(0), of.wet) + bit(sand(17), of.sand) + bit(washes(7, 2), of.foam) + bit(washes(6, -6), of.light) + pen("M262 -216q16 -7 32 0t32 0M364 -207q18 -7 36 0t36 0M482 -215q15 -7 30 0t30 0", 4, of.foam) +
    leftOf(of) + rightOf(of)
  );
};
/** The sand, going on from there, which is `up` further back than in a wide picture. */
const sandOf = (of: Colors) => (up: number) =>
  bit(`M${FROM} 80V${-160 - up}H${TO}V80Z`, of.sand) +
  again(up, (dx, y) => across(420, (x) => turn(`translate(${x + dx} ${y})`, pen("M60 -140q18 -5 34 0t34 0M300 -146q16 -5 30 0M170 -104q18 -5 34 0t34 0M20 -74q18 -5 34 0M340 -88q18 -5 34 0t34 0M214 -44q18 -5 34 0", 2.8, mix(of.sand, DARK, 0.24)))) +
    across(840, (x) => turn(`translate(${x + dx} ${y})`, [[52, -118, -20], [330, -128, 30], [590, -108, 10], [706, -128, -30]].map(([at, down, a]) => shell(at, down, a, of.sand)).join("") + bit(starD(436, -124, 11, 0.5), of.star))));

/** The leaves closest to whoever is looking, at the left edge: a palm's from above, and what grows where the sand ends. */
const nearOf = ({ near: [a, b, c] }: Colors) =>
  ([[58, 168, a], [24, 176, b], [-8, 150, c]] as const).map(([turned, l, color]) => turn(`translate(-34 -446) rotate(${turned})`, gust(solid(frondD(l), color, THIN), 0, 0, 14))).join("") + gust(leaf(-14, -168, 40, 78, 20, c), -14, -168, 24) + gust(leaf(-12, -160, 68, 66, 18, b), -12, -160, 28);
/** What hangs down over an upright screen, from the middle of its top edge: palms, from both corners. */
const highOf = ({ near: [a, b, c] }: Colors) =>
  [1, -1].map((s) => turn(`scale(${s} 1)`, ([[118, 210, a], [146, 236, b], [174, 222, a], [96, 170, c]] as const).map(([turned, l, color]) => turn(`translate(268 -40) rotate(${turned})`, gust(solid(frondD(l), color, THIN), 0, 0, 14))).join(""))).join("");
/** What the canoe is in: some of the sea that has run up around it. */
const pool = ({ foam, light }: Colors) => bit(oval(0, 2, 212, 20), foam) + bit(oval(0, 2, 204, 15), light) + pen("M-186 -3Q-160 -9 -140 -3M148 -3Q168 -9 188 -3M-60 11Q-30 6 0 11", 2.6, foam);
/** The way out to the island (exileArt.ts). The sea is always there here, so only the island comes up. */
const OUT = `<clipPath id="water"><path d="M150 ${HORIZON}H640V-160H150Z"/></clipPath><g clip-path="url(#water)">${rings(WAYS_OUT.beach)}</g>${isle(WAYS_OUT.beach)}`;
export const beach = (light: Light) => {
  const of = COAST[light];
  return { far: coast(of, light, ""), sea: coast(of, light, tint(OUT, light)), over: rightOf(of), floor: sandOf(of), near: nearOf(of), high: highOf(of), sky: of.sky, ground: of.sand, water: pool(of) };
};
