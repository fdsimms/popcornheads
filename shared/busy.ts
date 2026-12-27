// What somebody has on in their own calendar, and whether it's in the way of a night. Their own events come with names. Everyone else
// only learns that they're busy (Night.busy), and only for a night that's been put to the group, or it could be worked out hour by hour
// by trying different times.

/** Both ends are a day and a time on the group's clock, "2026-12-28T19:00". */
export interface Busy {
  from: string;
  to: string;
  /** Empty when there's no name to show. */
  title: string;
  /** For one the iPhone app read, whose name stays on that phone: what it's saved under there. */
  key?: string;
}

const minutes = (local: string) => Date.parse(`${local}:00Z`) / 60_000;

/** What overlaps a night starting then, and lasting that long, soonest first. */
export function clashes(events: Busy[], on: string, at: string, length: number): Busy[] {
  const start = minutes(`${on}T${at}`);
  if (Number.isNaN(start)) return [];
  return events.filter((e) => minutes(e.from) < start + length && minutes(e.to) > start).sort((a, b) => a.from.localeCompare(b.from));
}

/** How far ahead calendars are read. A night can't be picked further off than this. */
export const DAYS_AHEAD = 190;
/** Where a calendar link can be from, which is all the server will fetch. */
export const CALENDAR_HOSTS = ["calendar.google.com", ".icloud.com", "outlook.live.com", "outlook.office365.com", "outlook.office.com"];
