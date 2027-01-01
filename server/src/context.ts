import { type DB, newId } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type GroupRow, type NightRow, type PersonRow, getGroup, getPeople, guestsOf, nightsIn } from "./rows.ts";
import { dayIn, instantOf } from "./time.ts";
import { addDays } from "../../shared/rules.ts";

/** Who is asking, which group they're in, and what day it is there. Every action takes one. */
export interface Ctx {
  db: DB;
  group: GroupRow;
  /** Null when the app itself is acting (the daily lookup, reminders). */
  me: PersonRow | null;
  now: Date;
  today: string;
  /** For a guest, the one night they're here for. Null for everyone in the group, and when the app itself is acting. */
  visit: NightRow | null;
  /** The page that's asking was opened before questions had kinds, so it's sent what it can show of them (`questionsFor`). */
  before?: boolean;
}

/** Refuses a guest with no night anymore, so there's never one asking who isn't held to a night. */
export function contextFor(db: DB, groupId: string, me: PersonRow | null, now: Date): Ctx {
  const group = getGroup(db, groupId);
  const today = dayIn(group.tz, now);
  if (!me?.guest) return { db, group, me, now, today, visit: null };
  const visit = visitOf(db, me.id, today);
  if (!visit) throw new HttpError(410, "You don't have a date coming up. Ask someone in the group for a new link.");
  return { db, group, me: guestsOf(db, visit.id).find((p) => p.id === me.id)!, now, today, visit };
}
/** The next night they're a guest for. Through the day after it, they can still read back what everyone said. */
function visitOf(db: DB, personId: string, today: string): NightRow | null {
  const nights = db.prepare("SELECT n.* FROM nights n JOIN guests g ON g.night_id = n.id WHERE g.person_id = ? AND n.on_date >= ? ORDER BY n.on_date, n.at_time").all(personId, addDays(today, -1)) as unknown as NightRow[];
  return nights.find((n) => n.on_date >= today) ?? nights.at(-1) ?? null;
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
  /**
   * The show, game or movie it's about, whose picture and name the email shows. With a night (`onNight`, or `nightId`) it shows the date and time too, and
   * this can be left out, because the night says which.
   */
  titleId?: string;
  /** A date for the email to show without attaching it to a calendar. One that's gone by the time it's sent isn't shown. */
  onNight?: string;
  /** For an email that shows the date, in place of the subject and body, which say it in words for a notification. An empty `short` is no line at all. */
  heading?: string;
  short?: string;
  /** Only for a notification, never an email. There are so many emails a day, and codes to sign in with have to fit in them. */
  pushOnly?: boolean;
}

export const everyone = (ctx: Ctx) => getPeople(ctx.db, ctx.group.id);
/** Everyone who can be there on a night: the group, and that night's guests. */
export const thereOn = (ctx: Ctx, nightId: string | undefined) => [...everyone(ctx), ...(nightId === undefined ? [] : guestsOf(ctx.db, nightId))];
/** Everyone but whoever is doing this: they can see it for themselves. */
export const others = (ctx: Ctx) => everyone(ctx).filter((p) => p.id !== ctx.me?.id);

export const hasBegun = (ctx: Ctx, n: NightRow) => instantOf(n.on_date, n.at_time, ctx.group.tz) <= ctx.now;
/** A night is over 12 hours after it began, if nobody has said how far they got. */
export const LASTS = 12 * 3_600_000;
/** It has begun and isn't over, so they may be watching or playing right now. */
export const isOnNow = (ctx: Ctx, n: NightRow) => {
  const since = ctx.now.getTime() - instantOf(n.on_date, n.at_time, ctx.group.tz).getTime();
  return since >= 0 && since < LASTS;
};
/** The nights everyone is being asked about. One that goes by before they've all answered isn't a choice anymore. */
export const askedNights = (ctx: Ctx) => nightsIn(ctx.db, ctx.group.id, "asked").filter((n) => !hasBegun(ctx, n));

/** Lines a message up for people. notices.ts sends it, as a notification or an email. */
export function tell(ctx: Ctx, people: { id: string }[], n: Notice) {
  const add = ctx.db.prepare(
    "INSERT OR IGNORE INTO notices (id, person_id, about, subject, body, button, path, night_id, title_id, on_night, heading, short, push_only, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const p of people) add.run(newId(), p.id, n.about, n.subject, n.body, n.button, n.path, n.nightId ?? null, n.titleId ?? null, n.onNight ?? null, n.heading ?? null, n.short ?? null, n.pushOnly ? 1 : 0, ctx.now.toISOString());
}
