import { type Outfit, PARTS } from "./outfit.ts";
import type { Flavor } from "./pile.ts";
import type { Touched } from "./scenery.ts";

// Popcorn that somebody threw, or something they're holding that was tapped, as everyone else who has Now or Start together open is told about it. Whoever threw it is the only one who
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
  /** A blade has cut it, so it's only half a piece. */
  half: boolean;
  flavor: Flavor;
  /** Which piece it was on the phone it was thrown on, so one that bounces off someone and hits another is one piece everywhere. */
  piece: number;
  /** Null when it was thrown with a tap, which never misses. */
  hit: Hit | null;
  /** Their blade or their umbrella kept it off them, so it got as far as that and didn't hit them. */
  blocked: boolean;
  /** Their frog caught it and ate it, so it was `blocked` too. */
  caught: boolean;
}
/** One thrown with a tap, out of the thrower's own box. */
export const tapped = (by: { id: string; flavor: Flavor }, to: string | null, popped: boolean, piece: number): Thrown => ({ to, from: by.id, popped, half: false, flavor: by.flavor, piece, hit: null, blocked: false, caught: false });

/** Something someone was holding that was tapped on Now, by them or by anybody else, so it does the same on every phone (tricks.ts). */
export interface Used {
  /** Whose it is, and which of their boxes was tapped. */
  of: string;
  row: string;
  /** What it was. A phone that thinks they're holding something else hasn't heard yet. */
  hand: Outfit["hand"];
  /** False when all it did was start everything again after a remote. */
  on: boolean;
  /** It was what's in their other hand, the item that gets passed around. */
  left?: true;
  /** Whose head the seagull comes to, for a bow. A phone that can't show it there picks somebody else. */
  to?: string;
}

/** Which of somebody's boxes shook off what had landed on it: the front row or the ticket. A screen without that one uses the other. */
export interface Shook { row: string }

/** What a phone is sent. */
export interface Volley {
  by: string;
  thrown: Thrown[];
  /** What somebody was holding has been tapped, and nothing was thrown. */
  used?: Used;
  /** Nothing was thrown: `by` tapped their own box twice, and it shook off what had landed on it. It says which of their boxes. */
  shook?: Shook;
  /** Nothing was thrown: something around the boxes was tapped, or a crab was pulled off its tree (scenery.ts). */
  touched?: Touched;
  /** Nothing was thrown: `by` has something else on, or has moved something around the boxes, so ask for everything again. */
  dressed?: true;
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
  // An app that was opened before anything could be cut, blocked or caught doesn't say.
  const { to, from, popped, half = false, flavor, piece, blocked = false, caught = false } = t as unknown as Thrown;
  if (typeof half !== "boolean" || typeof blocked !== "boolean" || typeof caught !== "boolean" || (blocked && !t.hit) || (caught && !blocked)) return null;
  if (t.hit === null) return { to, from, popped, half, flavor, piece, hit: null, blocked, caught };
  const h = obj(t.hit);
  if (!h || to === null || typeof h.row !== "string" || h.row.length > 20) return null;
  const [x, y, vx, vy] = [within(h.x, HOW_FAR), within(h.y, HOW_FAR), within(h.vx, HOW_FAST), within(h.vy, HOW_FAST)];
  if (x === null || y === null || vx === null || vy === null) return null;
  return { to, from, popped, half, flavor, piece, hit: { row: h.row, x, y, vx, vy }, blocked, caught };
}
/** What a phone says was tapped, or null when it makes no sense. What they're holding is for the server to say. */
export function readUsed(value: unknown): Omit<Used, "hand"> | null {
  const u = obj(value);
  if (!u || typeof u.of !== "string" || typeof u.row !== "string" || u.row.length > 20 || typeof u.on !== "boolean") return null;
  return { of: u.of, row: u.row, on: u.on, ...(u.left === true && { left: true as const }), ...(typeof u.to === "string" && { to: u.to }) };
}
/** Which of their own boxes a phone says shook itself, or null when it makes no sense. */
export function readShook(value: unknown): Shook | null {
  const row = obj(value)?.row;
  return typeof row === "string" && row.length <= 20 ? { row } : null;
}
