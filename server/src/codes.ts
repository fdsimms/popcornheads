import { randomInt } from "node:crypto";
import { type DB, hash } from "./db.ts";
import { HttpError } from "./errors.ts";

// The 6-digit codes that are emailed to sign someone in, and to check an address is theirs before it's saved. Each address has
// one at a time, so the newest is the only one that works, and only its hash is stored.

export const CODE_MINUTES = 15;
/** How long there is to say who you are, once a new address has given its code. */
const JOIN_MINUTES = 60;
/** Wrong guesses somebody has at one code before it stops working for them. */
const MOST_TRIES = 5;
/** And everybody together. It's more, or a stranger who knows an address could use up its code, and nobody would ever get in with it. */
const MOST_BY_ALL = 50;
const GONE = "That code has expired. Ask for a new one.";

const after = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();

/** An address as it's stored and compared: with no spaces around it, and in lower case. */
export function emailOf(value: unknown): string {
  const s = typeof value === "string" ? value.trim().toLowerCase() : "";
  // The length first, so the pattern is only ever tried on something short.
  if (s.length > 200 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(s)) throw new HttpError(400, "That doesn't look like an email address. Check it and try again.");
  return s;
}

export function newCode(db: DB, email: string, now: Date): string {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  db.prepare("INSERT OR REPLACE INTO codes (email, code_hash, tries, expires_at) VALUES (?, ?, 0, ?)").run(email, hash(code), after(now, CODE_MINUTES));
  return code;
}

/** Wrong guesses at each code by each internet connection. In memory: starting again from nothing does no harm, because there's a count of all of them too. */
const wrong = new Map<string, number>();
const MOST_KEPT = 10_000;

/**
 * Refuses anything but the code that address was sent. `by` is the internet connection it came from. It goes on working until `useUp`, because joining gives it again with a
 * name. Never call this inside `tx`: a wrong guess is counted and then refused, which would undo the count.
 */
export function checkCode(db: DB, email: string, value: unknown, now: Date, by: string) {
  const row = db.prepare("SELECT code_hash, tries FROM codes WHERE email = ? AND expires_at > ?").get(email, now.toISOString()) as { code_hash: string; tries: number } | undefined;
  const key = `${row?.code_hash} ${by}`, tries = wrong.get(key) ?? 0;
  if (!row || row.tries >= MOST_BY_ALL || tries >= MOST_TRIES) throw new HttpError(400, GONE);
  if (hash(String(value ?? "").replace(/\s/g, "")) === row.code_hash) return;
  db.prepare("UPDATE codes SET tries = tries + 1 WHERE email = ?").run(email);
  for (const k of wrong.keys()) if (wrong.size >= MOST_KEPT) wrong.delete(k);
  wrong.set(key, tries + 1);
  throw new HttpError(400, tries + 1 < MOST_TRIES ? "That isn't the code we emailed. Check it and try again." : GONE);
}
export const keepForJoining = (db: DB, email: string, now: Date) => db.prepare("UPDATE codes SET expires_at = ? WHERE email = ?").run(after(now, JOIN_MINUTES), email);
export const useUp = (db: DB, email: string) => db.prepare("DELETE FROM codes WHERE email = ?").run(email);
export const sweepCodes = (db: DB, now: Date) => db.prepare("DELETE FROM codes WHERE expires_at <= ?").run(now.toISOString());
