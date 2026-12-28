import { CREAM, type Scene, THIN, bit, inkOf, mix, oval, pen, solid } from "./draw.ts";
import * as magnolia from "./magnolia.ts";
import * as outlast from "./outlast.ts";
import * as paris from "./paris.ts";
import * as pods from "./pods.ts";
import type { Look } from "../../shared/look.ts";
import type { ShowId } from "../../shared/outfit.ts";

// Where it's shown who was right about a question (reveal.tsx). Each show with a set of its own has one made for it, from what happens to people there, and is drawn
// beside its things. Anything else is on a stage in the colors of its picture.

export const SCENES: Record<ShowId, Scene> = { outlast: outlast.SCENE, "love-is-blind": pods.SCENE, "magnolia-motel": magnolia.SCENE, "emily-in-paris": paris.SCENE };

/** A stage, with a light on everybody that goes off when they're out. */
export const stageFor = (l: Look): Scene => ({
  ground: l.page,
  ink: l.ink,
  board: l.title,
  letters: l.page,
  back: solid("M-20 1100V500H620V1100Z", l.soft) + pen("M-20 534H620M-20 572H620M-20 612H620M-20 654H620M-20 698H620M-20 744H620M90 500V534M250 500V534M410 500V534M170 534V572M330 534V572M490 534V572M250 572V612M410 572V612M90 572V612M170 612V654M330 612V654M490 612V654M250 654V698M410 654V698M90 654V698", 2, mix(l.soft, inkOf(l.soft), 0.4)),
  behind: `<g class="lit">${bit("M46 -460H74L132 146H-12Z", CREAM, 0.2)}</g><g class="won">${bit("M40 -460H80L140 146H-20Z", "#FFE9A6", 0.3)}</g>` + solid(oval(60, 146, 70, 9), l.soft, THIN) + `<g class="lit">${bit(oval(60, 145, 60, 6), CREAM, 0.7)}</g>`,
  before: "",
  falls: [],
});
/** One side of the curtain, which opens at the start: 100 wide and 100 high, whatever shape the page is. */
export const curtain = (l: Look) => bit("M0 0H100V100H0Z", l.main) + [12, 30, 48, 66, 84].map((x) => bit(`M${x} 0H${x + 7}V100H${x}Z`, mix(l.main, inkOf(l.main), 0.45))).join("") + bit("M96 0H100V100H96Z", inkOf(l.main));
