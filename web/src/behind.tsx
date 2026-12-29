import { type CSSProperties, Fragment, type RefObject, memo, useLayoutEffect, useState } from "react";
import { Art } from "./art.tsx";
import { behindIn } from "./camp.ts";
import { Dawning } from "./dawn.tsx";
import { num } from "./draw.ts";
import { Dark, Dimmed, OwnDark, Shadow, castsOf, firstLit } from "./firelight.tsx";
import { CanoeBack, Glow, Lit } from "./scenery.tsx";
import type { Light } from "../../shared/daylight.ts";
import { type BackgroundId, type Placed, TALL, WIDE, boat, inFront, sizeAt } from "../../shared/scenery.ts";

// The place from Now, behind the window where everyone talks during a show, with the group's things where they've put them (the owner's idea, 27
// December 2026). The lights are down, because eyes are on the TV and what's said has to be easy to read. It's only to look at: nothing in it
// moves or can be tapped. It's sent as scenery is for Now (`sceneryOn`, server/src/scenery.ts), without what's still to come.

/** How big the scenery is beside a box, at most. Beside a wide window's it would tower over them. */
const BESIDE = 0.0095;
/** How far under the boxes the ground still goes, before the strip with their names. */
const TOES = 5;
/** How it fits in this window, in its pixels. */
export interface Around {
  w: number;
  /** Down to where the names begin, and how tall the strip with them is. */
  h: number;
  strip: number;
  /** How big a unit of the picture is. */
  k: number;
  /** Who's in the canoe, by where they are in the row, and how much higher that puts them. Nobody is when it's behind everyone, or taken away. */
  riders: number[];
  lift: number;
  canoe: { x: number; k: number } | null;
  /** The middle of each box, in the units of the picture. */
  mids: number[];
}
/** What the fire does to everyone in the row (firelight.tsx). */
export const castsAround = ({ mids, k }: Around, things: readonly Placed[], light: Light) => castsOf(things, light, mids, 0, TOES / k, false);
/** Where everyone is standing, so the ground is under them. Null without a place to be, and until it has been measured. */
export function useAround(root: RefObject<HTMLElement | null>, things: readonly Placed[] | null, people: number): Around | null {
  const [at, setAt] = useState<Around | null>(null);
  useLayoutEffect(() => {
    if (!things) return setAt(null);
    const el = root.current!;
    const look = () => {
      const r = el.getBoundingClientRect(), seats = [...el.querySelectorAll<HTMLElement>(".in-seat")].map((s) => s.getBoundingClientRect());
      if (!seats.length || !r.width) return;
      const side = el.clientLeft, w = el.clientWidth, strip = Math.round(r.bottom - side - seats[0].bottom - TOES), h = el.clientHeight - strip;
      const k = Math.min(w / WIDE, h / TALL, seats[0].width * BESIDE), left = r.left + side + w / 2 - (WIDE * k) / 2;
      const canoe = things.find((p) => p.id === "canoe" && inFront(p)), mids = seats.map((s) => num((s.x + s.width / 2 - left) / k));
      const moored = canoe && boat(canoe, { mids, foot: TOES / k, size: seats[0].width / 124 / k });
      const next: Around = { w, h, strip, k, riders: moored?.riders ?? [], lift: num((moored?.lift ?? 0) * k), canoe: moored ? { x: moored.x, k: moored.k } : null, mids };
      setAt((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, [things, people, root]);
  return at;
}

const middle = ({ w, h, k }: Around) => `translate(${num(w / 2 - (WIDE * k) / 2)} ${h}) scale(${k})`;
const frame = ({ w, h }: Around) => ({ width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": true }) as const;
const spot = (p: Placed, x = p.x, k = sizeAt(p.y)) => `translate(${num(x)} ${p.y}) scale(${num(p.flip ? -k : k)} ${num(k)})`;
const Thing = ({ p, background, light }: { p: Placed; background: BackgroundId; light: Light }) => (
  <g transform={spot(p)}>
    {p.id === "canoe" && <CanoeBack background={background} light={light} />}
    <Lit p={p} light={light} />
  </g>
);
const inIt = (things: readonly Placed[], at: Around) => (at.canoe ? things.find((p) => p.id === "canoe") : undefined);

/** Everything but the near side of a canoe that somebody is sitting in. */
export const Behind = memo(function Behind({ background, light, things, at }: { background: BackgroundId; light: Light; things: readonly Placed[]; at: Around }) {
  const canoe = inIt(things, at), all = things.filter((p) => p !== canoe).sort((a, b) => a.y - b.y), { w, h, k } = at;
  const lit = { things: all, light, background }, from = firstLit(all);
  const thing = (p: Placed) => <Fragment key={p.id}><Shadow p={p} {...lit} /><Thing p={p} background={background} light={light} /></Fragment>;
  return (
    <span className="behind" aria-hidden="true" style={{ "--strip": `${at.strip}px` } as CSSProperties}>
      <svg {...frame(at)}>
        <g transform={middle(at)}><Dawning light={light}>{(it) => { const { far, floor } = behindIn(background, it); return <Art svg={far + floor(0)} />; }}</Dawning></g>
        <g transform={`translate(0 ${h}) scale(${k})`}><Dawning light={light}>{(it) => <Art svg={behindIn(background, it).near} />}</Dawning></g>
        <g transform={`translate(${w} ${h}) scale(${-k} ${k})`}><Dawning light={light}>{(it) => <Art svg={behindIn(background, it).near} />}</Dawning></g>
        <g transform={middle(at)}>{all.slice(0, from).map(thing)}</g>
        <rect width={w} height={h} className="dusk" />
        <g transform={middle(at)}>
          <Dark {...lit} canoe={canoe && { p: { ...canoe, x: at.canoe!.x }, k: at.canoe!.k }} />
          {/* A fire is as bright as ever, and whatever is in front of it still is. So each thing from there on is dimmed by itself. */}
          {all.slice(from).map((p) => (
            <Fragment key={p.id}>
              {p.id === "campfire" && <g transform={`translate(${p.x} ${p.y})`}><Dawning light={light}>{(it) => it !== "night" && <Glow />}</Dawning></g>}
              {thing(p)}
              {p.id !== "campfire" && <Dimmed p={p} background={background} />}
              <OwnDark p={p} {...lit} />
            </Fragment>
          ))}
          {canoe && <g transform={spot(canoe, at.canoe!.x, at.canoe!.k)}><CanoeBack background={background} light={light} /></g>}
        </g>
      </svg>
    </span>
  );
});
/** The near side of the canoe, in front of whoever is in it, so they're sitting in it. */
export const CanoeFront = memo(function CanoeFront({ light, things, at }: { light: Light; things: readonly Placed[]; at: Around }) {
  const canoe = inIt(things, at);
  return canoe ? <svg {...frame(at)} className="near-side"><g transform={middle(at)}><g transform={spot(canoe, at.canoe!.x, at.canoe!.k)}><Lit p={canoe} light={light} /></g></g></svg> : null;
});
