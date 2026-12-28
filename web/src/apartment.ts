import { FROM, TO, across } from "./backdrop.ts";
import { BODIES } from "./bodies.ts";
import { CREAM, DARK, GOLD, HAIR, RED, ROSE, THIN, bit, heapArt, heartD, mix, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { part } from "./outlast.ts";
import { HANDS, PIGEON } from "./paris.ts";
import { EYES, FACES, MOUTHS } from "./parts.ts";
import { BAREFOOT } from "./shoes.ts";
import { heaven } from "./tint.ts";
import type { Light } from "../../shared/daylight.ts";
import { fullHeap } from "../../shared/pile.ts";
import type { ThingId } from "../../shared/scenery.ts";

// The apartment everyone is in while Emily in Paris is on (shared/scenery.ts; the owner's choice, 28 December 2026, over a balcony and a café terrace, from
// sketches). It's drawn as the living room is (room.ts): each thing with its foot at 0, 0, a `part` that moves when it's tapped (shared/stir.ts says how),
// around its own 0, 0, and only what's out of the windows changes with the light.

const hidden = (name: string, svg: string) => `<g class="${name}" opacity="0">${svg}</g>`;

// ===== The painting =====

// A popcornhead, and nobody in particular: a bare box, a laurel and a grape leaf (the owner's choice, 28 December 2026, over lying on a chaise and over
// holding the champagne). When it's tapped the leaf slips, and a pigeon gets there just in time.

/** A box with no stripes on it. */
const BARE = "#E8B98A";
const laurelLeaf = (x: number, y: number, a: number) => turn(`translate(${x} ${y}) rotate(${a})`, solid("M0 0C4 -6 12 -6 16 0C12 6 4 6 0 0Z", "#6E9E45", 1.6) + pen("M2 0H12", 1, "#35602A"));
const LAUREL = ([[20, 36, -105], [23, 24, -75], [31, 14, -50], [43, 7, -25], [100, 36, -75], [97, 24, -105], [89, 14, -130], [77, 7, -155]] as const).map(([x, y, a]) => laurelLeaf(x, y, a)).join("");
const GRAPE_LEAF = solid("M0 -15Q5 -13 6 -8Q13 -13 18 -7Q14 -4 16 0Q21 3 17 8Q10 6 8 10Q5 17 0 14Q-5 17 -8 10Q-10 6 -17 8Q-21 3 -16 0Q-14 -4 -18 -7Q-13 -13 -6 -8Q-5 -13 0 -15Z", "#5F9440", THIN) + pen("M0 14V-8M0 2L-9 -5M0 2L9 -5M0 8L-10 5M0 8L10 5", 1.5, "#35602A");
const heap = () => {
  const art = heapArt("big", "butter"), pieces = fullHeap("big", "in", "box");
  return (["line", "corn"] as const).map((k) => pieces.map((p) => turn(`translate(${p.x} ${p.y})`, art[p.id][k])).join("")).join("");
};
const FACE = { mood: "in", x: 0, y: 0, skin: BARE } as const;
const arm = (d: string, x: number, y: number) => strap(d, 5, BARE, 2) + solid(oval(x, y, 6), BARE, THIN);
/** Who sat for it, standing on the ground 170 down, as a popcornhead with something on its feet does. */
const sitter = () =>
  turn("translate(46 155.4) scale(-1 1)", BAREFOOT(BARE)) + turn("translate(74 155.4) rotate(-8)", BAREFOOT(BARE)) +
  heap() + solid(BODIES.box.front, BARE) + BODIES.box.rim!(BARE) +
  part("calm", EYES.smiling(FACE, false) + MOUTHS.smirk("in")) + hidden("shocked", EYES.wide(FACE, false) + MOUTHS.gasp("in")) + FACES.blush("butter", "brown") + LAUREL +
  arm("M22 96Q-2 108 20 124", 21, 124) + arm("M98 94Q124 80 108 54", 108, 52) +
  turn("translate(60 134)", part("slips", GRAPE_LEAF)) + turn("translate(60 156) scale(1.2)", hidden("swoops", PIGEON));

/** The painted ground behind them, in dark warm brushwork. */
const oil = (x: number, y: number, w: number, h: number) =>
  bit(tile(x, y, w, h, 2), "#5A2E1E") + bit(oval(x + w / 2, y + h * 0.42, w * 0.4, h * 0.36), "#8A4A24") + bit(oval(x + w / 2, y + h * 0.4, w * 0.27, h * 0.25), "#B56E2C") +
  Array.from({ length: 26 }, (_, i) => pen(`M${x + 8 + ((i * 47) % (w - 26))} ${y + 10 + ((i * 71) % (h - 20))}q7 -5 15 -1`, 3, i % 2 ? "#3B1B14" : "#C98A3A", 0.45)).join("");
/** A heavy gilt frame around what's `w` by `h` from x, y. */
const gilt = (x: number, y: number, w: number, h: number, inner: string) => {
  const t = 17, row = (n: number) => Array.from({ length: Math.floor(n / 14) }, (_, i) => 10 + i * 14);
  const beads = [...row(w).flatMap((d) => [[x + d, y - t / 2], [x + d, y + h + t / 2]]), ...row(h).flatMap((d) => [[x - t / 2, y + d], [x + w + t / 2, y + d]])].map(([a, b]) => oval(a, b, 2.6)).join("");
  const knobs = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => solid(oval(a, b, 11), GOLD, THIN) + solid(oval(a, b, 4.6), mix(GOLD, CREAM, 0.5), 1.6)).join("");
  const mid = x + w / 2, top = y - t;
  return solid(tile(x - t, top, w + t * 2, h + t * 2, 5), GOLD) + bit(beads, mix(GOLD, CREAM, 0.55)) + solid(tile(x - 3, y - 3, w + 6, h + 6, 2), mix(GOLD, DARK, 0.35), HAIR) + inner + knobs +
    solid(`M${mid - 30} ${top + 4}Q${mid - 18} ${top - 16} ${mid} ${top - 18}Q${mid + 18} ${top - 16} ${mid + 30} ${top + 4}Z`, GOLD, THIN) + solid(heartD(mid, top - 5, 6), ROSE, 1.6);
};
const PLAQUE = solid(tile(34, 186, 52, 11, 2), "#E9C46A", HAIR) + pen("M44 191.5H76", 1.8, "#7A5520");
// It hangs well up from where it is, or the front row would be in front of it.
const portrait = turn("translate(0 -44) scale(.9) translate(-60 -201)", gilt(-22, -22, 164, 206, oil(-22, -22, 164, 206) + turn("translate(0 4)", sitter())) + PLAQUE);

// ===== What's on the floor =====

const IRON = "#4A3A55", LINEN = "#F6E9C8", STALK = "#2F6B4A";
const table =
  strap("M0 -4V-76M-28 0L0 -16L28 0", 6, IRON, THIN) + solid(oval(0, -78, 54, 10), LINEN) +
  turn("translate(-20 -100)", part("rocks", HANDS.champagne.draw())) + turn("translate(24 -90) scale(.66)", part("hops", HANDS.croissant.draw())) +
  turn("translate(-20 -142)", hidden("pops", solid("M-5 -9H5L4 6H-4Z", "#D9A56B", THIN) + pen("M-12 -14L-16 -20M0 -16V-24M12 -14L16 -20", 2.4, CREAM)));

const bloom = (x: number, y: number, c: string) => pen(`M${x} ${y}L${x / 3} -46`, 3, STALK) + solid(oval(x, y, 14), c, THIN) + bit(oval(x, y, 4.4), CREAM);
const flowers =
  turn("translate(0 -46)", part("rustles", turn("translate(0 46)", bloom(-26, -68, ROSE) + bloom(0, -82, RED) + bloom(26, -68, GOLD) + bloom(-11, -60, GOLD) + bloom(14, -58, ROSE)))) +
  solid("M-34 -48H34L26 0H-26Z", "#7FA3C7") + pen("M-31 -36H31M-29 -12H29", 2.2, mix("#7FA3C7", DARK, 0.3)) +
  turn("translate(24 -58)", part("floats", solid("M0 -8C8 -5 8 5 0 9C-6 4 -6 -4 0 -8Z", ROSE, HAIR)));

const pigeon = turn("translate(0 -8) scale(1.1)", part("struts", PIGEON));

export const APARTMENT: Record<Extract<ThingId, "portrait" | "cafe-table" | "flower-bucket" | "street-pigeon">, { svg: string; view: string }> = {
  portrait: { svg: portrait, view: "-100 -296 200 264" },
  "cafe-table": { svg: table, view: "-64 -176 128 188" },
  "flower-bucket": { svg: flowers, view: "-48 -108 96 116" },
  "street-pigeon": { svg: pigeon, view: "-36 -62 72 72" },
};

// ===== The room =====

export const PARQUET = "#C48A52";
export const PANELS = "#8FB7C9";
const MOULDING = "#A5C8D6", TRIM = "#F6E9C8", DRAPE = "#E2607F", SLATE = "#7C6A93";
interface Outside { sky: string; tower: string; roofs: string; lamp: string }
const OUTSIDE: Record<Light, Outside> = {
  day: { sky: "#BFE3EE", tower: "#8A5E4A", roofs: SLATE, lamp: "#D9E8F2" },
  sunset: { sky: "#F9C6C0", tower: "#8A5E8E", roofs: "#6E5C86", lamp: "#FFD98A" },
  night: { sky: "#2A3570", tower: "#E0A93A", roofs: "#3D3768", lamp: "#FFD98A" },
};
/** The Eiffel Tower, 108 tall at full size: four legs with the arch between them, its two decks, and the lattice. */
const tower = (x: number, y: number, k: number, c: string) =>
  turn(`translate(${x} ${y}) scale(${k})`,
    solid("M-32 0Q-16 -15 -11 -35H11Q16 -15 32 0H19Q15 -21 0 -21Q-15 -21 -19 0Z", c, 1) + solid("M-10 -39Q-6 -51 -5 -63H5Q6 -51 10 -39Z", c, 1) + solid("M-4.5 -67Q-2 -80 -1.7 -94H1.7Q2 -80 4.5 -67Z", c, 1) +
    pen("M-25 -5L-10 -18M-21 -15L-13 -6M25 -5L10 -18M21 -15L13 -6M-14 -24L-3 -34M-3 -24L-14 -34M14 -24L3 -34M3 -24L14 -34M-8 -42L5 -60M8 -42L-5 -60", 1, mix(c, "#FFF3CF", 0.55)) +
    solid(tile(-17, -40, 34, 6, 1), c, 0.9) + solid(tile(-9, -68, 18, 5, 1), c, 0.9) + solid(tile(-3.5, -98, 7, 5, 1), c, 0.9) + pen("M0 -98V-108", 1.4, c));
/** Far off behind them, so the city goes on. */
const beyond = ({ roofs: c, sky }: Outside) => bit(([[46, 24], [76, 14], [112, 8], [146, 20], [176, 30]] as const).map(([x, h]) => `M${x} -205V${-250 - h}h16v-9h8v9h14V-205Z`).join(""), mix(c, sky, 0.62));
const cloud = (x: number, y: number) => bit(oval(x, y, 17, 7) + oval(x + 14, y - 5, 12, 9) + oval(x + 28, y, 15, 6), "#FFFFFF", 0.55);
const roofs = ({ roofs: c, lamp }: Outside) => ([[40, 46, 30], [86, 30, 18], [138, 34, 20], [172, 46, 32]] as const)
  .map(([x, w, h]) => solid(tile(x + w * 0.68, -240 - h, 9, 20, 1) + tile(x + w * 0.2, -233 - h, 7, 14, 1), "#B5654A", 1.4) +
    solid(`M${x} -205V${-205 - h}L${x + 12} ${-223 - h}H${x + w - 12}L${x + w} ${-205 - h}V-205Z`, c, THIN) + pen(`M${x} ${-205 - h}H${x + w}`, 2, mix(c, "#FFFFFF", 0.3)) + [0.25, 0.65].map((q) => bit(tile(x + w * q, -195 - h, 12, 16, 5), lamp)).join("")).join("");
/** Montmartre, out of the other window: the white church on its green hill, a red windmill, warm little houses in front, and a balloon going by. */
const montmartre = (x: number, light: Light) => {
  const night = light === "night", of = OUTSIDE[light], lit = (c: string) => mix(c, of.sky, night ? 0.45 : light === "sunset" ? 0.2 : 0);
  const stone = night ? "#D8D2EA" : light === "sunset" ? "#FBDCCF" : "#FFFDF4", hill = lit("#7FAE5A");
  const dome = (a: number, y: number, w: number, h: number) =>
    solid(tile(a - w / 2, y, w, 22, 1), stone, 1.2) + solid(`M${a - w / 2 - 1} ${y}C${a - w / 2 - 1} ${y - h} ${a - 3} ${y - h} ${a} ${y - h - 8}C${a + 3} ${y - h} ${a + w / 2 + 1} ${y - h} ${a + w / 2 + 1} ${y}Z`, stone, 1.2) + pen(`M${a} ${y - h - 8}v-7`, 1.6, mix(stone, DARK, 0.5));
  const balloon = turn(`translate(${x + 20} -362)`, solid("M0 14C-22 -2 -16 -24 0 -24C16 -24 22 -2 0 14Z", lit(RED), 1.4) + bit("M0 14C-9 -4 -7 -23 0 -24C7 -23 9 -4 0 14Z", lit(GOLD)) + pen("M-3 12L-3 20M3 12L3 20", 1) + solid(tile(-5, 19, 10, 7, 1), lit("#8A5733"), 1));
  const sails = turn(`translate(${x + 28} -290)`, solid("M-11 40L-7 2H7L11 40Z", lit("#C8203A"), 1.4) + solid("M-9 3Q0 -10 9 3Z", lit("#8E3B52"), 1.4) + [20, 110, 200, 290].map((a) => turn(`rotate(${a})`, solid("M2 -2H28V-10H8Z", lit(TRIM), 1.2) + pen("M0 0H28M14 -2V-10M21 -2V-10", 1, mix("#C8203A", DARK, 0.3)))).join("") + solid(oval(0, 0, 3.4), GOLD, 1));
  return (
    balloon + solid(`M${x - 10} -205V-250Q${x + 30} -268 ${x + 52} -298Q${x + 82} -322 ${x + 112} -298Q${x + 126} -280 ${x + 134} -276V-205Z`, hill, THIN) +
    dome(x + 66, -326, 16, 22) + dome(x + 98, -326, 16, 22) + dome(x + 82, -338, 28, 36) + solid(tile(x + 60, -316, 44, 20, 1), stone, 1.2) + bit([68, 78, 88].map((d) => tile(x + d, -311, 6, 15, 3)).join(""), night ? "#FFD98A" : mix(stone, DARK, 0.35)) +
    bit([[x + 50, -288], [x + 112, -286], [x + 100, -270], [x + 62, -272]].map(([a, b]) => oval(a, b, 8)).join(""), lit("#4F8040")) + sails +
    ([[-6, 30, 40, "#F3C9A0"], [24, 26, 56, "#F6E9C8"], [50, 34, 36, "#E9A6A0"], [84, 24, 52, "#F3D58A"], [108, 30, 42, "#F6E9C8"]] as const)
      .map(([d, w, h, c]) => solid(tile(x + d, -205 - h, w, h, 1), lit(c), 1.4) + solid(`M${x + d - 3} ${-205 - h}l${w / 2 + 3} -14l${w / 2 + 3} 14Z`, lit("#B5654A"), 1.4) + bit([0.2, 0.62].map((q) => tile(x + d + w * q, -196 - h, 7, 11, 3)).join(""), of.lamp)).join("") +
    (night ? bit([[14, -392], [44, -372], [104, -378], [58, -398], [116, -350], [8, -320]].map(([a, b]) => oval(x + a, b, 2)).join(""), "#FFF3CF") : "")
  );
};
/** The wrought iron across the bottom of a window, with red flowers in a box behind it. */
const railing = (x: number) =>
  bit(Array.from({ length: 9 }, (_, i) => oval(x + 16 + i * 12, -238 - (i % 2) * 5, 8)).join(""), "#5F9440") + bit(Array.from({ length: 8 }, (_, i) => oval(x + 20 + i * 12.5, -243 - (i % 3) * 3, 3.6)).join(""), RED) +
  solid(tile(x + 8, -236, 108, 13, 3), "#B5654A", THIN) +
  pen(`M${x} -250H${x + 124}M${x} -212H${x + 124}` + Array.from({ length: 6 }, (_, i) => `M${x + 2 + i * 24} -250V-212M${x + 14 + i * 24} -248c-13 8 9 14 0 18c-9 4 13 10 0 18`).join(""), 2.6, IRON);
/** One of the two tall windows, from x: the sky, the tower and the roofs, then its bars and its curtains. */
const tall = (x: number, id: string, light: Light) => {
  const of = OUTSIDE[light], glass = `M${x} -205V-360Q${x + 62} -420 ${x + 124} -360V-205Z`;
  const up = light === "night" ? heaven(bit(oval(x + 92, -356, 15), "#FFF3CF") + bit(oval(x + 85, -361, 13), of.sky), "rises") : heaven(bit(oval(x + 92, light === "day" ? -366 : -340, 16), "#FFF0B8"), light === "day" ? "rises" : "sets");
  return (
    solid(glass, of.sky) + `<clipPath id="${id}"><path d="${glass}"/></clipPath><g clip-path="url(#${id})">${id === "window-left" ? up + cloud(x + 14, -346) + cloud(x + 76, -318) + beyond(of) + tower(x + 62, -253, 1.26, of.tower) + roofs(of) : cloud(x + 74, -384) + montmartre(x, light)}</g>` + railing(x) +
    pen(`M${x} -234H${x + 124}`, 5, TRIM) + pen(glass, 7, TRIM) + solid(tile(x - 8, -207, 140, 10, 3), TRIM, THIN) +
    solid(`M${x - 12} -392Q${x + 16} -300 ${x - 6} -198H${x - 30}V-392Z`, DRAPE) + solid(`M${x + 136} -392Q${x + 108} -300 ${x + 130} -198H${x + 154}V-392Z`, DRAPE) +
    pen(`M${x - 20} -386Q${x - 8} -320 ${x - 14} -290M${x + 144} -386Q${x + 132} -320 ${x + 138} -290M${x - 18} -268V-204M${x + 142} -268V-204`, 2.4, mix(DRAPE, DARK, 0.28)) +
    solid(tile(x - 32, -288, 26, 9, 4) + tile(x + 130, -288, 26, 9, 4), GOLD, 1.6) + solid(tile(x - 36, -398, 196, 9, 4), GOLD, THIN) + solid(oval(x - 36, -393.5, 7) + oval(x + 160, -393.5, 7), GOLD, THIN)
  );
};
/** The molding on the walls, as far up as a phone shows over its whole screen, and as far across as a wide window does. */
const panels = [-416, -676, -936, -1196, -1456].map((y) => across(128, (x) => `<path d="${tile(x + 8, y, 112, 228, 6)}" fill="none" stroke="${MOULDING}" stroke-width="7"/>`)).join("");
/** A lamp on the wall with two candles. */
const sconce = (x: number) =>
  pen(`M${x} -316V-296M${x} -302q-18 2 -18 -20M${x} -302q18 2 18 -20`, 4, mix(GOLD, DARK, 0.2)) + solid(oval(x, -314, 8, 12), GOLD, THIN) +
  [-18, 18].map((d) => solid(tile(x + d - 3, -340, 6, 18, 1), TRIM, 1.4) + solid(`M${x + d} -356q7 9 0 14q-7 -5 0 -14Z`, "#FFC94D", 1.4)).join("");
/** A small picture in a gold frame. */
const picture = (x: number, y: number, inner: string) => solid(tile(x - 21, y - 25, 42, 50, 3), GOLD, THIN) + solid(tile(x - 16, y - 20, 32, 40, 1), TRIM, 1.4) + inner;
const PICTURES =
  picture(262, -406, tower(262, -390, 0.34, IRON)) + picture(506, -406, solid(heartD(506, -408, 10), ROSE, 1.6) + pen("M496 -392H516", 1.6, IRON)) +
  picture(262, -258, solid("M250 -254q12 -22 24 0q-6 -7 -12 -6q-6 -1 -12 6Z", "#E3A04F", 1.6)) + picture(506, -258, bloom(506, -266, RED).replace(/L[^ ]+ -46/, `L506 -244`));
/** Under the painting, a little table against the wall with books, a clock and a vase on it. */
const CONSOLE =
  strap("M330 -172q14 -12 0 -34M438 -172q-14 -12 0 -34", 6, GOLD, THIN) + solid(tile(314, -212, 140, 10, 3), TRIM, THIN) +
  solid(tile(326, -221, 36, 9, 1), "#7FA3C7", 1.6) + solid(tile(330, -229, 30, 8, 1), ROSE, 1.6) + solid(oval(384, -223, 11), GOLD, THIN) + solid(oval(384, -223, 7), TRIM, 1.4) + pen("M384 -228V-223H388", 1.4) +
  solid("M420 -212q-12 -10 -4 -20h-2v-4h16v4h-2q8 10 -4 20Z", "#1FB5A6", THIN) + pen("M422 -236q-4 -10 -10 -12M422 -236q3 -12 10 -14", 2, STALK) + bit(oval(411, -249, 4) + oval(433, -251, 4), ROSE);
/** Small flowers on the wall between the moldings. */
const sprigs = across(128, (x) => [-362, -622, -882].map((y) => bit(oval(x, y - 5, 3.4) + oval(x + 5, y, 3.4) + oval(x, y + 5, 3.4) + oval(x - 5, y, 3.4), MOULDING)).join(""));
const dado = solid(`M${FROM} -184H${TO}V-168H${FROM}Z`, TRIM, THIN) + pen(`M${FROM} -188H${TO}`, 3, MOULDING);
export const apartmentBack = (light: Light) =>
  bit(`M${FROM} -168V-2400H${TO}V-168Z`, PANELS) + panels + sprigs + PICTURES + sconce(262) + sconce(506) + tall(70, "window-left", light) + tall(574, "window-right", light) + dado + CONSOLE;
/** The rug in the middle of the floor, from the far end forward. */
const rug = (top: number) =>
  solid(`M200 ${top + 26}H568L612 ${top + 112}H156Z`, "#8E3B52", THIN) + pen(`M212 ${top + 34}H556L594 ${top + 104}H174Z`, 3, GOLD) +
  [268, 326, 384, 442, 500].map((x, i) => solid(`M${x} ${top + 52}l20 17l-20 17l-20 -17Z`, i % 2 ? "#7FA3C7" : TRIM, 1.4)).join("") +
  pen(Array.from({ length: 30 }, (_, i) => `M${160 + i * 15.4} ${top + 112}v8`).join(""), 2, TRIM);
/** Herringbone, whose far end is `up` further back than in a wide picture. */
export const apartmentFloor = (up: number) => {
  const top = -170 - up;
  return solid(`M${FROM} 80V${top}H${TO}V80Z`, PARQUET) + across(40, (x) => {
    let d = `M${x} ${top + 4}`;
    for (let y = top + 4, i = 0; y < 80; y += 34, i++) d += `l${i % 2 ? -40 : 40} 34`;
    return pen(d, 2, mix(PARQUET, DARK, 0.28));
  }) + rug(top);
};
