import { FROM, TO, across } from "./backdrop.ts";
import { BODIES } from "./bodies.ts";
import { DARK, THIN, bit, heapArt, mix, oval, pen, solid, tile, turn } from "./draw.ts";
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
const LINE = 26;

const model = (skin: string, dress: string, shape: Hair, eyes: "sleepy" | "lashes" | "side-eye") => {
  const art = heapArt(shape, "butter"), pieces = fullHeap(shape, "in", "box");
  const heap = (["line", "corn"] as const).map((k) => pieces.map((p) => turn(`translate(${p.x} ${p.y})`, art[p.id][k])).join("")).join("");
  const face = { mood: "in", x: 0, y: 0, skin } as const;
  const walker =
    turn("translate(46 155.4) scale(-1 1)", BAREFOOT(skin)) + turn("translate(74 152) rotate(-18)", BAREFOOT(skin)) + heap + solid(BODIES.box.front, skin) + BODIES.box.rim!(skin) +
    solid("M27 126Q60 138 93 126L108 164Q60 178 12 164Z", dress) + pen("M40 134L30 164M60 136V169M80 134L92 164", 2, mix(dress, DARK, 0.3)) + EYES[eyes](face, false) + MOUTHS.pout("in");
  const water = "#E8F6F4";
  // Their feet and the bottom of the dress are under the water, and only show faintly through it. The line stays where it is while they walk.
  const wading = turn("scale(.9)", part("struts", turn("translate(-60 -170)", walker))), name = skin.slice(1);
  const cut = (id: string, y: number, height: number) => `<clipPath id="${id}-${name}"><path d="${tile(-90, y, 180, height, 0)}"/></clipPath>`;
  return (
    cut("above", -220, 220 - LINE) + cut("below", -LINE, 60) +
    `<g clip-path="url(#below-${name})" opacity=".35">${wading}</g><g clip-path="url(#above-${name})">${wading}</g>` +
    turn(`translate(0 ${-LINE})`, pen("M-46 -1q12 5 24 0t24 0t24 0t20 0M-50 9q25 9 50 9t50 -9", 2.6, water) +
      `<g class="splashes" opacity="0">${pen("M-42 -10l-10 -14M42 -10l10 -14M-30 -14l-3 -18M30 -14l3 -18", 3, water) + bit(oval(-55, -30, 3) + oval(55, -30, 3) + oval(-34, -38, 2.4) + oval(34, -38, 2.4), water)}</g>`)
  );
};
const VIEW = "-64 -160 128 176";
export const VENICE: Record<Extract<ThingId, "model-in-red" | "model-in-teal" | "model-in-yellow">, { svg: string; view: string }> = {
  "model-in-red": { svg: model("#F6E9C8", "#C8203A", "tower", "sleepy"), view: VIEW },
  "model-in-teal": { svg: model("#F78CBB", "#1FB5A6", "swoop", "lashes"), view: VIEW },
  "model-in-yellow": { svg: model("#B9A4DB", "#F9C22E", "big", "side-eye"), view: VIEW },
};

// ===== The square =====

interface Colors { sky: string; stone: string; shade: string; arch: string; water: string; glint: string; orb: string }
const COLORS: Record<Light, Colors> = {
  day: { sky: "#BFE3EE", stone: "#F1D9B5", shade: "#D9B98F", arch: "#7FB5C8", water: "#5FA9AE", glint: "#CDEBE6", orb: "#FFF0B8" },
  sunset: { sky: "#F7A98C", stone: "#E0B99A", shade: "#C09580", arch: "#8E6E8C", water: "#7D7B98", glint: "#FBD3C0", orb: "#FFE9A8" },
  night: { sky: "#1F2A5C", stone: "#8C7A8E", shade: "#6B5C78", arch: "#2A3570", water: "#2E4E78", glint: "#8FB4D8", orb: "#FFF3CF" },
};
export const VENICE_SKY: Record<Light, string> = { day: COLORS.day.sky, sunset: COLORS.sunset.sky, night: COLORS.night.sky };
export const VENICE_WATER: Record<Light, string> = { day: COLORS.day.water, sunset: COLORS.sunset.water, night: COLORS.night.water };
/** The sky, the moon or the sun in it, and the arcade all the way across in front of that, with a row of windows over its arches. */
export const veniceBack = (light: Light) => {
  const c = COLORS[light];
  // Back far enough that the models show over the front row.
  const arcade = (svg: string) => turn("translate(0 -44)", svg);
  return (
    bit(`M${FROM} -184V-2400H${TO}V-184Z`, c.sky) + heaven(bit(oval(328, light === "sunset" ? -332 : -350, 24), c.orb), light === "sunset" ? "sets" : "rises") +
    arcade(across(128, (x) => solid(`M${x} -290V-362H${x + 128}V-290Q${x + 72} -360 ${x + 16} -290Z`, c.stone, THIN)) +
    across(128, (x) => solid(tile(x - 8, -292, 28, 150, 3), c.stone) + solid(tile(x - 14, -300, 40, 14, 2), c.shade, THIN) + solid(tile(x - 14, -156, 40, 12, 2), c.shade, THIN)) +
    solid(`M${FROM} -362V-420H${TO}V-362Z`, c.stone) + across(66, (x) => solid(`M${x + 8} -368V-392Q${x + 30} -416 ${x + 52} -392V-368Z`, c.arch, 2)) + solid(`M${FROM} -354H${TO}V-366H${FROM}Z`, c.shade, THIN))
  );
};
/** The water over all of the ground, whose far end is `up` further back than in a wide picture, and the runway just under it, where the models are. */
export const veniceFloor = (light: Light) => (up: number) => {
  const c = COLORS[light], top = -190 - up, runway = `M${FROM} ${-174 - up}H${TO}V${-136 - up}H${FROM}Z`;
  return (
    solid(`M${FROM} 80V${top}H${TO}V80Z`, c.water) + across(128, (x) => bit(tile(x - 8, top + 3, 28, 34, 6), c.stone, 0.35)) +
    Array.from({ length: Math.ceil((up + 240) / 26) }, (_, row) => across(230, (x) => pen(`M${x + ((row * 89) % 230)} ${top + 14 + row * 26}q12 -5 24 0t24 0`, 2.4, c.glint, 0.6))).join("") +
    solid(runway, "#E9E2F0", THIN) + bit(runway, c.water, 0.4) + pen(`M${FROM} ${-174 - up}H${TO}M${FROM} ${-136 - up}H${TO}`, 4, c.glint)
  );
};
