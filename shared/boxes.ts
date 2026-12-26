// The popcorn boxes. Everyone in a group has a different one, so there can be as many people as there are boxes. `people.box` is an
// index into this, so add to the end and never reorder.

export const BOXES = [
  { name: "Yellow", color: "#F9C22E" },
  { name: "Teal", color: "#1FB5A6" },
  { name: "Pink", color: "#F0559A" },
  { name: "Blue", color: "#5B7DFF" },
  { name: "Orange", color: "#FF8A34" },
  { name: "Green", color: "#86C440" },
  { name: "Purple", color: "#AE7BF2" },
  { name: "Red", color: "#EE4B45" },
] as const;

/** The first one nobody has, to start from. Null when they're all taken. */
export const freeBox = (taken: number[]): number | null => {
  const i = BOXES.findIndex((_, n) => !taken.includes(n));
  return i < 0 ? null : i;
};

/** How someone's box looks: full when they're in, a few unpopped kernels while they haven't said, shut when they can't. */
export type Mood = "in" | "wait" | "out";

/** Each box's own heap, so two people can be told apart by shape as well as color. Pieces are x, y and size in the drawing, back to front. */
export const HEAPS: [x: number, y: number, r: number][][] = [
  [[60, 20, 14], [44, 26, 12], [77, 27, 12], [36, 44, 14], [84, 44, 14], [52, 40, 14], [69, 41, 14], [60, 52, 13]],
  [[60, 16, 15], [38, 24, 14], [82, 24, 14], [26, 42, 14], [94, 42, 14], [48, 38, 16], [73, 38, 16], [60, 52, 14], [36, 54, 11], [85, 54, 11]],
  [[30, 24, 14], [90, 24, 14], [42, 42, 14], [78, 42, 14], [60, 38, 15], [52, 53, 12], [70, 53, 12], [32, 52, 11], [88, 52, 11]],
  [[78, 14, 13], [66, 24, 14], [86, 32, 12], [50, 34, 14], [38, 46, 13], [76, 46, 15], [57, 50, 13], [90, 50, 11]],
  [[60, 2, 12], [50, 18, 13], [70, 18, 13], [58, 34, 14], [44, 48, 13], [76, 48, 13], [60, 52, 13], [32, 55, 10], [88, 55, 10]],
  [[26, 34, 12], [43, 28, 12], [60, 24, 13], [77, 28, 12], [94, 34, 12], [36, 48, 13], [84, 48, 13], [60, 46, 15], [24, 53, 10], [96, 53, 10]],
  [[24, 20, 12], [36, 32, 13], [48, 44, 14], [66, 40, 14], [82, 46, 14], [36, 52, 13], [60, 52, 13], [92, 54, 10]],
  [[40, 22, 14], [80, 22, 14], [60, 32, 14], [30, 42, 13], [90, 42, 13], [46, 46, 14], [74, 46, 14], [60, 53, 12]],
];
/** The kernels in a box that hasn't said: x, y and how far each is turned. */
export const KERNELS: [x: number, y: number, turn: number][] = [[42, 55, -24], [76, 54, 18], [59, 50, -4]];
