import { householdsOf } from "./rules.ts";

// Pressing play at the same time in different homes. The server keeps one of these for the night, and every phone draws it. Nothing here
// reads a clock: `now` is always passed in, as the server's own time in milliseconds.

export interface Play {
  /** Null for a movie or anything else without episodes. */
  episode: number | null;
  /** How far in, in milliseconds: where it's stopped, or where everyone was when play was pressed. */
  position: number;
  /** When everyone presses play, or did. Until then it's a countdown. Null while it's stopped. */
  startsAt: number | null;
  /** Who stopped it. Null when nobody has. */
  by: string | null;
  /** Who has tapped "I'm ready". One person is enough for their home, since it's one TV. */
  ready: string[];
}

/** Long enough to put a phone down and pick up a remote. */
export const COUNTDOWN = 10_000;
/** Nothing they watch is longer. */
export const LONGEST = 12 * 3_600_000;

export const fresh = (episode: number | null): Play => ({ episode, position: 0, startsAt: null, by: null, ready: [] });

/** How far in everyone is. It stays put until the countdown is over. */
export const positionAt = (p: Pick<Play, "position" | "startsAt">, now: number) => (p.startsAt === null ? p.position : p.position + Math.max(0, now - p.startsAt));

type Who = { id: string; household: number };
/** Everyone in a home with somebody from `ids` in it, because one phone is enough for one TV. */
export const homesWith = <T extends Who>(people: T[], ids: string[]): T[] => householdsOf(people).filter((home) => home.some((p) => ids.includes(p.id))).flat();
/** Who the countdown is waiting for: everyone in a home where nobody is ready, less whoever can't make it (`out`). */
export function waitingFor<T extends Who>(people: T[], out: string[], ready: string[]): T[] {
  const there = homesWith(people, ready);
  return people.filter((p) => !there.includes(p) && !out.includes(p.id));
}

export const begin = (p: Play, ownCountdown: boolean, now: number): Play => ({ ...p, startsAt: ownCountdown ? now : now + COUNTDOWN, by: null, ready: [] });

/**
 * Someone is ready, or isn't after all. The countdown starts once every home is. When someone counts down out loud, nothing starts by
 * itself: it waits for one of them to say they pressed play (`begin`).
 */
export function sayReady(p: Play, who: string, on: boolean, people: Who[], out: string[], ownCountdown: boolean, now: number): Play {
  if (p.startsAt !== null) return p;
  const others = p.ready.filter((id) => id !== who);
  if (!on) {
    // One tap speaks for a home, so taking it back does too.
    const home = people.find((x) => x.id === who)?.household;
    return { ...p, ready: others.filter((id) => people.find((x) => x.id === id)?.household !== home) };
  }
  const next = { ...p, ready: [...others, who] };
  return ownCountdown || waitingFor(people, out, next.ready).length ? next : begin(next, false, now);
}

/** Stops everyone, or the countdown. When two people pause at once, the first one counts. Nobody waits for the homes that have finished it (`through`): they have nothing to press play on. */
export const stop = (p: Play, who: string, through: string[], now: number): Play => (p.startsAt === null ? p : { ...p, position: Math.floor(positionAt(p, now) / 1000) * 1000, startsAt: null, by: who, ready: through });

/** Whoever paused picked up their phone after their remote, so the time is a little late until they say what their TV says. */
export const moveTo = (p: Play, position: number, through: string[]): Play => (p.startsAt !== null || p.position === position ? p : { ...p, position, ready: through });

/** On to another episode, from its beginning. Two people tapping it at once is one move. */
export const toEpisode = (p: Play, episode: number): Play => (p.episode === episode ? p : fresh(episode));

// ===== Times as a TV shows them =====

/** "12:41", or "1:02:03" past an hour. */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Puts the colons in while someone types only digits, since an iPhone's number keys have no colon: "1241" is "12:41". */
export function typing(text: string): string {
  const d = text.replace(/\D/g, "").replace(/^0+(?=\d{3})/, "").slice(0, 6);
  return [d.slice(0, -4), d.slice(-4, -2), d.slice(-2)].filter(Boolean).join(":");
}

/** What they typed, in milliseconds, or null when no TV would say that. */
export function readTime(text: string): number | null {
  const parts = text.trim().split(":").map((x) => (/^\d{1,2}$/.test(x) ? Number(x) : NaN));
  if (!parts.length || parts.length > 3 || parts.some(Number.isNaN)) return null;
  const [s, m = 0, h = 0] = parts.reverse();
  if (s > 59 || (h && m > 59)) return null;
  const ms = ((h * 60 + m) * 60 + s) * 1000;
  return ms <= LONGEST ? ms : null;
}

// ===== Staying connected =====

/** What's sent on a connection that stays open when there's nothing else to say, and how often, in milliseconds. */
export const BEAT = "beat";
export const BEAT_EVERY = 20_000;

// ===== One clock for every phone =====

/** One question to the server: when it was asked and answered on this phone's clock, and what the server's said. */
export interface Sample {
  asked: number;
  answered: number;
  server: number;
}
/**
 * How far ahead the server's clock is of this phone's. The quickest answer is the one to go by: the server's time is from somewhere
 * between asking and answering, so the less there is between them, the less it can be off.
 */
export function offsetFrom(samples: Sample[]): number | null {
  const best = [...samples].sort((a, b) => a.answered - a.asked - (b.answered - b.asked))[0];
  return best ? best.server - (best.asked + best.answered) / 2 : null;
}
