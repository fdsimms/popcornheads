import { PARTS } from "./outfit.ts";
import type { Flavor } from "./pile.ts";

// Popcorn that somebody threw, as everyone else who has Now or Start together open is told about it. Whoever threw it is the only one who
// says whether it hit: every other phone plays the same throw again from box to box, because no two screens are the same size.

/** How it was going when it hit someone, so it does the same to their box everywhere. */
export interface Hit {
  /** Which of their boxes it was: the front row or the ticket. A screen without that one uses the other. */
  row: string;
  /** Where it was, in the units of the drawing of their box. */
  x: number;
  y: number;
  /** How fast it was going, in pixels a second. */
  vx: number;
  vy: number;
}
export interface Thrown {
  /** Who it hit, or null when it was only thrown up in the air. */
  to: string | null;
  /** Whose box it came out of. Null for one that was lying about. */
  from: string | null;
  popped: boolean;
  flavor: Flavor;
  /** Which piece it was on the phone it was thrown on, so one that bounces off someone and hits another is one piece everywhere. */
  piece: number;
  /** Null when it was thrown with a tap, which never misses. */
  hit: Hit | null;
  /** Their sword or their umbrella kept it off them, so it got as far as that and didn't hit them. */
  blocked: boolean;
}
/** One thrown with a tap, out of the thrower's own box. */
export const tapped = (by: { id: string; flavor: Flavor }, to: string | null, popped: boolean, piece: number): Thrown => ({ to, from: by.id, popped, flavor: by.flavor, piece, hit: null, blocked: false });

/** What a phone is sent. */
export interface Volley {
  by: string;
  thrown: Thrown[];
  /** They've just swung their sword or opened their umbrella, and nothing was thrown. */
  up?: boolean;
  /** What the ones that hit this phone's own person are saved as (`State.hits`) until they've landed. Null when none did. */
  saved: string | null;
}

/** The most pieces sent at once. */
export const MOST_THROWN = 12;

const HOW_FAR = 400, HOW_FAST = 6000;
const isFlavor = (x: unknown): x is Flavor => PARTS.flavor.some((f) => f.id === x);
const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const within = (x: unknown, most: number): number | null => (typeof x === "number" && Number.isFinite(x) ? Math.round(Math.max(-most, Math.min(most, x))) : null);

/** One piece out of what a phone sent, or null when it makes no sense. Whether the people in it are there is for the server to say. */
export function readThrown(value: unknown): Thrown | null {
  const t = obj(value);
  if (!t || typeof t.popped !== "boolean" || !isFlavor(t.flavor) || !Number.isSafeInteger(t.piece)) return null;
  if ([t.to, t.from].some((x) => x !== null && typeof x !== "string")) return null;
  // An app that was opened before anything could be blocked doesn't say.
  const { to, from, popped, flavor, piece, blocked = false } = t as unknown as Thrown;
  if (typeof blocked !== "boolean" || (blocked && !t.hit)) return null;
  if (t.hit === null) return { to, from, popped, flavor, piece, hit: null, blocked };
  const h = obj(t.hit);
  if (!h || to === null || typeof h.row !== "string" || h.row.length > 20) return null;
  const [x, y, vx, vy] = [within(h.x, HOW_FAR), within(h.y, HOW_FAR), within(h.vx, HOW_FAST), within(h.vy, HOW_FAST)];
  if (x === null || y === null || vx === null || vy === null) return null;
  return { to, from, popped, flavor, piece, hit: { row: h.row, x, y, vx, vy }, blocked };
}
