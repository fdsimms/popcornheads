import { useLayoutEffect, useRef, useState } from "react";

/** How wide each puff is beside the others. */
const PUFFS = [1, 0.72, 1.24, 0.84, 1.1];
/** Puffs from one corner to the next, all of them to the right of the way it's going, which is in when it's clockwise. */
function edge(dx: number, dy: number): string {
  const long = Math.hypot(dx, dy), n = Math.max(3, Math.round(long / 62)), wide = Array.from({ length: n }, (_, i) => PUFFS[i % PUFFS.length]), all = wide.reduce((a, b) => a + b);
  return wide.map((p) => { const k = p / all, r = (long * k * 0.56).toFixed(1); return `a${r} ${r} 0 0 0 ${(dx * k).toFixed(1)} ${(dy * k).toFixed(1)}`; }).join("");
}

/** The cloud around a flashback (reveal.tsx), as wide as the window and thick enough at the top and the bottom for the words there. It comes in from outside, and goes back when it's not `on`. */
export function Cloud({ on }: { on: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [d, setD] = useState("");
  useLayoutEffect(() => {
    const draw = () => {
      const all = ref.current!.parentElement!, w = all.clientWidth, h = all.clientHeight, side = Math.min(w * 0.03, 40);
      const top = all.querySelector(".asked")!.getBoundingClientRect().bottom - 2, foot = all.querySelector(".leave")!.getBoundingClientRect().top + 14;
      setD(`M-900 -900H${w + 900}V${h + 900}H-900ZM${side} ${top}${edge(w - side * 2, 0)}${edge(0, foot - top)}${edge(side * 2 - w, 0)}${edge(0, top - foot)}Z`);
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, []);
  return <svg ref={ref} className={on ? "cloud on" : "cloud"} aria-hidden="true"><path d={d} fillRule="evenodd" /></svg>;
}
