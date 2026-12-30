import { type ReactNode, createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { num } from "./draw.ts";
import { Silhouette, useOutline } from "./outline.tsx";
import { TAKES } from "../../shared/daylight.ts";
import type { Lies } from "../../shared/firelight.ts";

// What the fire does to a popcornhead at night (shared/firelight.ts). It has a shadow on the ground, which is in firelight.tsx, and it's darker down the side that's turned away from the
// fire, which is here. The owner asked for both, 27 December 2026.

/** How the shadow of somebody in the front row lies, how clear it is, and which side of them is turned away from the fire: from -1, their left side as it's seen, to 1. While the fire is `out` there's nothing to see, so nothing is drawn, because in the rain a lot is as it is. */
export interface Casts extends Lies { clear: number; away: number; out: boolean }
const Casting = createContext<Casts | null>(null);
/** Puts somebody by the fire. `casts` is null when there's none. It's the same one for as long as it says the same, so they aren't drawn again each time the row is. */
export function ByFire({ casts, children }: { casts: Casts | null; children: ReactNode }) {
  const kept = useRef(casts);
  if (JSON.stringify(kept.current) !== JSON.stringify(casts)) kept.current = casts;
  return <Casting.Provider value={kept.current}>{children}</Casting.Provider>;
}
/** The same, but the last one stays as long as it takes the light to change, so a shadow can fade. `going` is while it does. */
export function useCasts(): { at: Casts | null; going: boolean; /** By a fire, burning or not. */ night: boolean } {
  const casts = useContext(Casting), [last, keep] = useState(casts);
  if (casts && casts !== last) keep(casts);
  useEffect(() => {
    if (casts || !last) return;
    const timer = setTimeout(() => keep(null), TAKES * 1000);
    return () => clearTimeout(timer);
  }, [casts, last]);
  const at = casts ?? last;
  return { at: at?.out ? null : at, going: !casts, night: !!casts };
}

/** Everything past this is in the shade, on somebody whose right side is turned away: bumpy down their popcorn, and then straight down the front of what holds it. */
function edgeOf(away: number): string {
  const x = 40 - 40 * Math.abs(away) ** 0.7, lean = 0.14;
  const at = (y: number) => num(60 + x + (y - 66) * lean);
  let d = `M200 -60H${at(-60)}`;
  for (let y = -60; y < 62; y += 18) d += `A10.5 10.5 0 0 0 ${at(y + 18)} ${y + 18}`;
  return `${d}L${num(60 + x + 4)} 66Q${num(60 + x + 7)} 104 ${num(60 + x + 3)} 150V182H200Z`;
}
/** `children`, which is all of somebody, in the shade down one side. */
export function Shade({ children }: { children: ReactNode }) {
  const { at, going } = useCasts(), id = useId().replace(/:/g, "");
  if (!at) return null;
  return (
    <g className={going ? "darker shape dimming" : "darker shape"} style={{ "--lit": num(at.clear) } as object}>
      <clipPath id={id} transform={at.away < 0 ? "matrix(-1 0 0 1 120 0)" : undefined}><path d={edgeOf(at.away)} className="wobbles" /></clipPath>
      <g clipPath={`url(#${id})`}><Silhouette>{children}</Silhouette></g>
    </g>
  );
}

/** What somebody has in their hands, as a shadow on the front of what holds their popcorn. It goes under their face, which is an answer. */
export function Thrown({ front, children }: { front: string; children: ReactNode }) {
  const { at, going } = useCasts(), id = useId().replace(/:/g, "");
  if (useOutline() || !at) return null;
  return (
    <g className={going ? "darker shape dimming" : "darker shape"} style={{ "--lit": num(at.clear) } as object} clipPath={`url(#${id})`}>
      <clipPath id={id}><path d={front} /></clipPath>
      <g transform={`translate(${num(at.away * 26)} -5)`}><Silhouette>{children}</Silhouette></g>
    </g>
  );
}
