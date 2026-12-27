import { memo } from "react";
import { Art } from "./art.tsx";
import { HAIR, KERNEL, ROSE, bit, looseArt, oval, solid, turn } from "./draw.ts";
import { Outline } from "./outline.tsx";
import { BILL, OLD_SHELL, hermit } from "./outlast.ts";
import { CRUST } from "./parts.ts";
import type { Prop, Shell, Walker } from "../../shared/toss.ts";

// What comes off some of the things people hold on Now when they're tapped (shared/tricks.ts): prize money in the air, drops of soda, a pizza crust, and
// the hermit crab while it's out, with whatever it has on.

/** Popcorn on a hermit crab, in place of its shell. */
export const wornArt = ({ flavor, v, popped }: Shell) => turn(popped ? "translate(1 -24) rotate(-12) scale(1.75)" : "translate(1 -25) scale(1.5)", popped ? looseArt(flavor, v) : KERNEL);
const DROP = solid(oval(0, 0, 5.4), ROSE, HAIR) + bit(oval(-1.5, -1.8, 1.8), "#FFDCE9");
const ART = { bill: BILL, drop: DROP, crust: turn("translate(-1.5 -1)", CRUST), shell: OLD_SHELL };
const AT = { width: 80, height: 80, margin: "0 0 -40px -40px" };
/** One of them, with the middle of it at 0, 0. A drop is too small, and gone too soon, for an outline. */
export const PropArt = memo(function PropArt({ kind }: { kind: Prop["kind"] }) {
  const art = <Art svg={ART[kind]} />;
  return <svg viewBox="-40 -40 80 80" style={AT}>{kind === "drop" ? art : <Outline>{art}</Outline>}</svg>;
});
/** The crab on its own feet, which are at 0, 0. */
export const CrabWalking = ({ shell, bare }: Pick<Walker, "shell" | "bare">) => (
  <svg viewBox="-40 -40 80 80" style={AT}><Outline><Art svg={hermit(bare ? "nothing" : shell ? wornArt(shell) : "shell")} /></Outline></svg>
);
