import type { Found } from "./types.ts";

// Reading a pasted list of what they've already watched or played, and matching each line to what a search finds.

export interface Line {
  name: string;
  /** The seasons it mentions, lowest first: 1 to 5 for "seasons 1-5". */
  seasons: number[];
  /** It says all of them. */
  all: boolean;
  year: string | null;
}

/** The most in one go. Each one is looked up, about a second apart. */
export const MOST_LINES = 100;

const BULLET = /^\s*(?:(?:[-*\u2022\u00b7\u2013\u2014\u25aa\u25e6\u2023>]+|\[[ xX]?\]|\d{1,3}[.)](?=\s)|[\u2610\u2611\u2705\u2714\ufe0f]+)\s*)+/;
const JOIN = "(?:[\\s,&\u2013\u2014-]|to\\b|and\\b|through\\b|thru\\b)+";
// "season 3", "seasons 1-5", "S01", "s1 to s4". A bare "s" has to touch its number and start a word, so Ocean's 8 is safe.
const SEASON = new RegExp(`(?:\\b(?:seasons?|series)\\s*|(?<=^|[\\s,(\\[\u2013\u2014-])s)\\d{1,2}\\b(?:${JOIN}(?:seasons?\\s*|s)?\\d{1,2}\\b)*`, "i");
const RANGE = /\s\(?\d{1,2}\s*[-\u2013\u2014]\s*\d{1,2}\)?\s*$/;
const ALL = /\b(?:all|every|whole|complete|full)\s+(?:the\s+)?(?:seasons?|series)\b/i;

/** "1-3, 5" is 1, 2, 3 and 5. */
function seasonNumbers(text: string): number[] {
  const out = new Set<number>();
  let last = 0, gap = 0;
  for (const m of text.matchAll(/\d+/g)) {
    const n = Number(m[0]);
    const range = last > 0 && /[-\u2013\u2014]|to\b|thr(?:ough|u)\b/i.test(text.slice(gap, m.index));
    if (n > 0) for (let i = range && n > last ? last + 1 : n; i <= n; i++) out.add(i);
    last = n;
    gap = m.index + m[0].length;
  }
  return [...out].sort((a, b) => a - b);
}

function readLine(raw: string): Line | null {
  let s = raw.slice(0, 200).replace(BULLET, "");
  const year = s.match(/[([]((?:19|20)\d\d)[)\]]/);
  if (year) s = s.replace(year[0], " ");
  const seasons = s.match(SEASON) ?? s.match(RANGE);
  if (seasons) s = s.replace(seasons[0], " ");
  const numbers = seasonNumbers(seasons?.[0] ?? "");
  const all = ALL.test(s);
  s = s.replace(ALL, " ").replace(/\b\d(?:\.\d)?\s*\/\s*(?:5|10)\b/, " ");
  // A note after a dash ("Silo - so good") isn't part of the name.
  s = s.replace(/(\S)\s+[-\u2013\u2014]+(?:\s.*)?$/, "$1").replace(/[([]\s*[)\]]/g, " ");
  s = s.replace(/\s+/g, " ").trim().replace(/[\s,;:\u2013\u2014-]+$/, "").slice(0, 80);
  return /[\p{L}\p{N}]/u.test(s) ? { name: s, seasons: numbers, all, year: year?.[1] ?? null } : null;
}

/** One thing on each line, or a single line with commas between them. Bullets, numbers, ratings and notes are ignored, and so are repeats. */
export function readList(text: string): Line[] {
  let raw = text.split(/\r?\n/).filter((l) => l.trim());
  if (raw.length === 1 && raw[0].split(",").length > 2 && !SEASON.test(raw[0])) raw = raw[0].split(",");
  const out: Line[] = [];
  for (const r of raw) {
    const l = readLine(r);
    if (l && !out.some((o) => nameKey(o.name) === nameKey(l.name) && String(o.seasons) === String(l.seasons) && o.all === l.all && o.year === l.year)) out.push(l);
  }
  return out;
}

/** The same letters, however they're typed: "Shogun" for Sh\u014dgun. */
const letters = (name: string): string => {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ").replace(/['\u2019]/g, "");
  return plain.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
};
/** The same name, with or without its "The". */
export const nameKey = (name: string): string => letters(name).replace(/^(?:the|a|an) (?=.)/, "").replace(/ /g, "");

/** What a search found with this name. "Dark" is Dark, not The Dark, but "office" can be The Office. */
export function sameName(line: Line, found: Found[]): Found[] {
  const same = found.filter((f) => letters(f.name).replace(/ /g, "") === letters(line.name).replace(/ /g, ""));
  return same.length ? same : found.filter((f) => nameKey(f.name) === nameKey(line.name));
}

/**
 * Which of the things a search found a line means, and whether that's certain. It is when the name matches and nothing else
 * has it, or the rest are hardly known. Anything else is put to the person, never added on a guess.
 */
export function bestMatch(line: Line, found: Found[]): { best: Found | null; sure: boolean } {
  const exact = sameName(line, found);
  if (line.year) {
    const then = exact.filter((f) => f.year === line.year);
    if (then.length) return { best: then[0], sure: then.length === 1 };
    return { best: exact[0] ?? found.find((f) => f.year === line.year) ?? found[0] ?? null, sure: false };
  }
  const [first, second] = [...exact].sort((a, b) => b.weight - a.weight);
  if (!first) return { best: found[0] ?? null, sure: false };
  return { best: first, sure: !second || first.weight - second.weight >= 30 };
}
