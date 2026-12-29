import { memo } from "react";
import { Art } from "./art.tsx";
import { HAIR, KERNEL, ROSE, bit, looseArt, oval, solid, turn } from "./draw.ts";
import { COUPES, CUSHIONS, LOST_ART } from "./furniture.ts";
import { Outline } from "./outline.tsx";
import { LOVE } from "./loveisblind.ts";
import { BILL, OLD_SHELL, hermit } from "./outlast.ts";
import { MACARONS, NOTES, OMELETTE, POPPED } from "./paris.ts";
import { CRUST } from "./parts.ts";
import { TOOL_ART } from "./toolArt.ts";
import { LOST } from "../../shared/furniture.ts";
import { SHAPES, TOOLS } from "../../shared/tools.ts";
import type { Prop, Shell, Walker } from "../../shared/toss.ts";

// What comes off some of the things people hold on Now when they're tapped (shared/tricks.ts): prize money in the air, drops of soda, a pizza crust, a cork, hearts, an omelette, notes, macarons, and
// the hermit crab while it's out, with whatever it has on. And a tool that somebody threw on another phone (tools.tsx), and what flies off the sofa and the
// bar cart in the apartment (shared/furniture.ts).

/** Popcorn on a hermit crab, in place of its shell. */
export const wornArt = ({ flavor, v, popped }: Shell) => turn(popped ? "translate(1 -24) rotate(-12) scale(1.75)" : "translate(1 -25) scale(1.5)", popped ? looseArt(flavor, v) : KERNEL);
const DROP = solid(oval(0, 0, 5.4), ROSE, HAIR) + bit(oval(-1.5, -1.8, 1.8), "#FFDCE9");
/** Rain that somebody shakes off. */
const WATER = solid(oval(0, 0, 5), "#BFE6F7", HAIR) + bit(oval(-1.4, -1.6, 1.7), "#FFFFFF");
/** Champagne that drips off somebody. */
const FIZZ = solid(oval(0, 0, 5), "#FFE291", HAIR) + bit(oval(-1.4, -1.6, 1.7), "#FFFBE6");
/** The ones that are too small, and gone too soon, for an outline. They get longer the faster they go. */
export const isDrop = (kind: Prop["kind"]) => kind === "drop" || kind === "water" || kind === "fizz";
const TOOL = TOOLS.map((id) => turn(`translate(${SHAPES[id].mid.map((x) => -x).join(" ")})`, TOOL_ART[id]));
const ONE_OF = { heart: LOVE, tool: TOOL, cushion: CUSHIONS, lost: LOST.map((id) => LOST_ART[id]), coupe: COUPES, note: NOTES, macaron: MACARONS };
const ART = { bill: BILL, drop: DROP, water: WATER, fizz: FIZZ, cork: POPPED, crust: turn("translate(-1.5 -1)", CRUST), shell: OLD_SHELL, omelette: OMELETTE };
const AT = { width: 80, height: 80, margin: "0 0 -40px -40px" };
/** One of them, with the middle of it at 0, 0. `v` is which one it is, of what there are a few of. A drop has no outline (`isDrop`), and a tool doesn't come off a box. */
export const PropArt = memo(function PropArt({ kind, v }: Pick<Prop, "kind" | "v">) {
  const art = <Art svg={kind in ONE_OF ? ONE_OF[kind as keyof typeof ONE_OF][v % ONE_OF[kind as keyof typeof ONE_OF].length] : ART[kind as keyof typeof ART]} />;
  return <svg viewBox="-40 -40 80 80" style={AT}>{isDrop(kind) || kind === "tool" ? art : <Outline>{art}</Outline>}</svg>;
});
/** The crab on its own feet, which are at 0, 0. */
export const CrabWalking = ({ shell, bare }: Pick<Walker, "shell" | "bare">) => (
  <svg viewBox="-40 -40 80 80" style={AT}><Outline><Art svg={hermit(bare ? "nothing" : shell ? wornArt(shell) : "shell")} /></Outline></svg>
);
