import { CREAM, GOLD, HAIRS, RED, THIN, TINTS, heartD, looseArt, outlineOf, solid, starD } from "./draw.ts";
import { crabArt } from "./outlast.ts";
import { EYES, FACES, GLASSES, HATS, MOUTHS } from "./parts.ts";
import type { IdOf } from "../../shared/outfit.ts";
import { stickerFor } from "../../shared/stickers.ts";

// How the stickers for a show's picture are drawn (shared/stickers.ts). They're what popcornheads wear, by itself, with the same cream line around it that
// a popcornhead has.

const FACE = { mood: "in", x: 0, y: 0, lid: 0, skin: CREAM } as const;
const face = (id: IdOf<"face">) => (color: string) => FACES[id]("butter", (color || "black") as keyof typeof HAIRS);
const glasses = (id: IdOf<"glasses">) => () => GLASSES[id](FACE);
/** There's no popcorn under it. */
const hat = (id: IdOf<"hat">) => (color: string) => HATS[id].draw({ tint: TINTS[(color || "red") as keyof typeof TINTS], at: [0, 0, 0], tip: 0, mood: "in", wide: [-30, 30], on: { top: () => 0 } as never });
const mouth = (id: IdOf<"mouth">) => () => MOUTHS[id]("in");
/** Each one in a color, and how wide the line around it is: less for what's drawn small, because it's shown bigger. */
const DRAWN: Record<string, [draw: (color: string) => string, line: number]> = {
  mustache: [face("mustache"), 1.6], "curled-mustache": [face("curled-mustache"), 1.6], "full-beard": [face("full-beard"), 2], goatee: [face("goatee"), 1.6], beard: [face("beard"), 2], bandage: [face("bandage"), 1.2],
  round: [glasses("round"), 1.6], square: [glasses("square"), 1.6], "cat-eye": [glasses("cat-eye"), 1.6], shades: [glasses("shades"), 1.6], "3d": [glasses("3d"), 1.6], hearts: [glasses("hearts"), 1.6],
  stars: [glasses("stars"), 1.6], monocle: [glasses("monocle"), 1.6], "eye-patch": [glasses("eye-patch"), 1.6], visor: [glasses("visor"), 1.6],
  party: [hat("party"), 2.4], "top-hat": [hat("top-hat"), 2.4], beanie: [hat("beanie"), 2.4], wizard: [hat("wizard"), 2.4], "cat-ears": [hat("cat-ears"), 2.4], bow: [hat("bow"), 2.4],
  cowboy: [hat("cowboy"), 2.4], crown: [hat("crown"), 2.4], horns: [hat("horns"), 2.4], propeller: [hat("propeller"), 2.4], halo: [hat("halo"), 2.4],
  "buck-teeth": [mouth("buck-teeth"), 1.4], tongue: [mouth("tongue"), 1.4], toothy: [mouth("toothy"), 1.4], fangs: [mouth("fangs"), 1.4], gum: [mouth("gum"), 1.4],
  eyes: [() => EYES.wide(FACE, false), 1.2],
  star: [() => solid(starD(0, 0, 14), GOLD, THIN), 2.4], heart: [() => solid(heartD(0, 0, 14), RED, THIN), 2.4],
  popcorn: [() => looseArt("butter", 0), 2.4],
  crab: [() => crabArt({ kind: "rusty", pose: "proud", lead: 1, k: 1 }), 2.4],
};

const drawings = new Map<string, string>(), boxes = new Map<string, Drawing["box"]>();
/** One of them with its line around it, or null for one this page doesn't know, because it's from before that was drawn. */
export function artOf(id: string, color: string): string | null {
  const it = DRAWN[id], key = `${id} ${color}`;
  if (!it) return null;
  let svg = drawings.get(key);
  if (svg === undefined) {
    const art = it[0](color);
    drawings.set(key, (svg = outlineOf(art, it[1]) + art));
  }
  return svg;
}
/** Measured by the browser the first time it's needed, the same as anything shown without a popcornhead (`Alone`, art.tsx). It's the same in every color. */
function boxOf(id: string, color: string): Drawing["box"] {
  const known = boxes.get(id);
  if (known) return known;
  const [draw, line] = DRAWN[id], el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", "deco-measure");
  el.innerHTML = `<g>${draw(color)}</g>`;
  document.body.append(el);
  const { x, y, width, height } = (el.firstChild as SVGGElement).getBBox();
  el.remove();
  // That doesn't count the lines: half of its own on each side, and the one around it.
  const box = [x - line - 1, y - line - 1, width + line * 2 + 2, height + line * 2 + 2] as const;
  if (width) boxes.set(id, box);
  return box;
}
export interface Drawing { svg: string; /** Where it is in its own drawing. */ box: readonly [x: number, y: number, w: number, h: number] }
export function drawingOf(id: string, color: string): Drawing | null {
  const svg = artOf(id, color);
  return svg === null ? null : { svg, box: boxOf(id, color) };
}
/** How tall one is for its width. */
export const tallOf = ({ sticker, color }: { sticker: string; color: string }) => { const d = drawingOf(sticker, color); return d ? d.box[3] / d.box[2] : 1; };
/** What one that's just been added is in. */
export const firstColor = (id: string) => stickerFor(id)?.colors[0]?.id ?? "";
/** What a color looks like, for the row of them. */
export const DYES: Record<string, string> = { ...HAIRS, ...TINTS };
