import { type DB, hash, newId, newKey, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { count, without, words } from "./actions.ts";
import { type Ctx, contextFor, everyone, others, tell } from "./context.ts";
import { type GroupRow, type PersonRow, getGroup, getPeople, servicesOf } from "./rows.ts";
import { isZone } from "./time.ts";
import { BOXES } from "../../shared/boxes.ts";
import { serviceKey } from "../../shared/rules.ts";
import type { JoinView } from "../../shared/types.ts";

// Who's in the group and how their devices know them. There are no accounts or passwords: someone opens the group's invite
// link and adds themselves, and that device keeps a key. Only hashes of keys and links are stored.

const DAY = 86_400_000;
export const DEVICE_DAYS = 400;
export const EMAIL_LINK_DAYS = 30;

export const emailOf = (value: unknown): string => {
  const s = typeof value === "string" ? value.trim() : "";
  if (s && (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(s) || s.length > 200)) throw new HttpError(400, "That doesn't look like an email address.");
  return s;
};

export function addDevice(db: DB, personId: string, now: Date): string {
  const key = newKey();
  db.prepare("INSERT INTO devices (key_hash, person_id, created_at) VALUES (?, ?, ?)").run(hash(key), personId, now.toISOString());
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

const BOX_TAKEN = "Someone in the group has that box. Pick another.";
const boxFrom = (value: unknown, taken: number[]): number => {
  const box = count(value, 0, BOXES.length - 1);
  if (box === null) throw new HttpError(400, "Pick a box.");
  if (taken.includes(box)) throw new HttpError(409, BOX_TAKEN);
  return box;
};
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Which of the others they watch with, or null for nobody. Asked for, never guessed: it decides who can watch what and whose turn comes next. */
function withFrom(value: unknown, others: PersonRow[]): PersonRow | null {
  const p = value === null ? null : others.find((x) => x.id === value);
  if (p === undefined) throw new HttpError(400, "Say who you watch with.");
  return p;
}
/** The first household number nobody is using. */
function unused(people: PersonRow[]): number {
  let n = 0;
  while (people.some((p) => p.household === n)) n++;
  return n;
}
const saveServices = (db: DB, groupId: string, services: (string[] | null)[]) => db.prepare("UPDATE groups SET services = ? WHERE id = ?").run(JSON.stringify(services), groupId);
/** Once nobody is in a household, forgets what it could watch, since its number is used again. `to` is where the last person went. */
function leave(db: DB, groupId: string, from: number, to?: number) {
  if (getPeople(db, groupId).some((p) => p.household === from)) return;
  const all = servicesOf(getGroup(db, groupId));
  // What they said goes with them, unless the people they're joining have already said.
  if (to !== undefined) all[to] ??= all[from] ?? null;
  all[from] = null;
  saveServices(db, groupId, all);
}

/** Puts someone in a group, as they described themselves, and answers their id. */
function addPerson(db: DB, groupId: string, b: Record<string, unknown>, now: Date): string {
  const people = getPeople(db, groupId);
  if (people.length >= BOXES.length) throw new HttpError(409, `This group is full. ${BOXES.length} people is the most.`);
  const name = words(b.name, "your name", 30);
  const there = people.find((p) => same(p.name, name));
  if (there) throw new HttpError(409, `${there.name} is already in the group. If that's you, tap "I've already joined". If not, add a last initial so people can tell you apart.`);
  const household = people.length ? (withFrom(b.with, people)?.household ?? unused(people)) : 0;
  const box = boxFrom(b.box, people.map((p) => p.box));
  const id = newId();
  db.prepare("INSERT INTO people (id, group_id, name, household, seat, box, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    id, groupId, name, household, (people.at(-1)?.seat ?? -1) + 1, box, now.toISOString(),
  );
  return id;
}

/** What a group is called until somebody changes it in Settings. */
const FIRST_NAME = "Popcornheads";
/** Starts a group with only whoever is starting it in it. Everyone else adds themselves. Answers their device's key. */
export function createGroup(db: DB, b: Record<string, unknown>, now: Date): string {
  if (!isZone(b.tz)) throw new HttpError(400, "Pick a time zone.");
  return tx(db, () => {
    const id = newId();
    db.prepare("INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, FIRST_NAME, b.tz as string, newKey(), newKey(), now.toISOString());
    return addDevice(db, addPerson(db, id, b, now), now);
  });
}

const groupWith = (db: DB, code: string) => {
  const g = db.prepare("SELECT * FROM groups WHERE invite_code = ?").get(code) as unknown as GroupRow | undefined;
  if (!g) throw new HttpError(404, "That invite link doesn't work anymore. Ask for a new one.");
  return g;
};

export function joinView(db: DB, code: string): JoinView {
  const g = groupWith(db, code);
  return { group: g.name, people: getPeople(db, g.id).map((p) => ({ id: p.id, name: p.name, household: p.household, box: p.box, hasEmail: !!p.email })) };
}

/** Adds whoever opened the invite, and tells everyone else, since anyone who has the link can do this. Answers their device's key. */
export function join(db: DB, code: string, b: Record<string, unknown>, now: Date): string {
  return tx(db, () => {
    const g = groupWith(db, code);
    const id = addPerson(db, g.id, b, now);
    const p = getPeople(db, g.id).find((x) => x.id === id)!;
    const ctx = contextFor(db, g.id, p, now);
    tell(ctx, others(ctx), {
      about: `joined:${id}`,
      subject: `${p.name} joined`,
      body: `${p.name} joined. If you don't know who that is, you can remove them in Settings.`,
      button: "See who's in it",
      path: "/settings",
    });
    return addDevice(db, id, now);
  });
}
export const personIn = (db: DB, code: string, personId: unknown) => getPeople(db, groupWith(db, code).id).find((x) => x.id === personId);

/**
 * Takes someone out, along with their votes, answers and ratings. Anyone in the group can, because anyone with the link can get
 * in. What they added stays, and then belongs to nobody.
 */
export function removePerson(ctx: Ctx, id: string) {
  tx(ctx.db, () => {
    const p = everyone(ctx).find((x) => x.id === id);
    if (!p) throw new HttpError(404, "That person isn't in the group anymore.");
    if (p.id === ctx.me!.id) throw new HttpError(409, "You can't remove yourself. Ask someone else in the group to.");
    without(ctx, p, () => {
      ctx.db.prepare("DELETE FROM people WHERE id = ?").run(p.id);
      leave(ctx.db, ctx.group.id, p.household);
    });
    tell(ctx, others(ctx), { about: `removed:${p.id}`, subject: `${p.name} isn't in the group anymore`, body: `${ctx.me!.name} removed ${p.name} from the group.`, button: "See who's in it", path: "/settings" });
  });
}

export function editGroup(db: DB, group: GroupRow, b: Record<string, unknown>) {
  const name = "name" in b ? words(b.name, "a name for the group", 40) : group.name;
  const tz = "tz" in b ? b.tz : group.tz;
  if (!isZone(tz)) throw new HttpError(400, "Pick a time zone.");
  db.prepare("UPDATE groups SET name = ?, tz = ? WHERE id = ?").run(name, tz, group.id);
}
/** What my household can watch. Anyone in it can change it. */
export function setServices(db: DB, group: GroupRow, me: PersonRow, value: unknown) {
  if (!Array.isArray(value) || value.length > 30) throw new HttpError(400, "Pick what you have from the list.");
  const list: string[] = [];
  for (const v of value.map((x) => words(x, "the name of the service", 30))) if (!list.some((x) => serviceKey(x) === serviceKey(v))) list.push(v);
  const all = servicesOf(group);
  all[me.household] = list;
  saveServices(db, group.id, all);
}
export const newInvite = (db: DB, groupId: string) => db.prepare("UPDATE groups SET invite_code = ? WHERE id = ?").run(newKey(), groupId);

export function editMe(db: DB, me: PersonRow, b: Record<string, unknown>) {
  tx(db, () => {
    const rest = getPeople(db, me.group_id).filter((p) => p.id !== me.id);
    const name = "name" in b ? words(b.name, "your name", 30) : me.name;
    const email = "email" in b ? emailOf(b.email) : me.email;
    const box = "box" in b ? boxFrom(b.box, rest.map((p) => p.box)) : me.box;
    if (rest.some((p) => same(p.name, name))) throw new HttpError(409, "Someone else in the group has that name.");
    db.prepare("UPDATE people SET name = ?, email = ?, box = ? WHERE id = ?").run(name, email, box, me.id);
    if ("with" in b) moveIn(db, me, withFrom(b.with, rest), rest);
  });
}
/** Only they move. Anyone they were with stays together. */
function moveIn(db: DB, me: PersonRow, other: PersonRow | null, rest: PersonRow[]) {
  if (other ? other.household === me.household : !rest.some((p) => p.household === me.household)) return;
  const to = other?.household ?? unused([me, ...rest]);
  db.prepare("UPDATE people SET household = ? WHERE id = ?").run(to, me.id);
  leave(db, me.group_id, me.household, to);
}
