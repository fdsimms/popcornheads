import { mix } from "./draw.ts";
import type { Light } from "../../shared/daylight.ts";

// What something drawn for the day looks like at sunset and at night (shared/daylight.ts). It's for whatever stands in the scenery. What's behind it has colors of its own for each
// light (beach.ts, camp.ts, room.ts). Popcornheads never change, because their faces are somebody's answer and their colors are who they are, and neither does a fire.

/** What everything goes some of the way to. */
const TOWARD: Record<Light, readonly [color: string, by: number] | null> = { day: null, sunset: ["#A8483F", 0.2], night: ["#17265A", 0.36] };
export const tint = (svg: string, light: Light) => {
  const to = TOWARD[light];
  return to ? svg.replace(/#[0-9a-f]{6}/gi, (c) => mix(c, ...to)) : svg;
};
/** The same, only worked out once for each, by what it's called. */
const done = new Map<string, string>();
export function tinted(name: string, svg: string, light: Light): string {
  if (light === "day") return svg;
  const key = `${name} ${light}`, was = done.get(key);
  if (was !== undefined) return was;
  const now = tint(svg, light);
  done.set(key, now);
  return now;
}
/** Two lights are on the page at once while one becomes the other (dawn.tsx), so what a drawing refers to inside itself has a name of its own in each. */
export const named = (svg: string, light: Light) => svg.replace(/( id="|url\(#)/g, `$1${light}-`);
/** The sun or the moon, which comes up from where the sky ends, or goes down to it, while the light changes (styles.css). */
export const heaven = (svg: string, how: "rises" | "sets") => `<g class="${how}">${svg}</g>`;
