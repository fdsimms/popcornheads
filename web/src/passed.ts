import { CREAM, DARK, GOLD, HAIR, LINE, ROSE, THIN, bit, mix, oval, pen, ring, solid, starD, tile, turn } from "./draw.ts";
import type { ItemId } from "../../shared/weekly.ts";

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
  outlast: solid(oval(0, -38, 4.6), GOLD, THIN) + solid(oval(0, -18, 18), GOLD) + solid(oval(0, -18, 12.5), CREAM, THIN) + solid("M0 -29L4.4 -18H-4.4Z", ROSE, HAIR) + solid("M0 -7L-4.4 -18H4.4Z", "#5B7DFF", HAIR) + solid(oval(0, -18, 2.2), GOLD, HAIR),
  mystery: turn(
    "rotate(-8)",
    solid(tile(-15, -32, 30, 30, 3), "#8E6BD1") + solid(tile(-17, -37, 34, 8, 2), "#8E6BD1") + pen("M-5 -21Q-5 -26 0 -26Q5.5 -26 5.5 -21.4Q5.5 -18 0 -16V-13", 3, CREAM) + bit(oval(0, -7.6, 2), CREAM) + solid(starD(12, -40, 5), GOLD, HAIR),
  ),
};
