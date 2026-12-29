import { type CSSProperties, Fragment, type ReactNode, useRef } from "react";
import { num } from "./draw.ts";
import { Dark, OwnDark, Shadow, castsOf, firstLit } from "./firelight.tsx";
import { Sitting } from "./popcorn.tsx";
import { CanoeBack, FRAME, Lit, Wading, useRow } from "./scenery.tsx";
import { ByFire } from "./shading.tsx";
import type { Light } from "../../shared/daylight.ts";
import { type BackgroundId, type Placed, boat, inFront, sizeAt } from "../../shared/scenery.ts";

/** What comes up when it's unveiled (unveiling.tsx). */
const comes = () => ({ className: "up" });
/**
 * A scene on a card in History, only to look at: it's moved and tapped on its own page (screens/Scene.tsx). `boxes` are the ones in the front
 * row, and there may be none. `background` is what's behind it, or null when there's only a show's picture. Whoever is in the canoe sits up in it, as on its own page. It goes inside a `Poster` with a `Backdrop` behind it.
 */
export function StillScene({ background, light, things, boxes }: { background: BackgroundId | null; light: Light; things: readonly Placed[]; boxes: { id: string; box: ReactNode; none: boolean }[] }) {
  const ref = useRef<HTMLDivElement>(null), row = useRow(ref, boxes.length);
  const canoe = things.find((p) => p.id === "canoe" && inFront(p)), moored = canoe && row ? boat(canoe, row) : null;
  const behind = things.filter((p) => p !== canoe).sort((a, b) => a.y - b.y);
  const casts = row && castsOf(things, light, row.mids, 0, row.foot, false);
  const lit = { things: behind, light, background, comes }, from = firstLit(behind);
  const layer = (which: readonly Placed[], what: "all" | "back" | "front") => (
    <svg className="layer-of" viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {which.map((p) => {
        const size = p === canoe && moored ? moored.k : sizeAt(p.y), x = p === canoe && moored ? moored.x : p.x;
        return (
          <Fragment key={p.id}>
            {what === "all" && p === behind[from] && <Dark {...lit} canoe={canoe && moored && { p: { ...canoe, x: moored.x }, k: moored.k }} />}
            {what === "all" && <Shadow p={p} {...lit} />}
            <g data-thing={p.id} transform={`translate(${x} ${p.y}) scale(${num(p.flip ? -size : size)} ${num(size)})`}>
              <g {...comes()}>
                {p.id === "canoe" && what !== "front" && <CanoeBack background={background} light={light} />}
                {what !== "back" && <Lit p={p} light={light} />}
              </g>
            </g>
            {what === "all" && behind.indexOf(p) >= from && <OwnDark p={p} {...lit} />}
          </Fragment>
        );
      })}
    </svg>
  );
  return (
    <div className="scenery" ref={ref} style={{ "--lift": `${num((moored?.lift ?? 0) * (row?.k ?? 0))}px` } as CSSProperties}>
      {layer(behind, "all")}
      {canoe && layer([canoe], "back")}
      {boxes.length > 0 && (
        <div className="seats">
          {boxes.map(({ id, box, none }, i) => <span key={id} className={[none && "none", moored?.riders.includes(i) && "aboard"].filter(Boolean).join(" ") || undefined}><ByFire casts={casts?.[i] ?? null}><Sitting.Provider value={!!moored?.riders.includes(i)}><span>{box}</span></Sitting.Provider></ByFire></span>)}
        </div>
      )}
      {canoe && layer([canoe], "front")}
      {background === "venice" && boxes.length > 0 && row && <Wading row={row} light={light} />}
    </div>
  );
}
