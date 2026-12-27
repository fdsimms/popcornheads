import type { ShowId } from "./outfit.ts";

// Weekly questions (server/src/weekly.ts): a few questions about a show that ask themselves before every episode. One of them, which each show words
// its own way ("Who goes home?" unless it's changed), passes an item around: whoever had it right holds it in their other hand until somebody else is right (the owner's choice, 27 December 2026,
// over a collection that piles up over a season). The item is drawn by hand for each show, and until then it's a mystery box.

export const HOME = "Who goes home?", PROPOSE = "Does anyone propose?";
export const MOST_PEOPLE = 40, MOST_OWN = 4;
/** What's held, by the show it's from, or the stand-in for one that hasn't been drawn. */
export type ItemId = ShowId | "mystery";
/** What each drawn item is called, for the middle of a sentence. A show that isn't here yet has the mystery box. */
export const ITEMS: Partial<Record<ShowId, string>> = { "love-is-blind": "love letter", "magnolia-motel": "Do Not Disturb sign", outlast: "ferro rod" };
export const itemFor = (show: ShowId | null): ItemId => (show && ITEMS[show] ? show : "mystery");
export const itemName = (item: ItemId) => (item === "mystery" ? "mystery box" : ITEMS[item]!);
/** How far into a show with no item drawn the reminder for it comes around again, because by then there's something to go by. */
export const ITEM_BY = 3;

export interface WeeklySetup {
  people: string[];
  home: boolean;
  /** What the one that passes the item asks, on this show. */
  ask: string;
  /** Whoever it turns out to be is off the show, so they aren't offered again. */
  leaves: boolean;
  propose: boolean;
  /** Questions of their own, asked every week too. */
  own: { words: string; yesno: boolean }[];
}
/** What a weekly question has that others don't. `gone` is which answers are off the show, as far as this person has looked. */
export interface Weekly {
  yesno: boolean;
  /** It's the one that passes the item on. */
  pass: boolean;
  gone: number[];
  /** Who had the item before this one's answer, once this person has looked at it. */
  from: string[];
}
/** What there is to draw for a show before or while it's on. */
export type Missing = "set" | "prize" | "item";
export const MISSING: Record<Missing, string> = { set: "Things to wear, with its title and scene", prize: "Its prize", item: "The item that gets passed around" };
/** What to ask for, to paste to whoever draws them. */
export const askFor = (name: string, missing: Missing[]) => `Draw these for ${name} in Popcornheads:\n${missing.map((m) => `- ${MISSING[m]}`).join("\n")}`;
