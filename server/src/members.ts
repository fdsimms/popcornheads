import { type DB, hash, newId, newKey, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { count, words } from "./actions.ts";
import { type GroupRow, type PersonRow, getPeople, servicesOf } from "./rows.ts";
import { isZone } from "./time.ts";
import { isTime, serviceKey } from "../../shared/rules.ts";
import type { JoinView } from "../../shared/types.ts";

// Who's in the group and how their devices know them. There are no accounts or passwords: someone opens the group's invite
// link and says which person they are, and that device keeps a key. Only hashes of keys and links are stored.

const DAY = 86_400_000;
export const DEVICE_DAYS = 400;
export const EMAIL_LINK_DAYS = 30;
const MOST_PEOPLE = 8;

export const emailOf = (value: unknown): string => {
  const s = typeof value === "string" ? value.trim() : "";
  if (s && (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(s) || s.length > 200)) throw new HttpError(400, "That doesn't look like an email address.");
  return s;
};

export function addDevice(db: DB, personId: string, now: Date): string {
  const key = newKey();
  db.prepare("INSERT INTO devices (key_hash, person_id, created_at) VALUES (?, ?, ?)").run(hash(key), personId, now.toISOString());
  db.prepare("UPDATE people SET joined_at = COALESCE(joined_at, ?) WHERE id = ?").run(now.toISOString(), personId);
  return key;
}
export const personWith = (db: DB, key: string | undefined) =>
  (key ? db.prepare("SELECT p.* FROM people p JOIN devices d ON d.person_id = p.id WHERE d.key_hash = ?").get(hash(key)) : undefined) as unknown as PersonRow | undefined;

export function addLink(db: DB, personId: string, now: Date, days: number, once: boolean, token = newKey()): string {
  db.prepare("INSERT OR REPLACE INTO links (token_hash, person_id, once, expires_at) VALUES (?, ?, ?, ?)").run(hash(token), personId, once ? 1 : 0, new Date(now.getTime() + days * DAY).toISOString());
  return token;
}
/** Signs a device in with a link, and answers its key. */
export function useLink(db: DB, token: unknown, now: Date): string {
  return tx(db, () => {
    const l = (typeof token === "string" ? db.prepare("SELECT * FROM links WHERE token_hash = ? AND expires_at > ?").get(hash(token), now.toISOString()) : undefined) as { token_hash: string; person_id: string; once: number } | undefined;
    if (!l) throw new HttpError(404, "That link has expired or was already used. Ask someone in the group to make you a new one in Settings.");
    if (l.once) db.prepare("DELETE FROM links WHERE token_hash = ?").run(l.token_hash);
    return addDevice(db, l.person_id, now);
  });
}
export const sweepLinks = (db: DB, now: Date) => db.prepare("DELETE FROM links WHERE expires_at <= ?").run(now.toISOString());

/** Starts a group. `people` includes whoever is starting it, at `me`. Answers their device's key. */
export function createGroup(db: DB, b: Record<string, unknown>, now: Date): string {
  const homes = Array.isArray(b.households) ? b.households.map((h) => words(h, "a name for each household", 30)) : [];
  if (!homes.length || homes.length > MOST_PEOPLE) throw new HttpError(400, "Add at least one household.");
  const list = Array.isArray(b.people) ? (b.people as Record<string, unknown>[]) : [];
  const people = list.map((p) => ({ name: words(p?.name, "a name for each person", 30), household: count(p?.household, 0, homes.length - 1) ?? 0 }));
  if (people.length < 2) throw new HttpError(400, "Add at least two people.");
  if (people.length > MOST_PEOPLE) throw new HttpError(400, `That's too many people. ${MOST_PEOPLE} is the most.`);
  if (new Set(people.map((p) => p.name.toLowerCase())).size < people.length) throw new HttpError(400, "Two people have the same name. Add a last initial to tell them apart.");
  const mine = count(b.me, 0, people.length - 1);
  if (mine === null) throw new HttpError(400, "Say which one is you.");
  if (!isZone(b.tz)) throw new HttpError(400, "Pick a time zone.");
  const day = count(b.usualDay, 0, 6);
  if (day === null || !isTime(b.usualTime)) throw new HttpError(400, "Pick your usual night and time.");
  return tx(db, () => {
    const id = newId();
    db.prepare("INSERT INTO groups (id, name, households, tz, usual_day, usual_time, invite_code, calendar_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id, words(b.name, "a name for the group", 40), JSON.stringify(homes), b.tz as string, day, b.usualTime as string, newKey(), newKey(), now.toISOString(),
    );
    const ids = people.map((p, seat) => {
      const pid = newId();
      db.prepare("INSERT INTO people (id, group_id, name, household, seat) VALUES (?, ?, ?, ?, ?)").run(pid, id, p.name, p.household, seat);
      return pid;
    });
    return addDevice(db, ids[mine], now);
  });
}

const groupWith = (db: DB, code: string) => {
  const g = db.prepare("SELECT * FROM groups WHERE invite_code = ?").get(code) as unknown as GroupRow | undefined;
  if (!g) throw new HttpError(404, "That invite link doesn't work anymore. Ask for a new one.");
  return g;
};

export function joinView(db: DB, code: string): JoinView {
  const g = groupWith(db, code);
  const homes = JSON.parse(g.households) as string[];
  return { group: g.name, people: getPeople(db, g.id).map((p) => ({ id: p.id, name: p.name, household: homes[p.household] ?? "", taken: !!p.joined_at, hasEmail: !!p.email })) };
}

/** The first time someone says who they are. After that their name is taken, and another device needs a link. */
export function join(db: DB, code: string, personId: unknown, now: Date): string {
  return tx(db, () => {
    const p = getPeople(db, groupWith(db, code).id).find((x) => x.id === personId);
    if (!p) throw new HttpError(404, "Pick your name from the list.");
    if (p.joined_at) throw new HttpError(409, `${p.name} has already joined on another device. To use this one too, open Settings there and make a link for it.`);
    return addDevice(db, p.id, now);
  });
}
export const takenPerson = (db: DB, code: string, personId: unknown) => getPeople(db, groupWith(db, code).id).find((x) => x.id === personId && x.joined_at);

export function editGroup(db: DB, group: GroupRow, b: Record<string, unknown>) {
  const name = "name" in b ? words(b.name, "a name for the group", 40) : group.name;
  const day = "usualDay" in b ? count(b.usualDay, 0, 6) : group.usual_day;
  const time = "usualTime" in b ? b.usualTime : group.usual_time;
  if (day === null || !isTime(time)) throw new HttpError(400, "Pick a night and a time.");
  db.prepare("UPDATE groups SET name = ?, usual_day = ?, usual_time = ? WHERE id = ?").run(name, day, time, group.id);
}
/** What my household can watch. Anyone there can change it. */
export function setServices(db: DB, group: GroupRow, me: PersonRow, value: unknown) {
  if (!Array.isArray(value) || value.length > 30) throw new HttpError(400, "Pick what you have from the list.");
  const list: string[] = [];
  for (const v of value.map((x) => words(x, "the name of the service", 30))) if (!list.some((x) => serviceKey(x) === serviceKey(v))) list.push(v);
  const all = servicesOf(group);
  all[me.household] = list;
  db.prepare("UPDATE groups SET services = ? WHERE id = ?").run(JSON.stringify(all), group.id);
}
export const newInvite = (db: DB, groupId: string) => db.prepare("UPDATE groups SET invite_code = ? WHERE id = ?").run(newKey(), groupId);

export function editMe(db: DB, me: PersonRow, b: Record<string, unknown>) {
  const name = "name" in b ? words(b.name, "your name", 30) : me.name;
  const email = "email" in b ? emailOf(b.email) : me.email;
  if (getPeople(db, me.group_id).some((p) => p.id !== me.id && p.name.toLowerCase() === name.toLowerCase())) throw new HttpError(409, "Someone else in the group has that name.");
  db.prepare("UPDATE people SET name = ?, email = ? WHERE id = ?").run(name, email, me.id);
}
