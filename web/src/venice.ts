import { FROM, TO, across } from "./backdrop.ts";
import { BODIES } from "./bodies.ts";
import { DARK, GOLD, THIN, bit, heapArt, mix, oval, pen, solid, tile, turn } from "./draw.ts";
import { part } from "./outlast.ts";
import { EYES, MOUTHS } from "./parts.ts";
import { BAREFOOT } from "./shoes.ts";
import { heaven } from "./tint.ts";
import type { Light } from "../../shared/daylight.ts";
import { fullHeap } from "../../shared/pile.ts";
import type { Hair } from "../../shared/outfit.ts";
import type { ThingId } from "../../shared/scenery.ts";

// The fashion show in Venice that goes on with the runway under water (shared/scenery.ts; asked for and picked from a sketch by the owner, 28 December 2026).
// The models are popcornheads of nobody in particular. They're drawn as the apartment is (apartment.ts), and like everything indoors there, they're as bright
// in any light, because a popcornhead always is. Only what's behind them changes.

// ===== The models =====

/** How far up from where they stand the water comes. */
const LINE = 34;
/** The water around them, as it is by day. It's the one part of a model that changes with the light (`thingIn`, camp.ts). */
export const WADED = "#5FA9AE";

/** Water standing up around somebody's feet, `half` to each side of them and `deep` above where they stand, seen through enough to make them out. */
const pool = (half: number, deep: number, color: string) => {
  const step = half / 2;
  return bit(`M${-half} ${-deep}q${step / 2} 5 ${step} 0t${step} 0t${step} 0t${step} 0C${half} 6 ${-half} 6 ${-half} ${-deep}Z`, color, 0.78);
};
/** The same around everyone in the front row, who are at `mids` with their feet at `y` and drawn `size` times as big as usual. It's low enough to leave their faces alone. */
export const waders = (mids: readonly number[], y: number, size: number, light: Light) =>
  mids.map((x) => turn(`translate(${x} ${y}) scale(${size})`, pool(64, 26, COLORS[light].water) + pen("M-58 -27q12 5 24 0t24 0t24 0t24 0t20 0", 2.6, "#E8F6F4") + pen("M-70 -8q10 4 20 0M50 -12q10 4 20 0", 2.2, "#E8F6F4"))).join("");
const model = (skin: string, dress: string, shape: Hair, eyes: "sleepy" | "lashes" | "side-eye") => {
  const art = heapArt(shape, "butter"), pieces = fullHeap(shape, "in", "box");
  const heap = (["line", "corn"] as const).map((k) => pieces.map((p) => turn(`translate(${p.x} ${p.y})`, art[p.id][k])).join("")).join("");
  const face = { mood: "in", x: 0, y: 0, skin } as const;
  const walker =
    turn("translate(46 155.4) scale(-1 1)", BAREFOOT(skin)) + turn("translate(74 152) rotate(-18)", BAREFOOT(skin)) + heap + solid(BODIES.box.front, skin) + BODIES.box.rim!(skin) +
    solid("M27 126Q60 138 93 126L108 164Q60 178 12 164Z", dress) + pen("M40 134L30 164M60 136V169M80 134L92 164", 2, mix(dress, DARK, 0.3)) + EYES[eyes](face, false) + MOUTHS.pout("in");
  const water = "#E8F6F4";
  // Their feet and the bottom of them are under the water, which is over that part of them. The line stays where it is while they walk.
  const wading = turn("scale(.9)", part("struts", turn("translate(-60 -170)", walker))), name = skin.slice(1);
  const cut = (id: string, y: number, height: number) => `<clipPath id="${id}-${name}"><path d="${tile(-90, y, 180, height, 0)}"/></clipPath>`;
  return (
    cut("above", -220, 220 - LINE) + cut("below", -LINE, 60) +
    `<g clip-path="url(#below-${name})">${wading}</g><g clip-path="url(#above-${name})">${wading}</g>` +
    pool(56, LINE, WADED) +
    turn(`translate(0 ${-LINE})`, pen("M-46 -1q12 5 24 0t24 0t24 0t20 0M-50 9q25 9 50 9t50 -9", 2.6, water) +
      `<g class="splashes" opacity="0">${pen("M-42 -10l-10 -14M42 -10l10 -14M-30 -14l-3 -18M30 -14l3 -18", 3, water) + bit(oval(-55, -30, 3) + oval(55, -30, 3) + oval(-34, -38, 2.4) + oval(34, -38, 2.4), water)}</g>`)
  );
};
const VIEW = "-64 -160 128 176";

// ===== The gondolier =====

const HULL = "#2B2233";
/** Nobody in particular either: a popcornhead in a striped shirt and a straw hat, standing 170 down as the others do. */
const rower = () => {
  const skin = "#F9C22E", art = heapArt("big", "butter"), pieces = fullHeap("big", "in", "box"), face = { mood: "in", x: 0, y: 0, skin } as const;
  const heap = (["line", "corn"] as const).map((k) => pieces.map((p) => turn(`translate(${p.x} ${p.y})`, art[p.id][k])).join("")).join("");
  return (
    heap + solid(BODIES.box.front, skin) + BODIES.box.rim!(skin) + EYES.smiling(face, false) + MOUTHS.smirk("in") +
    solid("M29 130H91L87 170H33Z", "#FFF6DC", THIN) + pen("M30 140H90M31 151H89M32 162H88", 5, "#27407A") +
    solid(oval(60, 24, 40, 9), "#E9C46A", THIN) + solid("M40 23Q40 2 60 2Q80 2 80 23Z", "#E9C46A", THIN) + solid("M41 15H79L80 23H40Z", "#C8203A", 1.6)
  );
};
/** A long black boat with its comb of iron at the front, and whoever rows it standing at the back with the oar in the water. */
const gondolier =
  part("rocks",
    turn("translate(-78 -167) scale(.84)", rower()) +
    solid("M-112 -62Q-92 -6 -40 -4H38Q92 -6 114 -66L96 -38Q70 -24 30 -24H-40Q-80 -26 -98 -46Z", HULL, THIN) + pen("M-94 -38Q-70 -16 -34 -15H36Q72 -16 98 -38", 2.4, GOLD) +
    solid("M113 -66l9 -12v34h-7v-5h-9v-5h9v-4h-8v-5h7Z", "#B8C4D4", 1.6) + solid(tile(2, -33, 40, 12, 5), "#C8203A", THIN) +
    turn("translate(-14 -88)", part("strokes", pen("M-12 -20L58 78", 6, "#8A5733") + solid("M50 64L68 82L62 94L46 74Z", "#8A5733", THIN) + solid(oval(0, -3, 7), "#F9C22E", THIN) + solid(oval(16, 19, 7), "#F9C22E", THIN))),
  ) + pool(112, 14, WADED) + pen("M-112 -14q16 6 32 0t32 0M16 -13q16 6 32 0t32 0t32 0", 2.6, "#E8F6F4");
export const VENICE: Record<Extract<ThingId, "model-in-red" | "model-in-teal" | "model-in-yellow" | "gondolier">, { svg: string; view: string }> = {
  "model-in-red": { svg: model("#F6E9C8", "#C8203A", "tower", "sleepy"), view: VIEW },
  "model-in-teal": { svg: model("#F78CBB", "#1FB5A6", "swoop", "lashes"), view: VIEW },
  "model-in-yellow": { svg: model("#B9A4DB", "#F9C22E", "big", "side-eye"), view: VIEW },
  gondolier: { svg: gondolier, view: "-124 -190 256 202" },
};

// ===== The square =====

interface Colors { sky: string; stone: string; shade: string; arch: string; water: string; glint: string; orb: string }
const COLORS: Record<Light, Colors> = {
  day: { sky: "#BFE3EE", stone: "#F1D9B5", shade: "#D9B98F", arch: "#7FB5C8", water: WADED, glint: "#CDEBE6", orb: "#FFF0B8" },
  sunset: { sky: "#F7A98C", stone: "#E0B99A", shade: "#C09580", arch: "#8E6E8C", water: "#7D7B98", glint: "#FBD3C0", orb: "#FFE9A8" },
  night: { sky: "#1F2A5C", stone: "#8C7A8E", shade: "#6B5C78", arch: "#2A3570", water: "#2E4E78", glint: "#8FB4D8", orb: "#FFF3CF" },
};
export const VENICE_SKY: Record<Light, string> = { day: COLORS.day.sky, sunset: COLORS.sunset.sky, night: COLORS.night.sky };
export const VENICE_WATER: Record<Light, string> = { day: COLORS.day.water, sunset: COLORS.sunset.water, night: COLORS.night.water };
/** Across the water behind the arches: houses, domes and a bell tower, with their windows lit at night. */
const skyline = (c: Colors, light: Light) => {
  const far = mix(c.arch, c.sky, 0.45), near = mix(c.shade, c.sky, 0.3), lit = light === "night" ? "#FFD98A" : c.glint;
  return across(384, (x) =>
    solid(`M${x + 20} -184V-236a30 30 0 0 1 60 0V-184Z`, far, 1.4) + pen(`M${x + 50} -266v-14`, 2.4, far) +
    solid(`M${x + 108} -184V-274L${x + 120} -298L${x + 132} -274V-184Z`, near, 1.4) + bit(tile(x + 115, -266, 10, 14, 5), lit) +
    ([[140, 56, 46], [196, 44, 66], [240, 62, 38], [302, 40, 56], [342, 42, 40]] as const).map(([d, w, h], i) =>
      solid(tile(x + d, -184 - h, w, h, 1), i % 2 ? far : near, 1.4) + solid(`M${x + d - 3} ${-184 - h}l${w / 2 + 3} -12l${w / 2 + 3} 12Z`, mix("#B5654A", c.sky, 0.3), 1.4) +
      bit([0.18, 0.6].map((q) => tile(x + d + w * q, -176 - h, 9, 12, 4)).join(""), lit)).join(""));
};
const cloud = (x: number, y: number) => bit(oval(x, y, 22, 8) + oval(x + 18, y - 6, 15, 11) + oval(x + 36, y, 19, 7), "#FFFFFF", 0.4);
const gull = (x: number, y: number, k = 1, tilt = 0) => turn(`translate(${x} ${y}) rotate(${tilt}) scale(${k})`, pen("M-11 0q6 -8 11 0q5 -8 11 0", 2.2 / k));
/** A few of them, never the same few twice in a row. */
const GULLS = [
  [[190, -346, 1, 0], [218, -334, 1, 0]],
  [[140, -338, 0.7, -12], [168, -354, 1.15, 6], [186, -330, 0.6, 10]],
  [[232, -348, 0.85, 14]],
  [[96, -326, 0.6, 0], [112, -340, 0.75, -8], [150, -352, 1, -4], [168, -332, 0.55, 8]],
] as const;
/** Lights strung from column to column, and a red banner at every other one. */
const strings = (c: Colors, light: Light) =>
  across(128, (x, i) => pen(`M${x + 6} -288Q${x + 70} -248 ${x + 134} -288`, 1.6) + solid([0.2, 0.4, 0.6, 0.8].map((q) => oval(x + 6 + 128 * q, -282 + 80 * q * (1 - q) + 1, 3.6)).join(""), light === "day" ? "#FFF6DC" : "#FFD98A", 1.2) +
    (i % 2 ? solid(`M${x - 4} -284h20v56l-10 -10l-10 10Z`, "#C8203A", 1.6) + solid(oval(x + 6, -262, 6), GOLD, 1.4) : "")) + pen(`M${FROM} -358H${TO}`, 2, c.shade);
/** A striped post for tying a boat to, standing in the water. */
const post = (x: number, y: number) =>
  solid(tile(x - 5, y - 74, 10, 74, 3), "#F6E9C8", THIN) + bit([0, 1, 2, 3].map((i) => `M${x - 4} ${y - 68 + i * 18}l8 6v8l-8 -6Z`).join(""), "#C8203A") + solid(oval(x, y - 78, 7), GOLD, THIN) + pen(`M${x - 13} ${y + 2}q13 5 26 0`, 2.4, "#E8F6F4");
/** The sky, the moon or the sun in it, and the arcade all the way across in front of that, with a row of windows over its arches. */
export const veniceBack = (light: Light) => {
  const c = COLORS[light];
  // Back far enough that the models show over the front row.
  const arcade = (svg: string) => turn("translate(0 -44)", svg);
  return (
    bit(`M${FROM} -184V-2400H${TO}V-184Z`, c.sky) + heaven(bit(oval(328, light === "sunset" ? -332 : -350, 24), c.orb), light === "sunset" ? "sets" : "rises") +
    across(384, (x, i) => cloud(x + 60, -352) + cloud(x + 250, -322) + GULLS[i % GULLS.length].map(([a, b, k, tilt]) => gull(x + a, b, k, tilt)).join("")) + skyline(c, light) +
    arcade(across(128, (x) => solid(`M${x} -290V-362H${x + 128}V-290Q${x + 72} -360 ${x + 16} -290Z`, c.stone, THIN)) +
    across(128, (x) => solid(tile(x - 8, -292, 28, 150, 3), c.stone) + pen(`M${x + 1} -282V-160M${x + 11} -282V-160`, 2, c.shade) + solid(tile(x - 14, -300, 40, 14, 2), c.shade, THIN) + solid(tile(x - 14, -156, 40, 12, 2), c.shade, THIN) + solid(oval(x - 14, -296, 5) + oval(x + 26, -296, 5), c.stone, 1.4)) +
    across(128, (x) => solid(oval(x + 6, -330, 13), c.shade, THIN) + solid(oval(x + 6, -330, 6), GOLD, 1.4)) +
    solid(`M${FROM} -362V-420H${TO}V-362Z`, c.stone) + across(66, (x) => solid(`M${x + 8} -368V-392Q${x + 30} -416 ${x + 52} -392V-368Z`, c.arch, 2)) + solid(`M${FROM} -354H${TO}V-366H${FROM}Z`, c.shade, THIN) +
    across(22, (x) => solid(`M${x} -420q9 -10 4 -20h6q-5 10 4 20Z`, c.stone, 1.4)) + solid(`M${FROM} -440H${TO}V-448H${FROM}Z`, c.shade, THIN) + strings(c, light))
  );
};
/** The water over all of the ground, whose far end is `up` further back than in a wide picture, and the runway just under it, where the models are. */
export const veniceFloor = (light: Light) => (up: number) => {
  const c = COLORS[light], top = -190 - up, runway = `M${FROM} ${-174 - up}H${TO}V${-136 - up}H${FROM}Z`;
  return (
    solid(`M${FROM} 80V${top}H${TO}V80Z`, c.water) + across(128, (x) => bit(tile(x - 8, top + 3, 28, 34, 6), c.stone, 0.35)) +
    Array.from({ length: Math.ceil((up + 240) / 26) }, (_, row) => across(230, (x) => pen(`M${x + ((row * 89) % 230)} ${top + 14 + row * 26}q12 -5 24 0t24 0`, 2.4, c.glint, 0.6))).join("") +
    across(128, (x) => pen(`M${x - 4} ${top + 42}h18M${x} ${top + 50}h12`, 3, c.stone, 0.4)) +
    across(256, (x) => post(x + 60, -178 - up)) +
    bit(runway, "#E9E2F0", 0.22) + across(32, (x) => bit(oval(x, -136 - up, 3.4), "#FFF6DC")) +
    across(170, (x, i) => bit(oval(x + ((i * 53) % 90), -104 - up + ((i * 37) % 60), 6, 3), i % 2 ? "#E2607F" : "#C8203A")) + pen(`M${FROM} ${-174 - up}H${TO}M${FROM} ${-136 - up}H${TO}`, 3, c.glint, 0.5)
  );
};
