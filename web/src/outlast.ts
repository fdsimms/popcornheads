import { CREAM, CYAN, DARK, EY, type Face, GOLD, type Hat, type Held, MY, OPEN, RED, ROSE, ball, big, bit, cheek, cheeks, cut, hatty, mix, num, oval, pair, pen, say, starD, strap, tile, turn } from "./paper.ts";

// The set for Outlast: jungle, rain, bugs, and the flare gun someone fires to quit, which goes off when they can't make it.

const LEAF = "#6F9A44", FERN = "#4C763A", LIME = "#93B455", OLIVE = "#7E8250", KHAKI = "#BFA36A", BARK = "#7A5232", MUD = "#7A5438", FLARE = "#E36A35";
/** A long leaf from its stem, pointing up. */
const leaf = (x: number, y: number, a: number, l: number, w: number, c = LEAF) =>
  turn(
    `translate(${x} ${y}) rotate(${a})`,
    () =>
      cut(`M0 0C${w} ${num(-l * 0.22)} ${num(w * 0.9)} ${num(-l * 0.7)} 0 ${-l}C${num(-w * 0.9)} ${num(-l * 0.7)} ${-w} ${num(-l * 0.22)} 0 0Z`, c, { lift: 0.6 }) +
      pen(`M0 ${num(-l * 0.1)}V${num(-l * 0.8)}`, 0.9, mix(c, "#ffffff", 0.38)),
  );
/** One with splits in it, like a Swiss cheese plant's. */
const split = (x: number, y: number, a: number, r: number, c = FERN) =>
  turn(`translate(${x} ${y}) rotate(${a})`, () => {
    const at = (deg: number, q: number) => {
      const t = (deg * Math.PI) / 180;
      return `${num(Math.sin(t) * q * r)} ${num(-Math.cos(t) * q * r - r * 0.25)}`;
    };
    const side = [[26, 0.42, 34, 0.98], [58, 0.38, 66, 0.92], [92, 0.36, 100, 0.86], [126, 0.36, 138, 0.74]];
    return (
      cut(
        `M0 ${num(-r * 1.3)}Q${at(14, 1.1)} ${at(20, 0.98)}` +
          side.map(([n, k, l, q]) => `L${at(n, k)}L${at(l - 2, q)}Q${at(l + 9, q)} ${at(l + 16, q * 0.9)}`).join("") +
          `L0 ${num(r * 0.3)}` +
          [...side]
            .reverse()
            .map(([n, k, l, q]) => `L${at(-l - 16, q * 0.9)}Q${at(-l - 9, q)} ${at(2 - l, q)}L${at(-n, k)}`).join("") +
          `L${at(-20, 0.98)}Q${at(-14, 1.1)} 0 ${num(-r * 1.3)}Z`,
        c,
        { lift: 0.6 },
      ) + pen(`M0 ${num(r * 0.2)}V${num(-r * 1.05)}`, 1, mix(c, "#ffffff", 0.34))
    );
  });
const drop = (x: number, y: number, r: number) =>
  cut(
    `M${x} ${num(y - r * 1.7)}Q${num(x + r * 1.3)} ${num(y - r * 0.2)} ${num(x + r)} ${num(y + r * 0.3)}A${r} ${r} 0 0 1 ${num(x - r)} ${num(y + r * 0.3)}Q${num(x - r * 1.3)} ${num(y - r * 0.2)} ${x} ${num(y - r * 1.7)}Z`,
    CYAN,
    { lift: 0.3 },
  );
const gnat = (x: number, y: number, a: number) =>
  turn(
    `translate(${x} ${y}) rotate(${a})`,
    () =>
      bit("M-1 -1Q-7 -7 -8 -3Q-7 0 -1 0Z M1 -1Q7 -7 8 -3Q7 0 1 0Z", "#D9DEE6") + bit(oval(0, 1, 1.3, 3.6)) + pen("M0 -3V-7M-1 1L-4 5M1 1L4 5M-1 -1L-4 2M1 -1L4 2", 0.8),
  );
const flame = (x: number, y: number, k: number) =>
  turn(
    `translate(${x} ${y}) scale(${k})`,
    () =>
      cut("M0 4C-11 4 -12 -8 -5 -14Q-4 -9 -1 -9Q-4 -20 5 -27Q4 -18 9 -13Q14 -4 8 1Q5 4 0 4Z", FLARE, { lift: 0.6 }) +
      cut("M1 3C-6 3 -6 -5 -1 -9Q0 -5 3 -7Q3 -12 6 -14Q5 -9 7 -6Q9 1 1 3Z", GOLD, { lift: 0.4 }) +
      bit("M1.5 2C-2 2 -2 -2 1.5 -5Q5 -1 1.5 2Z", CREAM),
  );

export const PRINTS = {
  jungle: () =>
    split(27, 118, -14, 15, FERN) +
    split(94, 120, 16, 15, FERN) +
    leaf(29, 84, 24, 22, 6, LIME) +
    leaf(92, 86, -24, 22, 6, LIME) +
    leaf(46, 150, -14, 26, 7.5, LIME) +
    leaf(74, 150, 14, 26, 7.5, LIME) +
    split(60, 144, 0, 11, LEAF) +
    split(34, 146, -24, 13, LEAF) +
    split(86, 146, 24, 13, LEAF),
  vines: () =>
    strap("M27 60Q38 74 30 88Q24 102 35 114Q45 126 36 148M94 58Q83 74 91 90Q96 104 85 115Q74 126 85 148M33 118Q60 142 87 117", 2.6, FERN, 0.5) +
    [[32, 74, 100, 12], [29, 92, -60, 11], [31, 108, 96, 12], [41, 126, 60, 12], [36, 140, -70, 11], [88, 75, -100, 12], [92, 94, 60, 11], [88, 110, -100, 12], [79, 126, -60, 12], [85, 140, 70, 11], [60, 131, 0, 10], [54, 130, 150, 11], [67, 130, 200, 11]].map(([x, y, a, l], i) => leaf(x, y, a, l, 4.6, i % 2 ? LEAF : LIME)).join(""),
  "safari-vest": () =>
    cut("M38 117Q60 127 82 117V150H38Z", CREAM, { lift: 0.3 }) +
    cut("M18 58H33L47 119L50 150H14Z", KHAKI, big) +
    cut("M102 58H87L73 119L70 150H106Z", KHAKI, big) +
    [[34, 124], [74, 124]].map(
        ([x, y]) =>
          cut(tile(x, y, 12, 13, 2), mix(KHAKI, CREAM, 0.2), { lift: 0.4 }) +
          cut(`M${x - 1} ${y - 1}H${x + 13}V${y + 3}L${x + 6} ${y + 6}L${x - 1} ${y + 3}Z`, mix(KHAKI, DARK, 0.18), { lift: 0.3 }) +
          bit(oval(x + 6, y + 2.6, 1), CREAM),
      ).join("") +
    pen("M35 62L48.5 119M85 62L71.5 119", 1, mix(KHAKI, DARK, 0.35)),
};
export const GLASSES = {
  binoculars: ({ mood: m, x: gx, y: gy }: Face) =>
    cut(tile(54, EY - 5, 12, 9, 2), mix(OLIVE, DARK, 0.45), { lift: 0.6 }) +
    pair(
      (x, s) =>
        cut(tile(x + s - 9.6, EY - 14.5, 19.2, 12, 4), mix(OLIVE, DARK, 0.3), { lift: 0.8 }) +
        cut(oval(x + s, EY, 11.4), mix(OLIVE, DARK, 0.15), { lift: 0.9 }) +
        (m === "out"
          ? bit(oval(x + s, EY, 8), "#4A3648") + pen(`M${x + s - 4.4} ${EY}Q${x + s} ${EY + 4} ${x + s + 4.4} ${EY}`, 2.3, CREAM)
          : ball(x + s, EY, 8, gx * 3.2, gy * 3, 4.2) + bit(oval(x + s + 1.7 + gx * 3, EY - 1.8 + gy * 3, 1.2), CREAM)),
    ),
};
const grub = (list: [x: number, y: number][], r = 3.4) =>
  list.map(([x, y], i) => cut(oval(x, y, num(r - i * 0.18)), i % 2 ? "#E9D8A8" : "#F3E7C2", { lift: 0.4 })).join("");
export const MOUTHS = {
  grub: say(
    () =>
      bit(OPEN) +
      grub([[62.5, MY + 2.4], [66, MY + 5], [70, MY + 6.4], [74, MY + 5.4]]) +
      cut(oval(77, MY + 2.8, 2.7), "#8A5439", { lift: 0.3 }) +
      pen(`M78.5 ${MY + 1}l2 -1.8M79.3 ${MY + 2.4}l2.6 -.4`, 0.9),
    () =>
      grub(
        [[67, MY + 4.4], [70, MY + 5.6]],
        2.7,
      ) + cut(oval(73, MY + 4.6, 2.2), "#8A5439", { lift: 0.3 }),
  ),
};
export const FACES = {
  mud: () =>
    cut(
      "M31 103Q35 99.5 40 102Q46 101 45.5 105Q47.5 108 43.5 109Q43 113.5 40.5 112.5Q39 109.5 36.5 110.5Q35.5 116 33.6 113.5Q34 109.5 31.5 108.5Q29 105.5 31 103Z",
      MUD,
      { lift: 0.4, edge: 0.18 },
    ) +
    cut("M77 105Q81 101 85 103.5Q90 102.5 89 107Q88 111 83.5 109.5Q80 112.5 77.5 109.5Q74.5 107.5 77 105Z", MUD, { lift: 0.4, edge: 0.18 }) +
    [[48.5, 113.5, 1.4], [74.5, 113, 1.6], [87, 98, 1.3], [32.5, 97, 1.5]].map(([x, y, r]) => bit(oval(x, y, r), MUD)).join(""),
  camo: () =>
    cheeks((s) =>
      [FERN, DARK, LIME]
        .map((c, i) => {
          const y = 101 + i * 4;
          return cut(`M${cheek(s, 13.5)} ${y + 3}Q${cheek(s, 19)} ${y - 0.6} ${cheek(s, 27)} ${y - 1.4}V${y + 1.4}Q${cheek(s, 20)} ${y + 2.6} ${cheek(s, 14.5)} ${y + 6}Z`, c, { lift: 0.25 });
        })
        .join(""),
    ),
  "bug-bites": () =>
    [[37, 104, 3.4], [44, 110, 2.6], [81, 110, 3.2], [34, 112, 2.2]].map(([x, y, r]) => cut(oval(x, y, r), "#E4776E", { lift: 0.3 }) + bit(oval(x, y, num(r * 0.4)), "#B23A3A")).join("") + gnat(84, 101, 32),
};
export const HATS = {
  "bush-hat": {
    draw: () =>
      cut("M-21 0L-19 -21Q0 -28 19 -21L21 0Z", OLIVE, hatty) +
      leaf(12, -5, 24, 25, 5.5, LIME) +
      leaf(15, -5, 58, 22, 5, FERN) +
      cut("M-21.5 -9Q0 -3 21.5 -9L21 -1Q0 4 -21 -1Z", mix(OLIVE, DARK, 0.4), { lift: 0.4 }) +
      cut("M-43 2Q-32 -7 -20 -4Q0 1 20 -4Q32 -7 43 2Q38 11 22 7Q0 10 -22 7Q-38 11 -43 2Z", mix(OLIVE, CREAM, 0.1), hatty),
  },
  "bug-net": {
    whole: true,
    draw: ({ at: [x, y], mood: m }) => {
      const top = y + 3,
        low = m === "out" ? 119 : 121,
        at = (k: number, q: number) => `${num(x + (60 - x) * q + k * (27 + 10 * q))} ${num(top + (low - top) * q)}`;
      const net = `M${at(-1, 0)}Q${at(-1.12, 0.6)} ${at(-1, 1)}Q60 ${low + 6} ${at(1, 1)}Q${at(1.12, 0.6)} ${at(1, 0)}Z`;
      const n = Math.round((low - top) / 7);
      return (
        `<path d="${net}" fill="${CREAM}" fill-opacity=".1" stroke="${CREAM}" stroke-opacity=".9" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<path d="${[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((k) => `M${at(k, 0)}L${at(k, 1)}`).join("")}${Array.from({ length: n - 1 }, (_, i) => `M${at(-1.03, (i + 1) / n)}Q60 ${num(top + ((low - top) * (i + 1)) / n + 5)} ${at(1.03, (i + 1) / n)}`).join("")}" fill="none" stroke="${CREAM}" stroke-opacity=".34" stroke-width=".7"/>` +
        gnat(m === "in" ? 88 : 86, 84, 40) +
        gnat(33, 109, -30) +
        turn(
          `translate(${x} ${y})`,
          () =>
            cut("M-20 0L-17 -19Q0 -27 17 -19L20 0Z", KHAKI, hatty) +
            cut("M-20.5 -8Q0 -2 20.5 -8L20 -1Q0 4 -20 -1Z", mix(KHAKI, DARK, 0.45), { lift: 0.4 }) +
            cut("M-36 1Q-18 -5 0 -4Q18 -5 36 1Q30 8 0 8Q-30 8 -36 1Z", mix(KHAKI, CREAM, 0.12), hatty),
        )
      );
    },
  },
  headlamp: {
    draw: ({ mood: m }) =>
      (m === "out" ? "" : bit(oval(0, 8, 23), "#FFF2B0", 0.38) + bit(oval(0, 8, 15.5), "#FFF2B0", 0.5)) +
      strap("M-29 -1Q0 17 29 -1", 5.6, RED, 0.8) +
      pen("M-29 -1Q0 17 29 -1", 1.2, "#F3C5B8") +
      cut(tile(-10, -0.5, 20, 17, 5), "#54424F", { lift: 0.9 }) +
      cut(oval(0, 8, 6.4), m === "out" ? "#8B7C88" : "#FFF6CC", { lift: 0.4 }),
  },
  "banana-leaf": {
    draw: () =>
      turn(
        "translate(0 -7)",
        () =>
          cut("M-50 9Q-44 -20 -8 -27Q30 -31 53 3Q48 1 45.5 7L38 -4L35 10L25 -5L20 11L9 -5L2 11L-7 -4L-15 12L-22 -2L-31 12L-35 1Q-43 2 -50 9Z", LEAF, hatty) +
          pen("M-46 4Q-20 -16 6 -16Q30 -16 48 1", 1.8, "#B9CF85") +
          pen("M-28 -8L-31 4M-14 -13L-15 2M2 -16L4 1M18 -14L22 0M31 -9L37 2M-20 -11L-14 -20M-4 -15L4 -23M14 -15L22 -22", 0.9, "#9DBB66") +
          drop(-31, 19, 2.6) +
          drop(20, 20, 3) +
          drop(46, 15, 2.2),
      ),
  },
  "tree-frog": {
    draw: () =>
      cut("M-13 0Q-27 -3 -23 -13Q-13 -14 -6 -4Z M13 0Q27 -3 23 -13Q13 -14 6 -4Z", "#5E8F3B", { lift: 0.6 }) +
      cut("M-17 -4Q-18 -21 0 -21Q18 -21 17 -4Q10 3 0 3Q-10 3 -17 -4Z", "#7DB34B", hatty) +
      cut("M-10 -3Q0 -9 10 -3Q6 3 0 3Q-6 3 -10 -3Z", CREAM, { lift: 0.2 }) +
      [-1, 1].map(
          (s) =>
            cut(oval(s * 10.5, -20, 7), "#7DB34B", { lift: 0.7 }) +
            cut(oval(s * 10.8, -20.5, 5), "#DF5B34", { lift: 0.3 }) +
            bit(oval(s * 10.8, -20.5, 1.3, 3.6)) +
            [-5, 0, 5].map((k) => cut(oval(s * 17 + k, 2.5 - Math.abs(k) * 0.24, 2.6), "#EC8F3C", { lift: 0.4 })).join(""),
        ).join("") +
      pen("M-9 -9Q0 -4.5 9 -9", 1.7),
  },
} satisfies Record<string, Hat>;
const bill = (a: number, x: number) =>
  turn(`rotate(${a})`, () =>
    turn(
      `translate(${x} 0)`,
      () =>
        cut(tile(-8, -37, 17, 40, 1.6), "#8DB47C", { lift: 0.8, grain: true }) +
        pen("M-5.5 -34.5H6.5V.5H-5.5Z", 0.9, "#5B8551") +
        cut(oval(0.5, -17, 5, 6), CREAM, { lift: 0.2 }) +
        pen("M2.6 -19.4Q.5 -21.4 -1.4 -19.6Q-2.4 -17.6 .5 -17Q3.2 -16.4 2.3 -14.4Q.5 -12.7 -1.7 -14.6M.5 -22V-12", 1, "#4B7443"),
    ),
  );
export const HANDS = {
  "flare-gun": {
    draw: (_, m) =>
      (m === "out"
        ? pen("M12 -34Q5 -46 14 -58Q21 -68 13 -78", 7, "#F6E7DA", 0.5) +
          pen("M12 -34Q5 -46 14 -58Q21 -68 13 -78", 3.4, "#FBF1DC", 0.75) +
          bit(oval(13, -88, 23), "#F08A4B", 0.26) +
          turn(
            "translate(13 -88)",
            () =>
              cut(
                "M" +
                  Array.from({ length: 24 }, (_, i) => {
                    const a = (Math.PI * i) / 12,
                      r = i % 2 ? 9 : i % 4 ? 15 : 19;
                    return `${num(r * Math.sin(a))} ${num(-r * Math.cos(a))}`;
                  }).join("L") +
                  "Z",
                FLARE,
                { lift: 0.8 },
              ) +
              cut(starD(0, 0, 10, 0.6), GOLD, { lift: 0.4 }) +
              bit(oval(0, 0, 3.4), CREAM),
          )
        : "") +
      turn(
        "rotate(-42)",
        () =>
          cut("M-11 -12H5L2.5 9Q-4 13 -11 9Z", "#54424F", hatty) +
          pen("M-6 1H-1M-6.4 5H-1.4", 1.1, "#8B7484") +
          pen("M5 -9Q14 -9 12.5 -3Q10 1 4 0", 2.2, "#54424F") +
          cut("M-14 -23L-9 -28L-6 -22Z", "#54424F", { lift: 0.4 }) +
          cut("M-13 -23H24V-9H-9Q-13 -10 -13 -14Z", FLARE, hatty) +
          cut(tile(20, -25.5, 11, 19, 2.6), mix(FLARE, DARK, 0.28), { lift: 0.7 }) +
          bit(tile(28.5, -22.5, 2.5, 13, 1.2)) +
          pen("M-6 -18H14", 1.6, "#F7C29F"),
      ),
  },
  torch: {
    draw: () =>
      `<g class="flicker">${flame(6, -31, 1.05)}</g>` +
      strap("M-3 13L5 -24", 5, "#A98148") +
      pen("M-2.8 4L1.6 5M-.6 -7L3.8 -6", 1.2, "#7D5A2E") +
      cut("M.5 -19L9 -17.2L10.8 -28.5Q6 -33 -.4 -30.5Z", "#D9C396", { lift: 0.6 }) +
      pen("M.6 -22.5L9.5 -20.6M.2 -26.5L10 -24.6", 1, "#A58D5C"),
  },
  machete: {
    draw: () =>
      turn(
        "rotate(12)",
        () =>
          cut("M-4.5 -8L-7.5 -42Q-7 -54 4 -55Q10 -54 9 -46L4.5 -8Z", "#C9D3DC", hatty) +
          bit("M4 -55Q10 -54 9 -46L4.5 -8H1.5L5 -46Q5 -52 1.5 -54.6Z", "#A9B7C4") +
          cut("M-5.5 -9H5.5L4.5 11Q0 14 -5 11Z", BARK, { lift: 0.7 }) +
          [-4, 2].map((y) => bit(oval(0, y, 1.2), GOLD)).join(""),
      ),
  },
  toucan: {
    draw: () =>
      cut("M-7 -6Q-13 6 -8 17L-2 15L-1 -4Z", "#33202B", { lift: 0.6 }) +
      cut("M-10 -14Q-10 -33 3 -34Q15 -33 14 -18Q13 -1 1 0Q-10 0 -10 -14Z", "#3E2A38", hatty) +
      cut("M4 -31Q14 -31 13.5 -19Q12 -10 4 -11Q-1 -20 4 -31Z", "#F2D66B", { lift: 0.4 }) +
      cut("M9 -32Q28 -36 34 -20Q33 -15 29.5 -15Q26 -21 10 -20Z", "#EE9A3A", { lift: 0.8 }) +
      bit("M28.5 -28Q34 -23 34 -18Q33 -15 29.5 -15Q28 -18 26 -19Z", "#33202B") +
      pen("M11 -25Q24 -26 31 -19", 1.1, "#A8541E") +
      cut(oval(6, -26, 3.8), "#6FB7D6", { lift: 0.3 }) +
      bit(oval(6.4, -26, 1.9)) +
      cut("M-7 -20Q-1 -14 -4 -4Q-10 -6 -9.5 -14Z", "#54404F", { lift: 0.4 }) +
      pen("M-1 0V4M4 0V4", 1.8, "#6FA3C0"),
  },
  coconut: {
    draw: () =>
      strap("M4 -14L9 -38L15 -40", 2.8, ROSE) +
      turn(
        "translate(-6 -14) rotate(-24)",
        () => pen("M0 0V-22", 1.4, BARK) + cut("M-13 -19Q0 -35 13 -19Q8 -22 4.5 -19Q0 -22 -4.5 -19Q-8 -22 -13 -19Z", GOLD, { lift: 0.6 }),
      ) +
      cut("M-15 -15Q-15 9 1 9Q17 9 17 -15Z", "#7C5236", hatty) +
      pen("M-9 -4L-7 1M-2 0L-1 5M7 1L8 -4M12 -7L12 -3M-11 -9L-10 -7", 1.1, "#A37A55") +
      cut(oval(1, -15, 16.4, 5), CREAM, { lift: 0.5 }) +
      bit(oval(1, -14.6, 12.4, 3.2), "#E6D9BD") +
      strap("M4.2 -15L6 -24", 2.8, ROSE, 0),
  },
  money: { draw: () => bill(-16, -4) + bill(6, 0) + bill(28, 4) },
} satisfies Record<string, Held>;
