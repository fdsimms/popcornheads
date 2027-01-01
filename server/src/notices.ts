import type { DB } from "./db.ts";
import { type Ctx, type Notice, askedNights, contextFor, everyone, tell } from "./context.ts";
import { oneNight } from "./calendar.ts";
import { type Mailer, NoneLeft, type Ticket, compose } from "./mail.ts";
import { isPicture } from "./sources.ts";
import { EMAIL_LINK_DAYS, addLink } from "./members.ts";
import { A_DAY, type Iphone, type Push, type PushSender, devicesOf, iphonesOf } from "./push.ts";
import { type NightRow, type PersonRow, getGroup, getTitle, nightsIn, whatOn } from "./rows.ts";
import { dayIn, instantOf, timeIn } from "./time.ts";
import { addDays, dayText, fullName, timeText } from "../../shared/rules.ts";

// Sends what actions.ts lines up: a notification to every device that has them on, otherwise an email. Someone with neither sees
// it when they open the app. Texts would go here too, as a third way.

interface Row extends Pick<Notice, "about" | "subject" | "body" | "button" | "path"> {
  id: string;
  person_id: string;
  night_id: string | null;
  title_id: string | null;
  on_night: string | null;
  heading: string | null;
  short: string | null;
  tries: number;
  push_only: number;
}

const MINUTE = 60_000;
/** How long one that couldn't be sent waits before each try, in minutes, and the last of them from then on. */
const WAITS = [1, 5, 15, 60];
/** Nobody wants to hear of it later than this. */
const GIVE_UP = 24 * 60 * MINUTE;
let sending = false;
/** More was lined up while some were being sent. */
let more = false;

export async function sendNotices(db: DB, mailer: Mailer, push: PushSender, webUrl: string, now: Date): Promise<void> {
  more = true;
  // One at a time, or two sweeps close together would send the same thing twice.
  if (sending) return;
  sending = true;
  try {
    while (more) {
      more = false;
      await sendWaiting(db, mailer, push, webUrl, now);
    }
  } finally {
    sending = false;
  }
}

async function sendWaiting(db: DB, mailer: Mailer, push: PushSender, webUrl: string, now: Date) {
  const waiting = db.prepare("SELECT * FROM notices WHERE sent_at IS NULL AND created_at > ? AND (next_at IS NULL OR next_at <= ?) ORDER BY created_at, rowid").all(new Date(now.getTime() - GIVE_UP).toISOString(), now.toISOString()) as unknown as Row[];
  for (const n of waiting) {
    const p = db.prepare("SELECT * FROM people WHERE id = ?").get(n.person_id) as unknown as PersonRow | undefined;
    if (!p) continue;
    const group = getGroup(db, p.group_id);
    try {
      if (!(n.tries && isLate(db, n, group.tz, now))) {
        const { got, failed } = await pushAll(db, push, n.person_id, { title: n.subject, body: n.body, url: `${webUrl}${n.path}` });
        if (!got && p.email && p.emails && !n.push_only) {
          // Works for a month, on any device, so the email can be opened wherever they read it.
          // It says who it's for, so a device that's in several groups opens the one it's about.
          const token = addLink(db, p.id, now, EMAIL_LINK_DAYS, false);
          const link = (path: string) => `${webUrl}/in/${token}?as=${p.id}&to=${encodeURIComponent(path)}`;
          const ics = n.night_id ? (oneNight(db, n.night_id, now, webUrl) ?? undefined) : undefined;
          const ticket = ticketFor(db, p.group_id, n, now);
          // The shorter words only make sense beside the date they leave out.
          const dated = !!ticket?.date;
          await mailer.send(compose(webUrl, p.email, group.name, {
            subject: n.subject, body: n.body, button: n.button, href: link(n.path), off: link("/settings/notifications"), ics, ticket, key: `notice-${n.id}`,
            heading: (dated && n.heading) || undefined, short: dated ? (n.short ?? undefined) : undefined,
          }));
        } else if (!got && failed) throw failed;
      }
      db.prepare("UPDATE notices SET sent_at = ? WHERE id = ?").run(now.toISOString(), n.id);
    } catch (e) {
      const wait = now.getTime() + WAITS[Math.min(n.tries, WAITS.length - 1)] * MINUTE, until = e instanceof NoneLeft ? (e.until?.getTime() ?? 0) : 0;
      db.prepare("UPDATE notices SET tries = tries + 1, next_at = ? WHERE id = ?").run(new Date(Math.max(wait, until)).toISOString(), n.id);
      console.error("Couldn't send a message:", e instanceof Error ? e.message : e);
    }
  }
}

/** It's about a date that has begun since, and what there was to say about it is no use anymore. */
function isLate(db: DB, n: Row, tz: string, now: Date): boolean {
  const night = db.prepare("SELECT on_date, at_time FROM nights WHERE id = ?").get(n.on_night ?? n.night_id) as Pick<NightRow, "on_date" | "at_time"> | undefined;
  return !!night && instantOf(night.on_date, night.at_time, tz) <= now;
}

/** The picture, name and date the email shows, for a message that's about one thing. */
function ticketFor(db: DB, groupId: string, n: Row, now: Date): Ticket | undefined {
  const night = db.prepare("SELECT * FROM nights WHERE id = ? AND group_id = ?").get(n.on_night ?? n.night_id, groupId) as unknown as NightRow | undefined;
  const t = getTitle(db, groupId, n.title_id ?? night?.instead_id ?? night?.title_id);
  if (!t) return undefined;
  const today = dayIn(getGroup(db, groupId).tz, now);
  return {
    name: t.name,
    season: t.season,
    picture: isPicture(t.art) ? t.art : null,
    date: night && dayText(night.on_date, today),
    time: night && timeText(night.at_time),
  };
}

/** To every device of theirs that has them on. True once at least one has it. */
export const pushTo = async (db: DB, push: PushSender, personId: string, p: Push, goodFor = A_DAY): Promise<boolean> => (await pushAll(db, push, personId, p, goodFor)).got;
/** The same, with what went wrong for a device that may still get it later. */
async function pushAll(db: DB, push: PushSender, personId: string, p: Push, goodFor = A_DAY): Promise<{ got: boolean; failed: unknown }> {
  const { publicKey, iphones } = push;
  let got = false, failed: unknown;
  /** `send` answers false for one that's gone for good. */
  const each = async <T>(all: T[], send: (to: T) => Promise<boolean>, drop: (to: T) => unknown) => {
    for (const to of all) {
      try {
        if (await send(to)) got = true;
        else drop(to);
      } catch (e) {
        failed = e;
        console.error("Couldn't send a notification:", e instanceof Error ? e.message : e);
      }
    }
  };
  if (publicKey) await each(devicesOf(db, personId), (d) => push.send(d, p, goodFor), (d) => db.prepare("DELETE FROM push_devices WHERE endpoint = ?").run(d.endpoint));
  if (iphones) {
    const send = async (d: Iphone) => {
      const took = await iphones.notify(d, p, goodFor);
      if (took && took.test !== d.test) db.prepare("UPDATE iphones SET test = ? WHERE token = ?").run(took.test ? 1 : 0, d.token);
      return !!took;
    };
    await each(iphonesOf(db, personId), send, (d) => db.prepare("DELETE FROM iphones WHERE token = ?").run(d.token));
  }
  return { got, failed };
}

/** For something that only matters this minute, like a pause. It isn't lined up with `tell`, because late, or by email, it would be wrong. */
export const pushNow = (db: DB, push: PushSender, people: { id: string }[], p: Push) => Promise.all(people.map((x) => pushTo(db, push, x.id, p, 60)));

/** When the day's reminder goes out. */
const REMIND_AT = "10:00";

/** Two days after a night, when nobody has picked the next one. Asked once, so it's never a nag. One that nobody wrote down was still a night. */
function askForNext(ctx: Ctx) {
  const { db, group } = ctx;
  if (askedNights(ctx).length) return;
  const last = [...nightsIn(db, group.id, "done"), ...nightsIn(db, group.id, "set")].sort((a, b) => a.on_date.localeCompare(b.on_date)).at(-1);
  if (!last || last.on_date > addDays(ctx.today, -2)) return;
  const t = getTitle(db, group.id, last.title_id);
  if (!t || (t.status !== "now" && t.status !== "aside") || t.on_break) return;
  tell(ctx, everyone(ctx), { about: `next:${last.id}`, titleId: t.id, subject: "When's the next one?", body: `There's no date set for ${fullName(t)} yet. Say which dates you can make, and everyone else gets asked.`, button: "Pick dates", path: "/nights" });
}

/** "Tonight at 8:30", to everyone who hasn't said they can't make it. */
export function remind(db: DB, now: Date) {
  for (const { id } of db.prepare("SELECT id FROM groups").all() as { id: string }[]) {
    const ctx = contextFor(db, id, null, now);
    if (timeIn(ctx.group.tz, now) < REMIND_AT) continue;
    askForNext(ctx);
    for (const n of nightsIn(db, id, "set")) {
      if (n.on_date !== dayIn(ctx.group.tz, now) || instantOf(n.on_date, n.at_time, ctx.group.tz) <= now) continue;
      // One that was set later than that today was news a moment ago.
      const told = db.prepare("SELECT MAX(created_at) AS at FROM notices WHERE about = ?").get(`set:${n.id}`) as { at: string | null };
      if (told.at && told.at >= instantOf(n.on_date, REMIND_AT, ctx.group.tz).toISOString()) continue;
      const t = getTitle(db, id, n.instead_id) ?? getTitle(db, id, n.title_id)!;
      const what = whatOn(t, n);
      const out = new Set((db.prepare("SELECT person_id FROM night_answers WHERE night_id = ? AND can = 0").all(n.id) as { person_id: string }[]).map((a) => a.person_id));
      tell(ctx, everyone(ctx).filter((p) => !out.has(p.id)), {
        about: `tonight:${n.id}`,
        onNight: n.id,
        short: [what && `${what}.`, t.where_on && `It's on ${t.where_on}.`].filter(Boolean).join(" "),
        subject: `Today at ${timeText(n.at_time)}`,
        body: `${fullName(t)}, today at ${timeText(n.at_time)}.${what ? ` ${what}.` : ""}${t.where_on ? ` It's on ${t.where_on}.` : ""}`,
        button: "Say you're in",
        path: "/",
      });
    }
  }
}
