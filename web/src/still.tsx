import { type CSSProperties, type ReactNode, useRef } from "react";
import { Art } from "./art.tsx";
import { CAMP, WATER } from "./camp.ts";
import { num } from "./draw.ts";
import { Outline } from "./outline.tsx";
import { Drawing, FRAME, useRow } from "./scenery.tsx";
import { type Placed, boat, inFront, sizeAt } from "../../shared/scenery.ts";

/**
 * A scene on a card in History, only to look at: it's moved and tapped on its own page (screens/Scene.tsx). `children` are the boxes in the front
 * row, and there may be none. What's `up` is what comes up when it's unveiled (unveiling.tsx). Whoever is in the canoe sits up in it, as on its own page. It goes inside a `Poster` with a `Backdrop` behind it.
 */
export function StillScene({ things, boxes }: { things: readonly Placed[]; boxes: { id: string; box: ReactNode; none: boolean }[] }) {
  const ref = useRef<HTMLDivElement>(null), row = useRow(ref, boxes.length);
  const canoe = things.find((p) => p.id === "canoe" && inFront(p)), moored = canoe && row ? boat(canoe, row) : null;
  const layer = (which: readonly Placed[], near: boolean) => (
    <svg className="layer-of" viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {which.map((p) => {
        const size = p === canoe && moored ? moored.k : sizeAt(p.y), x = p === canoe && moored ? moored.x : p.x;
        return (
          <g key={p.id} data-thing={p.id} transform={`translate(${x} ${p.y}) scale(${num(p.flip ? -size : size)} ${num(size)})`}>
            <g className="up">
              {p.id === "canoe" && !near && <><Art svg={WATER} /><Outline><Art svg={CAMP.canoe.back!} /></Outline></>}
              {(p !== canoe || near) && <Outline><Drawing id={p.id} words={p.words} /></Outline>}
            </g>
          </g>
        );
      })}
    </svg>
  );
  return (
    <div className="scenery" ref={ref} style={{ "--lift": `${num((moored?.lift ?? 0) * (row?.k ?? 0))}px` } as CSSProperties}>
      {layer([...things].sort((a, b) => Number(a === canoe) - Number(b === canoe) || a.y - b.y), false)}
      {boxes.length > 0 && (
        <div className="seats">
          {boxes.map(({ id, box, none }, i) => <span key={id} className={[none && "none", moored?.riders.includes(i) && "aboard"].filter(Boolean).join(" ") || undefined}><span>{box}</span></span>)}
        </div>
      )}
      {canoe && layer([canoe], true)}
    </div>
  );
}
