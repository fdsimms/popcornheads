import { BOXES, type Mood } from "../../shared/boxes.ts";
import { type IdOf, type Outfit, shapeOf } from "../../shared/outfit.ts";
import type { Flavor } from "../../shared/pile.ts";
import * as outlast from "./outlast.ts";
import { CREAM, CYAN, DARK, EY, FRONT, type Face, GOLD, type Hat, type Held, MY, OPEN, RED, ROSE, TINTS, ball, big, bit, cheek, cheeks, clump, cut, fist, hatty, heartD, inside, lid, low, lump, mix, num, oval, pair, paper, pen, sad, say, scatter, starD, strap, tile, turn } from "./paper.ts";

// Everything a box can wear and hold, drawn in cut paper. shared/outfit.ts has the names and the order, and an id there without a
// drawing here doesn't compile. What was made for one show is in a file of its own.

// ===== On the front of the box: patterns, then clothes =====

/** A stripe down the box, which gets narrower toward the bottom. `a` and `b` are how far across it is, from 0 to 1. */
const strip = (a: number, b: number, y0 = 50, y1 = 148) => {
  const at = (t: number, y: number) => {
    const k = (y - 65) / 78;
    return num(22 + 9.2 * k + t * (76 - 18.4 * k));
  };
  return `M${at(a, y0)} ${y0}L${at(b, y0)} ${y0}L${at(b, y1)} ${y1}L${at(a, y1)} ${y1}Z`;
};
export const PRINTS: Record<IdOf<"print">, () => string> = {
  stripes: () => cut(strip(0.11, 0.245), CREAM, low) + cut(strip(0.755, 0.89), CREAM, low),
  plain: () => "",
  thin: () => [0.06, 0.155, 0.795, 0.89].map((a) => cut(strip(a, a + 0.05), CREAM, low)).join(""),
  dots: () =>
    [[31, 78], [33, 95], [36, 112], [89, 78], [87, 95], [84, 112], [44, 78], [76, 78], [41, 129], [60, 130], [79, 129]].map(([x, y]) => cut(oval(x, y, 3.8), CREAM, low)).join(""),
  checks: () =>
    [0, 1].flatMap((r) => Array.from({ length: 8 }, (_, i) => ((i + r) % 2 ? "" : bit(`M${26 + i * 8.6} ${125 + r * 8.6}h8.6v8.6h-8.6Z`, CREAM)))).join("") +
    pen("M20 124.5H100", 1.4, CREAM),
  zigzag: () => cut("M18 130L27 121L36 130L45 121L54 130L63 121L72 130L81 121L90 130L99 121V150H18Z", CREAM, low),
  stars: () =>
    [[33, 80, 6], [87, 80, 6], [37, 104, 5], [83, 104, 5], [43, 130, 6.5], [77, 130, 6.5], [60, 131, 6.5]].map(([x, y, r]) => cut(starD(x, y, r), CREAM, low)).join(""),
  hearts: () =>
    [[33, 80, 5], [87, 80, 5], [36.5, 104, 4.2], [83.5, 104, 4.2], [43, 130, 5.4], [77, 130, 5.4], [60, 131, 5.4]].map(([x, y, r]) => cut(heartD(x, y, r), CREAM, low)).join(""),
  "striped-shirt": () =>
    cut("M18 119Q60 129 102 119V150H18Z", CREAM, big) +
    [126, 134].map((y) => cut(`M18 ${y}Q60 ${y + 10} 102 ${y}V${y + 4}Q60 ${y + 14} 18 ${y + 4}Z`, RED, { lift: 0.3 })).join(""),
  overalls: () =>
    cut("M23 60L33 60L41 119H79L87 60H97L104 150H16Z", "#5F80AE", big) +
    pen("M41.5 122.5H78.5", 1.2, "#C5D3E6") +
    cut("M52 127H68V133Q68 138 60 138Q52 138 52 133Z", "#6E8EBB", low) +
    [39.5, 80.5].map((x) => cut(oval(x, 118, 3), GOLD, low)).join(""),
  tuxedo: () =>
    cut("M46 117H74L60 146Z", CREAM, { lift: 0.3 }) +
    cut("M18 113Q34 121 46 116L60 146L74 116Q86 121 102 113V152H18Z", "#4A3648", big) +
    cut("M60 124L49 118.5V130Z M60 124L71 118.5V130Z", RED, low) +
    cut(tile(57, 121, 6, 6.4, 2), mix(RED, DARK, 0.25), { lift: 0.3 }),
  cape: () => cut("M23 58Q34 112 60 118Q86 112 97 58H106V150H86Q88 130 60 126Q32 130 34 150H14V58Z", RED, big) + cut(oval(60, 121, 4.4), GOLD, low),
  ...outlast.PRINTS,
};

// ===== Eyes. Everyone's look up while they haven't said, and shut when they can't. What makes them theirs stays. =====

const dot =
  ({ x: gx, y: gy }: Face, dy = 0) =>
  (x: number) =>
    bit(oval(x + gx * 2, EY + dy + gy * 1.6, 2.8, 3.5));
const shut = () => pair((x) => pen(`M${x - 4} ${EY}Q${x} ${EY + 4} ${x + 4} ${EY}`));
/** Looking away, with a brow up. Glasses take the place of the brow. */
const lookAway = (f: Face, worn: boolean) => pair((x) => dot(f)(x) + (worn ? "" : pen(`M${x - 3} ${EY - 9}Q${x + 1} ${EY - 11.6} ${x + 4.2} ${EY - 9.4}`, 1.9)));
const balls = (f: Face) => pair((x) => ball(x, EY, 7, f.x * 2.9, f.y * 2.6));
/** `now` is for when they're in. `away` is for while they haven't said, when it isn't plain dots. */
const eyes =
  (now: (f: Face) => string, away: (f: Face, worn: boolean) => string = lookAway, always: (f: Face) => string = () => "") =>
  (f: Face, worn: boolean) =>
    (f.mood === "in" ? now(f) : f.mood === "wait" ? away(f, worn) : shut()) + always(f);
const shiny = (f: Face) => pair((x) => bit(oval(x + f.x * 1.2, EY + f.y, 5, 6)) + bit(oval(x + 1.7 + f.x * 1.4, EY - 2.2 + f.y * 1.9, 1.6), CREAM));
/** `worn` is whether there are glasses over them. */
export const EYES: Record<IdOf<"eyes">, (f: Face, worn: boolean) => string> = {
  dots: eyes((f) => pair(dot(f))),
  big: eyes(shiny, shiny),
  wide: eyes((f) => pair((x) => ball(x, EY, 7.4, f.x * 3, f.y * 2.8)), balls),
  lashes: eyes(
    (f) => pair(dot(f)),
    lookAway,
    ({ mood, y }) =>
      pair((x, s) => {
        if (mood === "out") return pen(`M${x + s * 4} ${EY + 1}l${s * 2.8} 1.9M${x + s * 1.6} ${EY + 2.8}l${s * 1.4} 2.8`, 1.7);
        const up = num(y * 1.5),
          out = mood === "wait" ? 0.6 : 0;
        return pen(`M${num(x + s * (2.4 + out))} ${num(EY - 2.6 + up)}l${s * 3.4} -2.3M${num(x + s * (3 + out))} ${num(EY + up)}l${s * 3.6} -.6`, 1.7);
      }),
  ),
  sleepy: eyes(
    (f) =>
      pair(
        (x) =>
          ball(x, EY, 7, f.x * 2.6, 2.4) +
          bit(`M${x - 7.4} ${EY + 0.4}A7.4 7.4 0 0 1 ${x + 7.4} ${EY + 0.4}Z`, mix(f.skin, DARK, 0.2)) +
          pen(`M${x - 7.6} ${EY + 0.4}H${x + 7.6}`, 1.5),
      ),
    balls,
  ),
  smiling: eyes(() => pair((x) => pen(`M${x - 4.4} ${EY + 1.6}Q${x} ${EY - 4.6} ${x + 4.4} ${EY + 1.6}`, 2.5))),
  wink: eyes((f) => dot(f)(49.5) + pen(`M66 ${EY + 1.4}Q70.5 ${EY - 4} 75 ${EY + 1.4}`, 2.5)),
  "side-eye": eyes((f) => pair((x) => ball(x, EY, 7, f.x || f.y ? f.x * 3.6 : 3.6, 0.6)) + pen(`M42 ${EY - 3.6}H57M63 ${EY - 3.6}H78`, 2.1), balls),
  brows: (f) =>
    (f.mood === "out" ? pair((x) => pen(`M${x - 4} ${EY + 1.4}Q${x} ${EY + 5.4} ${x + 4} ${EY + 1.4}`)) : pair(dot(f, 1))) +
    pair((x, s) =>
      turn(`translate(${x + s * 0.6} ${EY - (f.mood === "wait" ? 10.5 : 7.5)}) rotate(${s * (f.mood === "out" ? 16 : f.mood === "wait" ? -6 : 4)})`, () =>
        cut("M-6.5 1.6Q-3 -2.8 6.5 -1Q6.5 1.8 5.5 2Q-1 1 -5.5 3Z", DARK, { lift: 0.4 }),
      ),
    ),
  starry: eyes(() => pair((x) => cut(starD(x, EY, 8.4, 0.52), "#F6CF63", { lift: 0.5 }))),
  love: eyes(() => pair((x) => cut(oval(x, EY, 7.6), CREAM, { lift: 0.5 }) + bit(heartD(x, EY + 0.4, 4.6), RED))),
  one: (f) => (f.mood === "out" ? pen(`M52 ${EY - 1}Q60 ${EY + 6} 68 ${EY - 1}`, 2.6) : ball(60, EY - 2, 9.6, f.x * 3.8, f.y * 3.8, 4.2)),
};
/** Hit by something. */
export const squeezed = (eye: IdOf<"eyes">) =>
  pen(eye === "one" ? `M53 ${EY - 8}L68 ${EY - 2}L53 ${EY + 4}` : `M45 ${EY - 4.5}L53 ${EY}L45 ${EY + 4.5}M75 ${EY - 4.5}L67 ${EY}L75 ${EY + 4.5}`, 2.6);
/** Somebody whose popcorn is all gone. */
export const shocked = (eye: IdOf<"eyes">, f: Face) => (eye === "one" ? EYES.one(f, false) : pair((x) => ball(x, EY, 7.4, f.x * 3, f.y * 3, 2.3)));

const frame = (d: string, c: string) => cut(d, c, { lift: 0.6, ring: true });
const glint = (x: number, y: number) => bit(`M${x} ${y}l3 -6h2.2l-3 6Z`, "#8B7484");
export const GLASSES: Record<IdOf<"glasses">, (f: Face) => string> = {
  none: () => "",
  round: () => pen(`M58.5 ${EY - 1}Q60 ${EY - 2.6} 61.5 ${EY - 1}`, 2.2) + pair((x) => frame(oval(x, EY, 9.6) + oval(x, EY, 7.3), DARK)),
  square: () => pen(`M58 ${EY - 2}H62`, 2.4) + pair((x) => frame(tile(x - 9.4, EY - 8, 18.8, 16, 3) + tile(x - 7, EY - 5.7, 14, 11.4, 2), "#7A4A2C")),
  "cat-eye": () =>
    pen(`M57 ${EY - 2}Q60 ${EY - 4} 63 ${EY - 2}`, 2.4, RED) +
    frame(
      `M35 ${EY - 10.5}Q46 ${EY - 8.5} 58.5 ${EY - 6}Q60 ${EY + 8} 49 ${EY + 8}Q39 ${EY + 8} 35 ${EY - 10.5}Z` +
        `M40.5 ${EY - 6}Q41 ${EY + 5.6} 49 ${EY + 5.6}Q56.5 ${EY + 5.6} 56 ${EY - 3.8}Q48 ${EY - 5.6} 40.5 ${EY - 6}Z`,
      RED,
    ) +
    frame(
      `M85 ${EY - 10.5}Q74 ${EY - 8.5} 61.5 ${EY - 6}Q60 ${EY + 8} 71 ${EY + 8}Q81 ${EY + 8} 85 ${EY - 10.5}Z` +
        `M79.5 ${EY - 6}Q79 ${EY + 5.6} 71 ${EY + 5.6}Q63.5 ${EY + 5.6} 64 ${EY - 3.8}Q72 ${EY - 5.6} 79.5 ${EY - 6}Z`,
      RED,
    ),
  "3d": () =>
    cut(`M35.5 ${EY - 8}H84.5L83 ${EY + 5.5}L80.5 ${EY + 7.5}H68.5L63.5 ${EY + 1.5}H56.5L51.5 ${EY + 7.5}H39.5L37 ${EY + 5.5}Z`, CREAM, { lift: 0.8 }) +
    bit(`M41 ${EY - 4.8}H55.5L54.5 ${EY + 1}L51 ${EY + 4.5}H42.5Z`, RED) +
    bit(`M79 ${EY - 4.8}H64.5L65.5 ${EY + 1}L69 ${EY + 4.5}H77.5Z`, CYAN),
  shades: () =>
    cut(`M37 ${EY - 7.5}H83L82 ${EY + 1}Q80.5 ${EY + 8} 72 ${EY + 8}Q64 ${EY + 8} 62.5 ${EY - 1.5}H57.5Q56 ${EY + 8} 48 ${EY + 8}Q39.5 ${EY + 8} 38 ${EY + 1}Z`, DARK, {
      lift: 0.8,
    }) +
    glint(43, EY + 2.6) +
    glint(66, EY + 2.6),
  hearts: () => pen(`M57 ${EY - 2}H63`, 2.2, "#C2456B") + pair((x) => cut(heartD(x, EY, 8.6), "#E0628A", { lift: 0.7 }) + bit(heartD(x, EY, 5.6), "#8E2F50")),
  stars: () => pen(`M57 ${EY}H63`, 2.2, "#A87A1C") + pair((x) => cut(starD(x, EY, 12, 0.58), GOLD, { lift: 0.7 }) + bit(starD(x, EY, 7.6, 0.62), "#7A5516")),
  visor: () => cut(tile(27, EY - 7, 66, 13, 6), "#3FB3A6", { lift: 0.9 }) + bit(tile(32, EY - 4.2, 26, 2.6, 1.3), "#A5E0D8"),
  mask: ({ mood: m, x: gx, y: gy }) =>
    cut(
      `M31 ${EY - 9}Q46 ${EY - 12} 60 ${EY - 6.5}Q74 ${EY - 12} 89 ${EY - 9}Q90 ${EY + 9} 73 ${EY + 9}Q65 ${EY + 8.5} 60 ${EY + 3}Q55 ${EY + 8.5} 47 ${EY + 9}Q30 ${EY + 9} 31 ${EY - 9}Z`,
      "#6B4A80",
      { lift: 0.8, grain: true },
    ) + pair((x) => (m === "out" ? pen(`M${x - 4.4} ${EY}Q${x} ${EY + 4} ${x + 4.4} ${EY}`, 2.3, CREAM) : ball(x, EY, 5.8, gx * 2.2, gy * 1.9, 2.6))),
  monocle: () => pen(`M78 ${EY + 6}Q85 ${EY + 14} 82 ${EY + 26}`, 1.2, "#A87A1C") + frame(oval(70.5, EY, 10) + oval(70.5, EY, 7.6), GOLD),
  "eye-patch": () =>
    strap(`M27 ${EY - 13}L94 ${EY + 1}`, 1.6, DARK, 0.3) +
    cut(`M62 ${EY - 7}Q71 ${EY - 9} 80 ${EY - 5}Q81 ${EY + 8} 71 ${EY + 8.5}Q61 ${EY + 8} 62 ${EY - 7}Z`, DARK, { lift: 0.6 }),
  ...outlast.GLASSES,
};

// ===== Mouths are small. The popcorn already says how they feel. =====

const lips = (w: number, h: number) =>
  cut(`M${60 - w} ${MY}Q${60 - w * 0.5} ${MY - h} 60 ${num(MY - h * 0.5)}Q${60 + w * 0.5} ${MY - h} ${60 + w} ${MY}Q60 ${num(MY + h * 1.5)} ${60 - w} ${MY}Z`, RED, {
    lift: 0.4,
  }) + pen(`M${60 - w + 2} ${MY}Q60 ${num(MY + h * 0.3)} ${60 + w - 2} ${MY}`, 1.3, "#7E1F22");
const nose = () => cut(`M57.2 ${MY - 7}H62.8L60 ${MY - 3.6}Z`, ROSE, { lift: 0.3 });
const gum = (r: number) => cut(oval(60, MY - 1 + r, r), "#F2A0C4", { lift: 0.7 }) + bit(oval(60 - r * 0.32, MY - 1 + r * 0.62, num(r * 0.22)), "#FBD6E5");
export const MOUTHS: Record<IdOf<"mouth">, (m: Mood) => string> = {
  happy: say(() => bit(OPEN) + bit(`M56.6 ${MY + 3.8}Q60 ${MY + 0.8} 63.4 ${MY + 3.8}Q62 ${MY + 5} 60 ${MY + 5}Q58 ${MY + 5} 56.6 ${MY + 3.8}Z`, "#D9756F")),
  smile: say(() => pen(`M54.5 ${MY - 2}Q60 ${MY + 3.6} 65.5 ${MY - 2}`)),
  toothy: say(
    () =>
      cut(`M51.5 ${MY - 3.5}Q60 ${MY - 2} 68.5 ${MY - 3.5}Q68 ${MY + 5} 60 ${MY + 5}Q52 ${MY + 5} 51.5 ${MY - 3.5}Z`, CREAM, { lift: 0.4 }) +
      pen(`M56 ${MY - 2.4}V${MY + 4}M60 ${MY - 2.2}V${MY + 4.6}M64 ${MY - 2.4}V${MY + 4}`, 0.9),
  ),
  "buck-teeth": say(
    () => cut(`M56 ${MY}H64V${MY + 6}H56Z`, CREAM, { lift: 0.4 }) + pen(`M60 ${MY + 0.6}V${MY + 6}`, 0.9) + pen(`M53 ${MY - 2.4}Q60 ${MY + 2.6} 67 ${MY - 2.4}`),
    () => cut(`M57 ${MY + 0.8}H63V${MY + 5.8}H57Z`, CREAM, { lift: 0.3 }) + pen(`M60 ${MY + 1}V${MY + 5.8}`, 0.9),
  ),
  tongue: say(
    () =>
      cut(`M58.5 ${MY}H66V${MY + 4.5}Q66 ${MY + 8.6} 62.2 ${MY + 8.6}Q58.5 ${MY + 8.6} 58.5 ${MY + 4.5}Z`, ROSE, { lift: 0.4 }) +
      pen(`M53.5 ${MY - 2.4}Q60 ${MY + 2.6} 66.5 ${MY - 2.4}`),
  ),
  smirk: say(() => pen(`M54 ${MY + 0.6}Q61 ${MY + 3} 66 ${MY - 3}M64.4 ${MY - 4.6}L67.6 ${MY - 2.4}`)),
  cat: say(
    () => pen(`M54.5 ${MY - 0.5}Q55.5 ${MY + 2.8} 58 ${MY + 2.4}Q60 ${MY + 2} 60 ${MY - 2}Q60 ${MY + 2} 62 ${MY + 2.4}Q64.5 ${MY + 2.8} 65.5 ${MY - 0.5}`, 2) + nose(),
    nose,
  ),
  fangs: say(
    () => bit(OPEN) + bit(`M54.6 ${MY - 2.7}H58.2L56.6 ${MY + 1.6}Z M61.8 ${MY - 2.4}H65.4L63.4 ${MY + 1.6}Z`, CREAM),
    (m) => bit(m === "wait" ? `M57 ${MY + 1}h2.4l-1.2 3.4Z M60.8 ${MY + 1}h2.4l-1.2 3.4Z` : `M56.6 ${MY + 0.6}l2.4 -1l-.6 3.6Z M63.4 ${MY + 0.6}l-2.4 -1l.6 3.6Z`, CREAM),
  ),
  braces: say(
    () =>
      cut(`M51.5 ${MY - 3.5}Q60 ${MY - 2} 68.5 ${MY - 3.5}Q68 ${MY + 5} 60 ${MY + 5}Q52 ${MY + 5} 51.5 ${MY - 3.5}Z`, CREAM, { lift: 0.4 }) +
      pen(`M53 ${MY + 0.6}Q60 ${MY + 1.8} 67 ${MY + 0.6}`, 0.9, "#7F8CA0") +
      [55.4, 60, 64.6].map((x) => bit(tile(x - 1.4, MY - 0.4, 2.8, 2.8, 0.6), CYAN)).join(""),
  ),
  lipstick: (m) =>
    m === "in"
      ? lips(7.5, 4.6)
      : m === "wait"
        ? lips(5.6, 3.6)
        : cut(`M53.5 ${MY + 3}Q57 ${MY - 4} 60 ${MY - 2}Q63 ${MY - 4} 66.5 ${MY + 3}Q60 ${MY - 0.6} 53.5 ${MY + 3}Z`, RED, { lift: 0.4 }),
  ooh: say(() => bit(oval(60, MY + 0.6, 3.6, 4.4))),
  gum: (m) => (m === "out" ? sad() + cut(oval(64.5, MY + 4.4, 2.3), "#F2A0C4", { lift: 0.3 }) : gum(m === "in" ? 7.4 : 4)),
  ...outlast.MOUTHS,
};
/** What any mouth does while popcorn is flying (`Doing`, shared/toss.ts). */
export const DOING = {
  open: () =>
    bit(`M49 ${MY - 6}Q60 ${MY - 4.6} 71 ${MY - 6}Q73 ${MY + 13} 60 ${MY + 13}Q47 ${MY + 13} 49 ${MY - 6}Z`) +
    bit(`M52.6 ${MY + 9.4}Q60 ${MY + 2.4} 67.4 ${MY + 9.4}Q65 ${MY + 13} 60 ${MY + 13}Q55 ${MY + 13} 52.6 ${MY + 9.4}Z`, "#D9756F"),
  bite: () => pen(`M52 ${MY - 1.4}Q60 ${MY + 4.6} 68 ${MY - 1.4}`),
  chew: () => pen(`M54.5 ${MY + 1.6}Q60 ${MY - 3} 65.5 ${MY + 1.6}`),
  ouch: () => pen(`M52.5 ${MY + 2}L57 ${MY - 2}L61.5 ${MY + 2}L67 ${MY - 2}`),
  bare: () => bit(oval(60, MY + 1, 3.6, 4)),
};

export const FACES: Record<IdOf<"face">, (flavor: Flavor) => string> = {
  none: () => "",
  blush: () => cheeks((s) => cut(oval(cheek(s, 20), 107, 4.6, 3.6), "#EE8C84", { lift: 0.25, edge: 0.15 })),
  freckles: () =>
    cheeks((s) =>
      [[17, 105], [20.5, 107.5], [16.5, 109.5]].map(([x, y]) => bit(oval(cheek(s, x), y, 1.1), "#8A4A30")).join(""),
    ),
  "beauty-mark": () => bit(oval(69.5, 107, 1.5)),
  whiskers: () => cheeks((s) => pen(`M${cheek(s, 14)} 106L${cheek(s, 25)} 103.5M${cheek(s, 14)} 109.5L${cheek(s, 25)} 110.5`, 1.6)),
  bandage: () =>
    turn("translate(39 107) rotate(-26)", () => cut(tile(-7.5, -3.4, 15, 6.8, 3.4), "#E9B98C", { lift: 0.5 }) + bit(tile(-2.6, -2.6, 5.2, 5.2, 1), "#F7DDC0")),
  "game-face": () =>
    cheeks(
      (s) =>
        cut(`M${cheek(s, 15)} 103.5L${cheek(s, 25)} 102V105L${cheek(s, 15)} 106.5Z`, DARK, { lift: 0.3 }) +
        cut(`M${cheek(s, 15)} 108.5L${cheek(s, 25)} 107V110L${cheek(s, 15)} 111.5Z`, DARK, { lift: 0.3 }),
    ),
  stars: () => cheeks((s) => cut(starD(cheek(s, 20), 107, 4.8), GOLD, { lift: 0.4 })),
  mustache: () => cut("M60 102.5Q53.5 99.8 48 105.6Q54.5 107.5 60 104.8Q65.5 107.5 72 105.6Q66.5 99.8 60 102.5Z", DARK, { lift: 0.5 }),
  "curled-mustache": () =>
    cut(
      "M60 102.8Q54.5 99.8 50.5 103.6Q46.5 106.4 43.6 102.4Q43.8 108.4 50 107.8Q56.5 107.2 60 105Q63.5 107.2 70 107.8Q76.2 108.4 76.4 102.4Q73.5 106.4 69.5 103.6Q65.5 99.8 60 102.8Z",
      DARK,
      { lift: 0.5 },
    ),
  goatee: (f) =>
    clump(
      [[54.5, 118, 6], [65.5, 118, 6], [60, 123, 6.5]],
      f,
      5,
    ),
  beard: (f) =>
    clump(
      [[41, 106, 6], [79, 106, 6], [44, 115, 7], [76, 115, 7], [52, 121, 7.5], [68, 121, 7.5], [60, 124, 8]],
      f,
      6,
    ),
  ...outlast.FACES,
};
/** Beards grow under the mouth. Anything else goes over the whole face. */
export const UNDER = new Set<IdOf<"face">>(["goatee", "beard"]);

// ===== Hats =====

/** Fuzzy, on top of a beanie. */
const POMPOM = lump(0, -34, 9.5, 6, scatter(3));
const deep = (t: string, k = 0.2) => mix(t, DARK, k),
  pale = (t: string) => (t === CREAM ? RED : CREAM);
export const HATS: Record<IdOf<"hat">, Hat> = {
  none: { draw: () => "" },
  usher: {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M-22 0L-24 -21Q0 -28 24 -21L22 0Q0 6 -22 0Z", t, hatty) +
      cut("M-23 -10L-22 -2.5Q0 3.5 22 -2.5L23 -10Q0 -4 -23 -10Z", GOLD, { lift: 0.5 }) +
      cut(oval(0, -14.5, 3), GOLD, { lift: 0.4 }),
  },
  cap: {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M9 -3Q29 -9 50 1Q53 4 48 5Q28 1 11 6Z", deep(t, 0.25)) +
      cut("M-26 2Q-29 -28 0 -28Q29 -28 26 2Q0 -3 -26 2Z", t, hatty) +
      cut("M-8 -1Q-10 -19 0 -28Q10 -19 8 -1Q0 -2 -8 -1Z", pale(t), { lift: 0.4 }) +
      cut(oval(0, -28.5, 3), deep(t, 0.15), { lift: 0.4 }),
  },
  beanie: {
    tint: true,
    draw: ({ tint: t }) =>
      cut(POMPOM, pale(t), { lift: 0.7 }) +
      cut("M-26 -3Q-28 -32 0 -32Q28 -32 26 -3Z", t, hatty) +
      cut("M-13 -4Q-16 -20 -8 -30L-3 -31.5Q-10 -20 -7 -4Z M13 -4Q16 -20 8 -30L3 -31.5Q10 -20 7 -4Z", deep(t, 0.16), { lift: 0.3 }) +
      cut(tile(-29, -9, 58, 12, 5), pale(t), { lift: 0.7, grain: true }),
  },
  party: {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M-19 1L1 -45L20 1Q0 7 -19 1Z", t, hatty) +
      cut("M-15.5 -7Q0 -1 17 -7L15 -12Q0 -6 -13.2 -12Z M-9.8 -20Q1 -15 11.5 -20L9.5 -25Q1 -20 -7.6 -25Z", pale(t), { lift: 0.4 }) +
      cut(starD(1, -46, 9), GOLD, { lift: 0.6 }),
  },
  crown: {
    draw: () =>
      cut("M-25 1L-29 -25L-14 -12L0 -32L14 -12L29 -25L25 1Q0 7 -25 1Z", GOLD, hatty) +
      cut(oval(0, -7, 3.6), RED, { lift: 0.4 }) +
      cut(oval(-14, -5.5, 2.7), CYAN, { lift: 0.4 }) +
      cut(oval(14, -5.5, 2.7), CYAN, { lift: 0.4 }),
  },
  bow: {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M0 -9Q-19 -27 -29 -19Q-32 -6 -27 4Q-16 7 0 -9Z", t, hatty) +
      cut("M0 -9Q19 -27 29 -19Q32 -6 27 4Q16 7 0 -9Z", t, hatty) +
      cut("M-5 -10L-22 -13L-21 -5Z M5 -10L22 -13L21 -5Z", deep(t), { lift: 0.3 }) +
      cut(tile(-6, -17, 12, 15, 5), deep(t, 0.1), { lift: 0.7 }),
  },
  flower: {
    tint: true,
    draw: ({ tint: t }) =>
      turn(
        "translate(20 -2)",
        () =>
          cut("M-4 5Q-18 16 -26 4Q-15 -4 -4 5Z", "#7FA648", { lift: 0.7 }) +
          [36, 108, 180, 252, 324].map((a) => turn(`rotate(${a})`, () => cut("M0 0Q-10 -8 -5 -16Q0 -20 5 -16Q10 -8 0 0Z", t, { lift: 0.6 }))).join("") +
          cut(oval(0, 0, 5), t === TINTS.yellow ? "#8A5439" : GOLD, { lift: 0.5 }),
      ),
  },
  headphones: {
    tint: true,
    whole: true,
    draw: ({ tint: t, at: [, at], mood: m }) => {
      const y = m === "in" ? at - 24 : m === "wait" ? 24 : 20;
      return (
        strap(`M20 76C12 ${y - 18} 108 ${y - 18} 100 76`, 5.6, deep(t, 0.35), 1.1) +
        [20, 100].map((x) => cut(tile(x - 8, 68, 16, 26, 7), t, hatty) + cut(tile(x - 4, 73, 8, 16, 4), pale(t), { lift: 0.3 })).join("")
      );
    },
  },
  cowboy: {
    draw: () =>
      cut("M-22 -4L-19 -28Q-9 -36 0 -27Q9 -36 19 -28L22 -4Z", "#B07A4C", hatty) +
      cut("M-22.5 -11Q0 -4 22.5 -11L22 -3Q0 2 -22 -3Z", "#6E452B", { lift: 0.4 }) +
      cut("M-44 -9Q-28 0 0 -1Q28 0 44 -9Q32 8 0 8Q-32 8 -44 -9Z", "#BD8757", hatty),
  },
  "top-hat": {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M-21 0L-23 -40Q0 -46 23 -40L21 0Z", "#4A3648", hatty) +
      cut("M-22 -14Q0 -8 22 -14L21.5 -3Q0 2 -21.5 -3Z", t, { lift: 0.4 }) +
      cut("M-35 -4Q0 1 35 -4Q35 6 0 6.5Q-35 6 -35 -4Z", "#53404F", hatty),
  },
  wizard: {
    tint: true,
    draw: ({ tint: t }) =>
      cut("M-20 0Q-10 -28 -3 -42Q8 -54 25 -42Q14 -42 13 -34Q17 -16 21 0Z", t, hatty) +
      cut(starD(1, -18, 6), t === TINTS.yellow ? CREAM : GOLD, { lift: 0.4 }) +
      [[9, -31], [-8, -10], [12, -9]].map(([x, y]) => bit(oval(x, y, 1.7), t === TINTS.yellow ? CREAM : GOLD)).join("") +
      cut("M-37 -4Q0 1 37 -4Q34 7 0 7Q-34 7 -37 -4Z", deep(t, 0.12), hatty),
  },
  "cat-ears": {
    tint: true,
    draw: ({ tint: t }) =>
      [-1, 1].map((s) =>
          turn(
            `scale(${s} 1)`,
            () =>
              cut("M10 -4Q18 -20 35 -29Q42 -13 35 7Q24 0 10 -4Z", t, hatty) +
              cut("M20 -7Q25 -15 32 -19Q35 -11 32 -2Q27 -6 20 -7Z", t === TINTS.pink ? CREAM : ROSE, { lift: 0.3 }),
          ),
        ).join(""),
  },
  horns: {
    draw: () =>
      [-1, 1].map((s) =>
          turn(`scale(${s} 1)`, () => cut("M11 -2Q31 -7 26 -32Q44 -17 33 5Q22 9 11 -2Z", RED, hatty) + pen("M26 1.5Q31 -4 33 -10M20 0Q26 -4 28.5 -10", 1.3, "#9C2C2C")),
        ).join(""),
  },
  halo: { draw: () => cut(oval(0, -24, 25, 8.4) + oval(0, -24, 19.5, 4.6), GOLD, { ring: true, lift: 1.2 }) },
  propeller: {
    draw: () =>
      cut("M-25 2Q-28 -25 0 -26Q28 -25 25 2Q0 -3 -25 2Z", GOLD, hatty) +
      cut("M-10 -.5Q-13 -17 0 -26Q13 -17 10 -.5Q0 -2.2 -10 -.5Z", RED, { lift: 0.4 }) +
      strap("M0 -27V-34", 2.4, DARK, 0.4) +
      `<g class="whirl">${cut("M0 -35Q-10 -43 -23 -38Q-20 -31 0 -35Q10 -43 23 -38Q20 -31 0 -35Z", "#6079DB", { lift: 0.6 })}</g>` +
      cut(oval(0, -35.5, 2), CREAM, { lift: 0.3 }),
  },
  ...outlast.HATS,
};

// ===== In their hand =====

export const HANDS: Record<IdOf<"hand">, Held> = {
  none: { draw: () => "" },
  soda: {
    draw: () =>
      strap("M3 -24L8 -41L15 -43", 2.8, ROSE) +
      cut("M-10 -24H14L10.5 10H-6.5Z", CREAM, hatty) +
      cut("M-4 -23H1.5L1 9.5H-2.5Z M8 -23H12.5L9.3 9.5H6.3Z", RED, { lift: 0.3 }) +
      cut(tile(-12.5, -28.5, 29, 6, 2.4), CREAM, { lift: 0.7 }),
  },
  popcorn: {
    draw: (f) =>
      clump(
        [[-6, -20, 6.5], [10, -20, 6.5], [2, -26, 7], [2, -18, 7]],
        f,
        8,
      ) +
      cut("M-12 -16a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0L11.5 10H-7.5Z", RED, hatty) +
      cut("M-6 -17H-1.5L-.5 9.5H-3.5Z M10 -17H5.5L4.5 9.5H7.5Z", CREAM, { lift: 0.3 }),
  },
  pizza: {
    draw: () =>
      turn(
        "rotate(8)",
        () =>
          cut("M-15 -29Q0 -36 17 -29L1 9Z", "#F0BF5B", hatty) +
          cut("M-17.5 -28Q0 -41 19.5 -28Q18 -23 14 -24.5Q0 -31 -12.5 -24.5Q-16.5 -23 -17.5 -28Z", "#C98A4C", { lift: 0.7 }) +
          [[-3, -18, 3.5], [6.5, -20, 3], [1.5, -8, 2.8]].map(([x, y, r]) => cut(oval(x, y, r), RED, { lift: 0.35 })).join(""),
      ),
  },
  ticket: {
    draw: () =>
      turn(
        "rotate(14)",
        () =>
          cut("M-9 -36H13V-20A4 4 0 0 0 13 -12V5H-9V-12A4 4 0 0 0 -9 -20Z", GOLD, hatty) +
          pen("M-4 -16H8", 1.3, "#8F6417") +
          cut(starD(2, -26.5, 5.5), RED, { lift: 0.4 }),
      ),
  },
  remote: {
    draw: () =>
      turn(
        "rotate(12)",
        () =>
          cut(tile(-7, -36, 17, 43, 5), "#54424F", hatty) +
          cut(oval(1.5, -28.5, 2.8), RED, { lift: 0.3 }) +
          [-20, -13].map((y) => bit(oval(-2, y, 1.7), CREAM) + bit(oval(5, y, 1.7), CREAM)).join(""),
      ),
  },
  controller: {
    draw: () =>
      turn(
        "translate(-1 -8) rotate(-8)",
        () =>
          cut("M-13 -11H15Q22 -10 24 4Q24 13 17 11L11 4H-9L-15 11Q-22 13 -22 4Q-20 -10 -13 -11Z", CREAM, hatty) +
          pen("M-11 -3H-5M-8 -6V0", 2.4) +
          cut(oval(9, -5, 2.2), RED, { lift: 0.3 }) +
          cut(oval(14, -1, 2.2), "#6079DB", { lift: 0.3 }),
      ),
  },
  clapperboard: {
    draw: () =>
      turn(
        "translate(0 -6) rotate(6)",
        () =>
          cut(tile(-14, -16, 34, 24, 2), "#4A3648", hatty) +
          pen("M-9 -7H14M-9 -1H6", 1.4, CREAM) +
          turn(
            "rotate(-14 -14 -18)",
            () => cut("M-14 -26H20V-18H-14Z", CREAM, { lift: 0.7 }) + bit("M-8 -26H-2L-6 -18H-12Z M4 -26H10L6 -18H0Z M16 -26H20V-22L18 -18H12Z", "#4A3648"),
          ),
      ),
  },
  "foam-finger": {
    draw: () =>
      turn(
        "rotate(8)",
        () =>
          cut("M-13 7Q-16 -12 -10 -16H-5V-40Q-4 -47 2 -47Q8 -47 8 -40V-17Q18 -18 17 -8Q18 4 13 9Q0 12 -13 7Z", RED, hatty) +
          cut("M-1.5 -8L3 -11.5H5V1H1.5V-7L-.5 -5.5Z", CREAM, { lift: 0.3 }),
      ),
  },
  balloon: {
    behind: true,
    draw: () =>
      pen("M0 0Q10 -30 6 -56", 1.2, "#8B7484") +
      cut("M6 -58L1.5 -51.5H10.5Z", mix(RED, DARK, 0.2), { lift: 0.5 }) +
      cut(oval(6, -76, 16, 19), RED, hatty) +
      bit("M-4 -80Q-3 -87 3 -90Q1 -85 -.5 -79Z", "#E88A80"),
  },
  wand: { draw: () => strap("M-4 11L9 -26", 3.6, CREAM) + cut(starD(11, -33, 13), GOLD, hatty) },
  sword: {
    draw: () =>
      turn(
        "rotate(10)",
        () =>
          cut("M-5 -11V-43L0 -52L5 -43V-11Z", "#C9D3DC", hatty) +
          bit("M0 -51L5 -43V-11H0Z", "#A9B7C4") +
          cut(tile(-3.2, -9, 6.4, 20, 2), "#7A4A2C", { lift: 0.5 }) +
          cut(tile(-13, -14, 26, 6, 2.4), GOLD, { lift: 0.7 }),
      ),
  },
  ...outlast.HANDS,
};

// ===== All of it =====

/** Someone's box, or anything else that says what color it is and what it's wearing. */
export interface Dressed { box: number; outfit: Outfit }

/** Somebody's box in one mood, as layers from the back. The popcorn goes between them, because each piece of it can be pulled off. */
export function dress({ box, outfit }: Dressed, mood: Mood) {
  const skin = paper((BOXES[box] ?? BOXES[0]).color);
  const hat = HATS[outfit.hat], held = HANDS[outfit.hand], face = FACES[outfit.face](outfit.flavor), under = UNDER.has(outfit.face);
  // It sits on the popcorn, or on the kernels, or on the lid.
  const [x, y, lean] = mood === "in" ? shapeOf(outfit.shape).hat : mood === "wait" ? ([60, 38, 0] as const) : ([60, 47, 0] as const);
  const holding = turn("translate(101 113)", () => held.draw(outfit.flavor, mood));
  const top = outfit.hat === "none" ? null : (down: number) => {
    const worn = { tint: TINTS[outfit.tint], at: [x, y + down, lean] as [number, number, number], mood };
    return hat.whole ? hat.draw(worn) : turn(`translate(${x} ${num(y + down)}) rotate(${lean})`, () => hat.draw(worn));
  };
  return {
    skin,
    behind: held.behind ? holding : "",
    inside: mood === "out" ? "" : inside(skin),
    front: `${cut(FRONT, skin, { grain: true })}<g clip-path="url(#front)">${PRINTS[outfit.print]()}</g>${mood === "out" ? lid(skin) : ""}`,
    /** Under the mouth, and over it. */
    beard: under ? face : "",
    face: under ? "" : face,
    /** The hat, when it has come down that far with the popcorn. */
    hat: top,
    hand: outfit.hand === "none" ? "" : (held.behind ? "" : holding) + fist(skin),
  };
}
