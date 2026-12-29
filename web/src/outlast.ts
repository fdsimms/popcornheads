import { CREAM, CYAN, type Cloth, DARK, GOLD, HAIR, type Hat, type Held, LINE, type Point, RED, ROSE, type Round, type Scene, type ShowTitle, type Sides, THIN, bit, cheek, cheeks, inkOf, mix, num, oval, pen, solid, starD, strap, swish, tile, turn, wrapOf } from "./draw.ts";
import { BAREFOOT, BARELEG, type Shoe, boot } from "./shoes.ts";
import type { Crab } from "../../shared/crabs.ts";
import { type Outfit, tuckedIn } from "../../shared/outfit.ts";
import { BOW, TIP_AT } from "../../shared/tricks.ts";

// The set for Outlast: jungle, rain, bugs, and the flare gun someone fires to quit, which goes off when they can't make it.

export const LEAF = "#6F9A44", FERN = "#4C763A", LIME = "#93B455", KHAKI = "#BFA36A", BARK = "#7A5232";
export const FLARE = "#E36A35";
const OLIVE = "#7E8250", MUD = "#7A5438", SKY = "#9BD3F0", TRIM = "#3F6FC4";
/** A long leaf from its stem, pointing up. */
export const leaf = (x: number, y: number, a: number, l: number, w: number, c = LEAF) =>
  turn(
    `translate(${x} ${y}) rotate(${a})`,
    solid(`M0 0C${w} ${num(-l * 0.22)} ${num(w * 0.9)} ${num(-l * 0.7)} 0 ${-l}C${num(-w * 0.9)} ${num(-l * 0.7)} ${-w} ${num(-l * 0.22)} 0 0Z`, c, THIN) +
      pen(`M0 ${num(-l * 0.1)}V${num(-l * 0.8)}`, 0.9, mix(c, "#ffffff", 0.38)),
  );
/** One with splits in it, like a Swiss cheese plant's. */
export const split = (x: number, y: number, a: number, r: number, c = FERN) => {
  const at = (deg: number, q: number) => {
    const t = (deg * Math.PI) / 180;
    return `${num(Math.sin(t) * q * r)} ${num(-Math.cos(t) * q * r - r * 0.25)}`;
  };
  const side = [[26, 0.42, 34, 0.98], [58, 0.38, 66, 0.92], [92, 0.36, 100, 0.86], [126, 0.36, 138, 0.74]];
  const edge =
    `M0 ${num(-r * 1.3)}Q${at(14, 1.1)} ${at(20, 0.98)}` +
    side.map(([n, k, l, q]) => `L${at(n, k)}L${at(l - 2, q)}Q${at(l + 9, q)} ${at(l + 16, q * 0.9)}`).join("") +
    `L0 ${num(r * 0.3)}` +
    [...side].reverse().map(([n, k, l, q]) => `L${at(-l - 16, q * 0.9)}Q${at(-l - 9, q)} ${at(2 - l, q)}L${at(-n, k)}`).join("") +
    `L${at(-20, 0.98)}Q${at(-14, 1.1)} 0 ${num(-r * 1.3)}Z`;
  return turn(`translate(${x} ${y}) rotate(${a})`, solid(edge, c, THIN) + pen(`M0 ${num(r * 0.2)}V${num(-r * 1.05)}`, 1, mix(c, "#ffffff", 0.34)));
};
const drop = (x: number, y: number, r: number) =>
  bit(
    `M${x} ${num(y - r * 1.7)}Q${num(x + r * 1.3)} ${num(y - r * 0.2)} ${num(x + r)} ${num(y + r * 0.3)}A${r} ${r} 0 0 1 ${num(x - r)} ${num(y + r * 0.3)}Q${num(x - r * 1.3)} ${num(y - r * 0.2)} ${x} ${num(y - r * 1.7)}Z`,
    CYAN,
  );
const gnat = (x: number, y: number, a: number) =>
  turn(
    `translate(${x} ${y}) rotate(${a})`,
    bit("M-1 -1Q-7 -7 -8 -3Q-7 0 -1 0Z M1 -1Q7 -7 8 -3Q7 0 1 0Z", "#D9DEE6") + bit(oval(0, 1, 1.3, 3.6)) + pen("M0 -3V-7M-1 1L-4 5M1 1L4 5M-1 -1L-4 2M1 -1L4 2", 0.8),
  );
export const flame = (x: number, y: number, k: number) =>
  turn(
    `translate(${x} ${y}) scale(${k})`,
    solid("M0 4C-11 4 -12 -8 -5 -14Q-4 -9 -1 -9Q-4 -20 5 -27Q4 -18 9 -13Q14 -4 8 1Q5 4 0 4Z", FLARE, THIN) +
      solid("M1 3C-6 3 -6 -5 -1 -9Q0 -5 3 -7Q3 -12 6 -14Q5 -9 7 -6Q9 1 1 3Z", GOLD, HAIR) +
      bit("M1.5 2C-2 2 -2 -2 1.5 -5Q5 -1 1.5 2Z", CREAM),
  );

/** What color each kind of crab is: its shell, its legs and its claws. The spooky one is the Halloween crab, which lives on the coast of Panama. */
const CRABS: Record<Crab["kind"], [shell: string, legs: string, claws: string]> = { rusty: ["#F0713A", "#E2562F", "#F58B4C"], spooky: ["#5B3A6E", "#F0713A", "#A277D0"], sandy: ["#EBC98A", "#D9A860", "#F3DBA6"] };
const PINCER = "M-3 4.5Q-7.5 -1 -4 -7L-.6 -1.6L2.2 -8.4Q7.6 -3.4 4 3Q1 6.6 -3 4.5Z";
/** Its arm to each claw, where the claw is and how it's turned: the side that leads, then the other. */
const ARMS: Record<Crab["pose"], [arm: string, x: number, y: number, turn: number][]> = {
  climb: [["M6 -4Q13 -9 9.5 -17", 8.5, -21, -16], ["M7 -3Q15 -3 14.5 -9", 14, -13, 4]],
  hang: [["M6 -4Q12 -12 7.5 -20", 6.5, -24, -20], ["M7 -2Q14 -1 17 4", 19, 7, 118]],
  proud: [["M7 -3Q14 -3 13 -12", 12.5, -15, -14], ["M7 -3Q14 -3 13 -12", 12.5, -15, -14]],
};
/** Its legs on each side. One that climbs has a different foot up on each. */
const LEGS: Record<Crab["pose"], [string, string]> = {
  climb: ["M7 -1Q15 -9 18 -4M7 2Q15 -1 18 5M5 5Q12 7 12 14", "M7 0Q15 -4 18 2M7 3Q14 4 16 11M4 5Q9 10 7 16"],
  hang: ["M7 0Q14 -3 17 3M7 3Q13 4 14 11M4 5Q8 10 6 16", "M7 1Q13 4 12 11M6 4Q10 8 8 14M3 6Q5 11 2 16"],
  proud: ["M7 1Q14 -3 16.5 4M7 3Q13 2 14.5 9M5 5Q10 6 10 12", "M7 1Q14 -3 16.5 4M7 3Q13 2 14.5 9M5 5Q10 6 10 12"],
};
/** One crab, with the middle of its shell at 0, 0. However small it is, its lines are nearly as thick as a big one's. */
export function crabArt({ kind, pose, lead, k }: Pick<Crab, "kind" | "pose" | "lead" | "k">): string {
  const [shell, legs, claws] = CRABS[kind], line = HAIR / k, leg = 2.1 / Math.max(k, 0.8), up = pose === "climb" ? 1 : 0;
  const both = (draw: (s: number, i: 0 | 1) => string) => draw(lead, 0) + draw(-lead, 1);
  return turn(
    `scale(${k})`,
    both((s, i) => turn(`scale(${s} 1)`, strap(LEGS[pose][i], num(leg), legs, num(line * 0.8)) + strap(ARMS[pose][i][0], num(leg * 1.3), legs, num(line * 0.8)))) +
      both((s, i) => turn(`scale(${s} 1) translate(${ARMS[pose][i][1]} ${ARMS[pose][i][2]}) rotate(${ARMS[pose][i][3]})`, solid(PINCER, claws, num(line)))) +
      both((s) => strap(`M${s * 3.4} -5V-9.5`, num(1.4 / Math.max(k, 0.8)), legs, num(line * 0.7))) +
      solid("M-10.5 -1Q-10 -7.5 0 -7.5Q10 -7.5 10.5 -1Q9 6.8 0 6.8Q-9 6.8 -10.5 -1Z", shell, num(line)) +
      both((s) => solid(oval(s * 3.4, -10, 2.8), CREAM, num(line * 0.8)) + bit(oval(s * 3.4, -10.2 - up * 0.9, 1.35))) +
      // Its smile, or its back when it's on the way up.
      (up ? pen("M-5 -2.4Q-3.4 .4 -5 3M5 -2.4Q3.4 .4 5 3", num(1.3 / k), kind === "spooky" ? claws : mix(shell, DARK, 0.42)) : pen("M-3 1.6Q0 4 3 1.6", num(1.3 / k), kind === "spooky" ? claws : mix(shell, DARK, 0.6))),
  );
}
/** Crabs are drawn one at a time, over whatever they're on, because they can be knocked off (shared/crabs.ts). */
const CLIMBING = () => "";
/** What grows up the sides of a box, closer together on a narrower one. */
const growing = (body: Outfit["body"], svg: string) => {
  const left = tuckedIn(body, 0);
  return left ? turn(`translate(${num(left)} 0) scale(${num(1 - left / 60)} 1)`, svg) : svg;
};

export const PRINTS = {
  jungle: (_: string, body: Outfit["body"]) =>
    growing(
      body,
      split(27, 118, -14, 15, FERN) +
        split(94, 120, 16, 15, FERN) +
        leaf(29, 84, 24, 22, 6, LIME) +
        leaf(92, 86, -24, 22, 6, LIME) +
        leaf(46, 150, -14, 26, 7.5, LIME) +
        leaf(74, 150, 14, 26, 7.5, LIME) +
        split(60, 144, 0, 11, LEAF) +
        split(34, 146, -24, 13, LEAF) +
        split(86, 146, 24, 13, LEAF),
    ),
  vines: (_: string, body: Outfit["body"]) =>
    growing(
      body,
      strap("M27 60Q38 74 30 88Q24 102 35 114Q45 126 36 148M94 58Q83 74 91 90Q96 104 85 115Q74 126 85 148M33 118Q60 142 87 117", 2.6, FERN, THIN) +
        [[32, 74, 100, 12], [29, 92, -60, 11], [31, 108, 96, 12], [41, 126, 60, 12], [36, 140, -70, 11], [88, 75, -100, 12], [92, 94, 60, 11], [88, 110, -100, 12], [79, 126, -60, 12], [85, 140, 70, 11], [60, 131, 0, 10], [54, 130, 150, 11], [67, 130, 200, 11]].map(([x, y, a, l], i) => leaf(x, y, a, l, 4.6, i % 2 ? LEAF : LIME)).join(""),
    ),
  crabs: CLIMBING,
};
/** One side of the bikini top: `x` is where it is across, and `s` is which way is out. It's narrow enough to be whole on a paper bag. */
const cup = (x: number, s: number, c: string, ribs: string, trim: string) => {
  const at = (d: number) => num(x + d * s);
  return (
    solid(`M${at(0)} 115L${at(-12)} 134.6Q${at(1)} 139.6 ${at(13)} 135.6Z`, c, THIN) +
    // The ribs in the cloth.
    pen(`M${at(-6)} 128.6V135.2M${at(-1.5)} 122V135.8M${at(3)} 124V135.6M${at(7.5)} 130V135`, 1.1, ribs) +
    pen(`M${at(0)} 115L${at(-12)} 134.6`, 2.8, trim)
  );
};
export const CLOTHES = {
  // Low, with strings up to the edges, so that face paint shows.
  "bikini-top": {
    own: [SKY, mix(SKY, CREAM, 0.55), TRIM],
    draw: (c, ribs, trim) =>
      strap("M45 115L27 101L3 74M75 115L93 101L117 74", 1.8, trim, 0) +
      strap("M14 133Q22 136.4 32 135.6M106 133Q98 136.4 88 135.6", 2, c, HAIR) +
      pen("M57 134.8Q60 135.6 63 134.8", 2.2, trim) +
      cup(45, -1, c, ribs, trim) +
      cup(75, 1, c, ribs, trim),
  },
  "safari-vest": {
    own: [KHAKI, mix(KHAKI, CREAM, 0.2), mix(KHAKI, DARK, 0.18)],
    draw: (c, pocket, flap) =>
      bit("M38 122Q60 132 82 122V150H38Z", CREAM) +
      solid("M14 115L30 112Q35 111 38 114L48 124L50 150H14Z", c) +
      solid("M106 115L90 112Q85 111 82 114L72 124L70 150H106Z", c) +
      [[34, 127], [74, 127]].map(
        ([x, y]) =>
          solid(tile(x, y, 12, 11, 2), pocket, HAIR) +
          bit(`M${x - 1} ${y - 1}H${x + 13}V${y + 3}L${x + 6} ${y + 6}L${x - 1} ${y + 3}Z`, flap) +
          bit(oval(x + 6, y + 2.6, 1), CREAM),
      ).join(""),
  },
} satisfies Record<string, Cloth>;
export const FACES = {
  mud: () =>
    solid(
      "M31 103Q35 99.5 40 102Q46 101 45.5 105Q47.5 108 43.5 109Q43 113.5 40.5 112.5Q39 109.5 36.5 110.5Q35.5 116 33.6 113.5Q34 109.5 31.5 108.5Q29 105.5 31 103Z",
      MUD,
      HAIR,
    ) +
    solid("M77 105Q81 101 85 103.5Q90 102.5 89 107Q88 111 83.5 109.5Q80 112.5 77.5 109.5Q74.5 107.5 77 105Z", MUD, HAIR) +
    [[48.5, 113.5, 1.4], [74.5, 113, 1.6], [87, 98, 1.3], [32.5, 97, 1.5]].map(([x, y, r]) => bit(oval(x, y, r), MUD)).join(""),
  camo: () =>
    cheeks((s) =>
      [FERN, DARK, LIME]
        .map((c, i) => {
          const y = 101 + i * 4;
          return bit(`M${cheek(s, 13.5)} ${y + 3}Q${cheek(s, 19)} ${y - 0.6} ${cheek(s, 27)} ${y - 1.4}V${y + 1.4}Q${cheek(s, 20)} ${y + 2.6} ${cheek(s, 14.5)} ${y + 6}Z`, c);
        })
        .join(""),
    ),
  "bug-bites": () =>
    [[37, 104, 3.4], [44, 110, 2.6], [81, 110, 3.2], [34, 112, 2.2]].map(([x, y, r]) => bit(oval(x, y, r), "#E4776E") + bit(oval(x, y, num(r * 0.4)), "#B23A3A")).join("") + gnat(84, 101, 32),
  crabs: CLIMBING,
};
// The tree frog, in pieces, so it can move.
const FROG = { green: "#7DB34B", dark: "#5E8F3B", toes: "#EC8F3C" };
export const part = (name: string, svg: string) => `<g class="${name}">${svg}</g>`;
const hidden = (name: string, svg: string) => `<g class="${name}" opacity="0">${svg}</g>`;
const both = (svg: string) => svg + turn("scale(-1 1)", svg);
const toe = (x: number, y: number, r = 2.4) => solid(oval(x, y, r), FROG.toes, HAIR);
/** A back leg, straight out behind it, and an arm. The right ones. */
const LEG = strap("M8 -2Q15 6 9.5 17", 5.4, FROG.dark, THIN) + toe(5.4, 19.4) + toe(9.6, 21) + toe(13.6, 19);
const ARM = strap("M12 -5Q20 -5 23.5 -12", 4.4, FROG.green, THIN) + toe(20.4, -15) + toe(24.4, -16.4) + toe(27.8, -13.6);
/** An arm that's holding on to something up above, all stretched out (`ARMS`, shared/hat.ts), and both hands, which go in front of what that is: the rim of a vacuum that lies on its side, with its mouth on the left (vacuum.tsx). */
const HOLD = strap("M12 -5Q21 -25 6 -46", 4.4, FROG.green, THIN);
export const GRIPPING = [-6, 6].map((y) => turn(`translate(0 ${y})`, strap("M-3 0H2", 4.4, FROG.green, THIN) + toe(3.4, -3.6) + toe(6.4, 0) + toe(3.4, 3.6))).join("");
/** The grin it has while it hangs there, with its tongue in it. */
const GRIN = bit("M-10 -10.4Q0 -6.4 10 -10.4Q9.4 .6 0 .6Q-9.4 .6 -10 -10.4Z") + bit("M-5.6 -1.4Q0 -6.2 5.6 -1.4Q3.4 .6 0 .6Q-3.4 .6 -5.6 -1.4Z", "#F2718E");
/** Where the line around its throat can be seen (`Shared`, popcorn.tsx): outside its body, and over its toes. */
export const ROUND = "M-60 -60H60V60H-60ZM-17 -4Q-18 -21 0 -21Q18 -21 17 -4L14.5 -1.5H-14.5Z";
/** Its throat when it's as big as it gets, from the line of its mouth down. At its smallest it's just its belly (`ribbit`, styles.css). */
const THROAT = "M-9.5 -8Q0 -3.6 9.5 -8C17 -4 16 13 0 13C-16 13 -17 -4 -9.5 -8Z";
const BELLY = bit(THROAT, CREAM) + bit("M-12.4 4Q-10 13 0 13Q10 13 12.4 4Q8 10 0 10Q-8 10 -12.4 4Z", "#F3E3BC");
/** All of it that never bends, but not its throat. */
const TORSO =
  solid("M-17 -4Q-18 -21 0 -21Q18 -21 17 -4Q10 3 0 3Q-10 3 -17 -4Z", FROG.green) +
  turn("translate(0 -3.3) scale(.62 .45)", BELLY) +
  part(
    "eyes",
    [-1, 1].map((s) => solid(oval(s * 10.5, -20, 7), FROG.green) + bit(oval(s * 10.8, -20.5, 5), "#DF5B34") + part("pupil", bit(oval(s * 10.8, -20.5, 1.3, 3.6)))).join("") +
      hidden("shut", [-1, 1].map((s) => bit(oval(s * 10.8, -20.5, 5.4), FROG.green) + pen(`M${s * 10.8 - 4} -20Q${s * 10.8} -16.4 ${s * 10.8 + 4} -20`, 1.7)).join("")),
  );
const SMILE = pen("M-9 -9Q0 -4.5 9 -9", 1.7);
/** One that looks out from behind something: what goes behind that, and its right arm, which goes over the front of it, from its shoulder at 0, 0. */
export const PEEKING = { frog: TORSO + SMILE, arm: strap("M-1 0Q3 -3 8 0.6", 4.4, FROG.green, THIN) + toe(11, -3.4) + toe(13.2, 1) + toe(11.4, 5.4) };
// Its mouth while the tongue is out: wider than it is otherwise, so there's dark all around where the tongue starts.
const BACK = "M-9 -10.6Q-8 .4 0 .4", LIP = `${BACK}Q8 .4 9 -10.6`, MOUTH = `${LIP}Q0 -13.6 -9 -10.6Z`;
/** Where the tongue can be seen (`Shared`, popcorn.tsx): in its mouth, and anywhere past it. So its end stays inside. */
export const OUT_OF_MOUTH = [MOUTH, "M-6 -70H70V20H4V-11.4H-6Z"];
const PINK = "#F2718E", STICKY = 4.4;
/** How long the strip of its tongue is. */
export const STRIP = 41;
const strip = strap(`M0 9V-${STRIP}`, 4.4, PINK, THIN);
/** Its open mouth, and its tongue starting inside it. */
const tongue = (svg: string, lip: (svg: string) => string) => lip(bit(MOUTH) + pen(LIP, 2.2, inkOf(FROG.green))) + `<g clip-path="url(#tongue)">${svg}</g>` + lip(pen(BACK, 2.2, inkOf(FROG.green)));
/** The one that catches popcorn. Where it goes and how long it is comes from shared/toss.ts, and toss.tsx moves it. */
export const SNAP = part("snap", tongue(turn("translate(0 -7)", part("aim", part("strip", strip) + part("tip", solid(oval(0, 0, STICKY), PINK, THIN)))), (svg) => svg));
/** A fly, and the tongue that gets it: up and to the right of it, from its mouth. The tongue lies over the far side of its bottom lip and behind the near side, and both lunge with the frog. */
export const CATCH =
  part(
    "torso",
    tongue(turn("translate(0 -7) rotate(64)", hidden("tongue", strip + solid(oval(0, -42.5, STICKY), PINK, THIN))), (svg) => hidden("lip", svg)),
  ) +
  hidden(
    "bug",
    part("wings", solid(`${oval(-5, -5.6, 5.6, 3.5)}${oval(5, -5.6, 5.6, 3.5)}`, "#EAF4F7", HAIR)) +
      solid(oval(0, 0, 4.8, 4.2), "#A493B5", HAIR) +
      bit(oval(-2.2, 0.6, 1.5) + oval(2.2, 0.6, 1.5), RED),
  );

/** How far a net stays off the popcorn, which is past the outline around that, and how near it comes where it would go over the brim. */
const CLEAR = 8, NEAR = 3;
/**
 * The bug net's edge. It hangs from a brim in the middle of `x` at `top`, goes out around the rim, and comes back in under the chin at `low`. Any popcorn
 * that's further out than that pushes it out, so none is ever left outside of it, whatever shape it's in and whatever lands on it.
 */
function netAround(pieces: readonly Round[], x: number, top: number, low: number): Point[] {
  const wide = 0.52, out = 49;
  const side = (s: number, q: number) => (q < wide ? 60 + s * out + (x + s * 27 - 60 - s * out) * (1 - q / wide) ** 2 : 60 + s * (out - (out - 37) * ((q - wide) / (1 - wide)) ** 2));
  const hangs = Array.from({ length: 25 }, (_, i) => i / 24).flatMap((q) => [-1, 1].map((s): Point => [side(s, q), top + (low - top) * q]));
  const chin = [-0.5, 0, 0.5].map((k): Point => [60 + 37 * k, low + 3 * (1 - k * k)]);
  const past = pieces.flatMap((p) =>
    Array.from({ length: 20 }, (_, i) => (i * Math.PI) / 10).map((a): Point => {
      const y = p.y + Math.sin(a) * (p.r + CLEAR);
      return [p.x + Math.cos(a) * (p.r + CLEAR), y < top ? Math.min(top, p.y + Math.sin(a) * (p.r + NEAR)) : y];
    }),
  );
  return wrapOf([...hangs, ...chin, ...past]);
}
/** How far it goes to each side at `y`. */
const acrossAt = (net: readonly Point[], y: number): Sides => {
  const xs = net.flatMap(([ax, ay], i) => {
    const [bx, by] = net[(i + 1) % net.length];
    return Math.min(ay, by) <= y && y <= Math.max(ay, by) ? (ay === by ? [ax, bx] : [ax + ((bx - ax) * (y - ay)) / (by - ay)]) : [];
  });
  return [Math.min(...xs), Math.max(...xs)];
};

export const HATS = {
  "bush-hat": {
    draw: () =>
      solid("M-21 0L-19 -21Q0 -28 19 -21L21 0Z", OLIVE) +
      leaf(12, -5, 24, 25, 5.5, LIME) +
      leaf(15, -5, 58, 22, 5, FERN) +
      solid("M-21.5 -9Q0 -3 21.5 -9L21 -1Q0 4 -21 -1Z", mix(OLIVE, DARK, 0.4), HAIR) +
      solid("M-43 2Q-32 -7 -20 -4Q0 1 20 -4Q32 -7 43 2Q38 11 22 7Q0 10 -22 7Q-38 11 -43 2Z", mix(OLIVE, CREAM, 0.1)),
  },
  "bug-net": {
    whole: true,
    draw: ({ at: [x, y], tip, mood: m, on }) => {
      const top = y + 3,
        low = m === "out" ? 119 : 121,
        net = netAround(on.pieces, x, top, low),
        n = Math.round((low - top) / 7),
        rows = Array.from({ length: n + 1 }, (_, i) => top + ((low - top) * i) / n).map((h) => ({ h, sides: acrossAt(net, h) }));
      const at = (k: number, { h, sides: [l, r] }: (typeof rows)[number]) => `${num(l + ((r - l) * (k + 1)) / 2)} ${num(h)}`;
      return (
        `<path d="M${net.map(([nx, ny]) => `${num(nx)} ${num(ny)}`).join("L")}Z" fill="${CREAM}" fill-opacity=".1" stroke="${CREAM}" stroke-opacity=".9" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<path d="${[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((k) => `M${rows.map((row) => at(k, row)).join("L")}`).join("")}${rows.slice(1, -1).map((row) => `M${at(-1, row)}Q${num((row.sides[0] + row.sides[1]) / 2)} ${num(row.h + 5)} ${at(1, row)}`).join("")}" fill="none" stroke="${CREAM}" stroke-opacity=".34" stroke-width=".7"/>` +
        gnat(m === "in" ? 88 : 86, 84, 40) +
        gnat(33, 109, -30) +
        turn(
          `translate(${x} ${y}) rotate(${tip} 0 12)`,
          solid("M-20 0L-17 -19Q0 -27 17 -19L20 0Z", KHAKI) +
            solid("M-20.5 -8Q0 -2 20.5 -8L20 -1Q0 4 -20 -1Z", mix(KHAKI, DARK, 0.45), HAIR) +
            solid("M-36 1Q-18 -5 0 -4Q18 -5 36 1Q30 8 0 8Q-30 8 -36 1Z", mix(KHAKI, CREAM, 0.12)),
        )
      );
    },
  },
  headlamp: {
    whole: true,
    draw: ({ at: [x, y], mood: m, on }) => {
      // Around the popcorn, or around the box when there isn't any.
      const top = m === "in" ? y + 5 : 62,
        [l, r] = on.around(top, x),
        mid = (l + r) / 2,
        band = `M${num(l)} ${num(top)}Q${num(mid)} ${num(top + 11)} ${num(r)} ${num(top)}`;
      return (
        (m === "out" ? "" : bit(oval(mid, top + 5, 17), "#FFF2B0", 0.55)) +
        strap(band, 5.6, RED) +
        pen(band, 1.2, "#F3C5B8") +
        turn(
          `translate(${num(mid)} ${num(top - 3)})`,
          solid(tile(-10, -0.5, 20, 17, 5), "#54424F") + solid(oval(0, 8, 6.4), m === "out" ? "#8B7C88" : "#FFF6CC", HAIR),
        )
      );
    },
  },
  // It lies on the popcorn, following however high that is (the owner's choice, 27 December 2026, over a stem stuck in and a hood of two leaves).
  "banana-leaf": {
    whole: true,
    draw: ({ at: [x, y], tip, on, alone }) => {
      // Off, there's nothing under it, so it keeps the shape of a heap.
      const under = (at: number) => (alone ? 34 + ((at - 60) / 42) ** 2 * 10 : Math.min(on.top(Math.max(18, Math.min(102, at))), 60));
      const xs = [14, 26, 38, 50, 62, 74, 86, 98];
      const lies = xs.map((at) => (under(at - 6) + under(at) + under(at + 6)) / 3);
      // A leaf is stiff: it rests on the highest of it and only bends so far down from there, or a tall heap would make a cone of it.
      const sp = xs.map((at) => Math.min(...lies.map((h, j) => h + Math.abs(at - xs[j]) * 0.55)));
      const smooth = (pts: number[][]) =>
        pts.slice(1, -1).map(([px, py], i) => `Q${num(px)} ${num(py)} ${num((px + pts[i + 2][0]) / 2)} ${num((py + pts[i + 2][1]) / 2)}`).join("") + `L${num(pts.at(-1)![0])} ${num(pts.at(-1)![1])}`;
      const top = [[4, sp[0] + 13], ...[9, 12, 13, 12, 11, 8].map((by, i) => [xs[i + 1], sp[i + 1] - by]), [104, sp[7] - 2], [113, sp[7] + 10], [114, sp[7] + 30]];
      // Its torn edge, from the right back to the left.
      const torn = [[108, sp[7] + 22], [98, sp[7] + 9], [96, sp[7] + 18], [88, sp[6] + 7], [82, sp[6] + 18], [74, sp[5] + 7], [66, sp[4] + 19], [58, sp[4] + 7], [50, sp[3] + 18], [42, sp[2] + 7], [32, sp[2] + 17], [27, sp[1] + 6], [15, sp[0] + 14]];
      const leafD = `M${top[0][0]} ${num(top[0][1])}${smooth(top)}${torn.map(([px, py]) => `L${px} ${num(py)}`).join("")}Z`;
      const rib = [[6, sp[0] + 11], ...xs.slice(1, -1).map((at, i) => [at, sp[i + 1] - 1]), [106, sp[7] + 4], [112, sp[7] + 26]];
      const leafArt =
        solid(leafD, LEAF) +
        pen(`M${rib[0][0]} ${num(rib[0][1])}${smooth(rib)}`, 2.2, "#B9CF85") +
        pen([1, 2, 3, 4, 5, 6].map((i) => `M${xs[i]} ${num(sp[i] - 2)}l8 -7M${xs[i]} ${num(sp[i])}l6 8`).join(""), 1.1, "#9DBB66") +
        // The water drips off it (styles.css).
        part("drip", drop(32, sp[2] + 24, 2.4)) +
        part("drip second", drop(82, sp[6] + 27, 3)) +
        part("drip third", drop(114, sp[7] + 40, 2.6));
      // Alone it's drawn around 0, 0, and on a box it rolls on what it's on as it wobbles.
      if (alone) return turn("translate(-60 -61)", leafArt);
      return tip ? turn(`rotate(${num(tip)} ${num(x)} ${num(y + 12)})`, leafArt) : leafArt;
    },
  },
  "tree-frog": {
    // What has a class moves (frog.tsx, and styles.css), and what's see-through is only there some of the time. It's `sat` on its legs, and
    // `sprung` when it's in the air. When it hangs from the vacuum it has other arms, `cling`, and a `grin`.
    draw: () =>
      hidden("cling", both(HOLD)) +
      hidden("sprung", both(part("kick", LEG) + part("reach", ARM))) +
      part("sat", solid("M-13 0Q-27 -3 -23 -13Q-13 -14 -6 -4Z M13 0Q27 -3 23 -13Q13 -14 6 -4Z", FROG.dark, THIN)) +
      part("torso", TORSO) +
      part("sat", [-1, 1].flatMap((s) => [-5, 0, 5].map((k) => toe(s * 17 + k, 2.5 - Math.abs(k) * 0.24, 2.6))).join("")) +
      // Its throat is its belly swelling up over its toes. The line around it stops at the body, so there's one line around all of the frog.
      part(
        "torso",
        `<g clip-path="url(#frog)">${hidden("throat", solid(THROAT, FROG.green, LINE * 2))}</g>` +
          hidden("throat", BELLY) +
          part("smile", SMILE) +
          hidden("gape", bit(oval(0, -7.4, 6.4, 4))) +
          hidden("grin", GRIN),
      ),
  },
  crabs: { draw: CLIMBING },
} satisfies Record<string, Hat>;
const bill = (a: number, x: number) =>
  turn(
    `rotate(${a}) translate(${x} 0)`,
    solid(tile(-8, -37, 17, 40, 1.6), "#8DB47C") +
      pen("M-5.5 -34.5H6.5V.5H-5.5Z", 0.9, "#5B8551") +
      bit(oval(0.5, -17, 5, 6), CREAM) +
      pen("M2.6 -19.4Q.5 -21.4 -1.4 -19.6Q-2.4 -17.6 .5 -17Q3.2 -16.4 2.3 -14.4Q.5 -12.7 -1.7 -14.6M.5 -22V-12", 1, "#4B7443"),
  );
/**
 * The umbrella out of a coconut, big enough to hide under, with the top of it at 0, 0. Its stick goes down behind the popcorn. The rest is in front of
 * that and the hat (the owner's choice, 27 December 2026, over all of it behind them).
 */
export const STICK = pen("M0 4V96", 7.2, inkOf(BARK)) + pen("M0 4V96", 3.6, BARK);
export const UMBRELLA =
  solid("M-68 40Q-60 0 0 -2Q60 0 68 40Q56 30 45.5 37Q34 28 22.5 36Q11 28 0 36Q-11 28 -22.5 36Q-34 28 -45.5 37Q-56 30 -68 40Z", GOLD) +
  bit("M0 -1Q-36 3 -45.5 37Q-34 28 -22.5 36Q-17 8 0 -1ZM0 -1Q36 3 45.5 37Q34 28 22.5 36Q17 8 0 -1Z", ROSE) +
  pen("M0 -1Q-36 3 -45.5 37M0 -1Q-17 8 -22.5 36M0 -1Q17 8 22.5 36M0 -1Q36 3 45.5 37", 1.6, mix(GOLD, DARK, 0.55)) +
  solid(oval(0, -3, 4.4), CREAM, THIN);
/**
 * The toucan on the wing, facing right, with the middle of it at 0, 0. What moves is in groups with names (toucan.tsx): the wings (`flap`), the head
 * (`nod`, more than once, because the neck goes over part of it), both halves of its bill, what's inside that, its eye, and what it has just swallowed.
 */
export const FLYING = (() => {
  const COAT = "#3E2A38", BILL = "#EE9A3A", TIP = "#33202B";
  const wing = (c: string) => `<g transform="translate(-3 -4)">${part("flap", solid("M8 1Q9 -26 -17 -37Q-17 -30 -21 -30Q-19 -24 -23 -22Q-19 -17 -21 -13Q-15 -11 -9 2Z", c, THIN))}</g>`;
  return (
    turn("translate(5 -1)", wing("#33202B")) +
    solid("M-14 -4Q-32 -10 -41 -5L-35 -1L-41 4Q-28 8 -13 5Z", "#33202B", THIN) +
    pen("M-8 8L-15 12M-3 9L-9 14", 1.9, "#6FA3C0") +
    hidden("lump", solid(oval(0, 0, 9.5), COAT)) +
    part("trunk", solid("M-19 0Q-16 -12 1 -12Q12 -13 16 -5Q17 5 11 8Q7 11 2 11Q-14 12 -19 0Z", COAT)) +
    part("nod",
      hidden("gob", bit("M19 -8L30 -15.5Q28.5 -8 30 0Z", "#7A2036") + bit("M20 -8Q26 -9.5 28 -7Q25 -4.5 20 -6Z", "#E8788A")) +
      part("lower", solid("M20 -8.5Q34 -9 42.5 -2.8Q42.5 0 40.5 -.5Q35 -4 21 -3Z", BILL, THIN) + bit("M37.5 -6Q41 -4.5 42.5 -2.8Q42.5 0 40.5 -.5L36.6 -2.3Z", TIP)) +
      part("upper",
        solid("M20 -15Q40 -19 46 -4Q45 1 41.5 1Q43 -2 38 -5.5Q32 -9 20.5 -7.5Z", BILL, THIN) +
        bit("M40.5 -11.5Q46 -7 46 -2.5Q45 1 41.5 1Q43 -2 38.6 -5.2Z", TIP)) +
      solid("M4 -8Q8 -19 17 -17Q28 -14 25 -4Q22 5 12 7Q3 5 4 -8Z", COAT)) +
    // The neck, without a line around it, over where the head and the rest of it meet.
    bit(oval(5, -1.5, 9.6, 8.2), COAT) +
    part("nod",
      solid("M14 -14Q25 -13 23.5 -4Q18 5 10 4Q7 -6 14 -14Z", "#F2D66B", HAIR) +
      bit(oval(17, -9.5, 3.8), "#6FB7D6") + part("awake", bit(oval(17.6, -9.5, 1.9))) + hidden("glad", pen("M14.6 -8.6Q17 -11.8 19.6 -8.8", 1.7))) +
    wing("#54404F")
  );
})();
/** One bill by itself, in the air. */
export const BILL = turn("rotate(90) translate(-0.5 17)", bill(0, 0));
const SHELL =
  solid("M-14 -13Q-18 -30 -5 -35Q1 -37.5 5 -43Q9 -47.5 11.5 -43Q12.5 -39.5 10.5 -36.5Q20 -27 16 -13Q1 -5 -14 -13Z", "#F6DDB4") +
  pen("M9.8 -36.5Q2 -37 -4 -34.5M14.8 -29.5Q3 -33 -11.5 -26.5M16.6 -21Q5 -26 -14.4 -19", 2, "#DB8F6A");
/** Its shell once it has been left somewhere. */
export const OLD_SHELL = turn("translate(0 26)", SHELL);
/** One of its claws. The shut one is hidden wherever nothing moves it. */
const pincer = (open: string, shut: string, c: string, which = "") =>
  `<g class="pinch ${which}">${solid(open, c, THIN)}</g><g class="pinch nip ${which}" visibility="hidden">${solid(shut, c, THIN)}</g>`;
/** What it's wearing: its own shell, somebody's popcorn (which the page fills in), or nothing. It stands on 0, 0. */
export function hermit(on: "shell" | "nothing" | string = "shell"): string {
  const both = (draw: (s: number) => string) => draw(1) + draw(-1), [shell, legs, claws] = CRABS.rusty;
  const step = (s: number, up: number) => strap(`M${s * 6} -9Q${s * 14} ${-13 - up * 2} ${s * (16.5 - up)} ${-5 - up * 4}M${s * 5} -7Q${s * 11} ${-8 + up} ${s * (12 + up * 2)} ${1 - up * 0.6}`, 2.2, legs, 1.4);
  return (
    `<g class="shell" opacity="${on === "shell" ? 1 : 0}">${SHELL}</g><g class="wearing">${on === "shell" || on === "nothing" ? "" : on}</g>` +
    // What's under the shell: soft, and shy about it.
    `<g class="bare" opacity="${on === "nothing" ? 1 : 0}">${solid("M-7 -13Q-8 -24 1 -26Q6 -31 10 -27Q8 -25 9 -21Q9 -16 7 -13Z", "#F9B7A4", THIN) + pen("M-4.6 -18.5Q1 -20.5 7 -18.5M-1 -23.5Q3 -25 7 -23", 1.4, "#D97F6C")}</g>` +
    `<g class="legs0">${both((s) => step(s, s > 0 ? 0 : 1))}</g><g class="legs1" opacity="0">${both((s) => step(s, s > 0 ? 1 : 0))}</g>` +
    solid("M-9.5 -10Q-9 -16.5 0 -16.5Q9 -16.5 9.5 -10Q8 -3.5 0 -3.5Q-8 -3.5 -9.5 -10Z", shell, THIN) +
    both((s) => strap(`M${s * 3.4} -14.5V-19.5`, 1.5, legs, 1.2) + solid(oval(s * 3.4, -20.4, 3), CREAM, 1.4) + bit(oval(s * 3.4, -20.6, 1.5))) +
    pen("M-2.8 -11Q0 -8.8 2.8 -11", 1.3, mix(shell, DARK, 0.6)) +
    // One claw is always bigger than the other. Each is drawn open and shut, and styles.css swaps the two so it pinches.
    turn("translate(-14 -14) rotate(-24)", pincer("M-4 6Q-9.5 -1.4 -5 -9L-.8 -2.2L2.6 -10.6Q9.8 -4.4 5.2 4Q1.2 8.4 -4 6Z", "M-4 6Q-10 -3 -.8 -11L-.9 -3L-.8 -11Q10 -5 5.2 4Q1.2 8.4 -4 6Z", claws)) +
    turn("translate(13 -12) rotate(20) scale(.7)", pincer("M4 6Q9.5 -1.4 5 -9L.8 -2.2L-2.6 -10.6Q-9.8 -4.4 -5.2 4Q-1.2 8.4 4 6Z", "M4 6Q10 -3 .8 -11L.9 -3L.8 -11Q-10 -5 -5.2 4Q-1.2 8.4 4 6Z", claws, "other"))
  );
}

/** The feathers at the end of an arrow, its stick, and the rubber plunger it has for a tip. It points up, with the rim of the plunger at 0, 0. */
export const PLUNGER =
  strap("M0 9V44", 2.6, "#E3C08A", HAIR) +
  solid("M-1 33L-6 38V47L-1 43Z", CREAM, HAIR) + solid("M1 33L6 38V47L1 43Z", CREAM, HAIR) +
  solid("M-3.2 12.5Q-3.4 8.6 -7 6.8Q-10.6 5 -11 0Q0 -3 11 0Q10.6 5 7 6.8Q3.4 8.6 3.2 12.5Q0 14 -3.2 12.5Z", RED, THIN) +
  pen("M-6.6 3.6Q-5 5.6 -2.6 6.4", 1.4, "#F39A97");
/** Half of a bow's string, from the end at `s` to where the arrow is on it. It turns around that end as it's pulled (`bowAt`, gull.tsx). */
const string = (s: number) => `<g class="string${s < 0 ? 0 : 1}">${pen(`M${s * 27} 12H0`, 1.5, "#775843")}</g>`;
/** A bow that was made out there, turned to where it's held when nobody is using it (`BOW`, shared/tricks.ts). */
const bow = () =>
  turn(
    `rotate(${BOW})`,
    string(-1) + string(1) +
      `<g class="arrow">${turn(`translate(0 ${-TIP_AT})`, PLUNGER)}</g>` +
      strap("M-27 12Q-25 1 -13 -1.5Q-5 -3 0 -2Q5 -3 13 -1.5Q25 1 27 12", 4.4, "#A8703F", THIN) +
      [-1, 1].map((s) => pen(`M${s * 24.6} 3.6L${s * 20.6} 6M${s * 22.6} 1.4L${s * 19} 4.2`, 1.6, "#F1DFB6")).join("") +
      strap("M-5 -2.4H5", 6, "#5E3A26", HAIR),
  );

const GULL = "#9FB4C4", INKY = "#4A4658";
/**
 * The seagull that comes when somebody uses their bow, facing right, with its feet at 0, 0. It's either on somebody's head or `flying`, and once it's been
 * `hit` it's shocked, with the plunger stuck behind it. So is one that's `lit`, which is on fire. What moves is by class name (gull.tsx).
 */
export function gull(flying: boolean, hit: boolean, lit: boolean): string {
  const wing = (c: string) => `<g transform="translate(-1 -20)"><g class="flap">${solid("M8 1Q10 -22 -9 -36Q-13 -39 -20 -40Q-17 -33 -20 -31Q-16 -27 -18 -23Q-13 -18 -11 0Q-2 7 8 1Z", c, THIN) + bit("M-9 -36Q-13 -39 -20 -40Q-17 -33 -20 -31L-17.4 -27.6Q-10 -28 -4.4 -31.6Q-6.6 -34.2 -9 -36Z", INKY)}</g></g>`;
  const leg = "#F08A3C", shocked = hit || lit;
  /** The flames stream out behind it. */
  const burns = (i: number, x: number, y: number, a: number, k: number) => turn(`translate(${x} ${y}) rotate(${a})`, `<g class="lick${i}">${flame(0, 0, k)}</g>`);
  return (
    (flying ? turn("translate(6 0)", wing(mix(GULL, DARK, 0.2))) : "") +
    (flying ? pen("M-4 -6L-11 1M1 -5L-4 3", 2.4, leg) + pen("M-11 1L-15 .5M-11 1L-13 4M-4 3L-8 3M-4 3L-5 6.4", 1.8, leg) : pen("M-3 -7V-1M4 -7V-1", 2.4, leg) + pen("M-5 -.6H1.6M2 -.6H8.6", 2.2, leg)) +
    solid("M-13 -18L-31 -17.5L-27 -13.5L-30 -10.5L-12 -8Z", CREAM, THIN) +
    (lit ? burns(0, -18, -12, -84, 1.7) + burns(1, -9, -20, -50, 1.6) + burns(0, 9, -39, -46, 0.95) : "") +
    (hit ? `<g transform="translate(-17 -13)"><g class="stuck">${PLUNGER}</g></g>` : "") +
    solid("M-19 -13Q-14 -24 2 -25Q18 -25.5 17 -14Q14 -4 1 -4Q-13 -4 -19 -13Z", CREAM) +
    (flying ? "" : solid("M-28 -14.5Q-14 -26 2 -22.6Q9.6 -19 4.4 -12.4Q-6 -7 -28 -14.5Z", GULL, THIN) + bit("M-28 -14.5Q-22.4 -19 -16.6 -21L-14.6 -11.6Q-21 -12.4 -28 -14.5Z", INKY) + pen("M-6 -12.6Q1 -13 3.4 -17", 1.3, mix(GULL, DARK, 0.4))) +
    `<g class="head">` +
    (shocked
      ? solid("M18.6 -36Q28 -41 33 -38Q31 -34.6 22 -32.6Z", GOLD, HAIR) + solid("M18.6 -31Q27 -28 28.4 -23Q24 -21.6 17.4 -27Z", GOLD, HAIR)
      : solid("M18.4 -36.6Q29.6 -37.4 31.6 -30.6Q31.4 -27 28.4 -27.4Q26 -29.6 18.4 -28.6Z", GOLD, THIN) + pen("M20 -32.2Q26 -33.2 30.4 -30.2", 1.1, "#A8701A") + bit(oval(28.4, -29.4, 1.3), RED)) +
    solid("M3 -21Q3.6 -28 4.4 -33.4Q6 -42.4 14 -42.4Q22.6 -42 22.4 -33Q21.6 -26.6 17 -24Q16.6 -19 13 -17", CREAM) +
    (shocked ? solid(oval(15.2, -35.4, 4.6), "#FFFFFF", HAIR) + bit(oval(15.6, -35.4, 1.3)) + pen("M10 -43.6L11.4 -46.6M15 -44.6V-48M20 -43.6L21.6 -46.4", 1.6, "#775843") : bit(oval(16, -34.6, 2.1)) + bit(oval(16.7, -35.3, 0.7), CREAM) + pen("M12.2 -38.4L19 -36.8", 2)) +
    `</g>` +
    (flying ? wing(GULL) : "")
  );
}

const gun = ({ metal, grip, trigger, body, end, shine }: Record<"metal" | "grip" | "trigger" | "body" | "end" | "shine", string>) =>
  turn(
    "rotate(-42)",
    solid("M-11 -12H5L2.5 9Q-4 13 -11 9Z", metal) +
      pen("M-6 1H-1M-6.4 5H-1.4", 1.1, grip) +
      pen("M5 -9Q14 -9 12.5 -3Q10 1 4 0", 2.2, trigger) +
      solid("M-14 -23L-9 -28L-6 -22Z", metal, HAIR) +
      solid("M-13 -23H24V-9H-9Q-13 -10 -13 -14Z", body) +
      solid(tile(20, -25.5, 11, 19, 2.6), end) +
      bit(tile(28.5, -22.5, 2.5, 13, 1.2)) +
      pen("M-6 -18H14", 1.6, shine),
  );
/** What comes out of it when they can't make it. */
const fired = (m: string) =>
  (m === "out"
    ? `<g class="spent">${pen("M12 -34Q5 -46 14 -58Q21 -68 13 -78", 7, "#F6E7DA", 0.5) +
      pen("M12 -34Q5 -46 14 -58Q21 -68 13 -78", 3.4, "#FBF1DC", 0.75) +
      bit(oval(13, -88, 23), "#F08A4B", 0.26) +
      turn(
        "translate(13 -88)",
        bit(
          "M" +
            Array.from({ length: 24 }, (_, i) => {
              const a = (Math.PI * i) / 12,
                r = i % 2 ? 9 : i % 4 ? 15 : 19;
              return `${num(r * Math.sin(a))} ${num(-r * Math.cos(a))}`;
            }).join("L") +
            "Z",
          FLARE,
        ) +
          bit(starD(0, 0, 10, 0.6), GOLD) +
          bit(oval(0, 0, 3.4), CREAM),
      )}</g>`
    : "");
export const HANDS = {
  "flare-gun": { draw: (_, m) => fired(m) + gun({ metal: "#54424F", grip: "#8B7484", trigger: "#54424F", body: FLARE, end: mix(FLARE, DARK, 0.28), shine: "#F7C29F" }) },
  /** The prize. It fires the same, so it still says who can't make it. */
  "gold-flare-gun": { draw: (_, m) => fired(m) + gun({ metal: "#FFF3CF", grip: "#D9B36A", trigger: "#B27A16", body: GOLD, end: "#D99A1C", shine: "#FFE9A6" }) },
  torch: {
    draw: () =>
      `<g class="flicker">${flame(6, -31, 1.05)}</g>` +
      strap("M-3 13L5 -24", 5, "#A98148") +
      pen("M-2.8 4L1.6 5M-.6 -7L3.8 -6", 1.2, "#7D5A2E") +
      solid("M.5 -19L9 -17.2L10.8 -28.5Q6 -33 -.4 -30.5Z", "#D9C396", THIN) +
      pen("M.6 -22.5L9.5 -20.6M.2 -26.5L10 -24.6", 1, "#A58D5C"),
  },
  machete: {
    draw: () =>
      turn(
        "rotate(10)",
        swish() +
          solid("M-4.5 -8L-7.5 -42Q-7 -54 4 -55Q10 -54 9 -46L4.5 -8Z", "#C9D3DC") +
          bit("M4 -55Q10 -54 9 -46L4.5 -8H1.5L5 -46Q5 -52 1.5 -54.6Z", "#A9B7C4") +
          solid("M-5.5 -9H5.5L4.5 11Q0 14 -5 11Z", BARK) +
          [-4, 2].map((y) => bit(oval(0, y, 1.2), GOLD)).join(""),
      ),
  },
  toucan: {
    draw: () =>
      `<g class="bird">${
        solid("M-7 -6Q-13 6 -8 17L-2 15L-1 -4Z", "#33202B", THIN) +
        solid("M-10 -14Q-10 -33 3 -34Q15 -33 14 -18Q13 -1 1 0Q-10 0 -10 -14Z", "#3E2A38") +
        solid("M4 -31Q14 -31 13.5 -19Q12 -10 4 -11Q-1 -20 4 -31Z", "#F2D66B", HAIR) +
        solid("M9 -32Q28 -36 34 -20Q33 -15 29.5 -15Q26 -21 10 -20Z", "#EE9A3A") +
        bit("M28.5 -28Q34 -23 34 -18Q33 -15 29.5 -15Q28 -18 26 -19Z", "#33202B") +
        pen("M11 -25Q24 -26 31 -19", 1.1, "#A8541E") +
        bit(oval(6, -26, 3.8), "#6FB7D6") +
        bit(oval(6.4, -26, 1.9)) +
        solid("M-7 -20Q-1 -14 -4 -4Q-10 -6 -9.5 -14Z", "#54404F", HAIR) +
        pen("M-1 0V4M4 0V4", 1.8, "#6FA3C0")
      }</g>`,
  },
  coconut: {
    draw: () =>
      strap("M4 -14L9 -38L15 -40", 2.8, ROSE) +
      `<g class="brolly">${turn(
        "translate(-6 -14) rotate(-24)",
        pen("M0 0V-22", 1.4, BARK) + solid("M-13 -19Q0 -35 13 -19Q8 -22 4.5 -19Q0 -22 -4.5 -19Q-8 -22 -13 -19Z", GOLD, THIN),
      )}</g>` +
      solid("M-15 -15Q-15 9 1 9Q17 9 17 -15Z", "#7C5236") +
      pen("M-9 -4L-7 1M-2 0L-1 5M7 1L8 -4M12 -7L12 -3M-11 -9L-10 -7", 1.1, "#A37A55") +
      solid(oval(1, -15, 16.4, 5), CREAM, THIN) +
      bit(oval(1, -14.6, 12.4, 3.2), "#E6D9BD") +
      strap("M4.2 -15L6 -24", 2.8, ROSE, 0),
  },
  money: { draw: () => `<g class="cash">${bill(-16, -4)}${bill(6, 0)}${bill(28, 4)}</g>` },
  "hermit-crab": { draw: () => `<g class="crab">${hermit()}</g>` },
  "bow-and-arrow": { draw: bow },
} satisfies Record<string, Held>;

// ===== On their feet =====

const GRASS = "#57A63B", WET_MUD = "#6E4A30", VINE = "#D9A15C", TREAD = "#4B3A33";
export const SHOES = {
  "jungle-boots": () =>
    solid("M-9 9.4V15H-5.4L-4.4 13.4H-1.4L-.4 15H4L5 13.4H8L9 15H13L14 13.4H16.6L17.6 15H20.8V9.4Z", TREAD, THIN) + solid("M-7.4 -13.4Q0 -11.4 7.2 -13.4V-2Q18 0 20.4 7.4V11H-8.6Q-9 0 -7.4 -13.4Z", "#7E9A4E", THIN) +
    bit("M10.6 .2Q18.4 2.4 19.3 7.6V9.9H9.2Q7.8 4.4 10.6 .2ZM-7.3 1.6Q-2.2 2.6 -2.4 9.9H-7.5Q-7.9 6 -7.3 1.6Z", "#5E4638") + pen("M1.4 -9.4L6.6 -8.6M1.4 -5.4L6.6 -4.6M2.4 -1.2L8.6 -.2", 1.8, "#EFE3B8") + pen("M-6 -9.6Q-3 -8.8 -1 -9M-6.2 -5H-2", 1.2, "#5F7838"),
  "muddy-boots": () =>
    boot("#B3713F") + solid("M-10 15Q-11.4 8.4 -7.2 6.4Q-4.6 4.6 -2.4 7Q0 9.4 2.6 6Q5.6 2.4 8.2 6Q10.6 8.6 13 5.4Q16 2 19.2 5.6Q23.4 9.4 22 15Z", WET_MUD, THIN) + bit(oval(-3.6, -3, 1.7) + oval(3.4, -5.4, 1.3) + oval(1.6, 0.6, 1.1), WET_MUD) +
    pen("M-5.4 9.8Q-3.6 8.6 -2 10M8 8.6Q9.6 11 12 9.4", 1.4, "#94694A") + solid("M16.6 5.8Q19 -2 25 -3.4Q25.2 3 19.6 7.4Z", GRASS, HAIR) + pen("M18.4 5.4Q20.8 1 23.6 -1.8", 1.1, "#2F6B2A"),
  // Tied on with vines.
  "leaf-wraps": (skin) =>
    BARELEG(skin) + solid("M-7 -9.6Q0 -13.4 6.8 -10.2L7.2 -2Q9 1.6 15 2.6Q21 4 25.4 2Q25 9.6 20 12.8Q17.6 14.8 14 14.8H-2.6Q-8.6 14.6 -8.2 8.4Q-7.4 0 -7 -9.6Z", GRASS, THIN) + solid("M-7.6 6Q2 1.6 10 5Q14 8 15.6 14.6H-2.6Q-8.4 14.4 -7.6 6Z", "#7CC24F", HAIR) +
    pen("M-4.6 11.4Q4 7 12 12.4M2 9.2L1 6M6.6 9.8L6.4 6.4", 1.3, "#3F8A2C") + strap("M-7.4 -4.6Q0 -1.8 7 -5", 2, VINE, HAIR) + strap("M10.6 2.4Q8 8 10.4 14.6", 2, VINE, HAIR) + pen("M5.8 -4.8L10.6 -8M6 -4.4L11.4 -3.4", 1.8, "#A9743A"),
  "river-sandals": (skin) =>
    BAREFOOT(skin) + solid("M-9.4 11.4H21.4V15H17L16 13.8H12L11 15H7L6 13.8H2L1 15H-3L-4 13.8H-6.4L-7 15H-9.4Z", "#47525C", THIN) + strap("M15.4 5.8Q12.4 8.4 13.6 11.4", 3.2, CYAN, HAIR) + strap("M7 3.2Q2 6.8 3.4 11.4", 3.2, CYAN, HAIR) +
    strap("M-7.2 5.4Q-1 .6 4.6 -.8", 3, CYAN, HAIR) + strap("M-7.2 5.4Q-7.6 8 -7.4 11", 3, CYAN, HAIR) + solid(tile(1, 5.6, 4.6, 3.6, 1), CREAM, 1.2),
  // One has hold of each foot, and nothing gets it off, so these aren't in shared/crabs.ts with the ones that popcorn knocks down.
  crabs: (skin, side) => BAREFOOT(skin) + turn(`translate(16.6 2.4) rotate(${side > 0 ? 16 : 8})`, part(side > 0 ? "climb" : "climb later", crabArt({ kind: side > 0 ? "rusty" : "spooky", pose: "proud", lead: 1, k: 0.62 }))),
} satisfies Record<string, Shoe>;

/** The leaves at one end of the title: `s` is -1 on the left. */
const LEAVES = (s: number) => split(s * 20, 26, s * 34, 24, FERN) + split(s * -12, 35, s * -25, 16.5, LEAF);
/** A crab on its way up the leaves on one side, and the tree frog sitting in them on the other. */
export const TITLE: ShowTitle = {
  lines: ["Outlast", "The Jungle"],
  ground: "#2C5B3A",
  ink: "#FF9B4A",
  bob: 1,
  left: LEAVES(-1) + leaf(-20, 8, -62, 24, 7, LIME) + leaf(-6, 34, 8, 34, 8, LIME) + turn("translate(-17 -8) rotate(-18)", crabArt({ kind: "rusty", pose: "climb", lead: 1, k: 1.05 })),
  right: LEAVES(1) + leaf(21, 8, 62, 24, 7, LIME) + turn("translate(0 14) rotate(8) scale(1.12)", HATS["tree-frog"].draw()),
};

const NIGHT = "#16323D", FAR = "#1C4741", MUDDY = "#5B4130", PLANK = "#8A5733";
/** A flare on its way up, with its light around it. */
const flare = (c: string) => bit(starD(0, 0, 19, 0.6), c, 0.42) + solid(starD(0, 0, 12, 0.56), c, THIN) + bit(oval(0, 0, 4), CREAM) + pen("M0 17V27M-3 21V32M3.4 22V30", 2.4, c, 0.75);
/** Camp, at night. Everybody has a fire and a flare gun. Whoever is out fires theirs, which is how someone quits on the show, and their fire goes out (the owner's choice, 27 December 2026, over flares that went up by themselves). */
export const SCENE: Scene = {
  ground: NIGHT,
  ink: CREAM,
  board: PLANK,
  letters: CREAM,
  back:
    [[190, 84], [262, 118], [410, 76], [340, 66], [180, 150], [428, 128], [90, 250], [520, 262], [40, 320], [566, 330]].map(([x, y], i) => bit(starD(x, y, 3.4 + (i % 3), 0.4), "#FFF3CF", 0.8)).join("") +
    solid(oval(404, 306, 25), "#FFF3CF") + bit(oval(396, 299, 5) + oval(411, 314, 3.4), "#E9D3A0") +
    solid("M-20 520V395Q40 340 110 372Q170 318 246 366Q318 316 388 362Q456 326 512 372Q572 346 620 396V520Z", FAR) +
    [[172, 400, -26], [438, 404, 24], [64, 410, -14], [540, 408, 16], [238, 384, 10], [366, 388, -8]].map(([x, y, a]) => strap(`M${x} 520L${x + a / 2} ${y - 6}`, 8, BARK, THIN) + [-104, -62, -20, 22, 64, 106].map((d) => leaf(x + a / 2, y, d + a / 3, 52, 15, d % 4 ? FERN : LEAF)).join("")).join("") +
    solid("M-20 1100V502Q80 488 170 500Q300 486 430 500Q520 488 620 502V1100Z", MUDDY) + pen("M70 546q18 -5 34 0M232 566q16 -5 30 0M380 544q18 -5 34 0M500 572q14 -4 26 0M300 590q12 -4 22 0M190 640q18 -5 34 0M392 664q16 -5 30 0M262 710q14 -4 26 0M340 760q18 -5 34 0", 2.6, mix(MUDDY, DARK, 0.4)) +
    [-1, 1].map((s) => split(300 + s * 142, 512, s * 30, 40, FERN) + split(300 + s * 158, 536, s * 12, 34, LEAF) + leaf(300 + s * 124, 520, s * -8, 44, 12, LIME) + split(300 + s * 262, 520, s * 20, 52, LEAF) + leaf(300 + s * 232, 528, s * -16, 60, 14, FERN)).join(""),
  behind: `<g class="lit">${bit(oval(42, 132, 66, 30), "#FFB347", 0.3)}</g>` + solid("M-8 150Q8 136 60 136Q112 136 128 150Q60 160 -8 150Z", mix(MUDDY, "#ffffff", 0.12), THIN),
  before:
    `<g class="lit"><g class="flicker">${flame(7, 139, 1.25)}</g></g>` +
    `<g class="shut"><g class="smoke">${pen("M8 130q-6 -8 0 -15t0 -15t0 -14", 3.6, "#C9CDD0", 0.75)}</g></g>` +
    strap("M-9 145L22 138M-8 138L23 146", 5, BARK, HAIR),
  holds: "flare-gun",
  up: { out: flare(FLARE), won: flare(GOLD), bang: solid(starD(0, 0, 15, 0.42), "#FFD75E", THIN) + bit(starD(0, 0, 8, 0.5), CREAM), light: "#FF9B4A" },
  falls: [solid(starD(0, 0, 11, 0.5), GOLD, THIN), turn("translate(0 12)", leaf(0, 0, 0, 24, 8, LIME))],
};
