import { CREAM, CYAN, DARK, GOLD, HAIR, type Past, RED, ROSE, type Scene, THIN, bit, heartD, inkOf, looseArt, mix, num, oval, pen, solid, starD, strap, tile, turn } from "./draw.ts";
import { HANDS, LOVE } from "./loveisblind.ts";

// Finding out who won on Love Is Blind, as it goes on the show (the owner's choice, 27 December 2026, over doors that shut on whoever is out): people get to
// know each other in the pods without seeing anyone, everybody's moments in there are played back, and then the big doors open and there they are. The
// flashbacks are goofy, which the owner asked for. They're things anybody might get up to in there, and never what somebody really did on it.

/** Six sides, as a pod has, around `x` and `y`. */
const pod = (x: number, y: number, k: number) => `M${[[-33, -84], [33, -84], [69, 0], [33, 84], [-33, 84], [-69, 0]].map(([a, b]) => `${num(x + a * k)} ${num(y + b * k)}`).join("L")}Z`;
/** A wall of them, from one side of the widest window to the other. */
const wall = (line: string, fill: string, tops: number[]) =>
  tops.map((y, row) => Array.from({ length: 13 }, (_, i) => -468 + i * 128 + (row % 2) * 64).map((x) => solid(pod(x, y, 0.72), line, THIN) + bit(pod(x, y, 0.56), fill)).join("")).join("");

// ===== The hall, with the doors at the end of a red carpet =====

const STAGE = "#3B1231", DOOR = "#B03A5B", CARPET = "#C32E45", LIGHT = "#FFE9A6";
/** The way in, with six sides like everything else there. */
export const DOORWAY = "M200 500V296L236 256H364L400 296V500Z";
const roses = (x: number, y: number, s: number) =>
  [[0, 0, 11, RED], [17, 7, 9, ROSE], [-3, 18, 9, CREAM], [31, 2, 6.5, RED], [-2, 33, 6.5, ROSE]].map(([a, b, r, c]) => { const at = [x + s * +a, y + +b] as const; return solid(oval(...at, +r), String(c), THIN) + pen(`M${num(at[0] - +r * 0.45)} ${at[1]}a${num(+r * 0.45)} ${num(+r * 0.45)} 0 1 1 ${num(+r * 0.6)} ${num(+r * 0.4)}`, 1.6, inkOf(String(c))); }).join("");
const HALL =
  wall("#4A183D", "#58204A", [-18, 98, 214, 330, 446]) +
  pen(Array.from({ length: 10 }, (_, i) => `M${-500 + i * 160} 168q80 46 160 0`).join(""), 2.4, mix(GOLD, DARK, 0.45)) + Array.from({ length: 40 }, (_, i) => bit(oval(-480 + i * 40, 174 + [8, 19, 19, 8][i % 4], 4), "#FFD98A")).join("") +
  solid("M-500 700V500H1100V700Z", "#7B3154") + solid("M206 500H394L446 700H154Z", CARPET) + pen("M219 503L172 700M381 503L428 700", 2.6, GOLD) +
  `<g class="spill">${bit("M200 500H400L520 700H80Z", LIGHT, 0.32)}</g>` +
  solid("M184 504V289L229 240H371L416 289V504Z", GOLD) + solid(DOORWAY, LIGHT, THIN) + bit(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8), at = (t: number) => `${num(300 + Math.cos(t) * 300)} ${num(500 + Math.sin(t) * 300)}`; return `M300 500L${at(a - 0.09)}L${at(a + 0.09)}Z`; }).join(""), "#FFF6D8").replace("<path", '<path clip-path="url(#doorway)"') +
  roses(196, 252, 1) + roses(404, 252, -1) + solid(heartD(300, 238, 15), RED, THIN);
const SIDE =
  solid("M190 246H300V506H190Z", DOOR) + pen("M212 322V484H286V322M212 322L232 280H286V322", 2, mix(DOOR, DARK, 0.35)) +
  pen("M300 294H270L241 370L270 446H300", 9, inkOf(GOLD)) + pen("M302 294H270L241 370L270 446H302", 5, GOLD) + solid(tile(283, 350, 7, 42, 3), GOLD, THIN);

// ===== A pod, for the flashbacks =====

const WALL = "#B79BE8", PLUM = "#7A4A9E";
const ROOM =
  bit("M-500 -100H1100V520H-500Z", "#F3B9D0") + wall("#EFAFC9", "#F8CBDD", [-18, 98, 214, 330, 446]) +
  solid(pod(300, 292, 1.62), GOLD) + bit(pod(300, 292, 1.5), "#FFF1D6") + bit(pod(300, 292, 1.18), "#FFE3EC") +
  solid("M-500 700V500H1100V700Z", "#D9799F") + bit(oval(300, 528, 172, 22), "#F8CBDD") +
  solid(tile(192, 404, 216, 104, 28), PLUM) + pen("M264 410V450M336 410V450", 2.2, inkOf(PLUM)) + solid(tile(196, 452, 208, 52, 16), mix(PLUM, CREAM, 0.14)) + [168, 390].map((x) => solid(tile(x, 432, 42, 76, 19), PLUM)).join("");

// ===== What everyone gets up to in one =====

// Each goes around a box as big as it always is: its sides are 15 and 105, its eyes 97 down, its mouth 109, and it stands at 143.
const group = (name: string, svg: string) => `<g class="${name}">${svg}</g>`;
/** Goes up and is gone, over and over. The three of them take turns. */
const rising = (all: string[]) => all.map((svg, i) => group(`rise in${i}`, svg)).join("");
const hearts = (x: number, y: number) => rising([heartD(x, y, 9), heartD(x + 17, y - 14, 6.5), heartD(x - 13, y - 20, 6)].map((d, i) => solid(d, [RED, ROSE, CREAM][i], THIN)));
/** Eyes on something that doesn't have any, looking the way `x` says. */
const googly = (x: number, y: number, look: number, r = 6) => [-1, 1].map((s) => solid(oval(x + s * r * 1.05, y, r), CREAM, HAIR) + bit(oval(x + s * r * 1.05 + look, y + 1, r * 0.42))).join("");
const splash = (d: string, w: number, c: string, shine: string) => strap(d, w, c, THIN) + group("runs", pen(d, w * 0.4, shine));
const WINE = "#8E2A4E", WET = mix(CYAN, CREAM, 0.7);
const book = (x: number, y: number, c: string) => solid(tile(x, y, 46, 12, 2.5), c, THIN) + bit(tile(x + 40, y + 2.5, 4, 7, 1), CREAM);
const page = (x: number, y: number, a: number) => turn(`translate(${x} ${y}) rotate(${a})`, solid(tile(-9, -11, 18, 22, 1.5), CREAM, HAIR) + pen("M-5 -5H5M-5 0H5M-5 5H2", 1.4, "#A99BB5"));
const leafs = [-62, -34, -8, 20, 48].map((a, i) => turn(`rotate(${a})`, solid("M0 0Q-13 -26 0 -58Q13 -26 0 0Z", i % 2 ? "#4FA85A" : "#6BC46D", THIN) + pen("M0 -4V-44", 1.4, "#2E6E45"))).join("");

const PAST: Past[] = [
  {
    id: "hug", did: "hugged the wall", mood: "in", wears: { eyes: "love", mouth: "kiss", hand: "none" },
    behind: solid(tile(103, -86, 40, 236, 6), WALL) + bit([-46, 14, 74].map((y) => pod(123, y, 0.24)).join(""), mix(WALL, CREAM, 0.35)),
    before: hearts(92, 58),
  },
  {
    id: "notes", did: "took way too many notes", mood: "wait", wears: { eyes: "wide", mouth: "tongue", hand: "none" },
    behind: [[-52, 136, RED], [-46, 124, "#4C8BE0"], [-54, 112, GOLD], [-45, 100, "#4FA85A"], [-51, 88, ROSE], [-43, 76, PLUM], [118, 136, GOLD], [124, 124, RED], [117, 112, "#4C8BE0"]].map(([x, y, c]) => book(+x, +y, String(c))).join(""),
    before:
      solid("M22 122Q42 116 60 124Q78 116 98 122V150Q78 144 60 152Q42 144 22 150Z", CREAM, THIN) + pen("M60 124V152M31 129Q42 126 52 130M31 136Q42 133 52 137M68 130Q78 126 88 129", 1.7, "#A99BB5") +
      group("scribble", turn("translate(74 138) rotate(28)", solid("M-3.5 -34H3.5V-7L0 0L-3.5 -7Z", GOLD, HAIR) + solid(tile(-3.5, -40, 7, 7, 2), ROSE, HAIR))) +
      rising([page(28, 82, -24), page(94, 74, 18), page(58, 60, -6)]),
  },
  {
    id: "cry", did: "cried before anybody said hello", mood: "wait", wears: { eyes: "crying", mouth: "wailing", hand: "none", glasses: "none" },
    behind: group("spreads", solid(oval(60, 147, 92, 12), CYAN, THIN) + bit(oval(38, 145, 34, 4), WET)),
    before:
      splash("M42 102Q18 74 -4 100T-26 143", 9, CYAN, WET) + splash("M78 102Q102 74 124 100T146 143", 9, CYAN, WET) +
      [[-52, 140], [-34, 146], [158, 142], [138, 148]].map(([x, y]) => solid(`M${x - 9} ${y}l4 -8l6 3l5 -6l6 7l-2 8l-9 3Z`, CREAM, HAIR)).join(""),
  },
  {
    id: "nap", did: "fell asleep on a date", mood: "in", wears: { eyes: "smiling", mouth: "ooh", hand: "none", glasses: "none", hat: "none" },
    behind: solid(tile(-30, 118, 176, 32, 14), CREAM, THIN) + pen("M-14 134H130", 1.6, "#D8C7DD"),
    before:
      [[-26, 142, 0], [-8, 150, 2], [14, 146, 1]].map(([x, y, v]) => turn(`translate(${x} ${y})`, looseArt("butter", v))).join("") + group("breathes", solid(oval(106, 94, 11), WET, THIN) + pen("M100 90Q102 86 106 86", 2.2, CREAM)) +
      rising([[72, 60, 1.5], [94, 40, 1.1], [54, 34, 0.9]].map(([x, y, k]) => turn(`translate(${x} ${y}) scale(${k})`, strap("M-8 -8H8L-8 8H8", 4, CREAM, HAIR)))),
  },
  {
    id: "spill", did: "spilled a whole drink", mood: "in", wears: { eyes: "dizzy", mouth: "gasp", hand: "none", glasses: "none", hat: "none" },
    behind: group("spreads", solid(oval(60, 147, 84, 10), WINE, THIN)),
    before:
      splash("M82 -26Q62 -20 62 14", 13, WINE, mix(WINE, ROSE, 0.55)) + solid("M22 34Q30 14 62 12Q94 14 100 34Q104 60 96 62Q92 66 90 50Q86 38 80 46Q80 74 74 74Q68 74 68 48Q60 40 52 50Q52 90 46 90Q39 90 40 50Q34 40 30 52Q30 66 24 64Q18 58 22 34Z", WINE, THIN) + pen("M34 28Q46 20 60 20", 2.6, mix(WINE, ROSE, 0.55)) +
      group("tips", turn("translate(112 -48) rotate(-118) scale(1.25)", HANDS.goblet.draw())) + rising([oval(14, 24, 5), oval(108, 20, 4), oval(4, 46, 3.4)].map((d) => solid(d, WINE, HAIR))),
  },
  {
    id: "dance", did: "danced with a plant", mood: "in", wears: { eyes: "smiling", mouth: "laughing", hand: "none" },
    behind: "",
    before:
      group("sways", turn("translate(134 104)", leafs) + solid("M112 104H156L149 148H119Z", "#E8874A", THIN) + solid(tile(109, 97, 50, 12, 3), "#E8874A", THIN) + googly(134, 124, -2.4) + pen("M128 137Q134 141 140 137", 2.2)) +
      rising([[4, 26, 1.2], [104, 16, 1], [-14, 60, 0.9]].map(([x, y, k]) => turn(`translate(${x} ${y}) scale(${k})`, strap("M-3 8V-13L10 -16V4", 2.4, PLUM, HAIR) + solid(oval(-7, 8, 5, 4), PLUM, HAIR) + solid(oval(6, 4, 5, 4), PLUM, HAIR)))),
  },
  {
    id: "propose", did: "proposed to a lamp", mood: "in", wears: { eyes: "starry", mouth: "toothy", hand: "none" },
    behind: solid(tile(133, -14, 5, 158, 2), GOLD, HAIR) + solid(oval(135.5, 146, 24, 6), GOLD, THIN) + bit("M108 -14L74 146H197L163 -14Z", LIGHT, 0.4) + solid("M116 -62H155L170 -12H101Z", ROSE) + pen("M120 -56L108 -18M151 -56L163 -18", 2, mix(ROSE, CREAM, 0.5)) + googly(135.5, -36, -2.6, 7) + pen("M129 -22H142", 2.4),
    before: turn("translate(108 108) rotate(-8)", solid("M-15 -8L-11 -24H13L15 -8Z", RED, THIN) + solid(tile(-15, -8, 30, 15, 3), RED, THIN) + pen("M-6 -8A6.5 6.5 0 1 1 6 -8", 3.4, GOLD) + solid("M0 -20L-7 -28L-4 -33H4L7 -28Z", CYAN, HAIR)) + group("twinkles", solid(starD(120, 72, 9, 0.35), CREAM, HAIR)),
  },
  {
    id: "peek", did: "tried to see under the wall", mood: "wait", wears: { eyes: "big", mouth: "gritted", hand: "none", hat: "none" },
    behind: "",
    before: solid(tile(-82, -96, 284, 168, 8), WALL) + bit([-52, -7, 38, 83, 128, 173].flatMap((x, i) => [-66, 26].map((y) => pod(x, y + (i % 2) * 46 - 8, 0.26))).join(""), mix(WALL, CREAM, 0.35)) + strap("M-80 72H200", 5, PLUM, THIN),
  },
];

export const SCENE: Scene = {
  ground: STAGE,
  ink: "#FFE3EC",
  board: "#FFF1E4",
  letters: "#6A1B40",
  back: HALL,
  behind: "",
  before: "",
  doors: { side: SIDE, room: ROOM, past: PAST },
  falls: LOVE,
};
