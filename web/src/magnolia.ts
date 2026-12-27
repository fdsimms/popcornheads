import { CREAM, DARK, GOLD, HAIR, type Held, LINE, ROSE, type Scene, type ShowTitle, THIN, bit, inkOf, mix, oval, pen, ring, solid, starD, strap, tile, turn } from "./draw.ts";

// The prize for Magnolia Motel, the show in the demo, so there's one to win and put on there.

const tag = solid("M-8 1L0 -6L8 1V23H-8Z", ROSE, THIN) + bit(oval(0, 0, 1.7)) + pen("M3.4 9.6A3.4 3.4 0 1 0 3.2 11.4Q3.4 16.6 -1.4 18", 2.4, DARK);
export const HANDS = {
  "gold-key": {
    draw: () =>
      solid(tile(2, -50, 12, 6.4, 1.4), GOLD) + solid(tile(2, -39, 9, 6.4, 1.4), GOLD) + solid(tile(-3.4, -53, 6.8, 44, 2), GOLD) + pen("M-.8 -48V-18", 1.8, mix(GOLD, CREAM, 0.62)) +
      ring(oval(0, 0, 12.5) + oval(0, 0, 6.5), GOLD, LINE) + pen("M-8.6 -3.6Q-6.6 -8 -2 -9", 1.8, mix(GOLD, CREAM, 0.62)) +
      pen("M9 5L15 10", 2.2, inkOf(GOLD)) + turn("translate(17 15) rotate(-14)", tag) + solid(oval(9.4, 5.2, 2.2), GOLD, HAIR),
  },
} satisfies Record<string, Held>;

/** The demo has nowhere to change what you have on, so this is only seen by a group that has a show of their own called this. */
const KEY = (lean: number) => turn(`translate(-3 6) rotate(${lean}) scale(.66)`, HANDS["gold-key"].draw());
export const TITLE: ShowTitle = { lines: ["Magnolia", "Motel"], ground: "#1E5A66", ink: "#FFD98A", bob: 0.8, left: KEY(-12), right: KEY(12) };

const DUSK = "#173F4C", WALLS = "#2F7A80", TRIM = "#F2B9A0", LAMP = "#FFD98A";
/** The motel, at night. Everybody is at their own window, and the light goes off for whoever is out. */
export const SCENE: Scene = {
  ground: DUSK,
  ink: CREAM,
  board: "#FFE7C2",
  letters: "#7C2140",
  back:
    [[196, 78], [390, 74], [184, 128], [420, 170], [250, 96], [80, 262], [530, 270], [20, 300], [580, 246]].map(([x, y], i) => bit(starD(x, y, 3.2 + (i % 3), 0.4), "#FFF3CF", 0.8)).join("") +
    solid("M-20 340H620V500H-20Z", WALLS) + solid("M-20 322H620V346H-20Z", TRIM) + pen("M-20 372H620M-20 402H620M-20 432H620M-20 462H620", 1.8, mix(WALLS, DARK, 0.18)) +
    solid("M-20 1100V500H620V1100Z", "#4B4A5C") + solid("M-20 500H620V510H-20Z", "#8C8798", THIN) + pen("M-22 1100L96 530M142 1100L206 530M458 1100L394 530M622 1100L504 530", 5, CREAM, 0.7) +
    [-1, 1].map((s) => strap(`M${300 + s * 150} 500V404`, 7, "#7A5438", THIN) + [[0, 392, 26], [-17, 404, 18], [17, 404, 18]].map(([x, y, r]) => solid(oval(300 + s * 150 + x, y, r), "#3E7A4C", THIN)).join("") + [[-10, 388], [12, 396], [0, 408], [-20, 406], [20, 384]].map(([x, y]) => solid(oval(300 + s * 150 + x, y, 4.4), ROSE, HAIR)).join("")).join(""),
  behind: solid(tile(-6, -20, 132, 170, 8), TRIM) + bit(tile(1, -13, 118, 156, 4), "#123039") + `<g class="lit">${bit(tile(1, -13, 118, 156, 4), LAMP)}</g><g class="won">${bit(tile(1, -13, 118, 156, 4), "#FFF0B8")}</g>`,
  before:
    `<g class="shut">${bit(tile(1, -13, 118, 156, 4), "#0E2730", 0.64)}</g>` + solid("M-1 -15H26Q24 30 6 52Q-1 40 -1 -15ZM121 -15H94Q96 30 114 52Q121 40 121 -15Z", ROSE, THIN) + solid(tile(-12, 141, 144, 10, 3), CREAM, THIN) +
    `<g class="won">${[0, 1, 2, 3, 4, 5, 6].map((i) => solid(starD(i * 20, i % 2 ? -23 : -19, 7, 0.5), GOLD, HAIR)).join("")}</g>`,
  falls: [solid(starD(0, 0, 11, 0.5), GOLD, THIN), turn("translate(0 9) scale(.42)", HANDS["gold-key"].draw())],
};
