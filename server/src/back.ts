import { type DB } from "./db.ts";
import { contextFor, everyone, tell } from "./context.ts";
import type { TitleRow } from "./rows.ts";
import type { Sources } from "./sources.ts";
import { timeIn } from "./time.ts";
import { addDays, fullName } from "../../shared/rules.ts";

// When a show that's on, and isn't pinned, has new episodes again. `titles.back_on` is a day ('2027-02-04') when it was looked up, and a month
// ('2027-02') when somebody said, which only stands while there's no day to go by. On the day, everyone is told.

/** When everyone is told, on the day. Nobody wants it at midnight. */
const TELL_AT = "09:00";
/** Episodes that are no further apart than this are the same run of them, even with a week off in the middle. */
const SAME_RUN = 15;

/** `only` keeps it to one group, for what was just set aside. */
export async function checkBack(db: DB, sources: Sources, now: () => Date, only?: string) {
  const since = new Date(now().getTime() - 20 * 3_600_000).toISOString();
  const due = db
    .prepare(`SELECT * FROM titles WHERE status = 'aside' AND source = 'tvmaze' AND (out_looked_at IS NULL OR out_looked_at < ?)${only ? " AND group_id = ?" : ""}`)
    .all(since, ...(only ? [only] : [])) as unknown as TitleRow[];
  for (const t of due) {
    const show = await sources.show(t.source_id!).catch((e) => (console.error("Couldn't look up when it's back:", e instanceof Error ? e.message : e), null));
    if (!show) continue;
    const { today } = contextFor(db, t.group_id, null, now());
    const episodes = show.seasons.find((s) => s.number === (t.season ?? 1))?.episodes ?? [];
    const on = (n: number) => episodes.find((e) => e.number === n)?.on ?? null;
    const next = on(t.watched + 1), last = on(t.watched), day = next && next > today ? next : null;
    // A day that was looked up and has been taken back goes. One that has come stays, to say that they're out.
    db.prepare("UPDATE titles SET out_looked_at = ?, back_on = CASE WHEN ? IS NOT NULL THEN ? WHEN length(back_on) = 10 AND back_on > ? THEN NULL ELSE back_on END, back_weekly = CASE WHEN ? IS NOT NULL THEN ? ELSE back_weekly END WHERE id = ? AND status = 'aside'")
      .run(now().toISOString(), day, day, today, day, day && last && addDays(last, SAME_RUN) >= day ? 1 : 0, t.id);
  }
  const waiting = db.prepare(`SELECT * FROM titles WHERE status = 'aside' AND length(back_on) = 10 AND back_weekly = 0${only ? " AND group_id = ?" : ""}`).all(...(only ? [only] : [])) as unknown as TitleRow[];
  for (const t of waiting) {
    const ctx = contextFor(db, t.group_id, null, now());
    if (t.back_on! > ctx.today || timeIn(ctx.group.tz, ctx.now) < TELL_AT) continue;
    // A break is over once there are new episodes.
    db.prepare("UPDATE titles SET on_break = 0 WHERE id = ?").run(t.id);
    // Told once for each day it's back, however often this runs.
    tell(ctx, everyone(ctx), {
      about: `back:${t.id}:${t.back_on}`,
      titleId: t.id,
      subject: `${t.name} is back`,
      body: `New episodes of ${fullName(t)} are out. Pick dates when you're ready.`,
      button: "Take a look",
      path: "/",
    });
  }
}
