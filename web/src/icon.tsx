import type { Dressed } from "./parts.ts";
import { Box, Fronts } from "./popcorn.tsx";

// Somebody's box as the icon on a Home Screen: up close, on its own color (the owner's choice, 27 December 2026, over the whole box, on its color or on
// yellow). The one that's added from Safari is their box as it is (homeScreen.tsx). What the iPhone app can have is appIcons.ts.

/** What a box is seen against, here and on the page where it's dressed: its own color, dark, and the light it stands in. Yellow goes muddy when it's dark, so it gets the app's cherry. */
const LIGHT: [deep: string, glow: string][] = [["#4d1025", "#9c213b"], ["#003730", "#0f695f"], ["#51122e", "#92335b"], ["#1e285b", "#42549f"], ["#4d1e00", "#8b4507"], ["#203500", "#466712"], ["#38214e", "#6a488d"], ["#55110f", "#98342e"]];
/** By `box`, and a guest's is plum. */
export const lightOn = (box: number) => LIGHT[box] ?? ["#33213d", "#6d5a7c"];

/** The icon, as a drawing with everything it needs in it, so it can be a picture by itself. */
export function HomeIcon({ of }: { of: Dressed }) {
  const [deep, glow] = lightOn(of.box);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 162 162" width="180" height="180">
      <Fronts />
      <radialGradient id="light" cy="0.45" r="0.72"><stop stopColor={glow} /><stop offset="1" stopColor={deep} /></radialGradient>
      <rect width="162" height="162" fill="url(#light)" />
      {/* A hat fits at the top, and the bottom of the box doesn't. */}
      <Box of={of} size="100%" view="-21 -38 162 162" />
    </svg>
  );
}
