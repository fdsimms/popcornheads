import { CREAM, DARK, GOLD, HAIR, LINE, ROSE, THIN, bit, mix, oval, pen, ring, solid, starD, tile, turn } from "./draw.ts";
import { CROSS, SEALED } from "./exileArt.ts";
import type { ItemId } from "../../shared/weekly.ts";

export { USED } from "./exileArt.ts";

// The item that gets passed around, one drawn by hand for each show (shared/weekly.ts), held in the other hand, at 0, 0 as what's in the first one is.

const heart = "M0 8C-12 0 -11 -11 -5 -11C-2 -11 0 -8 0 -6C0 -8 2 -11 5 -11C11 -11 12 0 0 8Z";

export const PASSED: Record<ItemId, string> = {
  "love-is-blind": turn(
    "rotate(-10)",
    solid(tile(-17, -34, 34, 25, 3), CREAM) + pen("M-15 -32L0 -20L15 -32", 1.8, mix(CREAM, DARK, 0.35)) + turn("translate(0 -20) scale(.62)", solid(heart, ROSE, LINE)) + pen("M0 -9V4", 3, mix(CREAM, DARK, 0.35)),
  ),
  "magnolia-motel": turn(
    "rotate(-8)",
    ring("M-15 -39Q-15 -45 -9 -45H9Q15 -45 15 -39V3Q15 9 9 9H-9Q-15 9 -15 3Z" + oval(0, -34, 6.5), "#C9364F", LINE) + pen("M-9 -20H2L-9 -7H2", 3.4, CREAM) + pen("M4 -24H10L4 -17H10", 2.4, CREAM),
  ),
  outlast: turn(
    "rotate(-14)",
    pen("M-4 7Q-17 12 -15 -2Q-14 -9 -6 -9", 3, "#E8641E") +
      solid(tile(-4.6, -39, 9.2, 31, 4), "#6B6E7A") + pen("M-1.4 -35V-13", 2, "#A9ADBA") +
      solid(tile(-6.6, -12, 13.2, 22, 5), "#E8641E") + bit(tile(-6.6, -7, 13.2, 3, 1), "#8A3B12") + bit(tile(-6.6, -1, 13.2, 3, 1), "#8A3B12") +
      // The steel, which scrapes down the rod when it's tapped (passing.ts).
      `<g class="striker">${turn("translate(8 -30) rotate(28)", solid(tile(-4, -9, 8.5, 18, 2), "#C9CDD8", THIN))}</g>`,
  ),
  scroll: SEALED,
  mystery: turn(
    "rotate(-8)",
    solid(tile(-15, -32, 30, 30, 3), "#8E6BD1") + solid(tile(-17, -37, 34, 8, 2), "#8E6BD1") + pen("M-5 -21Q-5 -26 0 -26Q5.5 -26 5.5 -21.4Q5.5 -18 0 -16V-13", 3, CREAM) + bit(oval(0, -7.6, 2), CREAM) + solid(starD(12, -40, 5), GOLD, HAIR),
  ),
};

/** What comes off each when it's tapped, drawn around 0, 0. */
export const OFF: Record<ItemId, string> = {
  "love-is-blind": turn("translate(0 2) scale(.8)", solid(heart, ROSE, LINE)),
  "magnolia-motel": pen("M-6 -6H6L-6 6H6", 5, "#C9364F") + pen("M-6 -6H6L-6 6H6", 2.4, CREAM),
  outlast: solid(starD(0, 0, 8), GOLD, HAIR),
  scroll: CROSS,
  mystery: pen("M-5 -4Q-5 -10 0 -10Q6 -10 6 -5Q6 -2 0 0V3", 6, "#8E6BD1") + pen("M-5 -4Q-5 -10 0 -10Q6 -10 6 -5Q6 -2 0 0V3", 2.8, CREAM) + solid(oval(0, 9, 2.6), CREAM, HAIR),
};
