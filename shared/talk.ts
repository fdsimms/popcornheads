import type { Outfit } from "./outfit.ts";
import { firstLink } from "./links.ts";
import type { Pic } from "./pics.ts";
import { positionAt } from "./together.ts";

// Talking during a show. What someone says is kept at the minute of the episode it was said, and reaches each person when their own TV gets
// there. Nothing here reads a clock: `now` is always passed in, as the server's own time in milliseconds.

/** Where one person's TV is in one episode. */
export interface Place {
  /** How far in, in milliseconds: where it's stopped, or where it was at `startsAt`. */
  position: number;
  /** Null while it's stopped. In the future while there's a countdown. */
  startsAt: number | null;
  /** They're watching it by themselves, not with everyone on the night. */
  alone: boolean;
  /** They've seen all of it. */
  seen: boolean;
}

/** One thing someone said, one handful of popcorn they threw, or what they were holding when they used it. */
export interface Line {
  id: string;
  by: string;
  /** How far in it was, in milliseconds, or BEFORE or AFTER. */
  at: number;
  /** Empty for anything but words. */
  words: string;
  /** How many pieces were thrown. 0 for anything but popcorn. */
  pieces: number;
  /** Who they were thrown at. Null for words, and for popcorn thrown up in the air. For a bow, it's whose head the seagull comes to. */
  to: string | null;
  /** What they used, and only there when they did. It's what they were holding then, whatever they've put on since. */
  used?: Outfit["hand"];
  /** A GIF, a photo or a video, and then there are no words. */
  pic?: Pic;
  /** What it's a reply to, by id. That can have been taken back since. */
  re?: string;
  /** The day it was said, only on what was said after the end: that goes on for days, and has no minute. */
  on?: string;
  /** Only there when they've changed the words since (`withEdits`). */
  edited?: true;
  /** What the link in it goes to, once the server has looked (`withPreviews`). */
  preview?: Preview;
}
/** What a page that somebody sent a link to says it is. It comes a moment after the line, so it's heard by itself, at the same minute. Its picture's address goes by the line's id. */
export interface Preview {
  id: string;
  /** What the link is in, by id. */
  line: string;
  by: string;
  at: number;
  url: string;
  title: string;
  site: string;
  /** How big the picture is, when there is one. */
  w: number | null;
  h: number | null;
}

/** What can be put on something that was said, the same six as in iMessage. These are what's saved, so one is never renamed or removed. */
export const REACTIONS = ["heart", "up", "down", "haha", "wow", "what"] as const;
export type Reaction = (typeof REACTIONS)[number];
/** Someone reacting to something that was said, or taking that back. Like a line, it's heard once a TV gets to `at`, because it's as much of a clue. */
export interface Reacted {
  id: string;
  /** What it's on, by id. */
  line: string;
  by: string;
  at: number;
  /** Null when they took it back. */
  what: Reaction | null;
}

/** Someone changing the words of something they'd said. It's heard like a reaction, so whoever is behind still has the words from before. */
export interface Edited {
  id: string;
  /** What was changed, by id. */
  line: string;
  /** Whose it is, since nobody else can. */
  by: string;
  at: number;
  words: string;
}

/** Said while everyone was getting ready. Nothing had happened yet, so there's nothing in it to give away. */
export const BEFORE = -1;
/** Said once they'd finished it, that night or days later. Far past anything a TV gets to, so only somebody else who has finished ever hears it. */
export const AFTER = 1_000_000_000;

/** What a phone makes up for something it's saying: 12 random bytes, the same as the server's own. */
export const ID = /^[\w-]{16}$/;
export const MOST_WORDS = 140;
/** After the end nobody is watching anymore, so there's time to read more (the owner's choice, 27 December 2026, over 140 there too). */
export const MOST_AFTER = 1000;
/** How much can be said at a time, by whether they've finished it. */
export const mostWords = (done: boolean) => (done ? MOST_AFTER : MOST_WORDS);
export const MOST_GUESS = 80;
export const MOST_PIECES = 12;

/** What's shown for popcorn. `name` is what someone is called, and `me` is who's reading. */
export const threwText = ({ to }: Pick<Line, "to">, me: string, name: (id: string) => string) => (to ? `Threw popcorn at ${to === me ? "you" : name(to)}` : "Threw popcorn");

/** Longer than anything they'd watch in one go. */
export const LONG_AGO = 5 * 3_600_000;
const longAgo = (p: Place, now: number) => p.startsAt !== null && now - p.startsAt > LONG_AGO;

/** Whether somebody's TV is going now, as far as anyone can tell. */
export const watching = (p: Place, now: number) => p.startsAt !== null && !p.seen && !longAgo(p, now);

/** Someone watching alone stopped without saying so, so there's no telling where they are. All that's sure is where they last started from. */
export const lostTrack = (p: Place, now: number) => p.alone && !p.seen && longAgo(p, now);
export const tvAt = (p: Place, now: number) => (lostTrack(p, now) ? p.position : positionAt(p, now));

/** How near the end of what everyone watched counts as having watched it too. */
const NEAR = 3 * 60_000;
/** Whether someone was still with everyone at `end`, where the group stopped. */
export const wasThere = (p: Place, end: number, now: number) => !p.alone && tvAt(p, now) >= end - NEAR;
/** Where the group stopped, from everyone's places: as far as anyone got. Null while someone is still going. */
export function endOf(places: Place[]): number | null {
  const all = places.filter((p) => !p.alone);
  return all.length && all.every((p) => p.startsAt === null) ? Math.max(...all.map((p) => p.position)) : null;
}

/** The furthest anyone's TV had got at `when`, of those who were watching with everyone. Where the group is through with it, that's where the end is, as far as anyone can tell. */
export const furthest = (places: Place[], when: number) => Math.max(0, ...places.filter((p) => !p.alone).map((p) => tvAt(p, when)));

/**
 * Whether there's nothing left to give away to someone. They've said they've seen it, or they were watching with everyone, the group has
 * finished it (`past`), and their own TV has got as far as the one that was `furthest` then. Somebody can say that it's over while ads have another home
 * minutes behind, and the last minutes are the ones that give the most away. `end` is where the group stopped it, if it did (`endOf`).
 */
export function finished(p: Place | null, past: boolean, end: number | null, furthest: number, now: number): boolean {
  if (!p) return false;
  if (p.seen) return true;
  if (p.alone) return false;
  if (longAgo(p, now)) return true;
  return past && ((end !== null && wasThere(p, end, now)) || tvAt(p, now) >= furthest);
}

/** What someone can be shown: their own words, everyone else's up to where their TV is, and what was said before it started. What was said after the end is only for whoever has finished. */
export const heard = <T extends Pick<Line, "by" | "at">>(lines: T[], me: string, p: Place | null, done: boolean, now: number): T[] =>
  lines.filter((l) => done || l.by === me || l.at === BEFORE || (p !== null && l.at !== AFTER && l.at <= tvAt(p, now)));

/** How long until the next thing they haven't heard, in milliseconds. Null when nothing's coming, or their TV is stopped. */
export function nextIn(lines: Pick<Line, "by" | "at">[], me: string, p: Place | null, done: boolean, now: number): number | null {
  if (!p || done || p.startsAt === null || lostTrack(p, now)) return null;
  const at = tvAt(p, now);
  const next = Math.min(...lines.filter((l) => l.by !== me && l.at > at && l.at !== AFTER).map((l) => l.at));
  return next === Infinity ? null : next - at + Math.max(0, p.startsAt - now);
}

/** What's on each thing now, as far as these go: by line, then by person. Everyone has one at most. */
export function reactionsOn(all: Reacted[]): Map<string, Map<string, Reaction>> {
  const on = new Map<string, Map<string, Reaction>>();
  for (const { line, by, what } of [...all].sort((a, b) => a.at - b.at)) {
    const here = on.get(line) ?? new Map<string, Reaction>();
    if (what) on.set(line, here.set(by, what));
    else if (here.delete(by) && !here.size) on.delete(line);
  }
  return on;
}

/** The words as they are now, as far as these go. */
export function withEdits(lines: Line[], edits: Edited[]): Line[] {
  const now = new Map([...edits].sort((a, b) => a.at - b.at).map((e) => [e.line, e.words]));
  return now.size ? lines.map((l) => (now.has(l.id) ? { ...l, words: now.get(l.id)!, edited: true as const } : l)) : lines;
}

/** With what each link goes to, as far as these go. One that's been changed to go somewhere else has none. */
export function withPreviews(lines: Line[], previews: Preview[]): Line[] {
  const of = new Map(previews.map((p) => [p.line, p]));
  return of.size ? lines.map((l) => (of.has(l.id) && firstLink(l.words) === of.get(l.id)!.url ? { ...l, preview: of.get(l.id)! } : l)) : lines;
}

/** Stops it where it is, or starts it again from there. */
export const holding = (p: Place, going: boolean, now: number): Place =>
  going === (p.startsAt !== null && !lostTrack(p, now)) ? p : { ...p, position: Math.floor(tvAt(p, now)), startsAt: going ? now : null };
/** Moves it to what the TV says, without stopping it. */
export const placedAt = (p: Place, position: number, now: number): Place => ({ ...p, position: Math.max(0, position), startsAt: p.startsAt === null || lostTrack(p, now) ? null : now });

/** "20 sec behind", for how far someone's TV is from yours. Nothing when it's too close to matter. */
export function apartText(ms: number): string {
  const s = Math.round(Math.abs(ms) / 1000);
  if (s < 4) return "";
  return `${s < 90 ? `${s} sec` : `${Math.round(s / 60)} min`} ${ms < 0 ? "behind" : "ahead"}`;
}

// ===== Reading it back =====

export interface Moment {
  from: number;
  to: number;
  words: number;
  pieces: number;
}
const BARS = 24;
const MINUTE = 60_000;
/** What there is to read back. What somebody was holding is only for the minute it was used at. */
export const toRead = (lines: Line[]): Line[] => lines.filter((l) => !l.used);
/** What went on during it. What anyone says about it once it's over isn't in the credits, or in the chart of how it went. */
export const during = (lines: Line[]): Line[] => lines.filter((l) => l.at !== AFTER);
/** How much was said and thrown, in equal parts from the start to a little after the last of it. Each part is a round length of time. */
export function moments(all: Line[]): Moment[] {
  const lines = during(toRead(all)).filter((l) => l.at !== BEFORE);
  if (!lines.length) return [];
  const last = Math.max(...lines.map((l) => l.at));
  const each = Math.max(0.5, Math.ceil((last + 1) / BARS / MINUTE / 0.5) * 0.5) * MINUTE;
  const out = Array.from({ length: Math.floor(last / each) + 1 }, (_, i): Moment => ({ from: i * each, to: (i + 1) * each, words: 0, pieces: 0 }));
  for (const l of lines) {
    const m = out[Math.floor(l.at / each)];
    if (l.pieces) m.pieces += l.pieces;
    else m.words++;
  }
  return out;
}
/** What to go by: the popcorn or, if nobody threw any, how much was said. */
export const measure = (all: Moment[]): "pieces" | "words" => (all.some((m) => m.pieces) ? "pieces" : "words");
/** Which of them had the most of that. The first one, when there are several. */
export const best = (all: Moment[], by = measure(all)): number => all.reduce((top, m, i) => (m[by] > all[top][by] ? i : top), 0);

/** Where in the loudest part it really was: the biggest handful, or the first thing said. */
export function loudest(lines: Line[], all = moments(lines), by = measure(all)): Line | null {
  const top = all[best(all, by)];
  return top ? lines.filter((l) => l.at >= top.from && l.at < top.to && (by === "words") === !l.pieces).reduce((a, b) => (b.pieces > a.pieces ? b : a)) : null;
}

/** Where what was said is read back, and where somebody watches it by themselves. Without an episode it's every one there is. */
export const talkPath = (t: { id: string }, episode?: number | null) => `/talk/${t.id}${episode === undefined ? "" : `/${episode ?? 0}`}`;
/** Where everyone who has finished it talks about it. */
export const afterPath = (t: { id: string }, episode: number | null) => `/after/${t.id}${episode ? `/${episode}` : ""}`;
