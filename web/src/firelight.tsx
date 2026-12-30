import { type CSSProperties, Fragment, type ReactNode, type SVGProps, useId, useLayoutEffect, useRef } from "react";
import { Art } from "./art.tsx";
import { CAMP, MOONS, SIGN, behindIn, put } from "./camp.ts";
import { Dawning } from "./dawn.tsx";
import { num, outlineOf, oval } from "./draw.ts";
import { type Casts, useCasts } from "./shading.tsx";
import type { Light } from "../../shared/daylight.ts";
import { BODY, DIMS, FLAMES, SKY_DOWN, type Ring, type Wall, awayBy, clearAt, darkBy, darkOn, fireIn, inLight, isClear, isPast, liesBy, loomsBy, reaches, ringsAt, walledOff, wallOf } from "../../shared/firelight.ts";
import { WAYS_OUT } from "../../shared/exile.ts";
import { type BackgroundId, type Placed, type ThingId, inFront, sizeAt, wayOf } from "../../shared/scenery.ts";

// The camp at night, by the light of its fire (shared/firelight.ts). What's dark isn't painted on: it's a hole in the dark that the light makes, and a shadow is
// a piece of that dark which is still there. So a shadow is never darker than where there's no light at all, and it's gone where it runs into it.

/** What it all goes toward in the dark. */
export const NIGHT = "#050A24";
/** How far the dark goes past the picture, from the fire. As far as the rain does (camp.ts). */
const ALL = "M-1800 -2600H1800V2600H-1800Z";
const ringD = ({ across: x, up, down }: Ring) => (x > 0.5 ? `M${num(-x)} ${-FLAMES}A${num(x)} ${num(up)} 0 0 1 ${num(x)} ${-FLAMES}A${num(x)} ${num(down)} 0 0 1 ${num(-x)} ${-FLAMES}Z` : "");
const darkD = (r: Ring) => ALL + ringD(r);

const shapes = new Map<string, string>();
/** What a shape is of: all of something, what its shadow is of (`casts`), or what's in front of whoever is in it (`front`). */
type Of = "whole" | "casts" | "front";
/** Something as only its shape. The crabs on their tree are too small to see in its shadow. A sign is drawn that much bigger with its outline (scenery.tsx). */
function shapeOf(id: ThingId, of: Of, color: string): string {
  const key = `${id} ${of} ${color}`, was = shapes.get(key);
  if (was !== undefined) return was;
  const { svg, back = "", front = "", whole = svg, casts = whole } = CAMP[id], now = outlineOf({ whole: back + whole, casts: back + casts, front }[of], id === "camp-sign" ? 3 * SIGN : 3, color);
  // The inside of a `strap` is the same line again, only narrower. A crab has eight legs, and there are a lot of them on the tree.
  const less = now.replace(/(<path d="([^"]*)" fill="none"[^>]*>)<path d="\2" fill="none"[^>]*>/g, "$1");
  shapes.set(key, less);
  return less;
}
/** A shadow moves with what it's of (`moveCamp`), so it's named the same. `comes` is what brings that up when it's new. */
type Comes = (id: ThingId) => SVGProps<SVGGElement>;
function Shape({ p, of = "casts", size = sizeAt(p.y), background, color = NIGHT, comes }: { p: Placed; of?: Of; size?: number; /** For the water that a canoe is in, which is dark too. */ background?: BackgroundId | null; color?: string; comes?: Comes }) {
  const k = p.flip ? -size : size, water = background && p.id === "canoe" ? behindIn(background, "night").water : "";
  // A shadow flickers, but what's dark of something stays on it.
  return <g data-thing={p.id} data-size={k} data-way={wayOf(p)}><g {...comes?.(p.id)}><g className={of === "casts" ? "wobbles" : undefined}><Art svg={shapeOf(p.id, of, color) + (water && outlineOf(water, 0, color))} at={`scale(${num(k)} ${num(size)})`} /></g></g></g>;
}

/** With a fire that's new to somebody, the dark only comes once it does. */
const withIt = (name: string, late?: SVGProps<SVGGElement>["style"]) => (late ? { className: `${name} late`, style: late } : { className: name });

/** The moon, which isn't lit by the fire, so it's as bright as ever. One that something back there is in front of can only be as dark as that is, so then it's null. */
function moonOver(things: readonly Placed[], fire: Placed, background: BackgroundId | null) {
  const moon = background && MOONS[background];
  return moon && isClear(things.filter((p) => isPast(p, fire)), moon) ? { moon, hole: `${ALL}${oval(moon[0] - fire.x, moon[1] - fire.y, moon[2])}` } : null;
}
/** The shadow of something behind the fire, on whatever is further back. It goes right behind that thing. */
function Loom({ p, fire, things, up, background, comes }: { p: Placed; fire: Placed; things: readonly Placed[]; up: number; background: BackgroundId | null; comes?: Comes }) {
  const id = useId().replace(/:/g, ""), dx = p.x - fire.x, dy = p.y - fire.y;
  if (!isPast(p, fire) || !inLight(p, fire, up)) return null;
  const { x, y, k } = loomsBy(dx, dy), rings = ringsAt(up), sky = moonOver(things, fire, background), cut = sky && reaches(p.id, p.x + x, p.y + y, sizeAt(p.y) * k, sky.moon);
  return (
    <g transform={`translate(${fire.x} ${fire.y - up})`} {...withIt("shadows", comes?.(fire.id).style)} clipPath={cut ? `url(#${id})` : undefined}>
      {cut && <clipPath id={id}><path d={sky.hole} clipRule="evenodd" /></clipPath>}
      {DIMS.map((dim, i) => (
        <g key={i} opacity={dim}>
          <clipPath id={`${id}${i}`}><path d={ringD(rings[i + 1])} data-ring={i + 1} data-up={up} /></clipPath>
          <g clipPath={`url(#${id}${i})`}><g transform={`translate(${num(dx + x)} ${num(dy + y)}) scale(${num(k)})`}><Shape p={p} comes={comes} /></g></g>
        </g>
      ))}
    </g>
  );
}

/**
 * The dark on something in front of the light on the ground, over all of its shape (`darkOn`). It goes right over that thing, so it's never on who or what is in front of it.
 * It's only one shape, the same all over: with the rings on each of them too, a phone had twice as much to draw.
 */
function Darkened({ p, of, fire, things, up, background, comes }: { p: Placed; of: Of; fire: Placed; things: readonly Placed[]; up: number; background: BackgroundId | null; comes?: Comes }) {
  const dark = darkOn(p, fire, things, up).toFixed(3), ref = useRef<SVGGElement>(null);
  // The crabs on the tree wiggle by themselves (styles.css). Their dark can start later than they do, and moving the tree starts them again, so both always go by the page's own clock. That would start them while something is played over the page, too (`holdStill`, unveiling.tsx).
  useLayoutEffect(() => {
    if (p.id === "crab-tree") for (const it of ref.current?.closest("svg")?.querySelectorAll(".jigs") ?? []) for (const a of it.getAnimations()) if ((a as CSSAnimation).animationName === "climb" && a.playState !== "paused") a.startTime = 0;
  });
  return p !== fire && <g ref={ref} transform={`translate(${p.x} ${p.y - up})`} {...withIt("own-dark", comes?.(fire.id).style)} aria-hidden="true"><g opacity={dark} data-own={dark}><Shape p={p} of={of} background={background} comes={comes} /></g></g>;
}

/** Where nothing gets past a wall: away from the fire from both of its ends, and all of what's between, from the middle of its foot. */
const pastD = ({ from, to, dy }: Wall) => {
  const x = (from + to) / 2, [a, b] = [from, to].map((end) => { const far = 4000 / Math.max(dy, Math.abs(end)); return [num(end * far - x), num(dy * far - dy)]; });
  return `M${num(from - x)} 0L${a[0]} ${a[1]}V4000H${b[0]}V${b[1]}L${num(to - x)} 0Z`;
};
/** The dark, with the light in it and the shadows on the ground, over everything as far back as the fire. What stands in front of that goes over it, with its own (`Darkened`), so no shadow is on something it isn't lying on. */
function Nightfall({ things, canoe, fire, up, background, sea, sky, comes }: Omit<Lit, "light" | "up"> & Over & { fire: Placed; up: number }) {
  const id = useId().replace(/:/g, ""), rings = ringsAt(up), hole = moonOver(things, fire, background)?.hole;
  // It's right over the island, so whoever is out there is in its light, and as bright as everyone else.
  const way = sea && background && WAYS_OUT[background], island = way ? oval(way.x + 5 - fire.x, way.y - 52 - fire.y, 118, 84) : "";
  // The canoe doesn't go back with the rest of it when it's in front, so it's that much closer.
  const lying = things.filter((p) => p !== fire && !isPast(p, fire)).map((p) => ({ p, size: sizeAt(p.y), dy: p.y - fire.y }));
  if (canoe) lying.push({ p: canoe.p, size: canoe.k, dy: canoe.p.y - fire.y + up });
  // A light in the sky reaches all of it, what's behind the fire too.
  const skyward = things.filter((p) => p !== fire).map((p) => ({ p, size: sizeAt(p.y), dy: p.y - fire.y }));
  if (canoe) skyward.push(lying.at(-1)!);
  return (
    <g transform={`translate(${fire.x} ${fire.y - up})`} {...withIt("nightfall", comes?.(fire.id).style)} aria-hidden="true" clipPath={hole && `url(#${id})`}>
      {hole && <clipPath id={id}><path d={hole} clipRule="evenodd" /></clipPath>}
      {island && <clipPath id={`${id}out`}><path d={ALL + island} clipRule="evenodd" /><path d={island} className="moonless" /></clipPath>}
      <g clipPath={island && `url(#${id}out)`}>
        <g className="darks">
        <g className="wavers">{[1, 0].map((i) => <path key={i} d={ringD(rings[i])} data-ring={i} data-up={up} className="firelight" />)}</g>
        {DIMS.map((dim, i) => (
          <g key={i} opacity={dim}>
            <g className="wavers"><path d={darkD(rings[i + 1])} data-ring={i + 1} data-up={up} data-dark="" fill={NIGHT} fillRule="evenodd" /></g>
            {lying.filter(({ p }) => inLight(p, fire, up)).map(({ p, size, dy }) => {
              const { along, down } = liesBy(p.x - fire.x, dy), wall = wallOf(p, fire);
              return (
                <Fragment key={p.id}>
                  <g transform={`matrix(1 0 ${num(-along)} ${num(-down)} ${p.x - fire.x} ${num(dy)})`}><Shape p={p} size={size} comes={comes} /></g>
                  {wall && <g transform={`translate(${p.x - fire.x} ${num(dy)})`} className="walled"><g {...comes?.(p.id)}><path d={pastD(wall)} fill={NIGHT} /></g></g>}
                </Fragment>
              );
            })}
          </g>
        ))}
        </g>
        {sky && <g className="skylit">{skyward.map(({ p, size, dy }) => <g key={p.id} data-x={p.x - fire.x} data-y={dy}><Shape p={p} size={size} comes={comes} /></g>)}</g>}
      </g>
    </g>
  );
}
/** Where the fire isn't as big as usual. */
const sizes = new WeakSet<HTMLElement>();
/** Makes the light as big as the fire is now (`lightOf`): bigger when it flares up, and gone with all the shadows when it's out. */
export function lightCamp(el: HTMLElement, size: number) {
  if (size === 1 && !sizes.has(el)) return;
  if (size === 1) sizes.delete(el);
  else sizes.add(el);
  el.classList.toggle("unlit", !size);
  // On each of them, because on all of the camp it would make a phone work out how everything in it looks again, in every frame.
  // It fades in steps, which nobody can see in something this faint, because everyone is drawn again for each.
  if (size) for (const it of el.querySelectorAll<HTMLElement | SVGElement>(".cast, .darker")) it.style.setProperty("--fire", `${Math.ceil(Math.min(1, size) * 8) / 8}`);
  for (const it of el.querySelectorAll<SVGPathElement>("[data-ring]")) {
    const r = ringsAt(+it.dataset.up!, size)[+it.dataset.ring!];
    put(it, "d", it.dataset.dark === undefined ? ringD(r) : darkD(r));
  }
  // Not when it flares up, and in steps too, because each of them is drawn again for one.
  const lit = Math.round(Math.min(1, size) * 16) / 16;
  for (const it of el.querySelectorAll<SVGGElement>("[data-own]")) put(it, "opacity", darkBy(+it.dataset.own!, lit).toFixed(3));
}

interface Lit { things: readonly Placed[]; light: Light; up?: number; comes?: Comes }
interface Over { background: BackgroundId | null; /** With the way out to the island in it (exile.tsx), as for a `Backdrop`. */ sea?: boolean; /** Where a flare can light it (skylight.ts). */ sky?: boolean; /** When it's in front of everyone, and how big it is there. */ canoe?: { p: Placed; k: number } | null }
const ByNight = ({ things, light, children }: Pick<Lit, "things" | "light"> & { children: (fire: Placed) => ReactNode }) => <Dawning light={light}>{(it) => { const fire = fireIn(things, it); return fire && children(fire); }}</Dawning>;
/** What `p` keeps the light from, when it's behind the fire. It goes right before it in the drawing. */
export const Shadow = ({ p, light, up = 0, ...rest }: Lit & Pick<Over, "background"> & { p: Placed }) => <ByNight things={rest.things} light={light}>{(fire) => p !== fire && <Loom p={p} fire={fire} up={up} {...rest} />}</ByNight>;
/** The dark and the light, which go before the first of `things` that isn't behind the fire (`firstLit`), and over everything that's further back. */
export const Dark = ({ light, up = 0, ...of }: Lit & Over) => <ByNight things={of.things} light={light}>{(fire) => <Nightfall {...of} fire={fire} up={up} />}</ByNight>;
/** What's dark of `p` itself, right after it, for each one that's drawn after that. `of` is for only a part of it. */
export const OwnDark = ({ p, of = "whole", light, up = 0, ...rest }: Lit & Pick<Over, "background"> & { p: Placed; of?: Of }) => <ByNight things={rest.things} light={light}>{(fire) => <Darkened p={p} of={of} fire={fire} up={up} {...rest} />}</ByNight>;
/** What dims everything behind the chat (`dusk`, styles.css), over `p` alone. */
export const Dimmed = ({ p, background }: { p: Placed; background: BackgroundId }) => <g transform={`translate(${p.x} ${p.y})`} className="dusk"><Shape p={p} of="whole" background={background} color="currentColor" /></g>;
/** Where the dark goes among `things`, which are in the order they're drawn in. It's the same in every light, or it would move while one comes up over another. */
export const firstLit = (things: readonly Placed[]) => { const fire = fireIn(things, "night"); return fire ? things.findIndex((p) => !isPast(p, fire)) : things.length; };

/** Puts `children`, which is somebody as only their shape, at their feet (`cast`, styles.css). It comes and goes with the light. Whoever is up in the canoe has one that starts further away. */
export function Cast({ children }: { children: ReactNode }) {
  const { at, going, night } = useCasts();
  return (
    <>
      {at && <div className={going ? "cast dimming" : "cast"} style={{ "--along": num(at.along), "--toward": num(at.down), "--lit": num(at.clear) } as CSSProperties}>{children}</div>}
      {/* A flare's, which is there with the fire out too (skylight.ts). */}
      {night && <div className="cast skycast" style={{ "--toward": SKY_DOWN } as CSSProperties}>{children}</div>}
    </>
  );
}
/** Everyone's, for a front row whose middles are at `mids`. `out` is while it isn't burning. */
export function castsOf(things: readonly Placed[], light: Light, mids: readonly number[], up: number, foot: number, out: boolean): Casts[] | null {
  const fire = fireIn(things, light);
  return fire && mids.map((mid) => { const x = mid - fire.x, y = up - foot - fire.y; return { ...liesBy(x, y), clear: clearAt(x, y, up) * (1 - walledOff(x, y, BODY, fire, things.filter((p) => !inFront(p)))), away: awayBy(x), out }; });
}
