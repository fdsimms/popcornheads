import { CREAM, DARK, GOLD, HAIR, type Held, LINE, ROSE, type ShowTitle, THIN, bit, inkOf, mix, oval, pen, ring, solid, tile, turn } from "./draw.ts";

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
