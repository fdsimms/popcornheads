import { memo } from "react";
import { Art } from "./art.tsx";
import { FLYING } from "./outlast.ts";
import { Outline } from "./outline.tsx";
import type { Bird, Toss } from "../../shared/toss.ts";
import { NECK, enjoys, lumpOf } from "../../shared/toucan.ts";

// A toucan that's off its perch on Now, on its way to some popcorn and eating it. How it eats is shared/toucan.ts, where it goes is shared/toss.ts, and
// this draws it.

/** `size` is how many pixels one of the drawing's units is. */
export const ToucanArt = memo(function ToucanArt({ size }: { size: number }) {
  const w = 104 * size;
  return <svg viewBox="-52 -52 104 104" style={{ width: w, height: w, margin: `0 0 ${-w / 2}px ${-w / 2}px` }}><Outline><Art svg={FLYING} /></Outline></svg>;
});

/** How far each half of its bill goes when it's wide open, in degrees, and what they turn around. */
const UPPER = -36, LOWER = 32, JAW = "21 -8";
/** Where a lump goes under its skin: out of the throat, down the front of the neck, and into its belly. */
const WAY = [[17, -4], [16, 6], [4, 9], [-3, 5]] as const;
const along = (p: number) => [0, 1].map((i) => WAY.reduce((sum, at, n) => sum + [1, 3, 3, 1][n] * (1 - p) ** (3 - n) * p ** n * at[i], 0));

/** Puts one where it is now. `tall` is how tall the window is. */
export function drawToucan(toss: Toss, b: Bird, el: HTMLElement, tall: number) {
  el.style.transform = `translate(${b.x}px, ${b.y - tall}px) rotate(${b.turn}rad) scale(${b.face}, 1)`;
  // Each is there twice, because it has an outline.
  const set = (name: string, attr: "transform" | "opacity", to: string) => el.querySelectorAll(`.${name}`).forEach((it) => it.setAttribute(attr, to));
  const flap = Math.sin(b.wing), since = b.fed === null ? Infinity : toss.since({ at: b.fed }), { down, size, full } = lumpOf(since), shut = enjoys(since);
  // A wing doesn't go as far up while its head is back, or it would be over its face.
  const up = 0.75 * (1 - 0.6 * Math.min(1, Math.max(0, -b.nod / 60)));
  set("flap", "transform", `scale(1 ${flap > 0 ? 0.35 + flap * up : 0.35 + flap * 1.15}) skewX(${flap * -12})`);
  set("nod", "transform", `rotate(${b.nod} ${NECK.join(" ")})`);
  set("upper", "transform", `rotate(${UPPER * b.open} ${JAW})`);
  set("lower", "transform", `rotate(${LOWER * b.open} ${JAW})`);
  set("gob", "transform", `translate(0 -8) scale(1 ${b.open}) translate(0 8)`);
  set("gob", "opacity", b.open > 0.04 ? "1" : "0");
  const [x, y] = along(down);
  set("lump", "transform", `translate(${x} ${y}) scale(${size})`);
  set("lump", "opacity", size > 0.02 ? "1" : "0");
  set("trunk", "transform", full ? `scale(${1 + full * 0.06} ${1 + full * 0.2})` : "");
  set("awake", "opacity", shut ? "0" : "1");
  set("glad", "opacity", shut ? "1" : "0");
}
