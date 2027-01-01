import { checkCode, emailOf, keepForJoining, useUp } from "./codes.ts";
import { type DB, hash, newId, newKey, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { count, without, words } from "./actions.ts";
import { type Ctx, contextFor, everyone, others, tell } from "./context.ts";
import { before, checkWon } from "./prizes.ts";
import { nameNew, settlePrizes } from "./questions.ts";
import { type GroupRow, type PersonRow, getGroup, outfitsOf, playsOnOf, getPeople, servicesOf } from "./rows.ts";
import { isZone } from "./time.ts";
import { BOXES, freeBoxes } from "../../shared/boxes.ts";
import { MOST_SAVED, NOT_HERE_YET, type Outfit, firstOutfit, outfitFrom, sameOutfit, savedOutfit } from "../../shared/outfit.ts";
import { NIGHT_LENGTHS, PLAY_ON, serviceKey } from "../../shared/rules.ts";
import type { JoinView, Membership, SignedIn } from "../../shared/types.ts";

// Who's in the group and how their devices know them. There are no passwords: someone opens the group's invite link, gives the
// code emailed to them and adds themselves, and that device keeps a key. Any other device gets one the same way, with a code
// (codes.ts). Only hashes of keys, codes and links are stored.

const DAY = 86_400_000;
export const DEVICE_DAYS = 400;
export const EMAIL_LINK_DAYS = 30;

export function addDevice(db: DB, personId: string, now: Date): string {
  const key = newKey();
  db.prepare("INSERT INTO devices (key_hash, person_id, created_at) VALUES (?, ?, ?)").run(hash(key), personId, now.toISOString());
  return key;
}
/** Whoever has that key, in the group or a guest: ask `guest` before trusting them with anything of the group's. */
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
    if (!l) throw new HttpError(404, "That link has expired or was already used. Sign in with your email instead.");
    if (l.once) db.prepare("DELETE FROM links WHERE token_hash = ?").run(l.token_hash);
    return addDevice(db, l.person_id, now);
  });
}
export const sweepLinks = (db: DB, now: Date) => db.prepare("DELETE FROM links WHERE expires_at <= ?").run(now.toISOString());

const BOX_TAKEN = "Someone in the group has that color. Pick another.";
const boxFrom = (value: unknown, taken: number[]): number => {
  const box = count(value, 0, BOXES.length - 1);
  if (box === null) throw new HttpError(400, "Pick a color.");
  if (taken.includes(box)) throw new HttpError(409, BOX_TAKEN);
  return box;
};
/** `me` is whose it is: a prize is only for someone who has won it. */
export const outfitFor = (db: DB, me: PersonRow, value: unknown): Outfit => {
  // A page from before there were shoes, or hair had a color, doesn't send any, so theirs stay as they are.
  const { hairColor, shoes } = savedOutfit(me.outfit, me.box), outfit = outfitFrom(value && typeof value === "object" ? { hairColor, shoes, ...value } : value);
  if (!outfit) throw new HttpError(400, NOT_HERE_YET);
  checkWon(db, me, outfit);
  return outfit;
};
export const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Which of the others they watch with, or null for nobody. Asked for, never guessed: it decides who can watch what and whose turn comes next. */
export function withFrom(value: unknown, others: PersonRow[]): PersonRow | null {
  const p = value === null ? null : others.find((x) => x.id === value);
  if (p === undefined) throw new HttpError(400, "Say who watches on your TV.");
  return p;
}
/** The first household number nobody is using. */
function unused(people: PersonRow[]): number {
  let n = 0;
  while (people.some((p) => p.household === n)) n++;
  return n;
}
/** One household's answer for each, in the group's row. */
const saveHomes = (db: DB, groupId: string, column: "services" | "plays_on", lists: (string[] | null)[]) => db.prepare(`UPDATE groups SET ${column} = ? WHERE id = ?`).run(JSON.stringify(lists), groupId);
/** Once nobody is in a household, forgets what it had, since its number is used again. `to` is where the last person went. */
function leave(db: DB, groupId: string, from: number, to?: number) {
  if (getPeople(db, groupId).some((p) => p.household === from)) return;
  const group = getGroup(db, groupId);
  for (const [column, all] of [["services", servicesOf(group)], ["plays_on", playsOnOf(group)]] as const) {
    // What they said goes with them, unless the people they're joining have already said.
    if (to !== undefined) all[to] ??= all[from] ?? null;
    all[from] = null;
    saveHomes(db, groupId, column, all);
  }
}

const FULL = `This group is full. ${BOXES.length} people is the most.`;
const EMAIL_TAKEN = "Someone else in the group signs in with that email. Use another one.";

/** Puts someone in a group, as they described themselves, and answers their id. Their email has given its code by now. */
function addPerson(db: DB, groupId: string, email: string, b: Record<string, unknown>, now: Date): string {
  const people = getPeople(db, groupId);
  if (people.some((p) => p.email === email)) throw new HttpError(409, "You're already in this group. Open it to sign in.");
  if (people.length >= BOXES.length) throw new HttpError(409, FULL);
  const name = words(b.name, "your name", 30);
  const there = people.find((p) => same(p.name, name));
  if (there) {
    const back = there.email ? "sign in with the email you joined with" : "open Settings where you're already signed in and add this email, or ask someone in the group for a sign-in link";
    throw new HttpError(409, `${there.name} is already in the group. If that's you, ${back}. If not, add a last initial so people can tell you apart.`);
  }
  const household = people.length ? (withFrom(b.with, people)?.household ?? unused(people)) : 0;
  // They dress it once they're in. Until then it's made up for them, so nobody starts from a plain one, and nobody is held up by it.
  const taken = people.map((p) => p.box), free = freeBoxes(taken);
  const box = "box" in b ? boxFrom(b.box, taken) : free[Math.floor(Math.random() * free.length)];
  const outfit = JSON.stringify(firstOutfit());
  const id = newId();
  db.prepare("INSERT INTO people (id, group_id, name, household, seat, box, outfit, email, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
    id, groupId, name, household, (people.at(-1)?.seat ?? -1) + 1, box, outfit, email, now.toISOString(),
  );
  nameNew(db, groupId, id);
  useUp(db, email);
  return id;
}

/** What a group is called when whoever starts it doesn't say. */
const FIRST_NAME = "Popcornheads";
/** Starts a group with only whoever is starting it in it. Everyone else adds themselves. Answers their device's key. */
export function createGroup(db: DB, b: Record<string, unknown>, now: Date, by: string): string {
  if (!isZone(b.tz)) throw new HttpError(400, "Pick a time zone.");
  const email = emailOf(b.email);
  checkCode(db, email, b.emailCode, now, by);
  const name = typeof b.group === "string" && b.group.trim() ? words(b.group, "a name for the group", 40) : FIRST_NAME;
  return tx(db, () => {
    const id = newId();
    db.prepare("INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, name, b.tz as string, newKey(), newKey(), now.toISOString());
    const founder = addPerson(db, id, email, b, now);
    db.prepare("UPDATE groups SET started_by = ? WHERE id = ?").run(founder, id);
    return addDevice(db, founder, now);
  });
}

const groupWith = (db: DB, code: string) => {
  const g = db.prepare("SELECT * FROM groups WHERE invite_code = ?").get(code) as unknown as GroupRow | undefined;
  if (!g) throw new HttpError(404, "That invite link doesn't work anymore. Ask for a new one.");
  return g;
};

export function joinView(db: DB, code: string): JoinView {
  const g = groupWith(db, code);
  return { group: g.name, people: getPeople(db, g.id).map((p) => ({ id: p.id, name: p.name, household: p.household, box: p.box, outfit: savedOutfit(p.outfit, p.box) })) };
}

/** Someone, and the group they're in, for a person to pick which of theirs to open. */
export const membership = (db: DB, p: PersonRow): Membership => ({ id: p.id, name: p.name, box: p.box, outfit: savedOutfit(p.outfit, p.box), group: getGroup(db, p.group_id).name });

const withEmail = (db: DB, email: string) => db.prepare("SELECT * FROM people WHERE email = ? ORDER BY joined_at").all(email) as unknown as PersonRow[];

/**
 * Who else somebody is, going by the emails of who a device is signed in as: the groups they got into on another one. It's only for saying so. Getting into
 * one takes a code, since a device that came in by a link has never shown that the email is theirs. Someone with no email yet is nobody else.
 */
export const elsewhere = (db: DB, here: PersonRow[]) =>
  [...new Set(here.map((p) => p.email))].filter(Boolean).flatMap((email) => withEmail(db, email)).filter((p) => !here.some((x) => x.id === p.id));

/** Whether a code can go to an address nobody has signed in with: only when it came with an invite to a group that has room. */
export function mayGetCode(db: DB, email: string, invite: unknown) {
  if (withEmail(db, email).length) return;
  if (typeof invite !== "string") throw new HttpError(403, "Nobody has joined with that email. Check the spelling. If you're new, open the invite link your group sent you.");
  if (getPeople(db, groupWith(db, invite).id).length >= BOXES.length) throw new HttpError(409, `${FULL} If you're one of them, sign in with the email you joined with.`);
}

/**
 * Signs in whoever has that email, once they've given its code. With an invite, somebody who isn't in that group yet is told to
 * add themselves. One email can be in more than one group, and then the answer is who they could be, for them to say. The device
 * is signed in to all of them, because the code is for the email, and the first key is for the one they said. `by` is the internet connection it came from.
 */
export function signIn(db: DB, b: Record<string, unknown>, now: Date, by: string): { keys: string[] } | Exclude<SignedIn, { ok: true }> {
  const email = emailOf(b.email);
  checkCode(db, email, b.emailCode, now, by);
  const invited = typeof b.invite === "string" ? groupWith(db, b.invite).id : null;
  const all = withEmail(db, email);
  const who = all.filter((p) => !invited || p.group_id === invited);
  if (!who.length) {
    if (!invited) throw new HttpError(404, "You aren't in a group anymore. Ask for a new invite link.");
    keepForJoining(db, email, now);
    return { join: true };
  }
  const p = who.length === 1 ? who[0] : who.find((x) => x.id === b.person);
  if (!p) return { which: who.map((x) => membership(db, x)) };
  return tx(db, () => {
    useUp(db, email);
    return { keys: [p, ...all.filter((x) => x.id !== p.id)].map((x) => addDevice(db, x.id, now)) };
  });
}

/** Adds whoever opened the invite, and tells everyone else, since anyone who has the link can do this. Answers their device's key. */
export function join(db: DB, code: string, b: Record<string, unknown>, now: Date, by: string): string {
  const email = emailOf(b.email);
  checkCode(db, email, b.emailCode, now, by);
  return tx(db, () => {
    const g = groupWith(db, code);
    const id = addPerson(db, g.id, email, b, now);
    const p = getPeople(db, g.id).find((x) => x.id === id)!;
    const ctx = contextFor(db, g.id, p, now);
    tell(ctx, others(ctx), {
      about: `joined:${id}`,
      pushOnly: true,
      subject: `${p.name} joined`,
      body: `${p.name} joined. If you don't know who that is, you can remove them in Settings.`,
      button: "See who's in it",
      path: "/settings/people",
    });
    return addDevice(db, id, now);
  });
}

/**
 * Takes someone out, along with their votes, answers, ratings and what they said during shows. Anyone in the group can, because anyone with the link can get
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
    // Theirs may have been the only vote still to come.
    settlePrizes(ctx);
    tell(ctx, others(ctx), { about: `removed:${p.id}`, subject: `${p.name} isn't in the group anymore`, body: `${ctx.me!.name} removed ${p.name} from the group.`, button: "See who's in it", path: "/settings/people" });
  });
}

/**
 * Deletes a group and everything in it. Only whoever is the last one in it can, so nobody loses years of History to somebody else's tap: the others
 * have to be removed first, and each removal is told to everyone (the owner's request, 27 December 2026, for getting rid of a group made to test things).
 */
export function deleteGroup(ctx: Ctx) {
  tx(ctx.db, () => {
    if (everyone(ctx).length > 1) throw new HttpError(409, "Other people are still in this group. Remove everyone else first, then delete it.");
    ctx.db.prepare("DELETE FROM groups WHERE id = ?").run(ctx.group.id);
  });
}

export function editGroup(db: DB, group: GroupRow, b: Record<string, unknown>) {
  const name = "name" in b ? words(b.name, "a name for the group", 40) : group.name;
  const tz = "tz" in b ? b.tz : group.tz;
  if (!isZone(tz)) throw new HttpError(400, "Pick a time zone.");
  const nightMinutes = "nightMinutes" in b ? b.nightMinutes : group.night_minutes;
  if (!NIGHT_LENGTHS.includes(nightMinutes as number)) throw new HttpError(400, "Pick how long a session is.");
  const ownCountdown = "ownCountdown" in b ? b.ownCountdown : !!group.own_countdown;
  if (typeof ownCountdown !== "boolean") throw new HttpError(400, "Pick who counts down.");
  db.prepare("UPDATE groups SET name = ?, tz = ?, night_minutes = ?, own_countdown = ? WHERE id = ?").run(name, tz, nightMinutes as number, ownCountdown ? 1 : 0, group.id);
}
/** What my household can watch. Anyone in it can change it. */
export function setServices(db: DB, group: GroupRow, me: PersonRow, value: unknown) {
  if (!Array.isArray(value) || value.length > 30) throw new HttpError(400, "Pick what you have from the list.");
  const list: string[] = [];
  for (const v of value.map((x) => words(x, "the name of the service", 30))) if (!list.some((x) => serviceKey(x) === serviceKey(v))) list.push(v);
  const all = servicesOf(group);
  all[me.household] = list;
  saveHomes(db, group.id, "services", all);
}
/** What my household plays games on. Anyone in it can change it. */
export function setPlaysOn(db: DB, group: GroupRow, me: PersonRow, value: unknown) {
  if (!Array.isArray(value) || !value.every((v) => PLAY_ON.includes(v))) throw new HttpError(400, "Pick what you have from the list.");
  const all = playsOnOf(group);
  all[me.household] = PLAY_ON.filter((x) => value.includes(x));
  saveHomes(db, group.id, "plays_on", all);
}
/** Everyone with the old link stops getting dates, whoever has left the group included. */
export const newCalendar = (db: DB, groupId: string) => db.prepare("UPDATE groups SET calendar_key = ? WHERE id = ?").run(newKey(), groupId);
export const newInvite = (db: DB, groupId: string) => db.prepare("UPDATE groups SET invite_code = ? WHERE id = ?").run(newKey(), groupId);

export function editMe(db: DB, me: PersonRow, b: Record<string, unknown>) {
  tx(db, () => {
    const rest = getPeople(db, me.group_id).filter((p) => p.id !== me.id);
    const name = "name" in b ? words(b.name, "your name", 30) : me.name;
    const flag = (key: string, was: number) => (key in b ? (b[key] === true ? 1 : 0) : was);
    const emails = flag("emails", me.emails), replies = flag("pingReplies", me.ping_replies), after = flag("pingAfter", me.ping_after);
    const box = "box" in b ? boxFrom(b.box, rest.map((p) => p.box)) : me.box;
    const next = "outfit" in b ? outfitFor(db, me, b.outfit) : null;
    if (rest.some((p) => same(p.name, name))) throw new HttpError(409, "Someone else in the group has that name.");
    db.prepare("UPDATE people SET name = ?, emails = ?, ping_replies = ?, ping_after = ?, box = ? WHERE id = ?").run(name, emails, replies, after, box, me.id);
    if (next) db.prepare("UPDATE people SET outfit = ?, had_on = ? WHERE id = ?").run(JSON.stringify(next), before(me, next), me.id);
    if ("with" in b) moveIn(db, me, withFrom(b.with, rest), rest);
  });
}
/** Keeps an outfit to put back on. One they've saved already is left where it is. */
export function saveOutfit(db: DB, me: PersonRow, value: unknown) {
  const outfit = outfitFor(db, me, value);
  tx(db, () => {
    const saved = outfitsOf(db, me);
    if (saved.some((x) => sameOutfit(x.outfit, outfit))) return;
    if (saved.length >= MOST_SAVED) throw new HttpError(409, `You have ${MOST_SAVED} saved outfits, which is the most. Remove one, then add this one.`);
    db.prepare("INSERT INTO outfits (id, person_id, outfit) VALUES (?, ?, ?)").run(newId(), me.id, JSON.stringify(outfit));
  });
}
export const removeOutfit = (db: DB, me: PersonRow, id: string) => db.prepare("DELETE FROM outfits WHERE id = ? AND person_id = ?").run(id, me.id);
/** Refuses an email that someone else in the group has, since it's how a device knows which of them it is. */
export function emailIsFree(db: DB, me: PersonRow, email: string) {
  if (getPeople(db, me.group_id).some((p) => p.id !== me.id && p.email === email)) throw new HttpError(409, EMAIL_TAKEN);
}
/** Adds or changes the email they sign in with, once it has given its code. */
export function setEmail(db: DB, me: PersonRow, b: Record<string, unknown>, now: Date, by: string) {
  const email = emailOf(b.email);
  checkCode(db, email, b.emailCode, now, by);
  emailIsFree(db, me, email);
  tx(db, () => {
    db.prepare("UPDATE people SET email = ? WHERE id = ?").run(email, me.id);
    useUp(db, email);
  });
}
/** Only they move. Anyone they were with stays together. */
function moveIn(db: DB, me: PersonRow, other: PersonRow | null, rest: PersonRow[]) {
  if (other ? other.household === me.household : !rest.some((p) => p.household === me.household)) return;
  const to = other?.household ?? unused([me, ...rest]);
  db.prepare("UPDATE people SET household = ? WHERE id = ?").run(to, me.id);
  leave(db, me.group_id, me.household, to);
}
