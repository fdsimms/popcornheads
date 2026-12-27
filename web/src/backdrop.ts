import { num } from "./draw.ts";

// What the drawings behind the scenery (camp.ts, room.ts) have in common.

/** It goes on far past the picture (WIDE, shared/scenery.ts) on each side, for a window that's much wider than it's tall, and the things are in the middle of it. */
export const FROM = -760, TO = 1530;
/** Something that comes back every `apart`, all the way across. */
export const across = (apart: number, draw: (x: number, i: number) => string) => Array.from({ length: Math.ceil((TO - FROM) / apart) }, (_, i) => draw(FROM + i * apart, i)).join("");
/** What's on the ground, for as far back as it goes: the same again every so far down, moved over by `dx` so that nobody notices. */
export const again = (up: number, draw: (dx: number, y: number) => string) => Array.from({ length: Math.floor(up / 130) + 1 }, (_, i) => draw(-i * 97, i * 130 - up)).join("");
/** A palm leaf's outline, `l` long, from its stem to the right. */
export const frondD = (l: number) => {
  const at = (x: number, y: number) => `${num(x * l)} ${num(y * l)}`;
  return `M0 0Q${at(0.5, -0.44)} ${at(1, -0.02)}L${at(0.86, -0.02)}L${at(0.84, 0.12)}L${at(0.7, -0.05)}L${at(0.66, 0.12)}L${at(0.52, -0.09)}L${at(0.46, 0.1)}L${at(0.34, -0.09)}L${at(0.27, 0.07)}Z`;
};
