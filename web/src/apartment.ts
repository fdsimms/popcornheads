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
  day: { sky: "#BFE3EE", tower: "#8A7AA0", roofs: SLATE, lamp: "#D9E8F2" },
  sunset: { sky: "#F9C6C0", tower: "#8A5E8E", roofs: "#6E5C86", lamp: "#FFD98A" },
  night: { sky: "#2A3570", tower: "#E0A93A", roofs: "#3D3768", lamp: "#FFD98A" },
};
const tower = (x: number, y: number, k: number, c: string) => turn(`translate(${x} ${y}) scale(${k})`, solid("M-29 0Q-9.6 -26 -5 -72L-2.6 -90V-100H2.6V-90L5 -72Q9.6 -26 29 0H15.4Q9 -13 0 -13Q-9 -13 -15.4 0Z", c, 1) + solid(tile(-18.6, -29, 37.2, 5, 1), c, 0.8) + solid(tile(-10.4, -74.6, 20.8, 4.4, 1), c, 0.8));
const roofs = ({ roofs: c, lamp }: Outside) => ([[-10, 80, 36], [70, 110, 60], [180, 70, 30], [250, 130, 48], [380, 90, 66], [470, 120, 34], [590, 90, 52], [680, 110, 40]] as const)
  .map(([x, w, h]) => solid(`M${x} -205V${-205 - h}L${x + 12} ${-223 - h}H${x + w - 12}L${x + w} ${-205 - h}V-205Z`, c, THIN) + [0.25, 0.65].map((q) => bit(tile(x + w * q, -195 - h, 12, 16, 5), lamp)).join("")).join("");
/** One of the two tall windows, from x: the sky, the tower and the roofs, then its bars and its curtains. */
const tall = (x: number, id: string, light: Light) => {
  const of = OUTSIDE[light], glass = `M${x} -205V-360Q${x + 62} -420 ${x + 124} -360V-205Z`;
  const up = light === "night" ? heaven(bit(oval(x + 92, -356, 15), "#FFF3CF") + bit(oval(x + 85, -361, 13), of.sky), "rises") : heaven(bit(oval(x + 92, light === "day" ? -366 : -340, 16), "#FFF0B8"), light === "day" ? "rises" : "sets");
  return (
    solid(glass, of.sky) + `<clipPath id="${id}"><path d="${glass}"/></clipPath><g clip-path="url(#${id})">${up + tower(x + 52, -225, 1.35, of.tower) + roofs(of)}</g>` +
    pen(`M${x + 62} -390V-205M${x} -290H${x + 124}`, 5, TRIM) + pen(glass, 7, TRIM) + solid(tile(x - 8, -207, 140, 10, 3), TRIM, THIN) +
    solid(`M${x - 12} -392Q${x + 16} -300 ${x - 6} -198H${x - 30}V-392Z`, DRAPE) + solid(`M${x + 136} -392Q${x + 108} -300 ${x + 130} -198H${x + 154}V-392Z`, DRAPE)
  );
};
/** The molding on the walls, as far up as a phone shows over its whole screen, and as far across as a wide window does. */
const panels = [-416, -676, -936, -1196, -1456].map((y) => across(128, (x) => `<path d="${tile(x + 8, y, 112, 228, 6)}" fill="none" stroke="${MOULDING}" stroke-width="7"/>`)).join("");
export const apartmentBack = (light: Light) =>
  bit(`M${FROM} -168V-2400H${TO}V-168Z`, PANELS) + panels + tall(70, "window-left", light) + tall(574, "window-right", light) + solid(`M${FROM} -184H${TO}V-168H${FROM}Z`, TRIM, THIN);
/** Herringbone, whose far end is `up` further back than in a wide picture. */
export const apartmentFloor = (up: number) => {
  const top = -170 - up;
  return solid(`M${FROM} 80V${top}H${TO}V80Z`, PARQUET) + across(40, (x) => {
    let d = `M${x} ${top + 4}`;
    for (let y = top + 4, i = 0; y < 80; y += 34, i++) d += `l${i % 2 ? -40 : 40} 34`;
    return pen(d, 2, mix(PARQUET, DARK, 0.28));
  });
};
