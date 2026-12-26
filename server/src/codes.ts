import { randomInt } from "node:crypto";
import { type DB, hash } from "./db.ts";
import { HttpError } from "./errors.ts";

// The 6-digit codes that are emailed to sign someone in, and to check an address is theirs before it's saved. Each address has
// one at a time, so the newest is the only one that works, and only its hash is stored.

export const CODE_MINUTES = 15;
/** How long there is to say who you are, once a new address has given its code. */
const JOIN_MINUTES = 60;
/** Wrong guesses at one code before it stops working. */
const MOST_TRIES = 5;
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

/**
 * Refuses anything but the code that address was sent. It goes on working until `useUp`, because joining gives it again with a
 * name. Never call this inside `tx`: a wrong guess is counted and then refused, which would undo the count.
 */
export function checkCode(db: DB, email: string, value: unknown, now: Date) {
  const row = db.prepare("SELECT code_hash, tries FROM codes WHERE email = ? AND expires_at > ?").get(email, now.toISOString()) as { code_hash: string; tries: number } | undefined;
  if (!row || row.tries >= MOST_TRIES) throw new HttpError(400, GONE);
  if (hash(String(value ?? "").replace(/\s/g, "")) === row.code_hash) return;
  db.prepare("UPDATE codes SET tries = tries + 1 WHERE email = ?").run(email);
  throw new HttpError(400, row.tries + 1 < MOST_TRIES ? "That isn't the code we emailed. Check it and try again." : GONE);
}
export const keepForJoining = (db: DB, email: string, now: Date) => db.prepare("UPDATE codes SET expires_at = ? WHERE email = ?").run(after(now, JOIN_MINUTES), email);
export const useUp = (db: DB, email: string) => db.prepare("DELETE FROM codes WHERE email = ?").run(email);
export const sweepCodes = (db: DB, now: Date) => db.prepare("DELETE FROM codes WHERE expires_at <= ?").run(now.toISOString());
