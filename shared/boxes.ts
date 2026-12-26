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
