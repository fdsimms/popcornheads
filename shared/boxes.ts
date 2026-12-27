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

/** How someone's box looks: full of popcorn when they're in, full of unpopped kernels while they haven't said, shut when they can't. */
export type Mood = "in" | "wait" | "out";

/** The kernels in a box that hasn't said, back to front: x, y and how far each is turned. They come up to a low mound, well under where popcorn does. */
export const KERNELS: [x: number, y: number, turn: number][] = [
  [59, 43, 12], [48, 46, -70], [71, 45, 105], [38, 49, -28], [83, 50, 40], [28, 56, -100], [92, 56, 75],
  [54, 51, 150], [65, 51, -35], [44, 54, 20], [76, 53, -120], [35, 58, 65], [54, 59, -65], [65, 58, 80], [84, 58, -15],
];
