// The group's own clock. A night is kept as a day and a time in the group's time zone, never as an instant.

const parts = (tz: string, at: Date) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};

export const dayIn = (tz: string, at: Date) => parts(tz, at).day;
export const timeIn = (tz: string, at: Date) => parts(tz, at).time;
export const isZone = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz || tz.length > 60) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** The instant a day and time in a zone is. Tried twice, so the hour the clocks change comes out right. */
export function instantOf(day: string, time: string, tz: string): Date {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const seen = parts(tz, new Date(guess));
    guess += wanted - Date.parse(`${seen.day}T${seen.time}:00Z`);
  }
  return new Date(guess);
}
