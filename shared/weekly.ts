import { type ShowId, showFor } from "./outfit.ts";
import { type PlaceId, placeOf } from "./scenery.ts";
import type { Title } from "./types.ts";

// Weekly questions (server/src/weekly.ts): a few questions about a show that ask themselves before every episode. One of them, which each show words
// its own way ("Who goes home?" unless it's changed), passes an item around: whoever had it right holds it in their other hand until somebody else is right (the owner's choice, 27 December 2026,
// over a collection that piles up over a season). The item is drawn by hand for each show, and until then it's a mystery box.

export const HOME = "Who goes home?", PROPOSE = "Does anyone propose?";
export const MOST_PEOPLE = 40, MOST_OWN = 4;
/** What each drawn item is called, for the middle of a sentence. A show that isn't here yet has the mystery box. */
export const ITEMS = { "love-is-blind": "love letter", "magnolia-motel": "Do Not Disturb sign", outlast: "ferro rod" } as const satisfies Partial<Record<ShowId, string>>;
/** What's held, by the show it's from, or the stand-in for one that hasn't been drawn. The scroll is only from one season (`SCROLL`). */
export type ItemId = keyof typeof ITEMS | "scroll" | "mystery";
/** Whether a show has one of its own yet. */
export const hasItem = (show: ShowId | null): show is keyof typeof ITEMS => !!show && show in ITEMS;
export const itemFor = (show: ShowId | null): ItemId => (hasItem(show) ? show : "mystery");
export const itemName = (item: ItemId) => (item === "mystery" ? "mystery box" : item === "scroll" ? "scroll" : ITEMS[item]);
/**
 * In The Jungle it's a scroll instead of the ferro rod (the owner's choice, 27 December 2026), and it's good for something: whoever has it can vote one
 * of the others off the island (server/src/exile.ts). It's from this episode, so whoever hasn't seen that still sees the ferro rod.
 */
export const SCROLL: { place: PlaceId; season: number; episode: number } = { place: "jungle", season: 1, episode: 5 };
/** It's the season that has the scroll. Whether somebody can know that yet is for the server to say (`itemOf`, server/src/weekly.ts). */
export const hasScroll = (t: Pick<Title, "kind" | "name" | "season">) => placeOf(t) === SCROLL.place && t.season === SCROLL.season;
/** What's passed around for something, as far as whoever was sent it can know. */
export const itemOn = (t: Pick<Title, "kind" | "name" | "item">): ItemId => t.item ?? itemFor(showFor(t));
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
