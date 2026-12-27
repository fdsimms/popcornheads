import { CREAM, DARK, GOLD, HAIR, type Held, RED, ROSE, type Scene, type ShowTitle, THIN, bit, heartD, inkOf, mix, num, oval, pen, solid, tile, turn } from "./draw.ts";

// The set for Love Is Blind: the gold goblets everybody drinks from. The rest of it is drawn when they watch it next.

const SHINE = mix(GOLD, CREAM, 0.62), WINE = "#8E2A4E";
const foot = (w: number) => solid(`M${-w} 12Q${-w} 7 -2 5H2Q${w} 7 ${w} 12Z`, GOLD, THIN);
const stem = (top: number) => solid(tile(-2.4, top, 4.8, 8 - top, 1), GOLD, THIN);
const bowl = (w: number, top: number, bottom: number) =>
  solid(`M${-w} ${top}Q${num(-w - 2.5)} ${bottom - 3} 0 ${bottom}Q${num(w + 2.5)} ${bottom - 3} ${w} ${top}Z`, GOLD) + pen(`M${-w + 4} ${top + 8}Q${num(-w + 3.6)} ${bottom - 9} ${num(-w + 8.5)} ${num(bottom - 5.5)}`, 2.6, SHINE);
const brim = (w: number, top: number, wine: string) => solid(oval(0, top, w, num(w * 0.27)), GOLD, THIN) + bit(oval(0, num(top + 0.5), w - 3, num(w * 0.27 - 1.4)), wine);

const cup = (wine: string) => foot(8) + stem(-13) + bowl(10, -33, -10) + brim(10, -33, wine);
/** A veil down her back, and a band of roses across the top. */
const bride =
  solid("M-4 -36Q6 -14 2 6Q8 1 16 4Q17 -16 11.5 -34Z", CREAM, THIN) +
  cup(ROSE) +
  solid("M-12 -30.5Q-11 -42 0 -42Q11 -42 12 -30.5Q6 -36 0 -36Q-6 -36 -12 -30.5Z", CREAM, THIN) +
  [-7, 7, 0].map((x) => solid(oval(x, x ? -39 : -42, 3.6), ROSE, HAIR) + bit(oval(x, x ? -39 : -42, 1.3), GOLD)).join("");
const groom = cup(WINE) + solid("M0 -18.5L-7.5 -23V-14ZM0 -18.5L7.5 -23V-14Z", DARK, HAIR) + bit(oval(0, -18.5, 1.9), "#8B5E78");

export const HANDS = {
  goblet: { draw: () => foot(10) + stem(-15) + bowl(12, -38, -12) + brim(12, -38, WINE) },
  /** The prize: two of them, who clink when they're tapped (toss.tsx). */
  "just-married": {
    draw: () =>
      turn(
        "translate(-3 1) scale(.93)",
        turn("translate(12 -3) rotate(11)", `<g class="bride">${bride}</g>`) +
          turn("translate(-7 1) rotate(-10)", `<g class="groom">${groom}</g>`) +
          `<g class="hearts">${solid(heartD(1, -53, 6), RED, THIN) + solid(heartD(-11, -47, 3.4), ROSE, HAIR)}</g>`,
      ),
  },
} satisfies Record<string, Held>;

/** The three that come out of them. */
export const LOVE = [RED, ROSE, mix(RED, ROSE, 0.5)].map((c) => solid(heartD(0, 0, 9.5), c, THIN) + pen("M-5.6 -3.4Q-5 -5.6 -3.2 -5.6", 1.8, mix(c, CREAM, 0.65)));

/** A goblet at each end, leaning in as if to clink, with a heart over it. */
const TOAST = (s: number) => turn(`translate(${s * -2} 17) rotate(${s * -12})`, HANDS.goblet.draw()) + solid(heartD(s * 19, -13, 5.4), RED, THIN) + solid(heartD(s * 22, 5, 3.4), ROSE, HAIR);
export const TITLE: ShowTitle = { lines: ["Love Is", "Blind"], ground: "#7A2350", ink: "#FFC2D4", bob: 0.8, left: TOAST(-1), right: TOAST(1) };

/** A pod, which has six sides, around whatever is at `x` and `y`. */
const pod = (x: number, y: number, k: number) => `M${[[-33, -84], [33, -84], [69, 0], [33, 84], [-33, 84], [-69, 0]].map(([a, b]) => `${num(x + a * k)} ${num(y + b * k)}`).join("L")}Z`;
export const POD = pod(60, 66, 1);
const STAGE = "#3B1231", WALL = "#6B2150", PINK = "#F48FB6", DOOR = "#B03A5B", CARPET = "#C32E45";
const door = (s: number) => {
  const edge = 60 + s * 72;
  return `<g class="${s < 0 ? "left" : "right"}">${solid(`M60 -22V154H${edge}V-22Z`, DOOR) + pen(`M${60 + s * 14} -8V140M${60 + s * 14} 40H${edge}M${60 + s * 14} 92H${edge}`, 2, mix(DOOR, DARK, 0.35)) + solid(tile(s < 0 ? 51 : 65, 58, 4, 22, 2), GOLD, HAIR)}</g>`;
};
/** The pods, over a red carpet. Everybody is in one, and its doors slide shut on whoever is out. */
export const SCENE: Scene = {
  ground: STAGE,
  ink: "#FFE3EC",
  board: "#FFF1E4",
  letters: "#6A1B40",
  back:
    [[300, 214], [172, 214], [428, 214], [236, 326], [364, 326], [108, 326], [492, 326], [44, 214], [556, 214], [-20, 326], [620, 326], [236, 102], [364, 102], [108, 102], [492, 102], [300, -8], [172, -8], [428, -8]].map(([x, y]) => solid(pod(x, y, 0.72), "#4A183D", THIN) + bit(pod(x, y, 0.56), "#58204A")).join("") +
    pen("M-20 392Q60 436 140 396Q220 440 300 396Q380 440 460 396Q540 436 620 392", 2.4, mix(GOLD, DARK, 0.45)) + [[20, 411], [60, 418], [100, 411], [180, 414], [220, 418], [260, 413], [340, 414], [380, 418], [420, 413], [500, 411], [540, 418], [580, 411]].map(([x, y]) => bit(oval(x, y + 3, 4), "#FFD98A")).join("") +
    solid("M-20 1100V500H620V1100Z", "#7B3154") + solid("M222 500H378L838 1100H-238Z", CARPET) + pen("M238 503L-190 1100M362 503L790 1100", 2.6, GOLD),
  behind: solid(POD, WALL) + `<g class="lit">${bit(pod(60, 66, 0.9), PINK) + bit(pod(60, 66, 0.72), "#FFC4D9")}</g><g class="won">${bit(pod(60, 66, 0.9), GOLD) + bit(pod(60, 66, 0.72), "#FFE9A6")}</g>`,
  before:
    `<g class="shut">${bit(POD, WALL)}</g><g clip-path="url(#pod)">${door(-1) + door(1)}</g>` + `<path d="${POD}" fill="none" stroke="${inkOf(GOLD)}" stroke-width="8.4" stroke-linejoin="round"/><path d="${POD}" fill="none" stroke="${GOLD}" stroke-width="4.4" stroke-linejoin="round"/>` +
    `<g class="won">${[[27, -18, 8, ROSE], [93, -18, 8, ROSE], [43, -22, 6.4, CREAM], [77, -22, 6.4, CREAM], [60, -24, 11, RED]].map(([x, y, r, c]) => solid(heartD(+x, +y, +r), String(c), THIN)).join("")}</g>`,
  falls: LOVE,
};
