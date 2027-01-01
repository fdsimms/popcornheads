import type { DB } from "./db.ts";
import { type GroupRow, type NightRow, type TitleRow, getGroup, whatOn } from "./rows.ts";
import { instantOf } from "./time.ts";
import { fullName } from "../../shared/rules.ts";

// Nights as calendar events: a feed people subscribe to (Settings, "Calendar"), and one event attached to the email that
// says a night is set. Times are written as instants, which every calendar app shows in its own time zone.

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
/** Lines are at most 75 bytes in a calendar file, and go on after a line break and a space. */
function fold(line: string): string {
  const out: string[] = [];
  let part = "";
  for (const c of line) {
    if (Buffer.byteLength(part + c) > (out.length ? 74 : 75)) {
      out.push(part);
      part = "";
    }
    part += c;
  }
  return [...out, part].join("\r\n ");
}

/** `instead` is what they did or will do that night, in place of what was on. */
type Row = NightRow & { t: TitleRow; instead: TitleRow | undefined };

function event(group: GroupRow, n: Row, now: Date, webUrl: string): string[] {
  const start = instantOf(n.on_date, n.at_time, group.tz);
  const what = n.instead ? "" : n.state === "set" ? whatOn(n.t, n) : "";
  return [
    "BEGIN:VEVENT",
    `UID:${n.calendar_id ?? n.id}@popcornheads`,
    // A calendar that already has one by that name takes the newer of the two.
    `SEQUENCE:${Math.floor(now.getTime() / 1000)}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + group.night_minutes * 60_000))}`,
    `SUMMARY:${text(fullName(n.instead ?? n.t))}`,
    `DESCRIPTION:${text([what, webUrl].filter(Boolean).join("\n"))}`,
    "END:VEVENT",
  ];
}

function file(name: string, events: string[]): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Popcornheads//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${text(name)}`, ...events, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

const titleById = (db: DB, id: string | null) => (id ? db.prepare("SELECT * FROM titles WHERE id = ?").get(id) : undefined) as unknown as TitleRow | undefined;
const rows = (db: DB, where: string, ...args: string[]): Row[] =>
  (db.prepare(`SELECT * FROM nights WHERE state <> 'asked' AND ${where} ORDER BY on_date`).all(...args) as unknown as NightRow[]).map((n) => ({
    ...n,
    t: titleById(db, n.title_id)!,
    instead: titleById(db, n.instead_id),
  }));

export function feed(db: DB, key: string, now: Date, webUrl: string): string | null {
  const group = db.prepare("SELECT * FROM groups WHERE calendar_key = ?").get(key) as unknown as GroupRow | undefined;
  return group ? file(group.name, rows(db, "group_id = ?", group.id).flatMap((n) => event(group, n, now, webUrl))) : null;
}

export function oneNight(db: DB, id: string, now: Date, webUrl: string): string | null {
  const n = rows(db, "id = ?", id)[0];
  if (!n) return null;
  const group = getGroup(db, n.group_id);
  return file(group.name, event(group, n, now, webUrl));
}
