import { listText } from "./rules.ts";

// Suggesting things to wear or to put in the scenery, for the one who draws them. Everyone in the group sees what's been suggested and can say they want it too (the owner's
// choice, 27 December 2026, over only the one who draws seeing it). They're only ever for the show that's on, for its set, and never for everyday
// things (the owner's choice, 27 December 2026). The credits after an episode ask for them by that episode.

/** Where it goes, in the order they're listed. */
export const PLACES = [["hat", "Hat"], ["hand", "Hand"], ["face", "Face"], ["corn", "Popcorn"], ["box", "Body or clothes"], ["scenery", "Scenery"]] as const;
export type WornAt = (typeof PLACES)[number][0];
export const isPlace = (x: unknown): x is WornAt => PLACES.some(([id]) => id === x);
export const placeName = (at: WornAt) => PLACES.find(([id]) => id === at)![1];

export const MOST_WANTED_WORDS = 200;
/** How many one person can have waiting. */
export const MOST_WANTED = 10;

/** All of them as text, to paste somewhere else. It has nobody's name in it, because it isn't for the group. `from` is the show each is for. */
export const wantedText = (all: { words: string; at: WornAt; too: string[]; from: string }[]) =>
  [
    "Things people would like to see added:",
    ...all.map((x) => [`- ${x.words}`, `  Where: ${placeName(x.at)}`, `  From: ${x.from}`, `  Wanted by: ${x.too.length + 1}`].join("\n")),
  ].join("\n\n");

/** "Ben and Dee want this too", or "You want this too". `names` has "You" for whoever is reading, who goes first. */
export function wantText(names: string[]): string {
  const you = names.includes("You"), sorted = [...(you ? ["You"] : []), ...names.filter((n) => n !== "You")];
  return `${listText(sorted)} ${sorted.length > 1 || you ? "want" : "wants"} this too`;
}
