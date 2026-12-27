import { type DB, hash } from "./db.ts";
import { personWith } from "./members.ts";
import type { PersonRow } from "./rows.ts";

// A device can be signed in to several groups, one of them open at a time. Its cookie has a key for each, with the open one first, so there's nothing to
// save about which that is. A key stops working once that person is out of their group or the group is deleted, and then the next one is what's open.

/** Plenty, and still far from what fits in a cookie. */
const MOST = 12;
const APART = ".";

export interface SignedInAs {
  key: string;
  person: PersonRow;
}
const keysIn = (cookie: string | undefined) => (cookie ? cookie.split(APART).slice(0, MOST) : []);
const join = (all: string[]) => all.slice(0, MOST).join(APART);

/** Everyone a device is signed in as, whoever is open first. */
export const signedInAs = (db: DB, cookie: string | undefined): SignedInAs[] =>
  keysIn(cookie).flatMap((key) => {
    const person = personWith(db, key);
    return person ? [{ key, person }] : [];
  });
/** Whoever is open on a device. */
export function openOn(db: DB, cookie: string | undefined): SignedInAs | undefined {
  for (const key of keysIn(cookie)) {
    const person = personWith(db, key);
    if (person) return { key, person };
  }
}

const forget = (db: DB, keys: string[]) => {
  const drop = db.prepare("DELETE FROM devices WHERE key_hash = ?");
  for (const key of keys) drop.run(hash(key));
};
/** The cookie once a device has signed in with those keys too, the first of them open. A guest's key goes: they're a guest only until they sign in, or for the next night. */
export function withKeys(db: DB, cookie: string | undefined, added: string[]): string {
  const now = new Set(added.map((key) => personWith(db, key)?.id));
  const old = signedInAs(db, cookie), kept = old.filter(({ person }) => !person.guest && !now.has(person.id));
  // Signed in again as someone they already were.
  forget(db, old.filter(({ person }) => now.has(person.id)).map((x) => x.key));
  return join([...added, ...kept.map((x) => x.key)]);
}
/** The cookie with another of its groups open, or null when it isn't signed in as that person. */
export function opening(db: DB, cookie: string | undefined, person: unknown): string | null {
  const all = signedInAs(db, cookie), to = all.find((x) => x.person.id === person);
  return to ? join([to, ...all.filter((x) => x !== to)].map((x) => x.key)) : null;
}
/** Signs a device out of every group. */
export const signOut = (db: DB, cookie: string | undefined) => forget(db, keysIn(cookie));
