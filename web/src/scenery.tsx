import { type CSSProperties, Fragment, type KeyboardEvent, type PointerEvent as Press, type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { CaughtUp, waitingFor } from "./asking.tsx";
import { BOARD, CAMP, PAINT, SIGN, behindIn, rain, thingIn } from "./camp.ts";
import { Dawning, lightChoice, useLight } from "./dawn.tsx";
import { num } from "./draw.ts";
import { Dark, Shadow, castsOf } from "./firelight.tsx";
import { Snores, isAsleep, useHut } from "./hut.tsx";
import type { Stay } from "./lodger.ts";
import { Outline, useOutline } from "./outline.tsx";
import { type Choice, SceneryMenu } from "./sceneryMenu.tsx";
import type { Casts } from "./shading.tsx";
import { tinted } from "./tint.ts";
import { useStage } from "./toss.tsx";
import { Field, ICONS, Icon } from "./ui.tsx";
import type { Unveils } from "./unveiling.tsx";
import { waders } from "./venice.ts";
import type { Light } from "../../shared/daylight.ts";
import { COMES_UP, showsOff } from "../../shared/unveil.ts";
import { type BackgroundId, MOST_WORDS, type Placed, type Row, TALL, type PlaceId, type ThingId, WIDE, backBy, backgroundsOf, boat, freshBeside, goesIn, inFront, placeOf, rains, sceneIn, settled, signLines, sizeAt, stepped, thingFor, wayOf } from "../../shared/scenery.ts";

// What the group has around the front row on Now (shared/scenery.ts): showing it, and changing it. Tapping something in it goes through the same
// place as the popcorn (toss.tsx), so it does the same on every phone.

export const FRAME = `0 ${-TALL} ${WIDE} ${TALL}`;
/** How long after the last key or letter something is saved, in milliseconds. */
const SOON = 500;
/** What's there, with anything that's still being changed here, or null when there's nothing that goes with what's on. */
export function useScenery() {
  const { s, act } = useApp();
  const [editing, setEditing] = useState(false), [picked, pick] = useState<ThingId | null>(null);
  // What was changed here and isn't saved yet. Null is for something that was taken away.
  const [changed, setChanged] = useState<ReadonlyMap<ThingId, Placed | null>>(new Map());
  const latest = useRef(changed), waiting = useRef(new Map<ThingId, number>());
  const note = (next: Map<ThingId, Placed | null>) => setChanged((latest.current = next));
  const send = (id: ThingId) => {
    clearTimeout(waiting.current.get(id));
    waiting.current.delete(id);
    const to = latest.current.get(id);
    if (to === undefined) return;
    void act("/scenery", to ? { put: to } : { take: id }).then(() => {
      // It may have been changed again since.
      if (latest.current.get(id) !== to) return;
      const rest = new Map(latest.current);
      rest.delete(id);
      note(rest);
    });
  };
  const change = (id: ThingId, to: Placed | null, when: "now" | "soon" | "later") => {
    note(new Map(latest.current).set(id, to));
    clearTimeout(waiting.current.get(id));
    if (when === "now") send(id);
    if (when === "soon") waiting.current.set(id, window.setTimeout(() => send(id), SOON));
  };
  // The background picked here last, until it's saved. When it can't be, it goes back to what it was.
  const [picking, setPicking] = useState<BackgroundId | null>(null);
  const setBackground = (to: BackgroundId) => {
    setPicking(to);
    // Another one may have been picked since.
    void act("/scenery", { background: to }).then(() => setPicking((now) => (now === to ? null : now)));
  };
  const flush = useRef(() => {});
  flush.current = () => [...waiting.current.keys()].forEach(send);
  useEffect(() => () => flush.current(), []);
  const place = placeOf(s.now), lights = useLight();
  const screen = useFull();
  if (!s.scenery || !place) return null;
  // What's on may have changed since, and taken what was being moved with it.
  const { offered, later, backgrounds } = s.scenery, background = picking && backgrounds.includes(picking) ? picking : s.scenery.background;
  // While one that was just picked is being saved, what only goes with the last one is already gone.
  const things = [...s.scenery.things.filter((p) => !changed.has(p.id)), ...[...changed.values()].filter((p) => p !== null).filter((p) => offered.includes(p.id))].filter((p) => goesIn(p.id, background));
  // What came up here already isn't new, also when the server never hears.
  const t = s.now?.id, fresh = (s.unveil?.fresh ?? []).filter((id) => !met.has(`${t} ${id}`));
  const saw = () => {
    for (const id of fresh) met.add(`${t} ${id}`);
    void act("/unveiled", { title: t, things: fresh });
  };
  return { ...screen, ...lights, naps: t, place, background, backgrounds, setBackground, things, offered, later, races: offered.includes("canoe"), fresh, saw, editing, picked, pick, change, edit: (on: boolean) => (flush.current(), pick(null), setEditing(on)) };
}
/** What has come up on this phone since the page was opened. */
const met = new Set<string>();
export type Scenery = NonNullable<ReturnType<typeof useScenery>>;
type Shown = Pick<Scenery, "place" | "background" | "light" | "setLight" | "things" | "editing" | "picked" | "pick" | "change" | "edit" | "full" | "fill"> & Partial<Pick<Scenery, "fresh" | "saw" | "naps">> & { /** There's a race to go to (screens/Race.tsx), for whoever can have the canoe. */ races?: boolean };

/**
 * The scenery over the whole window, and the whole screen where a browser allows that, which an iPhone's doesn't. It's the page that's
 * asked to fill the screen, not the scenery, because popcorn and everything else that's loose is drawn outside it (toss.tsx).
 */
function useFull() {
  const [full, setFull] = useState(false), from = useRef(0);
  const fill = (on: boolean) => {
    // Read before the rest of the page goes, or it's already back at the top.
    if (on) from.current = scrollY;
    setFull(on);
    // Refused or not there, it still fills the window.
    if (on) void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    if (!full) return;
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setFull(false);
    // Left the whole screen with the browser's own way out.
    const changed = () => !document.fullscreenElement && setFull(false);
    addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      // The page was shorter without the rest of it.
      requestAnimationFrame(() => scrollTo(0, from.current));
    };
  }, [full]);
  return { full, fill };
}
/** One from History, to visit. Things in it can be moved, and the light changed, just for fun: nothing is saved, and it's back as it was the next time (the owner's choice, 27 December 2026, over saving it for everyone). */
export function useVisiting(saved: readonly Placed[], was: Light) {
  const [editing, setEditing] = useState(false), [picked, pick] = useState<ThingId | null>(null);
  const [moved, setMoved] = useState<ReadonlyMap<ThingId, Placed>>(new Map());
  const [light, setLight] = useState(was);
  const change: Scenery["change"] = (id, to) => to && setMoved((old) => new Map(old).set(id, to));
  const screen = useFull();
  return { ...screen, light, setLight, things: saved.map((p) => moved.get(p.id) ?? p), editing, picked, pick, change, edit: (on: boolean) => (pick(null), setEditing(on)) };
}

const NOTHING: ThingId[] = [];
/** How long somebody has to look before something new comes up, and how long after that the next one does, in seconds. */
const SETTLES = 0.7, APART = 0.45;

/** What a sign says, over its board. The outline is only around the board. */
function Words({ children }: { children: string }) {
  const lines = signLines(children.trim()), size = Math.min(lines.length > 1 ? 23 : 30, 210 / Math.max(5, ...lines.map((l) => l.length + 1)));
  if (useOutline()) return null;
  return lines.map((line, i) => <text key={i} x="1" y={num(-75 + size * (0.34 + (i - (lines.length - 1) / 2) * 0.92))} transform="rotate(-2 0 -75)" textAnchor="middle" className="painted" fontSize={num(size)} fill={PAINT}>{line}</text>);
}
const Drawing = ({ id, words, light }: Pick<Placed, "id" | "words"> & { light: Light }) => {
  const { svg } = thingIn(id, light);
  return id === "camp-sign" ? <g transform={`scale(${SIGN})`}><Art svg={svg} /><g className="hangs"><Art svg={tinted("board", BOARD, light)} /><Words>{words}</Words></g></g> : <Art svg={svg} />;
};
/** One of them with an outline around it, as it is in the light there is. */
export const Lit = ({ p: { id, words }, light }: { p: Pick<Placed, "id" | "words">; light: Light }) => <Outline><Dawning light={light}>{(it) => <Drawing id={id} words={words} light={it} />}</Dawning></Outline>;
/** What a fire lights up in the chat, where the lights are down whatever time it is (behind.tsx). On Now that's only at night, and it lights up a lot more (firelight.tsx). */
export const Glow = () => <g>{[[118, 78], [76, 54]].map(([rx, ry]) => <ellipse key={rx} cy="-20" rx={rx} ry={ry} className="firelight" />)}</g>;
/** What the canoe is in, and its far side, behind whoever is in it. */
export const CanoeBack = ({ background, light }: { background: BackgroundId | null; light: Light }) => (
  <>
    {background && <Dawning light={light}>{(it) => <Art svg={behindIn(background, it).water} />}</Dawning>}
    <Outline><Dawning light={light}>{(it) => <Art svg={thingIn("canoe", it).back!} />}</Dawning></Outline>
  </>
);

/** In Venice everyone in the front row is standing in the water too (the owner asked for it, 28 December 2026). It's over them, and no higher than their feet and the bottom of their box. */
export const Wading = ({ row, light }: { row: Measured; light: Light }) => (
  <svg className="layer-of" viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <Dawning light={light}>{(it) => <Art svg={waders(row.mids, row.up - row.foot, row.size, it)} />}</Dawning>
  </svg>
);
/** Where the boxes are on this screen, in the units of the picture, and how much further back everything else is. Null until they've been measured. */
type Measured = Row & { k: number; up: number };
/** How big a box is on Now on a phone, where the canoe is as big as it's drawn. With the whole of an upright screen they're bigger, and so is the canoe. */
const ON_NOW = 1.39;
/** Measures the front row inside `ref`, again whenever its size or how many `people` are in it changes. `whole` is when it's over the whole screen. */
export function useRow(ref: RefObject<HTMLElement | null>, people: number, whole = false): Measured | null {
  const [row, setRow] = useState<Measured | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const look = () => {
      const { x, y, k, up } = sceneIn(el.getBoundingClientRect(), [], whole), seats = [...el.querySelectorAll(".seats > span")].map((it) => it.getBoundingClientRect());
      if (!k || !seats.length) return;
      const size = num(seats[0].width / 124 / k);
      const next: Measured = { k, up, mids: seats.map((r) => Math.round((r.x + r.width / 2 - x) / k)), foot: Math.round((y - seats[0].bottom) / k + up), size, near: up ? num(Math.max(1, size / ON_NOW)) : 1 };
      setRow((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, [people, ref, whole]);
  return row;
}

/** The part of the picture that some things are in, with room for them to move. */
function around(things: readonly Placed[], up: number) {
  const all = things.map((p) => ({ x: p.x, y: p.y - up, half: thingFor(p.id).half * 1.25 + 20, tall: thingFor(p.id).tall * 1.15 + 20 }));
  const x = Math.min(...all.map((a) => a.x - a.half)), y = Math.min(...all.map((a) => a.y - a.tall));
  return { x, y, width: Math.max(...all.map((a) => a.x + a.half)) - x, height: Math.max(...all.map((a) => a.y + 40)) - y };
}
/**
 * The scenery with the front row in it, over the picture. Everything is behind the boxes but the canoe, which can be pulled in front, with
 * whoever is there in it. `children` gets how far everyone in it is from its middle, by where they are in the row, and whoever is in the lean-to.
 */
export function InScenery({ of: { place, background, light, setLight, things, fresh = NOTHING, saw, naps, editing, picked, pick, change, edit, full, fill, races }, children }: { of: Shown; children: (aboard: ReadonlyMap<number, number>, stay: Stay | null, casts: Casts[] | null) => ReactNode }) {
  const { s } = useApp(), stage = useStage();
  const id = useId().replace(/:/g, ""), ref = useRef<HTMLDivElement>(null), menu = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState<ThingId | null>(null);
  const row = useRow(ref, s.people.length, full), up = row?.up ?? 0;
  const near = things.find((p) => p.id === "canoe" && inFront(p)), moored = near && row ? boat(near, row) : null;
  // It follows the finger, and only stops between two people once it's let go.
  const canoe = near && moored && { ...near, x: dragging === "canoe" ? near.x : moored.x };
  const shown = things.map((p) => (p === near && canoe ? canoe : p));
  const latest = useRef(shown);
  latest.current = shown;
  useLayoutEffect(() => {
    stage.camp = { el: ref.current!, things: shown, whole: full };
  });
  useLayoutEffect(() => () => void (stage.camp = null), [stage]);
  // Something that has been put there since they last looked comes up in front of them (shared/unveil.ts), and does what it does when it's tapped, only here.
  const coming = editing ? "" : fresh.join(" "), seen = useRef(saw);
  const stay = useHut({ naps, coming, editing });
  seen.current = saw;
  useEffect(() => {
    if (!coming) return;
    const ids = coming.split(" ") as ThingId[], done = (i: number) => (SETTLES + i * APART + COMES_UP) * 1000;
    const timers = ids.map((id, i) => setTimeout(() => showsOff(id) && stage.touch({ id }, true), done(i)));
    timers.push(setTimeout(() => seen.current?.(), done(ids.length - 1) + 200));
    return () => timers.forEach(clearTimeout);
  }, [coming, stage]);
  const comes = (id: ThingId) => { const i = coming.split(" ").indexOf(id); return i < 0 ? {} : { className: "springs", style: { animationDelay: `${SETTLES + i * APART}s` } }; };
  // What's on changed and took the scenery with it.
  const leave = useRef(fill);
  leave.current = fill;
  useEffect(() => () => leave.current(false), []);

  // A thing that goes from behind the boxes to in front of them is drawn somewhere else, and a keyboard would be left with nothing.
  const at = useRef<ThingId | null>(null);
  useLayoutEffect(() => {
    if (at.current) ref.current!.querySelector<SVGElement>(`[data-hold="${at.current}"]`)?.focus();
    at.current = null;
  });
  const was = useRef(editing);
  useEffect(() => {
    if (was.current && !editing) {
      menu.current?.focus({ preventScroll: true });
      // It stayed in view over the panel, however far down that was.
      ref.current!.scrollIntoView({ block: "nearest" });
    }
    was.current = editing;
  }, [editing]);

  // Pulling a crab off the tree. Off it, it's drawn with everything else that's loose (toss.tsx). A tap on one is a tap on the tree, so nobody has to be careful where they tap.
  const pressed = useRef(false);
  useEffect(() => {
    const el = ref.current!;
    if (editing) return;
    const near = (t: EventTarget | null, x: number, y: number) => ((t as Element).closest(".seats") || !["crab-tree", undefined].includes((t as Element).closest<SVGElement>("[data-thing]")?.dataset.thing) ? null : stage.crabNear(x, y));
    let stop = () => {};
    const down = (e: PointerEvent) => {
      pressed.current = false;
      const crab = e.button ? null : near(e.target, e.clientX, e.clientY);
      if (crab === null) return;
      stop();
      pressed.current = true;
      let pulled = false;
      const go = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        if (!pulled && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
        if (!pulled) stage.pullCrab(crab, m);
        pulled = true;
        stage.moveCrab(m);
      };
      const up = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        stop();
        if (pulled) stage.dropCrab(m);
        else if (m.type === "pointerup") stage.touch({ id: "crab-tree" });
      };
      addEventListener("pointermove", go);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
      stop = () => (removeEventListener("pointermove", go), removeEventListener("pointerup", up), removeEventListener("pointercancel", up));
    };
    // Or a finger on a crab would scroll the page instead. A drawing can't be told that with `touch-action`.
    const touch = (e: TouchEvent) => near(e.target, e.touches[0].clientX, e.touches[0].clientY) !== null && e.cancelable && e.preventDefault();
    el.addEventListener("pointerdown", down);
    el.addEventListener("touchstart", touch, { passive: false });
    return () => (stop(), el.removeEventListener("pointerdown", down), el.removeEventListener("touchstart", touch));
  }, [editing, stage]);

  const press = (e: Press, p: Placed) => {
    if (e.button || !row) return;
    e.preventDefault();
    pick(p.id);
    const { pointerId, clientX, clientY } = e, start = latest.current.find((o) => o.id === p.id) ?? p;
    let moved = false;
    const go = (m: PointerEvent) => {
      if (m.pointerId !== pointerId || (!moved && Math.hypot(m.clientX - clientX, m.clientY - clientY) < 4)) return;
      moved = true;
      setDragging(p.id);
      change(p.id, settled({ ...start, x: start.x + (m.clientX - clientX) / row.k, y: start.y + (m.clientY - clientY) / row.k }), "later");
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      removeEventListener("pointermove", go);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      setDragging(null);
      const now = latest.current.find((o) => o.id === p.id);
      if (moved && now) change(p.id, now.id === "canoe" && inFront(now) ? { ...now, x: boat(now, row).x } : now, "now");
    };
    addEventListener("pointermove", go);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };
  const key = (e: KeyboardEvent, p: Placed) => {
    const [dx, dy] = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    pick(p.id);
    at.current = p.id;
    // In front, it goes from one pair of people to the next.
    const { mids } = row!, gap = p === canoe && dx ? mids.slice(1).map((m, i) => (m + mids[i]) / 2).filter((g) => (g - p.x) * dx > 1).sort((a, b) => (a - b) * dx)[0] : undefined;
    change(p.id, p === canoe && dx ? settled({ ...p, x: gap ?? p.x }) : stepped(p, dx, dy), "soon");
  };

  const placed = (p: Placed) => {
    const size = p === canoe ? moored!.k : sizeAt(p.y);
    return { size, place: { transform: `translate(${p.x} ${inFront(p) ? p.y : p.y - up}) scale(${num(p.flip ? -size : size)} ${num(size)})`, "data-thing": p.id, "data-size": p.flip ? -size : size, "data-way": wayOf(p) } };
  };
  // Behind the front row, in two halves: somebody can be between the lean-to and what's in front of it.
  const behind = shown.filter((p) => !inFront(p)).sort((a, b) => a.y - b.y), hut = behind.find((p) => p.id === "lean-to"), split = hut ? behind.indexOf(hut) + 1 : behind.length;
  const shadowOf = (p: Placed) => <Shadow key={`${p.id} shadow`} p={p} things={behind} light={light} up={up} comes={comes} />;
  // Nobody is ever in the dark themselves, so while somebody is in there it goes behind them, and again over only what's in front of them. In the rain it's one until the fire is out, which is before they get there, because a phone has enough to draw by then.
  const halved = !!stay && !(stay.why === "rain" && stay.leg === "goes" && stage.toss.burning);
  const dark = <Dark things={behind} canoe={canoe && { p: canoe, k: moored!.k }} light={light} up={up} background={background} sea comes={comes} />;
  const layer = (which: Placed[], what: "far" | "near" | "back" | "front") => {
    const all = which.map((p) => {
      const { size, place } = placed(p), { name, half, tall } = thingFor(p.id);
      if (what === "back") return <g key={p.id} {...place}><g {...comes(p.id)}><CanoeBack background={background} light={light} /></g></g>;
      // Never smaller than a finger.
      const least = 22 / ((row?.k ?? 1) * size), wide = Math.max(half * 0.72, least), high = Math.max(tall * 0.94, least * 2);
      // In front, the canoe's goes down from its side, or it would cover what the people in it are holding.
      const top = what === "front" ? -42 : -high;
      return (
        <Fragment key={p.id}>
          {(what === "far" || (what === "near" && !halved)) && shadowOf(p)}
          <g {...place} className={editing ? "thing loose" : "thing"} {...(editing ? { "data-hold": p.id, role: "button", tabIndex: 0, "aria-label": `${name}. Use the arrow keys to move it.`, onPointerDown: (e: Press) => press(e, p), onKeyDown: (e: KeyboardEvent) => key(e, p) } : { onClick: () => pressed.current || stage.touch({ id: p.id }) })}>
            {p.id === "canoe" && what !== "front" && <g {...comes(p.id)}><CanoeBack background={background} light={light} /></g>}
            {editing && picked === p.id && <rect className="dashes" x={-half} y={-tall} width={half * 2} height={tall + 14} rx="16" />}
            <rect x={-wide} y={top} width={wide * 2} height={high} fill="transparent" />
            <g {...comes(p.id)}><Lit p={p} light={light} /></g>
          </g>
        </Fragment>
      );
    });
    return (
      <svg className={`layer-of ${what}`} viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden={!editing || what === "back" || undefined}>
        {what !== "near" ? all : (
          <>
            <g id={`${id}near`}>
              {/* The leaves that hang down in front of whoever is in the lean-to. */}
              {hut && stay && <g {...placed(hut).place}><Dawning light={light}>{(it) => <Art svg={thingIn("lean-to", it).front!} />}</Dawning></g>}
              {all}
            </g>
            {halved && <mask id={`${id}mask`} maskUnits="userSpaceOnUse" {...around(hut ? [hut, ...which] : which, up)} style={{ maskType: "alpha" }}><use href={`#${id}near`} /></mask>}
            <g mask={halved ? `url(#${id}mask)` : undefined}>{dark}</g>
            {hut && isAsleep(stay) && <g transform={`translate(${hut.x} ${hut.y - up}) scale(${num(sizeAt(hut.y))})`}><Snores /></g>}
          </>
        )}
        {what === "far" && halved && behind.slice(split).map(shadowOf)}
        {what === "far" && halved && dark}
      </svg>
    );
  };
  // With less motion turned on there's no rain, so there's no choice for it either.
  const choices: Choice[] = [
    ...(rains(place) && !matchMedia("(prefers-reduced-motion: reduce)").matches ? [{ label: "Make it rain", icon: ICONS.rain, run: () => stage.touch({ id: "rain" }) }] : []),
    lightChoice(light, setLight),
    ...(!full && races ? [{ label: "Race to a supply drop", icon: ICONS.drop, href: "/race" }] : []),
    { label: "Change the scenery", icon: ICONS.pencil, run: () => edit(true) },
    full ? { label: "Leave full screen", icon: ICONS.shrink, run: () => fill(false) } : { label: "Full screen", icon: ICONS.expand, run: () => fill(true) },
  ];
  const downpour = useMemo(() => (rains(place) ? rain(up) : ""), [place, up]);
  const aboard = new Map(canoe ? moored!.riders.map((i) => [i, Math.round(row!.mids[i] - canoe.x)]) : []);
  return (
    <>
      <div className={["scenery", editing && "editing", full && "full", stage.toss.paused && "stopped"].filter(Boolean).join(" ")} ref={ref} style={{ "--lift": `${num((moored?.lift ?? 0) * (row?.k ?? 0))}px`, "--back": `${num(up * (row?.k ?? 0))}px` } as CSSProperties}>
        {layer(behind.slice(0, split), "far")}
        {layer(behind.slice(split), "near")}
        {canoe && layer([canoe], "back")}
        {children(aboard, stay, row && castsOf(shown, light, row.mids, up, row.foot, !stage.toss.burning))}
        {canoe && layer([canoe], "front")}
        {background === "venice" && row && <Wading row={row} light={light} />}
        {rains(place) && <svg className="downpour" viewBox={FRAME} preserveAspectRatio="xMidYMax meet" aria-hidden="true"><Art svg={downpour} /></svg>}
      </div>
      {!editing && <SceneryMenu choices={choices} button={menu} />}
    </>
  );
}

const EDGES = { left: "xMinYMax meet", right: "xMaxYMax meet" } as const;
/**
 * What the scenery is in front of. The show's own picture is with how far everyone is (the owner's choice, 27 December 2026), or the scenery would cover it. With `whole`
 * it's over the whole screen, where all of it is further back when that's upright (`backBy`).
 */
export function Backdrop({ of, light, sea, whole }: { of: BackgroundId; light: Light; /** With the way out to the island in it (exile.tsx), which is only on Now. */ sea?: boolean; whole?: boolean }) {
  const ref = useRef<SVGSVGElement>(null), [up, setUp] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!, look = () => setUp(whole ? backBy(el.getBoundingClientRect()) : 0);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, [whole]);
  const back = `translate(0 ${-up})`, { ground, sky } = behindIn(of, light);
  return (
    <span className="backdrop" aria-hidden="true" style={{ "--ground": ground, "--sky": sky } as CSSProperties}>
      <svg ref={ref} viewBox={FRAME} preserveAspectRatio="xMidYMax meet">
        <Dawning light={light}>{(it) => { const { far, sea: out, floor } = behindIn(of, it); return <><g transform={back}><Art svg={(sea && out) || far} /></g><Art svg={floor(up)} /></>; }}</Dawning>
      </svg>
      {(["left", "right"] as const).map((side) => (
        <svg key={side} viewBox={FRAME} preserveAspectRatio={EDGES[side]}><g transform={side === "right" ? `translate(${WIDE} ${-up}) scale(-1 1)` : back}><Dawning light={light}>{(it) => <Art svg={behindIn(of, it).near} />}</Dawning></g></svg>
      ))}
      {up > 0 && <svg viewBox="-250 0 500 100" preserveAspectRatio="xMidYMin meet"><Dawning light={light}>{(it) => <Art svg={behindIn(of, it).high} />}</Dawning></svg>}
    </span>
  );
}

/** What can be behind it all, when there's more than one. */
export function Backgrounds({ of: { place, background, backgrounds: mine, light, setBackground } }: { of: Scenery }) {
  const backgrounds = backgroundsOf(place).filter((b) => mine.includes(b.id));
  if (backgrounds.length < 2) return null;
  return (
    <div className="stack" role="group" aria-labelledby="backgrounds">
      <h3 id="backgrounds">Background</h3>
      <ul className="kit views">
        {backgrounds.map(({ id, name }) => (
          <li key={id}>
            <button type="button" aria-pressed={background === id} onClick={() => background !== id && setBackground(id)}>
              <svg viewBox={FRAME} aria-hidden="true"><Art svg={behindIn(id, light).far + behindIn(id, light).floor(0)} /></svg>
              <span>{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
/** Everything there is to put there. A tap on one picks it, and puts it there first when it isn't. */
export function Things({ of: { things, offered, picked, pick, change } }: { of: Scenery }) {
  const there = (id: ThingId) => things.find((p) => p.id === id);
  return (
    <ul className="kit">
      {offered.map(thingFor).map(({ id, name }) => (
        <li key={id}>
          <button type="button" aria-pressed={!!there(id) && picked === id} aria-label={there(id) ? name : `Add ${name.toLowerCase()}`} className={there(id) ? undefined : "gone"} onClick={() => (there(id) || change(id, freshBeside(id, things), "now"), pick(id))}>
            <svg viewBox={CAMP[id].view} aria-hidden="true">{CAMP[id].back && <Art svg={CAMP[id].back!} />}<Drawing id={id} words={there(id)?.words ?? "Camp"} light="day" /></svg>
            <span>{name}</span>
            {!there(id) && <i><Icon d={ICONS.plus} size={14} /></i>}
          </button>
        </li>
      ))}
    </ul>
  );
}
/** What can be done with the one that's picked, besides dragging it. */
export function Handling({ p, of: { pick, change } }: { p: Placed; of: Scenery }) {
  return (
    <>
      {p.id !== "camp-sign" && <button type="button" className="btn" onClick={() => change(p.id, { ...p, flip: !p.flip }, "now")}>Turn it around</button>}
      <button type="button" className="btn" onClick={() => (change(p.id, null, "now"), pick(null))}>Take it away</button>
    </>
  );
}

/** What there is to put there, and what can be done with the one that's picked. It's where the rest of Now is until it's closed. In full screen, fullArranging.tsx is there instead. */
export function Arranging({ of, unveils }: { of: Scenery; unveils: Unveils }) {
  const { s } = useApp(), head = useRef<HTMLHeadingElement>(null), less = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  const { things, later, picked, change, edit } = of;
  const chosen = picked && things.find((p) => p.id === picked), many = of.backgrounds.length > 1;
  const how = <p>Drag things to move them.</p>;
  return (
    <section className="rest arranging">
      <div className="tight">
        <h2 ref={head} tabIndex={-1}>Scenery</h2>
        {!many && how}
        <p>Everyone in the group sees what you change.</p>
      </div>
      <Backgrounds of={of} />
      {many && <div className="tight"><h3>Things</h3>{how}</div>}
      <Things of={of} />
      {chosen && (
        <div className="note stack">
          <h3>{thingFor(chosen.id).name}</h3>
          {chosen.id === "camp-sign" && <Says key={chosen.id} p={chosen} change={change} />}
          <div className="row"><Handling p={chosen} of={of} /></div>
        </div>
      )}
      {later !== null && <CaughtUp t={s.now!} to={later} text={waitingFor(s.now!, later)} />}
      {/* Where the tabs are on a phone (the owner's choice from a mock, 29 December 2026, over a bar above them and a button on the picture), because at the
          end of all this it was easy to miss. */}
      <div className="done-bar">
        <button type="button" className="btn main" onClick={() => edit(false)}>Done</button>
      </div>
      {s.now && !less && <button type="button" className="link" onClick={() => (edit(false), unveils.play())}>{unveils.again}</button>}
    </section>
  );
}
export function Says({ p, change }: { p: Placed; change: Scenery["change"] }) {
  const [words, setWords] = useState(p.words);
  return <Field label="What it says">{(id) => <input id={id} value={words} maxLength={MOST_WORDS} autoComplete="off" onChange={(e) => (setWords(e.target.value), change(p.id, { ...p, words: e.target.value }, "soon"))} />}</Field>;
}
