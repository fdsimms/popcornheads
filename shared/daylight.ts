// What light the scenery is in: day, sunset or night (the owner's idea, 27 December 2026: one button that goes from each to the next, over a background of its own
// for each). By itself it goes by the clock where the group is, so it gets dark in the evening. Anyone can change it for everyone, and after a while the clock has
// it back. It's only ever a light: everything there is the same, and stays where it was put. The colors are web/src/tint.ts, beach.ts, camp.ts and room.ts.

export const LIGHTS = ["day", "sunset", "night"] as const;
export type Light = (typeof LIGHTS)[number];
export const isLight = (it: unknown): it is Light => LIGHTS.includes(it as Light);
/** The one the button goes to from there. */
export const nextLight = (light: Light): Light => LIGHTS[(LIGHTS.indexOf(light) + 1) % LIGHTS.length];

const HOUR = 60, DAY = 24 * HOUR;
/** When each begins, in minutes past midnight. It's the same all year, because all that's known about where the group is is its time zone. */
export const BEGINS: Record<Light, number> = { day: 6 * HOUR, sunset: 17 * HOUR, night: 20 * HOUR };
/** The one that goes with the clock, at a minute of the day. */
export const lightAt = (minute: number): Light => (minute < BEGINS.day ? "night" : minute < BEGINS.sunset ? "day" : minute < BEGINS.night ? "sunset" : "night");
/** How long one that somebody picks lasts, in minutes: until the clock would change it, but for one that would do that within the hour. */
export function lastsFor(minute: number): number {
  const waits = Object.values(BEGINS).map((at) => (at - minute + DAY) % DAY || DAY).sort((a, b) => a - b);
  return waits.find((w) => w >= HOUR)!;
}
/** How long it takes one light to come up over another, in seconds. The same as in styles.css. */
export const TAKES = 1.8;
