import type { DB } from "./db.ts";
import { type Ctx, type Notice, askedNights, contextFor, everyone, tell } from "./context.ts";
import { oneNight } from "./calendar.ts";
import { type Mailer, compose } from "./mail.ts";
import { EMAIL_LINK_DAYS, addLink } from "./members.ts";
import { A_DAY, type Iphone, type Push, type PushSender, devicesOf, iphonesOf } from "./push.ts";
import { type PersonRow, getGroup, getTitle, nightsIn, whatOn } from "./rows.ts";
import { dayIn, instantOf, timeIn } from "./time.ts";
import { addDays, fullName, timeText } from "../../shared/rules.ts";

// Sends what actions.ts lines up: a notification to every device that has them on, otherwise an email. Someone with neither sees
// it when they open the app. Texts would go here too, as a third way.

interface Row extends Omit<Notice, "nightId"> {
  id: string;
  person_id: string;
  night_id: string | null;
  tries: number;
}

const MOST_TRIES = 5;
let sending = false;

export async function sendNotices(db: DB, mailer: Mailer, push: PushSender, webUrl: string, now: Date): Promise<void> {
  // One at a time, or two sweeps close together would send the same thing twice.
  if (sending) return;
  sending = true;
  try {
    const waiting = db.prepare("SELECT * FROM notices WHERE sent_at IS NULL AND tries < ? ORDER BY created_at, rowid").all(MOST_TRIES) as unknown as Row[];
    for (const n of waiting) {
      const p = db.prepare("SELECT * FROM people WHERE id = ?").get(n.person_id) as unknown as PersonRow | undefined;
      if (!p) continue;
      try {
        if (!(await notify(db, push, webUrl, n)) && p.email && p.emails) {
          const group = getGroup(db, p.group_id);
          // Works for a month, on any device, so the email can be opened wherever they read it.
          // It says who it's for, so a device that's in several groups opens the one it's about.
          const link = `${webUrl}/in/${addLink(db, p.id, now, EMAIL_LINK_DAYS, false)}?as=${p.id}&to=${encodeURIComponent(n.path)}`;
          const ics = n.night_id ? (oneNight(db, n.night_id, now, webUrl) ?? undefined) : undefined;
          await mailer.send(compose(p.email, group.name, { subject: n.subject, body: n.body, button: n.button, href: link, ics }));
        }
        db.prepare("UPDATE notices SET sent_at = ? WHERE id = ?").run(now.toISOString(), n.id);
      } catch (e) {
        db.prepare("UPDATE notices SET tries = tries + 1 WHERE id = ?").run(n.id);
        console.error("Couldn't send a message:", e instanceof Error ? e.message : e);
      }
    }
  } finally {
    sending = false;
  }
}

/** True once at least one of their devices has it. */
async function notify(db: DB, push: PushSender, webUrl: string, n: Row): Promise<boolean> {
  return pushTo(db, push, n.person_id, { title: n.subject, body: n.body, url: `${webUrl}${n.path}` });
}

/** To every device of theirs that has them on. True once at least one has it. */
export async function pushTo(db: DB, push: PushSender, personId: string, p: Push, goodFor = A_DAY): Promise<boolean> {
  const { publicKey, iphones } = push;
  let got = false;
  /** `send` answers false for one that's gone for good. */
  const each = async <T>(all: T[], send: (to: T) => Promise<boolean>, drop: (to: T) => unknown) => {
    for (const to of all) {
      try {
        if (await send(to)) got = true;
        else drop(to);
      } catch (e) {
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
  return got;
}

/** For something that only matters this minute, like a pause. It isn't lined up with `tell`, because late, or by email, it would be wrong. */
export const pushNow = (db: DB, push: PushSender, people: { id: string }[], p: Push) => Promise.all(people.map((x) => pushTo(db, push, x.id, p, 60)));

/** When the day's reminder goes out. */
const REMIND_AT = "10:00";

/** Two days after a night, when nobody has picked the next one. Asked once, so it's never a nag. */
function askForNext(ctx: Ctx) {
  const { db, group } = ctx;
  if (askedNights(ctx).length || nightsIn(db, group.id, "set").length) return;
  const last = nightsIn(db, group.id, "done").at(-1);
  if (!last || last.on_date > addDays(ctx.today, -2)) return;
  const t = getTitle(db, group.id, last.title_id);
  if (!t || (t.status !== "now" && t.status !== "aside") || t.on_break) return;
  tell(ctx, everyone(ctx), { about: `next:${last.id}`, subject: "When's the next night?", body: `There's no night set for ${fullName(t)} yet. Say which nights you can make, and everyone else gets asked.`, button: "Pick nights", path: "/nights" });
}

/** "Tonight at 8:30", to everyone who hasn't said they can't make it. */
export function remind(db: DB, now: Date) {
  for (const { id } of db.prepare("SELECT id FROM groups").all() as { id: string }[]) {
    const ctx = contextFor(db, id, null, now);
    if (timeIn(ctx.group.tz, now) < REMIND_AT) continue;
    askForNext(ctx);
    for (const n of nightsIn(db, id, "set")) {
      if (n.on_date !== dayIn(ctx.group.tz, now) || instantOf(n.on_date, n.at_time, ctx.group.tz) <= now) continue;
      const t = getTitle(db, id, n.instead_id) ?? getTitle(db, id, n.title_id)!;
      const what = whatOn(t, n);
      const out = new Set((db.prepare("SELECT person_id FROM night_answers WHERE night_id = ? AND can = 0").all(n.id) as { person_id: string }[]).map((a) => a.person_id));
      tell(ctx, everyone(ctx).filter((p) => !out.has(p.id)), {
        about: `tonight:${n.id}`,
        subject: `Tonight at ${timeText(n.at_time)}`,
        body: `${fullName(t)}, tonight at ${timeText(n.at_time)}.${what ? ` ${what}.` : ""}${t.where_on ? ` It's on ${t.where_on}.` : ""}`,
        button: "Say you're in",
        path: "/",
      });
    }
  }
}
