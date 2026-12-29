import { type CSSProperties, Fragment, type ReactNode, useRef } from "react";
import { num } from "./draw.ts";
import { Dark, OwnDark, Shadow, castsOf, firstLit } from "./firelight.tsx";
import { Sitting } from "./popcorn.tsx";
import { CanoeBack, FRAME, Lit, Wading, useRow } from "./scenery.tsx";
import { ByFire } from "./shading.tsx";
import type { Light } from "../../shared/daylight.ts";
import { fireIn } from "../../shared/firelight.ts";
import { type BackgroundId, type Placed, boat, inFront, sizeAt, thingFor } from "../../shared/scenery.ts";

/** What comes up with something as it's unveiled (unveiling.tsx), in another drawing than its own: its shadow on the ground. */
const comes = () => ({ className: "up" });
/**
 * A scene on a card in History, only to look at: it's moved and tapped on its own page (screens/Scene.tsx). `boxes` are the ones in the front
 * row, and there may be none. `background` is what's behind it, or null when there's only a show's picture. Whoever is in the canoe sits up in it, as on its own page. It goes inside a `Poster` with a `Backdrop` behind it.
 *
 * `apart` is for unveiling it, when it isn't still. Each thing is in a drawing of its own then, as big as it is, and comes up in one piece. When all of them were in one drawing, a crab that
 * wiggled had the whole camp drawn again, in every frame.
 */
export function StillScene({ background, light, things, boxes, apart }: { background: BackgroundId | null; light: Light; things: readonly Placed[]; boxes: { id: string; box: ReactNode; none: boolean }[]; apart?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), row = useRow(ref, boxes.length);
  const canoe = things.find((p) => p.id === "canoe" && inFront(p)), moored = canoe && row ? boat(canoe, row) : null;
  const behind = things.filter((p) => p !== canoe).sort((a, b) => a.y - b.y);
  const casts = row && castsOf(things, light, row.mids, 0, row.foot, false);
  const lit = { things: behind, light, background }, from = firstLit(behind);
  const at = (p: Placed) => (p === canoe && moored ? { x: moored.x, size: moored.k } : { x: p.x, size: sizeAt(p.y) });
  /** `p`, or one side of the canoe, with its shadow on what's further back and what's dark of it. */
  const one = (p: Placed, what: "all" | "back" | "front") => {
    const { x, size } = at(p);
    return (
      <>
        {what === "all" && <Shadow p={p} {...lit} />}
        <g data-thing={p.id} transform={`translate(${x} ${p.y}) scale(${num(p.flip ? -size : size)} ${num(size)})`}>
          {p.id === "canoe" && what !== "front" && <CanoeBack background={background} light={light} />}
          {what !== "back" && <Lit p={p} light={light} />}
        </g>
        {what === "all" && behind.indexOf(p) >= from && <OwnDark p={p} {...lit} />}
      </>
    );
  };
  const together = (inside: ReactNode) => <svg className="layer-of" viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden="true">{inside}</svg>;
  /** The same in a drawing that's only around it, with its foot in the middle of the bottom. Where that goes is `.layer-of.alone` (styles.css). */
  const alone = (p: Placed, what: "all" | "back" | "front") => {
    const { x, size } = at(p), { half, tall } = thingFor(p.id), wide = num(half * 2 * size), high = num(tall * size);
    return <svg className="layer-of alone" data-comes={p.id} viewBox={`${num(x - wide / 2)} ${num(p.y - high)} ${wide} ${high}`} style={{ "--x": x, "--y": -p.y, "--wide": wide, "--high": high } as CSSProperties} aria-hidden="true">{one(p, what)}</svg>;
  };
  const dark = <Dark {...lit} comes={apart ? comes : undefined} canoe={canoe && moored && { p: { ...canoe, x: moored.x }, k: moored.k }} />;
  const side = (what: "back" | "front") => canoe && (apart ? alone(canoe, what) : together(one(canoe, what)));
  return (
    <div className="scenery" ref={ref} style={{ "--lift": `${num((moored?.lift ?? 0) * (row?.k ?? 0))}px` } as CSSProperties}>
      {apart
        ? behind.map((p, i) => <Fragment key={p.id}>{i === from && fireIn(behind, light) && together(dark)}{alone(p, "all")}</Fragment>)
        : together(behind.map((p, i) => <Fragment key={p.id}>{i === from && dark}{one(p, "all")}</Fragment>))}
      {side("back")}
      {boxes.length > 0 && (
        <div className="seats">
          {boxes.map(({ id, box, none }, i) => <span key={id} className={[none && "none", moored?.riders.includes(i) && "aboard"].filter(Boolean).join(" ") || undefined}><ByFire casts={casts?.[i] ?? null}><Sitting.Provider value={!!moored?.riders.includes(i)}><span>{box}</span></Sitting.Provider></ByFire></span>)}
        </div>
      )}
      {side("front")}
      {background === "venice" && boxes.length > 0 && row && <Wading row={row} light={light} />}
    </div>
  );
}
