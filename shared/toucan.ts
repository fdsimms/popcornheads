// How a toucan eats a piece of popcorn on Now (toss.ts moves it, and web/src/toucan.tsx draws it). It does it as real ones do, because their bill is
// too long to swallow from the tip of: it picks the piece up with the end of its bill, throws its head back, tosses it up, and catches it in its throat.
// Then a lump goes down its neck. Popcorn is as big as the bird is, which is what makes it funny.

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const ramp = (s: number, a: number, b: number) => { const t = clamp((s - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hold = (s: number, a: number, b: number, c: number, d: number) => ramp(s, a, b) * (1 - ramp(s, c, d));

/** When it lets go of the piece, and when it's caught, in seconds since it was picked up. */
export const TOSSES = 0.5, CATCHES = 1.1;
/** How long it stays where it is after that, and how long the lump takes to go down. */
export const SWALLOWS = 0.84, GOES_DOWN = 0.6;
/** How high it goes, in the units of the drawing, and how big it is while it's in the bill and once it's in the throat. */
export const ARCS = 46, IN_BILL = 0.72, IN_THROAT = 0.34;

/** How a toucan holds itself. `nod` is how far its head is turned, in degrees, and `lean` how far all of it is, in radians: less than 0 is back. `open` is how far its bill is open, from 0 to 1. */
export interface Pose { nod: number; lean: number; open: number }
const BACK = -72, LEANS = -0.42, GRIPS = 0.42;
/** With a piece in its bill, or in the air over it, `s` seconds after it was picked up. */
export function eating(s: number): Pose {
  // Its head goes down first, so there's something to throw with.
  const dips = hold(s, 0.2, 0.36, TOSSES - 0.1, TOSSES), back = ramp(s, TOSSES - 0.09, TOSSES + 0.03);
  return { nod: 24 * dips + BACK * back, lean: 0.16 * dips + LEANS * back, open: s < TOSSES - 0.02 ? GRIPS : 1 };
}
/** From when it's caught. The head stays back until the lump is on its way, and then it smacks its bill, twice. */
export function swallowing(s: number): Pose {
  const back = 1 - ramp(s, 0.16, 0.42);
  return { nod: BACK * back + 9 * hold(s, 0.34, 0.44, 0.46, 0.6), lean: LEANS * back, open: 0.5 * hold(s, 0.42, 0.47, 0.51, 0.55) + 0.4 * hold(s, 0.62, 0.67, 0.71, 0.75) };
}
/** The lump, `s` seconds after it was caught: how far down it is, from 0 to 1, how big, and how much rounder that leaves the bird. */
export function lumpOf(s: number): { down: number; size: number; full: number } {
  return { down: ramp(s, 0.04, GOES_DOWN * 0.85), size: hold(s, 0, 0.09, GOES_DOWN * 0.72, GOES_DOWN), full: hold(s, GOES_DOWN * 0.6, GOES_DOWN * 0.9, GOES_DOWN, GOES_DOWN + 0.5) };
}
/** Its eyes are shut while it goes down. */
export const enjoys = (s: number) => s < SWALLOWS + 0.05;

/** What the head turns around, and where in its bill a piece is held and where it's swallowed, in the units of the drawing (`FLYING`, web/src/outlast.ts). */
export const NECK = [7, -2] as const, TIP = [52, -2] as const, THROAT = [20, -8] as const;
/** Where one of those is from the middle of the bird, with its head turned by `nod`, all of it turned by `turn`, and facing right (1) or left. */
export function onBill([x, y]: readonly [number, number], { nod, turn, face }: { nod: number; turn: number; face: 1 | -1 }): [number, number] {
  const spin = (u: number, v: number, a: number) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)] as const;
  const [u, v] = spin(x - NECK[0], y - NECK[1], (nod * Math.PI) / 180);
  return [...spin((u + NECK[0]) * face, v + NECK[1], turn)];
}
