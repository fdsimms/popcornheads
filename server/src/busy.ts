import type { Ctx } from "./context.ts";
import { contextFor } from "./context.ts";
import type { DB } from "./db.ts";
import { HttpError } from "./errors.ts";
import { MOST_EVENTS, type Span, readIcs } from "./ics.ts";
import { instantOf, momentIn } from "./time.ts";
import { type Busy, CALENDAR_HOSTS, DAYS_AHEAD, clashes } from "../../shared/busy.ts";
import { addDays } from "../../shared/rules.ts";
import type { MyCalendar } from "../../shared/types.ts";

// What people have on in their own calendars, from a private link or from the iPhone app (shared/busy.ts has the rules).

/** Reads what's at a calendar link. Absent in the demo, which has nowhere to read from. */
export type ReadLink = (url: string) => Promise<string>;

type Source = "link" | "phone";
interface Row {
  person_id: string;
  source: Source;
  url: string | null;
  events: string;
  read_at: string;
  failed: number;
}
const rowsOf = (db: DB, personId: string) => db.prepare("SELECT * FROM calendars WHERE person_id = ?").all(personId) as unknown as Row[];

/** How often a link is read again. */
const STALE = 15 * 60_000;
const MOST_BYTES = 5_000_000;

const allowed = (u: URL) => u.protocol === "https:" && !u.port && !u.username && CALENDAR_HOSTS.some((h) => (h.startsWith(".") ? u.hostname.endsWith(h) : u.hostname === h));

/** The address to read, from what somebody pasted. */
export function linkOf(pasted: unknown): string {
  const text = typeof pasted === "string" ? pasted.trim().replace(/^webcals?:/i, "https:") : "";
  let u: URL | null = null;
  try {
    u = new URL(text);
  } catch {
    // Said below.
  }
  if (!u || text.length > 1000 || !allowed(u)) throw new HttpError(400, "That isn't a calendar link this app can read. Paste a private calendar link from Google, iCloud or Outlook.");
  return u.href;
}

/** Only ever goes to the places a calendar link can be from, redirects included. */
export const readLink: ReadLink = async (url) => {
  const signal = AbortSignal.timeout(10_000);
  for (let at = new URL(url), hops = 0; hops < 4; hops++) {
    if (!allowed(at)) break;
    const res = await fetch(at, { redirect: "manual", signal });
    const to = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && to) {
      at = new URL(to, at);
      continue;
    }
    if (!res.ok || !res.body) break;
    const parts: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      size += r.value.length;
      if (size > MOST_BYTES) throw new Error("too big");
      parts.push(r.value);
    }
    return Buffer.concat(parts).toString("utf8");
  }
  throw new Error("couldn't read it");
};

const horizon = (now: Date) => [new Date(now.getTime() - 86_400_000), new Date(now.getTime() + DAYS_AHEAD * 86_400_000)] as const;

const keep = (db: DB, personId: string, source: Source, url: string | null, events: Span[], now: Date) =>
  db.prepare(
    "INSERT INTO calendars (person_id, source, url, events, read_at, failed) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT (person_id, source) DO UPDATE SET url = excluded.url, events = excluded.events, read_at = excluded.read_at, failed = 0",
  ).run(personId, source, url, JSON.stringify(events), now.toISOString());

export async function connectLink(ctx: Ctx, read: ReadLink | undefined, pasted: unknown, ours: string) {
  if (!read) throw new HttpError(400, "The demo can't connect a calendar.");
  const url = linkOf(pasted);
  let events: Span[];
  try {
    events = readIcs(await read(url), ctx.group.tz, ...horizon(ctx.now), ours);
  } catch {
    throw new HttpError(502, "Couldn't read a calendar at that link. Check that you copied all of it, then try again.");
  }
  keep(ctx.db, ctx.me!.id, "link", url, events, ctx.now);
}

/** What the iPhone app read: when, never what. */
export function keepPhone(ctx: Ctx, events: unknown) {
  if (!Array.isArray(events)) throw new HttpError(400, "Couldn't read what's on your phone's calendar. Try again.");
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const time = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?Z$/;
  const spans = events.slice(0, MOST_EVENTS).flatMap((e: { start?: unknown; end?: unknown }) => {
    const { start, end } = e ?? {};
    const is = (shape: RegExp, x: unknown): x is string => typeof x === "string" && shape.test(x) && !Number.isNaN(Date.parse(x));
    return (is(day, start) && is(day, end)) || (is(time, start) && is(time, end)) ? [{ start, end, title: "" }] : [];
  });
  keep(ctx.db, ctx.me!.id, "phone", null, spans, ctx.now);
}

export function disconnect(ctx: Ctx, source: unknown) {
  ctx.db.prepare("DELETE FROM calendars WHERE person_id = ? AND source = ?").run(ctx.me!.id, source === "phone" ? "phone" : "link");
}

/** Reads again every link that hasn't been for a while. One that can't be read keeps what it had, and says so. */
export async function readLinks(db: DB, read: ReadLink, now: () => Date, ours: string) {
  const due = db.prepare("SELECT c.*, p.group_id FROM calendars c JOIN people p ON p.id = c.person_id WHERE c.source = 'link' AND c.read_at < ?").all(new Date(now().getTime() - STALE).toISOString()) as unknown as (Row & { group_id: string })[];
  for (const row of due) {
    const { group } = contextFor(db, row.group_id, null, now());
    let events: string | null = null;
    try {
      events = JSON.stringify(readIcs(await read(row.url!), group.tz, ...horizon(now()), ours));
    } catch {
      // The address is as good as a password, so it's never logged.
    }
    // Only if it's still the link that was read: they may have changed or removed it in the meantime.
    db.prepare("UPDATE calendars SET events = IFNULL(?, events), failed = ?, read_at = ? WHERE person_id = ? AND source = 'link' AND url = ?").run(events, events === null ? 1 : 0, now().toISOString(), row.person_id, row.url);
  }
}

/** A span on the group's clock, so it stays right when the group's time zone changes. */
function local(s: Span, tz: string, phone: boolean): Busy {
  const at = (x: string) => {
    if (x.length === 10) return `${x}T00:00`;
    const { day, time } = momentIn(tz, new Date(x));
    return `${day}T${time}`;
  };
  return { from: at(s.start), to: at(s.end), title: s.title, ...(phone ? { key: `${s.start}|${s.end}` } : {}) };
}

/** What one person has on from yesterday on. Only ever for that person, or to work out whether they're busy. */
function eventsOf(ctx: Ctx, rows: Row[]): Busy[] {
  const since = `${addDays(ctx.today, -1)}T00:00`;
  // No clock is two days from another, so anything that ended before this is long over, without working out what time it was there.
  const old = addDays(ctx.today, -3);
  return rows.flatMap((r) => (JSON.parse(r.events) as Span[]).filter((s) => s.end > old).map((s) => local(s, ctx.group.tz, r.source === "phone"))).filter((e) => e.to > since);
}
/** What each person has on, kept for as long as one request takes. Every date asks about everyone, and a calendar can have a year of things in it. */
const known = new WeakMap<Ctx, Map<string, Busy[]>>();
function hasOn(ctx: Ctx, personId: string): Busy[] {
  const all = known.get(ctx) ?? new Map<string, Busy[]>();
  known.set(ctx, all);
  const had = all.get(personId);
  if (had) return had;
  const events = eventsOf(ctx, rowsOf(ctx.db, personId));
  all.set(personId, events);
  return events;
}

export function myCalendar(ctx: Ctx): MyCalendar {
  const rows = rowsOf(ctx.db, ctx.me!.id);
  const link = rows.find((r) => r.source === "link");
  return { events: eventsOf(ctx, rows), link: link ? { failed: !!link.failed } : null, phone: rows.some((r) => r.source === "phone") };
}

export const NO_CALENDAR: MyCalendar = { events: [], link: null, phone: false };

/** Which of the others have something on during a night. Just who, never what or when. */
export function busyOn(ctx: Ctx, people: { id: string }[], on: string, at: string): string[] {
  // A night that's over is nobody's business anymore.
  if (instantOf(on, at, ctx.group.tz) <= ctx.now) return [];
  return people.filter((p) => p.id !== ctx.me?.id && clashes(hasOn(ctx, p.id), on, at, ctx.group.night_minutes).length).map((p) => p.id);
}
