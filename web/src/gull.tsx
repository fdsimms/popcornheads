import { memo } from "react";
import { Art } from "./art.tsx";
import { PLUNGER, gull } from "./outlast.ts";
import { Outline } from "./outline.tsx";
import type { Gull, Toss } from "../../shared/toss.ts";
import { AIMS, type Arm, BOW, PULLS, TAKES, WHEN, peckOf, popIn } from "../../shared/tricks.ts";

// A seagull lands on somebody's head on Now when a bow is tapped, and is shot with a plunger. What happens is worked out in shared/toss.ts, and this
// draws it: the seagull, the plunger on its way, and the bow while it's drawn.

const AT = { width: 80, height: 80, margin: "0 0 -40px -40px" };
/** Its feet are at 0, 0. */
const GullArt = memo(function GullArt({ flying, hit, lit }: { flying: boolean; hit: boolean; lit: boolean }) {
  return <svg viewBox="-40 -40 80 80" style={AT}><Outline><Art svg={gull(flying, hit, lit)} /></Outline></svg>;
});
const Plunger = memo(function Plunger() {
  return <svg viewBox="-40 -40 80 80" style={AT}><Outline><Art svg={PLUNGER} /></Outline></svg>;
});

/** The elements each one is drawn in: the seagull, and the plunger until it gets there. */
export type GullEls = Map<string, HTMLElement>;
export const Gulls = ({ gulls, els }: { gulls: Gull[]; els: GullEls }) => {
  const put = (key: string) => (el: HTMLElement | null) => void (el ? els.set(key, el) : els.delete(key));
  return (
    <>
      {gulls.map(({ id, doing, stuck, shot, fire }) => (
        <div key={id}>
          <div className="fallen" ref={put(`gull ${id}`)}><GullArt flying={doing !== "sits"} hit={!!stuck} lit={!!fire} /></div>
          {shot && <div className="fallen" ref={put(`shot ${id}`)}><Plunger /></div>}
        </div>
      ))}
    </>
  );
};

/** Puts them where they are now. `tall` is how tall the window is. */
export function drawGulls(toss: Toss, els: GullEls, tall: number) {
  for (const g of toss.gulls) {
    const el = els.get(`gull ${g.id}`), arrow = g.shot && els.get(`shot ${g.id}`);
    if (g.shot && arrow) arrow.style.transform = `translate(${g.shot.x}px, ${g.shot.y - tall}px) rotate(${g.shot.turn}deg) scale(${g.k})`;
    if (!el) continue;
    el.style.transform = `translate(${g.x}px, ${g.y - tall}px) rotate(${g.turn}rad) scale(${g.face * g.k}, ${g.k})`;
    el.style.opacity = `${g.left}`;
    // Each is there twice, because it has an outline.
    const set = (name: string, to: string) => el.querySelectorAll(`.${name}`).forEach((it) => it.setAttribute("transform", to));
    const flap = Math.sin(g.wing), since = toss.since(g.stuck);
    set("flap", `scale(1 ${flap > 0 ? 0.35 + flap * 0.75 : 0.35 + flap * 1.15}) skewX(${flap * -12})`);
    set("head", g.doing === "sits" && !toss.still ? `rotate(${peckOf(toss.since({ at: g.since })) * 58} 8 -20)` : "");
    if (g.fire) for (const i of [0, 1]) set(`lick${i}`, `scale(${1 + 0.1 * Math.sin(g.wing * 1.3 + i * 2)} ${1 + 0.2 * Math.sin(g.wing * 1.9 + i * 3)})`);
    // It wobbles for a while once it's on there.
    if (g.stuck) set("stuck", `rotate(${g.stuck.turn + (toss.still ? 0 : 20 * Math.exp(-since * 3.4) * Math.sin(since * 34))})`);
  }
}

/** The arm with a bow in it, `s` seconds after it was tapped, or null for one at rest: where it goes. `part` moves a piece of the drawing. */
export function bowAt(aim: number | null, a: Arm, s: number | null, part: (name: string, attr: "transform" | "opacity", value: string) => void): string {
  const pull = a.part * PULLS, turn = (Math.atan2(pull, 27) * 180) / Math.PI, long = Math.hypot(27, pull) / 27;
  for (const [i, side] of [-1, 1].entries()) part(`string${i}`, "transform", pull ? `translate(${side * 27} 12) rotate(${-side * turn}) scale(${long} 1) translate(${side * -27} -12)` : "");
  // There's another arrow on it by the time the bow is down again.
  const next = s === null ? 1 : s < WHEN.gull ? 1 : s < TAKES.gull - 0.26 ? 0 : popIn(s - TAKES.gull + 0.26);
  part("arrow", "opacity", next ? "1" : "0");
  part("arrow", "transform", next === 1 ? (pull ? `translate(0 ${pull})` : "") : `translate(0 -8) scale(${next}) translate(0 8)`);
  return `translate(0 ${-a.up}) rotate(${((aim ?? BOW) - BOW) * (a.near ?? 0)} 101 113)`;
}
