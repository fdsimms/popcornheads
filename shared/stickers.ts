import { sharp } from "./pictures.ts";
import { HAIRY, choicesOf, nameOf } from "./outfit.ts";
import type { Title } from "./types.ts";

// Stickers a group puts on a show's picture: a mustache on somebody, a hat, a crab. The picture itself is never changed. Only which sticker, where, how big
// and how far turned is saved, and it's drawn over the picture wherever the group sees it. They're all the app's own drawings (web/src/stickers.ts), and
// nobody can add one of their own, because the people in the picture are real.

interface Color { id: string; name: string }
export interface Sticker {
  id: string;
  kind: KindId;
  name: string;
  /** How wide it is to begin with, as a part of the picture's width. */
  wide: number;
  /** The colors it comes in, the first one first. Most only come as they are. */
  colors: readonly Color[];
}
export const KINDS = [
  { id: "mustaches", name: "Mustaches" }, { id: "glasses", name: "Glasses" }, { id: "hats", name: "Hats" }, { id: "mouths", name: "Mouths" }, { id: "more", name: "More" },
] as const;
export type KindId = (typeof KINDS)[number]["id"];

type From = "face" | "glasses" | "hat" | "mouth" | "eyes";
/** What an outfit calls "Party", under Hat. A sticker's name is by itself. */
const ALONE: Record<string, string> = {
  round: "Round glasses", square: "Square glasses", "cat-eye": "Cat-eye glasses", "3d": "3D glasses", hearts: "Heart glasses", stars: "Star glasses",
  party: "Party hat", wizard: "Wizard hat", cowboy: "Cowboy hat", propeller: "Propeller hat",
};
/** Something popcornheads wear. `colors` is the part of an outfit that says what color it is. */
const worn = (kind: KindId, from: From, wide: number, ids: readonly string[], colors?: "tint" | "hairColor"): Sticker[] =>
  ids.map((id) => ({ id, kind, name: ALONE[id] ?? nameOf(from, id), wide, colors: colors === "tint" || (colors && HAIRY.has(id as never)) ? choicesOf(colors) : [] }));
const only = (id: string, name: string, wide: number): Sticker => ({ id, kind: "more", name, wide, colors: [] });
/** In the order they're listed in. One that has shipped is never renamed or taken away, because its id is what's saved. */
export const STICKERS: readonly Sticker[] = [
  ...worn("mustaches", "face", 0.074, ["mustache"], "hairColor"), ...worn("mustaches", "face", 0.081, ["curled-mustache"], "hairColor"), ...worn("mustaches", "face", 0.094, ["full-beard"], "hairColor"),
  ...worn("mustaches", "face", 0.056, ["goatee"]), ...worn("mustaches", "face", 0.1, ["beard"]),
  ...worn("glasses", "glasses", 0.094, ["round", "square", "cat-eye", "shades", "3d", "hearts", "stars"]), ...worn("glasses", "glasses", 0.044, ["monocle"]), ...worn("glasses", "glasses", 0.094, ["eye-patch", "visor"]),
  ...worn("hats", "hat", 0.075, ["party"], "tint"), ...worn("hats", "hat", 0.125, ["top-hat"], "tint"), ...worn("hats", "hat", 0.106, ["beanie"], "tint"), ...worn("hats", "hat", 0.131, ["wizard"], "tint"),
  ...worn("hats", "hat", 0.112, ["cat-ears"], "tint"), ...worn("hats", "hat", 0.081, ["bow"], "tint"), ...worn("hats", "hat", 0.156, ["cowboy"]), ...worn("hats", "hat", 0.106, ["crown", "horns"]),
  ...worn("hats", "hat", 0.1, ["propeller"]), ...worn("hats", "hat", 0.094, ["halo"]),
  ...worn("mouths", "mouth", 0.044, ["buck-teeth", "tongue"]), ...worn("mouths", "mouth", 0.05, ["toothy", "fangs"]), ...worn("mouths", "mouth", 0.056, ["gum"]),
  only("eyes", "Eyes", 0.081), ...worn("more", "face", 0.05, ["bandage"]), only("star", "Star", 0.062), only("heart", "Heart", 0.062), only("popcorn", "Popcorn", 0.069), only("crab", "Crab", 0.081),
];
export const stickerFor = (id: unknown): Sticker | undefined => STICKERS.find((s) => s.id === id);

/** One that's on a picture. */
export interface Stuck {
  id: string;
  sticker: string;
  /** "" for one that only comes as it is. */
  color: string;
  /** Where its middle is, as a part of the picture's width and of its height, so it stays on a face at any size and however the picture is cut off. */
  x: number;
  y: number;
  /** How wide it is, as a part of the picture's width. */
  wide: number;
  /** How far it's turned, in degrees. */
  turn: number;
  /** The other way around. */
  flip: boolean;
}
/** The same, as it's sent. `by` is whoever put it there, or null when they aren't in the group anymore. */
export type StuckBy = Stuck & { by: string | null };
/** How many one picture has room for. */
export const MOST = 20;
export const FULL = `It's full at ${MOST}. Remove one to add another.`;
export const SMALLEST = 0.022, BIGGEST = 0.56;

const within = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));
const round = (v: number, to: number) => Math.round(v * to) / to;
/** The same way, as a turn from -180 to 180. */
export const turned = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
/** On the picture, and no smaller or bigger than it can be. */
export const settled = <T extends Stuck>(s: T): T =>
  ({ ...s, x: round(within(s.x, 0, 1), 1e4), y: round(within(s.y, 0, 1), 1e4), wide: round(within(s.wide, SMALLEST, BIGGEST), 1e4), turn: round(turned(s.turn), 10) });

const isId = (id: unknown): id is string => typeof id === "string" && /^[\w-]{8,40}$/.test(id);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** One that was sent, or null when it isn't one. */
export function readStuck(value: unknown): Stuck | null {
  if (!value || typeof value !== "object") return null;
  const { id, sticker, color, x, y, wide, turn, flip } = value as Record<string, unknown>, kind = stickerFor(sticker);
  if (!isId(id) || !kind || !isNumber(x) || !isNumber(y) || !isNumber(wide) || !isNumber(turn) || typeof flip !== "boolean") return null;
  return settled({ id, sticker: kind.id, color: (kind.colors.find((c) => c.id === color) ?? kind.colors[0])?.id ?? "", x, y, wide, turn, flip });
}

/**
 * The picture that can have stickers on it, or null when there's none. Only a show's, which is from TVmaze: whether TMDB's (movies) and IGDB's (games) terms
 * allow it isn't clear. It's the wide one, or for a show TVmaze has none for, the tall one that's cut to fit instead (`Poster`; the owner's choice,
 * 30 December 2026, over no stickers there). Every season of a show has the same picture, so they have the same stickers.
 */
export const pictureOf = (t: Pick<Title, "kind" | "wide" | "art"> | null | undefined): string | null =>
  t?.kind !== "show" ? null : (t.wide ?? (t.art?.startsWith("https://static.tvmaze.com/") ? sharp(t.art) : null));

/**
 * The sticker under a finger, or null. `at` is where that is and `least` is half of how big something has to be to hit it, both in parts of the picture's
 * width, and `shape` is how many times wider than tall the picture is. `tall` is how tall each is for its width. With several there it's the nearest one, and
 * the one that's picked (`held`) before the others.
 */
export function hitBy<T extends Stuck>(list: readonly T[], at: { x: number; y: number }, { least, shape, tall, held }: { least: number; shape: number; tall: (s: T) => number; held: string | null }): T | null {
  let best: T | null = null, near = Infinity;
  for (const s of list) {
    const a = (-s.turn * Math.PI) / 180, dx = at.x - s.x, dy = at.y - s.y / shape;
    const x = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)), y = Math.abs(dx * Math.sin(a) + dy * Math.cos(a));
    const far = Math.hypot(dx, dy) - (s.id === held ? least : 0);
    // Later ones are on top.
    if (x <= Math.max(least, s.wide / 2) && y <= Math.max(least, (s.wide * tall(s)) / 2) && far <= near) (best = s), (near = far);
  }
  return best;
}
