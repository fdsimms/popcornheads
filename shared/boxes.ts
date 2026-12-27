// The popcorn boxes. Everyone in a group has a different color, so there can be as many people as there are colors, and what they've
// dressed their box in is shared/outfit.ts. `people.box` is an index into this, so add to the end and never reorder.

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

/**
 * A guest's box, which is white, because each color means one person in the group (the owner's choice, 27 December 2026, over a color nobody
 * has). It isn't one of BOXES, so nobody in the group can pick it.
 */
export const GUEST_BOX = -1;
export const boxColor = (box: number): string => (box === GUEST_BOX ? "#FFFFFF" : (BOXES[box] ?? BOXES[0]).color);

/** The colors nobody has. */
export const freeBoxes = (taken: number[]): number[] => BOXES.map((_, i) => i).filter((i) => !taken.includes(i));

/** How someone's box looks: full when they're in, a few unpopped kernels while they haven't said, shut when they can't. */
export type Mood = "in" | "wait" | "out";

/** The kernels in a box that hasn't said: x, y and how far each is turned. */
export const KERNELS: [x: number, y: number, turn: number][] = [[37, 54, -20], [83, 54, 22], [60, 51, 4]];
