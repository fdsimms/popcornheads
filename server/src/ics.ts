import ICAL from "ical.js";
import { dayIn, instantOf, isZone, timeIn } from "./time.ts";

// Reads a calendar file into the times somebody is busy. What's marked free or called off is left out, and so are this app's own nights.

/** When something is: instants, or days for one that lasts all day (the day after the last one). */
export interface Span {
  start: string;
  end: string;
  title: string;
}

/** A rule that repeats every day since long ago is long, and one that never gets anywhere mustn't hang the server. */
const MOST_REPEATS = 20_000;
export const MOST_EVENTS = 600;

const two = (n: number) => String(n).padStart(2, "0");
const dayOf = (t: ICAL.Time) => `${t.year}-${two(t.month)}-${two(t.day)}`;

export function readIcs(text: string, groupTz: string, from: Date, until: Date, ours: string): Span[] {
  const calendar = new ICAL.Component(ICAL.parse(text));
  if (calendar.name !== "vcalendar") throw new Error("not a calendar");
  ICAL.TimezoneService.reset();
  for (const zone of calendar.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(new ICAL.Timezone(zone));

  /** A time's instant. A zone the runtime knows is read by it, one the file describes by the file, and one with neither is the group's. */
  const instant = (t: ICAL.Time, tzid: unknown): Date => {
    const clock = `${two(t.hour)}:${two(t.minute)}`;
    if (t.zone?.tzid === "UTC") return t.toJSDate();
    if (isZone(tzid)) return instantOf(dayOf(t), clock, tzid);
    return t.zone && t.zone.tzid !== "floating" ? t.toJSDate() : instantOf(dayOf(t), clock, groupTz);
  };

  const byUid = new Map<string, { main: ICAL.Component[]; changed: ICAL.Component[] }>();
  for (const e of calendar.getAllSubcomponents("vevent")) {
    const uid = String(e.getFirstPropertyValue("uid") ?? byUid.size);
    const x = byUid.get(uid) ?? { main: [], changed: [] };
    byUid.set(uid, x);
    (e.hasProperty("recurrence-id") ? x.changed : x.main).push(e);
  }

  const out: Span[] = [];
  const firstDay = dayIn(groupTz, from), lastDay = dayIn(groupTz, until);
  const keep = (item: ICAL.Event, start: ICAL.Time, end: ICAL.Time) => {
    const c = item.component;
    const value = (name: string) => String(c.getFirstPropertyValue(name) ?? "");
    if (value("status").toUpperCase() === "CANCELLED" || value("transp").toUpperCase() === "TRANSPARENT") return;
    if (value("uid").endsWith("@popcornheads") || value("description").includes(ours)) return;
    const title = value("summary").trim().slice(0, 80);
    if (start.isDate) {
      const [a, b] = [dayOf(start), dayOf(end)];
      if (b > firstDay && a <= lastDay) out.push({ start: a, end: b, title });
      return;
    }
    const tzid = c.getFirstProperty("dtstart")?.getParameter("tzid");
    const a = instant(start, tzid), b = instant(end, c.getFirstProperty("dtend")?.getParameter("tzid") ?? tzid);
    if (b > from && a < until && b > a) out.push({ start: a.toISOString(), end: b.toISOString(), title });
  };

  for (const { main, changed } of byUid.values()) {
    // A single changed day of something that repeats can be all a file has of it.
    if (!main.length) {
      for (const e of changed.map((c) => new ICAL.Event(c))) keep(e, e.startDate, e.endDate);
      continue;
    }
    const event = new ICAL.Event(main[0], { strictExceptions: true, exceptions: changed });
    if (!event.startDate) continue;
    if (!event.isRecurring()) {
      keep(event, event.startDate, event.endDate);
      continue;
    }
    const each = event.iterator();
    for (let i = 0, next = each.next(); next && i < MOST_REPEATS; i++, next = each.next()) {
      if (dayOf(next) > lastDay) break;
      const o = event.getOccurrenceDetails(next);
      keep(o.item, o.startDate, o.endDate);
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).slice(0, MOST_EVENTS);
}
