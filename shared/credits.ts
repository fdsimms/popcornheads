import { type Line, best, during, moments } from "./talk.ts";

// The credits that roll once an episode is over, from what was said and thrown during it.

export interface Credit {
  /** What it's for. */
  head: string;
  /** Who got it, by id. More than one when they're level. Empty for what isn't about a person. */
  who: string[];
  /** How many, or which minute. */
  detail: string;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Whoever has the most, and how much that is. Null when nobody has any. */
function most(all: [string, number][]): { who: string[]; n: number } | null {
  const sum = new Map<string, number>();
  for (const [id, n] of all) sum.set(id, (sum.get(id) ?? 0) + n);
  const n = Math.max(0, ...sum.values());
  return n ? { who: [...sum].filter(([, x]) => x === n).map(([id]) => id), n } : null;
}

/** Who threw the most, and who said the most, during it. */
export const topThrower = (lines: Line[]) => most(during(lines).filter((l) => l.pieces).map((l) => [l.by, l.pieces]));
export const topTalker = (lines: Line[]) => most(during(lines).filter((l) => l.words || l.pic).map((l) => [l.by, 1]));
/** Only what happened: nothing is shown for an award that nobody did anything to get. `at` writes a time as the TV shows it. */
export function credits(all: Line[], at: (ms: number) => string): Credit[] {
  const lines = during(all);
  const thrown = lines.filter((l) => l.pieces);
  const award = (head: string, top: ReturnType<typeof most>, one: string, many: string): Credit[] => (top ? [{ head, who: top.who, detail: count(top.n, one, many) }] : []);
  const parts = moments(lines);
  const loudest = parts.length > 1 ? parts[best(parts)] : null;
  return [
    ...award("Most popcorn thrown", topThrower(all), "piece", "pieces"),
    ...award("Hit the most", most(thrown.flatMap((l) => (l.to ? [[l.to, l.pieces] as [string, number]] : []))), "piece", "pieces"),
    ...award("Said the most", topTalker(all), "message", "messages"),
    ...(loudest ? [{ head: "The loudest minute", who: [], detail: loudest.from ? at(loudest.from) : "The first one" }] : []),
  ];
}
/** How much of the screen's height people are spread over, in hundredths of it. */
const SPREAD = 66;
/**
 * Where each of `n` people is down the sides: how far down, in hundredths of the screen, and how many seconds in they start to show. They take turns
 * left and right, and the last is on the left, because Skip is under the right. They're spread over the same height however many there are, and
 * everyone has started to show before a name gets to the middle.
 */
export const seats = (n: number): { right: boolean; top: number; after: number }[] =>
  Array.from({ length: n }, (_, i) => ({ right: (n - 1 - i) % 2 === 1, top: 9 + (i * SPREAD) / Math.max(1, n - 1), after: 0.4 + i * Math.min(1.6, 3.2 / Math.max(1, n - 1)) }));
/** The room each has, down to the next one on the same side. */
export const roomEach = (n: number): number => (2 * SPREAD) / Math.max(2, n - 1);
/** Everyone who's in them: whoever is watching, and anyone who said or threw something or was thrown at. `me` goes first. */
export const cast = (lines: Line[], me: string): string[] => [...new Set([me, ...during(lines).flatMap((l) => (l.to ? [l.by, l.to] : [l.by]))])];
