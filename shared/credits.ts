import { type Line, best, moments } from "./talk.ts";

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

/** Only what happened: nothing is shown for an award that nobody did anything to get. `at` writes a time as the TV shows it. */
export function credits(lines: Line[], at: (ms: number) => string): Credit[] {
  const said = lines.filter((l) => l.words || l.pic);
  const thrown = lines.filter((l) => l.pieces);
  const award = (head: string, top: ReturnType<typeof most>, one: string, many: string): Credit[] => (top ? [{ head, who: top.who, detail: count(top.n, one, many) }] : []);
  const parts = moments(lines);
  const loudest = parts.length > 1 ? parts[best(parts)] : null;
  return [
    ...award("Most popcorn thrown", most(thrown.map((l) => [l.by, l.pieces])), "piece", "pieces"),
    ...award("Hit the most", most(thrown.flatMap((l) => (l.to ? [[l.to, l.pieces] as [string, number]] : []))), "piece", "pieces"),
    ...award("Said the most", most(said.map((l) => [l.by, 1])), "message", "messages"),
    ...(loudest ? [{ head: "The loudest minute", who: [], detail: at(loudest.from) }] : []),
  ];
}
/** Everyone who's in them: whoever is watching, and anyone who said or threw something or was thrown at. `me` goes first. */
export const cast = (lines: Line[], me: string): string[] => [...new Set([me, ...lines.flatMap((l) => (l.to ? [l.by, l.to] : [l.by]))])];
