import { type Dressed, HATS } from "./parts.ts";
import { BOXES } from "../../shared/boxes.ts";
import { PARTS, plainOutfit } from "../../shared/outfit.ts";

// The icons the iPhone app can have. Apple only allows ones that were built into it, so they match a box's color and its hat, and nothing else (the
// owner's choice, 27 December 2026, with a widget that matches everything turned down). A new hat needs `npm run draw` in phone/, and it's on
// phones once there's a new build.

const PLAIN = plainOutfit(0);
/** The hats it has icons for. One that's put away has none, because there would be twice as many icons for hats almost nobody has on. */
const HAD = PARTS.hat.filter((hat) => !("away" in hat)).map((hat) => hat.id);
/** What its icon can show of somebody's box. A hat that there's no icon for is left off. */
export const iconOf = ({ box, outfit: { hat, tint } }: Dressed): Dressed => ({ box, outfit: { ...PLAIN, ...(HAD.includes(hat) && { hat, tint }) } });
/** What the app calls that icon. It's saved on people's phones, so it never changes. */
export const iconName = ({ box, outfit: { hat, tint } }: Dressed) => `box${box}${hat === "none" ? "" : `-${hat}`}${HATS[hat].tint ? `-${tint}` : ""}`;
/** Every icon that's built into it. phone/scripts/draw.mjs draws them into phone/icons. */
export const ICONS: Dressed[] = BOXES.flatMap((_, box) => HAD.flatMap((hat) => (HATS[hat].tint ? PARTS.tint.map((t) => t.id) : [PLAIN.tint]).map((tint) => ({ box, outfit: { ...PLAIN, hat, tint } }))));
