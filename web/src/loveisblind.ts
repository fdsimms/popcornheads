import { CREAM, DARK, GOLD, HAIR, type Held, RED, ROSE, type ShowTitle, THIN, bit, heartD, mix, num, oval, pen, solid, tile, turn } from "./draw.ts";

// The set for Love Is Blind: the gold goblets everybody drinks from. The rest of it is drawn when they watch it next. Where it's shown who won is pods.ts.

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
