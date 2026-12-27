import { type CSSProperties, type ReactNode, type SVGProps, createContext, useContext, useEffect, useId, useState } from "react";
import { Art } from "./art.tsx";
import { CAMP, MOONS, put } from "./camp.ts";
import { Dawning, TAKES } from "./dawn.tsx";
import { num, outlineOf, oval } from "./draw.ts";
import type { Light } from "../../shared/daylight.ts";
import { DIMS, FLAMES, type Lies, type Ring, fireIn, inLight, isClear, isPast, liesBy, clearAt, loomsBy, ringsAt } from "../../shared/firelight.ts";
import { WAYS_OUT } from "../../shared/exile.ts";
import { type BackgroundId, type Placed, type ThingId, sizeAt, wayOf } from "../../shared/scenery.ts";

// The camp at night, by the light of its fire (shared/firelight.ts). What's dark isn't painted on: it's a hole in the dark that the light makes, and a shadow is
// a piece of that dark which is still there. So a shadow is never darker than where there's no light at all, and it's gone where it runs into it.

/** What it all goes toward in the dark. */
export const NIGHT = "#050A24";
/** How far the dark goes past the picture, from the fire. As far as the rain does (camp.ts). */
const ALL = "M-1800 -2600H1800V2600H-1800Z";
const ringD = ({ across: x, up, down }: Ring) => (x > 0.5 ? `M${num(-x)} ${-FLAMES}A${num(x)} ${num(up)} 0 0 1 ${num(x)} ${-FLAMES}A${num(x)} ${num(down)} 0 0 1 ${num(-x)} ${-FLAMES}Z` : "");
const darkD = (r: Ring) => ALL + ringD(r);

const shapes = new Map<ThingId, string>();
/** Something as only its shape. The crabs on their tree are too small to see in its shadow. */
function shapeOf(id: ThingId): string {
  const was = shapes.get(id);
  if (was !== undefined) return was;
  const { svg, back = "", casts = svg } = CAMP[id], now = outlineOf(back + casts, 3, NIGHT);
  shapes.set(id, now);
  return now;
}
/** A shadow moves with what it's of (`moveCamp`), so it's named the same. `comes` is what brings that up when it's new. */
type Comes = (id: ThingId) => SVGProps<SVGGElement>;
function Shape({ p, size = sizeAt(p.y), comes }: { p: Placed; size?: number; comes?: Comes }) {
  const k = p.flip ? -size : size;
  return <g data-thing={p.id} data-size={k} data-way={wayOf(p)}><g {...comes?.(p.id)}><g className="wobbles"><Art svg={shapeOf(p.id)} at={`scale(${num(k)} ${num(size)})`} /></g></g></g>;
}

/** With a fire that's new to somebody, the dark only comes once it does. */
const withIt = (name: string, late?: SVGProps<SVGGElement>["style"]) => (late ? { className: `${name} late`, style: late } : { className: name });

/** The shadow of something behind the fire, on whatever is further back. It goes right behind that thing. */
function Loom({ p, fire, up, comes }: { p: Placed; fire: Placed; up: number; comes?: Comes }) {
  const id = useId().replace(/:/g, ""), dx = p.x - fire.x, dy = p.y - fire.y;
  if (!isPast(dy) || !inLight(p, fire, up)) return null;
  const { x, y, k } = loomsBy(dx, dy), rings = ringsAt(up);
  return (
    <g transform={`translate(${fire.x} ${fire.y - up})`} {...withIt("shadows", comes?.(fire.id).style)}>
      {DIMS.map((dim, i) => (
        <g key={i} opacity={dim}>
          <clipPath id={`${id}${i}`}><path d={ringD(rings[i + 1])} data-ring={i + 1} data-up={up} /></clipPath>
          <g clipPath={`url(#${id}${i})`}><g transform={`translate(${num(dx + x)} ${num(dy + y)}) scale(${num(k)})`}><Shape p={p} comes={comes} /></g></g>
        </g>
      ))}
    </g>
  );
}

/** The dark, with the light in it, over everything behind the front row. */
function Nightfall({ things, canoe, fire, up, background, sea, comes }: Omit<Lit, "light" | "up"> & Over & { fire: Placed; up: number }) {
  const id = useId().replace(/:/g, ""), rings = ringsAt(up), moon = background && MOONS[background];
  // The moon isn't lit by the fire, so it's as bright as ever. One that something is in front of can only be as dark as that is.
  const hole = moon && isClear(things, moon) ? oval(moon[0] - fire.x, moon[1] - fire.y, moon[2]) : "";
  // It's right over the island, so whoever is out there is in its light, and as bright as everyone else.
  const way = sea && background && WAYS_OUT[background], island = way ? oval(way.x + 5 - fire.x, way.y - 52 - fire.y, 118, 84) : "";
  // The canoe doesn't go back with the rest of it when it's in front, so it's that much closer.
  const lying = things.filter((p) => p !== fire && !isPast(p.y - fire.y)).map((p) => ({ p, size: sizeAt(p.y), dy: p.y - fire.y }));
  if (canoe) lying.push({ p: canoe.p, size: canoe.k, dy: canoe.p.y - fire.y + up });
  return (
    <g transform={`translate(${fire.x} ${fire.y - up})`} {...withIt("nightfall", comes?.(fire.id).style)} aria-hidden="true" clipPath={hole && `url(#${id})`}>
      {hole && <clipPath id={id}><path d={ALL + hole} clipRule="evenodd" /></clipPath>}
      {island && <clipPath id={`${id}out`}><path d={ALL + island} clipRule="evenodd" /><path d={island} className="moonless" /></clipPath>}
      <g clipPath={island && `url(#${id}out)`}>
        <g className="wavers">{[1, 0].map((i) => <path key={i} d={ringD(rings[i])} data-ring={i} data-up={up} className="firelight" />)}</g>
        {DIMS.map((dim, i) => (
          <g key={i} opacity={dim}>
            <g className="wavers"><path d={darkD(rings[i + 1])} data-ring={i + 1} data-up={up} data-dark="" fill={NIGHT} fillRule="evenodd" /></g>
            {lying.filter(({ p }) => inLight(p, fire, up)).map(({ p, size, dy }) => {
              const { along, down } = liesBy(p.x - fire.x, dy);
              return <g key={p.id} transform={`matrix(1 0 ${num(-along)} ${num(-down)} ${p.x - fire.x} ${num(dy)})`}><Shape p={p} size={size} comes={comes} /></g>;
            })}
          </g>
        ))}
      </g>
    </g>
  );
}
/** Makes the light as big as the fire is now (`lightOf`): bigger when it flares up, and gone with all the shadows when it's out. */
export function lightCamp(el: HTMLElement, size: number) {
  if (size === 1 && !el.style.getPropertyValue("--fire")) return;
  el.classList.toggle("unlit", !size);
  if (size === 1) el.style.removeProperty("--fire");
  else el.style.setProperty("--fire", size.toFixed(3));
  for (const it of el.querySelectorAll<SVGPathElement>("[data-ring]")) {
    const r = ringsAt(+it.dataset.up!, size)[+it.dataset.ring!];
    put(it, "d", it.dataset.dark === undefined ? ringD(r) : darkD(r));
  }
}

interface Lit { things: readonly Placed[]; light: Light; up?: number; comes?: Comes }
interface Over { background: BackgroundId | null; /** With the way out to the island in it (exile.tsx), as for a `Backdrop`. */ sea?: boolean; /** When it's in front of everyone, and how big it is there. */ canoe?: { p: Placed; k: number } | null }
/** What `p` keeps the light from, when it's behind the fire. It goes right before it in the drawing. */
export const Shadow = ({ p, things, light, up = 0, comes }: Lit & { p: Placed }) => <Dawning light={light}>{(it) => { const fire = fireIn(things, it); return fire && p !== fire && <Loom p={p} fire={fire} up={up} comes={comes} />; }}</Dawning>;
/** The rest of it, which goes over all of what's behind the front row. */
export const Dark = ({ light, up = 0, ...of }: Lit & Over) => <Dawning light={light}>{(it) => { const fire = fireIn(of.things, it); return fire && <Nightfall {...of} fire={fire} up={up} />; }}</Dawning>;

/** The shadow of somebody in the front row: how it lies, and how clear it is. Null when there's no fire to make one. */
export interface Casts extends Lies { clear: number }
export const Casting = createContext<Casts | null>(null);
/** Puts `children`, which is them as only their shape, at their feet (`cast`, styles.css). It comes and goes with the light. Whoever is up in the canoe has one that starts further away. */
export function Cast({ children }: { children: ReactNode }) {
  const casts = useContext(Casting), [last, keep] = useState(casts);
  if (casts && casts !== last) keep(casts);
  useEffect(() => {
    if (casts || !last) return;
    const timer = setTimeout(() => keep(null), TAKES * 1000);
    return () => clearTimeout(timer);
  }, [casts, last]);
  const at = casts ?? last;
  return at && <div className={casts ? "cast" : "cast dimming"} style={{ "--along": num(at.along), "--toward": num(at.down), "--lit": num(at.clear) } as CSSProperties}>{children}</div>;
}
/** Everyone's, for a front row whose middles are at `mids`. */
export function castsOf(things: readonly Placed[], light: Light, mids: readonly number[], up: number, foot: number): Casts[] | null {
  const fire = fireIn(things, light);
  return fire && mids.map((mid) => { const x = mid - fire.x, y = up - foot - fire.y; return { ...liesBy(x, y), clear: clearAt(x, y, up) }; });
}
