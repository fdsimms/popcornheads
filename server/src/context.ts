import { type DB, newId } from "./db.ts";
import { type GroupRow, type PersonRow, getGroup, getPeople } from "./rows.ts";
import { dayIn } from "./time.ts";

/** Who is asking, which group they're in, and what day it is there. Every action takes one. */
export interface Ctx {
  db: DB;
  group: GroupRow;
  /** Null when the app itself is acting (the daily lookup, reminders). */
  me: PersonRow | null;
  now: Date;
  today: string;
}

export function contextFor(db: DB, groupId: string, me: PersonRow | null, now: Date): Ctx {
  const group = getGroup(db, groupId);
  return { db, group, me, now, today: dayIn(group.tz, now) };
}

export interface Notice {
  /** What it's about. A person is only ever told once about the same thing. */
  about: string;
  subject: string;
  body: string;
  button: string;
  /** The screen it opens, as a path in the app ("/vote"). */
  path: string;
  /** A night to attach to the email as a calendar event. */
  nightId?: string;
}

/** Everyone who has joined, less whoever is doing this: they can see it for themselves. */
export const others = (ctx: Ctx) => joined(ctx).filter((p) => p.id !== ctx.me?.id);
export const joined = (ctx: Ctx) => getPeople(ctx.db, ctx.group.id).filter((p) => p.joined_at);

/** Lines a message up for people. notices.ts sends it, as a notification or an email. */
export function tell(ctx: Ctx, people: { id: string }[], n: Notice) {
  const add = ctx.db.prepare(
    "INSERT OR IGNORE INTO notices (id, person_id, about, subject, body, button, path, night_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const p of people) add.run(newId(), p.id, n.about, n.subject, n.body, n.button, n.path, n.nightId ?? null, ctx.now.toISOString());
}
