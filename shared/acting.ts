import type { Outfit } from "./outfit.ts";
import { hasLink } from "./links.ts";
import { AFTER, BEFORE, type Line, MOST_WORDS } from "./talk.ts";
import { TAKES, blocks, trickOf } from "./tricks.ts";

// What happens in the window where everyone talks during a show: how something is said, which popcorn sticks to it, and when everyone goes off at
// once. All of it is worked out from what was said, thrown and used, and from the minute of the episode that was at. So nothing about it is saved,
// it's the same on every phone and after opening the page again, and nobody hears of any of it before they've got that far.

// ===== How it's said =====

/** What somebody says decides how it's drawn and what their box does, so there's nothing to pick. Most things anyone says are only said. */
export type Act = "shout" | "laugh" | "love" | "drawn";
const LAUGHS = /\b(?:[bm]?[wu]?a*(?:ha){2,}h?|(?:he){2,}|lo+l+|lmf?ao+|rofl)\b|[😂🤣]/iu;
const LOVES = /\baw{2,}\b|[❤💛🧡💚💙💜😍🥰💕]/u;
const AWW = /\baw{2,}\b/iu;
/** The same letter three times or more: "nooooo". */
const DRAWN = /(\p{L})\1{2,}/iu;
/** One of the letters that go on and on. `size` is in the size of the words around it, and `nth` is how far along its run it is. */
export interface Grown {
  c: string;
  size: number;
  nth: number;
}
/** How much bigger the last letter of a run is than the words: more for each letter, up to so much. */
const BIGGER = 0.35, EACH_LETTER = 0.1, MOST_BIGGER = 1.1;
/**
 * A word, cut up where a letter goes on and on. Each of those is bigger than the one before, and more of them end bigger, in every run there is
 * (the owner's choice, 29 December 2026, over pulling them wide, a wave, and the first run swelling in the middle).
 */
export function louder(word: string): (string | Grown[])[] {
  const parts: (string | Grown[])[] = [];
  let done = 0;
  for (const run of word.matchAll(new RegExp(DRAWN, "giu"))) {
    const letters = [...run[0]], most = Math.min(BIGGER + letters.length * EACH_LETTER, MOST_BIGGER);
    if (run.index > done) parts.push(word.slice(done, run.index));
    parts.push(letters.map((c, nth) => ({ c, nth, size: 1 + (most * nth) / (letters.length - 1) })));
    done = run.index + run[0].length;
  }
  if (done < word.length) parts.push(word.slice(done));
  return parts;
}

/** Something this long is read, not seen at a glance, so it isn't drawn in the big letters, each of them bouncing. Everyone still hears a laugh in it. */
const GLANCE = 48;
export const drawnAs = (words: string, act = actOf(words)): Act | null => (act === "laugh" && [...words].length > GLANCE ? null : act);

export function actOf(words: string): Act | null {
  // A link is only a link: an address can have "!!" or a run of one letter in it, and drawing it letter by letter would break it. And after the
  // end somebody can write a whole paragraph, which one "!!" doesn't make a shout.
  if (hasLink(words) || words.length > MOST_WORDS) return null;
  const letters = words.replace(/[^\p{L}]/gu, "");
  if (LAUGHS.test(words)) return "laugh";
  if (LOVES.test(words) || AWW.test(words)) return "love";
  // More than an "OK" or an "HBO". Some languages have no capitals, so all of it being the same as in capitals isn't enough.
  if ((letters.length > 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) || /!!|\?!|!\?/.test(words)) return "shout";
  return DRAWN.test(words) ? "drawn" : null;
}
// One emoji: a flag, a key in a box, or a picture with its skin tone and anything it's joined to. Some are plain letters unless something after them
// says otherwise, like the heart suit and the sign for a trademark, so those need it.
const PICTURE = String.raw`(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}(?=[\uFE0F\u{1F3FB}-\u{1F3FF}\u200D]))(?:\uFE0F|\p{Emoji_Modifier})?`;
const EMOJI = String.raw`(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|${PICTURE}(?:\u200D(?:${PICTURE}|\p{Extended_Pictographic}))*[\u{E0020}-\u{E007F}]*)`;
const FEW = new RegExp(`^${EMOJI}(?:\\s*${EMOJI}){0,2}$`, "u");
/** Only an emoji, or two or three. They're drawn big, with nothing around them. */
export const onlyEmoji = (words: string) => FEW.test(words);
/** Words that count toward everyone going off at once. */
const LOUD: readonly (Act | null)[] = ["shout", "laugh", "drawn"];

// ===== What they're holding =====

/** Whether tapping your own box uses what's in your hand. A remote would put up a sign that says it's paused, beside a button that really pauses it, so it doesn't. */
export const worksHere = (hand: Outfit["hand"]) => hand !== "none" && trickOf(hand) !== "remote";
/** Whether popcorn thrown at somebody was kept off them by a blade or an umbrella that they had up at that minute. */
export const keptOff = (l: Pick<Line, "to" | "at">, lines: readonly Line[]) =>
  l.to !== null && lines.some((o) => o.used && o.by === l.to && blocks(o.used) && o.at <= l.at && l.at - o.at < TAKES[trickOf(o.used)] * 1000);

// ===== Everyone at once =====

/** Three people being loud this close together sets everyone off, and then not again for a while, in milliseconds. */
export const TOGETHER = 10_000, AGAIN = 90_000, CROWD = 3;
/** A time when everyone went off. */
export interface Uproar {
  /** The last thing it took. */
  id: string;
  at: number;
  /** Who was loud. */
  by: string[];
}
const inOrder = (lines: readonly Line[]) => [...lines].sort((a, b) => a.at - b.at);
/** When everyone goes off: enough people shouting, laughing or throwing popcorn at about the same minute. Never before it starts, or after the end, when there are no minutes. */
export function uproars(lines: readonly Line[]): Uproar[] {
  const out: Uproar[] = [];
  let loud: Line[] = [];
  for (const l of inOrder(lines)) {
    if (l.at === BEFORE || l.at === AFTER || !(l.pieces || LOUD.includes(actOf(l.words)))) continue;
    if (out.length && l.at - out.at(-1)!.at < AGAIN) continue;
    loud = [...loud.filter((o) => l.at - o.at <= TOGETHER), l];
    const by = [...new Set(loud.map((o) => o.by))];
    if (by.length < CROWD) continue;
    out.push({ id: l.id, at: l.at, by });
    loud = [];
  }
  return out;
}

// ===== Popcorn that sticks =====

/** One piece that's stuck to something somebody said. `key` is the same on every phone. */
export interface Stuck {
  key: string;
  /** What it came with: the popcorn it's from, or an uproar's `rainOf`. */
  from: string;
  /** Whose popcorn it is. */
  by: string;
}
/** How long ago somebody can have said something for popcorn that hits them to stick to it, in milliseconds, how many pieces fit on it, and how much is rained on in an uproar. */
const RECENT = 180_000, RAINS_ON = 6, EACH = 2;
export const MOST_STUCK = 5;
export const pieceKey = (line: string, piece: number) => `${line} ${piece}`;
export const rainOf = (u: Uproar) => `${u.id} rain`;
/** Which popcorn is stuck to what, by the id of the words: what hit somebody is on the last thing they'd said, and each of the `uproars` rains on the last few things anyone had. */
export function stuckOn(lines: readonly Line[], all: readonly Uproar[]): Map<string, Stuck[]> {
  const on = new Map<string, Stuck[]>(), said: Line[] = [];
  const stick = (to: Line, piece: Stuck) => {
    const there = on.get(to.id) ?? [];
    if (there.length < MOST_STUCK) on.set(to.id, [...there, piece]);
  };
  const recent = (o: Line, at: number) => at - Math.max(0, o.at) <= RECENT;
  for (const l of inOrder(lines)) {
    if (l.words || l.pic) said.push(l);
    const last = l.pieces && l.to !== null && !keptOff(l, lines) ? said.findLast((o) => o.by === l.to) : undefined;
    if (last && recent(last, l.at)) for (let i = 0; i < l.pieces; i++) stick(last, { key: pieceKey(l.id, i), from: l.id, by: l.by });
    const up = all.find((u) => u.id === l.id);
    if (up) said.slice(-RAINS_ON).filter((o) => recent(o, l.at)).reverse().forEach((o, n) => { for (let i = 0; i < EACH; i++) stick(o, { key: `${rainOf(up)} ${n} ${i}`, from: rainOf(up), by: up.by[(n + i) % up.by.length] }); });
  }
  return on;
}
