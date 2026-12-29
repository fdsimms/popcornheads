import { CREAM, DARK, GOLD, HAIR, KERNEL, RED, ROSE, THIN, bit, halfArt, looseArt, mix, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { FERRO } from "./fireArt.ts";
import { BUBBLY } from "./paris.ts";
import { vacuumArt } from "./vacuum.tsx";
import { HEAPED, type ToolId } from "../../shared/tools.ts";
import type { Toss } from "../../shared/toss.ts";

// What the tools in the tray look like (tools.tsx), all lying flat with the handle to the right. The hand vacuum is in vacuum.tsx, the ferro rod in fireArt.ts, and the
// champagne in paris.ts.

const STEEL = "#CFDAE3", TEAL = "#1FB5A6", WOOD = "#D9A05B", GRIP = mix(WOOD, "#2B1020", 0.24), PINK = "#FFB3D4";
/** Where a piece in the scoop is drawn. */
export const inScoop = (x: number, y: number) => `translate(${num(x)} ${num(y)}) scale(.92)`;
/** What's in it is between its back and its front. */
export const scoopArt = (load: Toss["load"]) =>
  strap("M27 1L46 -2", 7, "#93A5B3", THIN) + strap("M48 -2L68 -5", 12, TEAL, THIN) + bit(oval(66, -5, 2.4), mix(TEAL, "#2B1020", 0.6)) +
  solid("M-38 4Q-18 -20 18 -25Q29 -26 29 -17V12H-28Z", "#7F92A1", THIN) +
  load.map((p, i) => `<g class="kern" transform="${inScoop(HEAPED[i][0], HEAPED[i][1])}">${p.half ? halfArt(p.popped, p.flavor, p.drawn, p.half) : p.popped ? looseArt(p.flavor, p.drawn) : KERNEL}</g>`).join("") +
  solid("M-41 3Q-8 11 29 -5V15Q29 24 20 24H-17Q-27 24 -31 17Z", STEEL, THIN) + pen("M-34 9Q-6 15 22 4", 2.4, CREAM) + turn("translate(4 16.5) scale(.5)", KERNEL);

const feather = (a: number, long: number, c: string) =>
  turn(`translate(16 0) rotate(${a})`, solid(`M0 -4Q${num(-long * 0.5)} -17 ${num(-long * 0.92)} -9Q${num(-long * 1.08)} 0 ${num(-long * 0.92)} 9Q${num(-long * 0.5)} 17 0 4Z`, c, THIN) + pen(`M-6 0H${num(-long * 0.72)}`, 2, mix(c, "#2B1020", 0.35)));
const DUSTER = strap("M22 0H56", 6.5, WOOD, THIN) + solid(oval(60, 0, 5.5), RED, HAIR) +
  feather(62, 32, PINK) + feather(-62, 32, PINK) + feather(34, 43, ROSE) + feather(-34, 43, ROSE) + feather(0, 50, PINK) + solid(tile(12, -7.5, 12, 15, 5), GOLD, THIN);

// The red has a straight edge, and the handle lies over the wood. With a rounded red side and a shine on it, it looked like a maraca (the owner, 27 December 2026).
const PADDLE = solid("M16 -23C24 -19 27 -12 30 -9V9C27 12 24 19 16 23C4 30 -30 27 -30 0S4 -30 16 -23Z", WOOD) +
  solid("M11 -25.3V25.3C-4 30 -30 25 -30 0S-4 -30 11 -25.3Z", RED) + solid("M20 -7H57Q63 -7 63 -3V3Q63 7 57 7H20Z", GRIP) + pen("M25 0H58", 3, WOOD);

/** Each of them with nothing in it. */
export const TOOL_ART: Record<ToolId, string> = { vacuum: vacuumArt([], [], []), scoop: scoopArt([]), duster: DUSTER, paddle: PADDLE, ferro: FERRO, champagne: BUBBLY };

/** What they're all in with the scenery over the whole screen. The bottom of it is out of sight. */
const TIN = "#2E9FD0";
export const TOOLBOX =
  strap("M34 22V13Q34 7 40 7H64Q70 7 70 13V22", 6, GOLD, THIN) + solid(tile(4, 20, 96, 90, 8), TIN, 3) + bit("M7 41H97V45.5H7Z", mix(TIN, DARK, 0.3)) + bit("M12 26H50V28.5H12Z", mix(TIN, "#ffffff", 0.45)) +
  solid(tile(18, 36, 15, 17, 4), GOLD, THIN) + solid(tile(71, 36, 15, 17, 4), GOLD, THIN);
