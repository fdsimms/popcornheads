import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { useStream } from "./live.ts";
import { firstColor, tallOf } from "./stickers.ts";
import { makeId } from "./talk.ts";
import { BIGGEST, MOST, SMALLEST, type Sticker, type StuckBy, hitBy, pictureOf, settled } from "../../shared/stickers.ts";
import type { Volley } from "../../shared/thrown.ts";
import type { Title } from "../../shared/types.ts";

// Putting stickers on a show's picture (screens/Decorate.tsx): what's on it with what's still being changed here, and what fingers do to it.

const NONE: readonly StuckBy[] = [];
/** How long after the last key or tap something is saved, in milliseconds. */
const SOON = 500;
/** How far Undo goes back. */
const STEPS = 60;
/** What Undo does: takes one off, puts back one that was removed, or makes one how it was. */
type Step = { take: string } | { back: StuckBy } | { was: StuckBy };

export function useStickers(t: Title) {
  const { s, act, refresh, me } = useApp();
  const saved = s.stickers[pictureOf(t) ?? ""] ?? NONE;
  // What was changed here and isn't saved yet. Null is for one that was removed.
  const [changed, setChanged] = useState<ReadonlyMap<string, StuckBy | null>>(new Map()), [steps, setSteps] = useState<readonly Step[]>([]);
  const latest = useRef(changed), waiting = useRef(new Map<string, number>());
  const note = (id: string, to?: StuckBy | null) => {
    const next = new Map(latest.current);
    if (to === undefined) next.delete(id);
    else next.set(id, to);
    setChanged((latest.current = next));
  };
  const send = (id: string, what: "add" | "change" | "take" | "back") => {
    clearTimeout(waiting.current.get(id));
    waiting.current.delete(id);
    const to = latest.current.get(id);
    if (to === undefined) return;
    void act("/stickers", { title: t.id, [what]: what === "take" || what === "back" ? id : to }).then(() => {
      // It may have been changed again since.
      if (latest.current.get(id) === to) note(id);
    });
  };
  const list = [
    ...saved.flatMap((x) => { const to = changed.get(x.id); return to === undefined ? [x] : to ? [to] : []; }),
    ...[...changed.values()].filter((x) => x !== null).filter((x) => !saved.some((o) => o.id === x.id)),
  ];
  const step = (x: Step) => setSteps((all) => [...all, x].slice(-STEPS));
  const flush = useRef(() => {});
  flush.current = () => [...waiting.current.keys()].forEach((id) => send(id, "change"));
  useEffect(() => () => flush.current(), []);
  // Somebody else may be at it too. The first thing it's sent is only that it's connected.
  useStream("/popcorn/live", useCallback((data) => { if ((data as Volley | null)?.dressed) void refresh(); }, [refresh]));

  const change = (to: StuckBy, when: "now" | "soon" | "later") => {
    note(to.id, settled(to));
    clearTimeout(waiting.current.get(to.id));
    if (when === "now") send(to.id, "change");
    if (when === "soon") waiting.current.set(to.id, window.setTimeout(() => send(to.id, "change"), SOON));
  };
  const take = (x: StuckBy) => {
    // So it's put back the way it was last.
    if (waiting.current.has(x.id)) send(x.id, "change");
    note(x.id, null);
    send(x.id, "take");
  };
  return {
    list, change,
    full: list.length >= MOST,
    /** Before the first change of a drag, so Undo goes back to how it was before all of it. */
    keep: (was: StuckBy) => step({ was }),
    add: (kind: Sticker, x: number, y: number) => {
      const it = settled({ id: makeId(), sticker: kind.id, color: firstColor(kind.id), x, y, wide: kind.wide, turn: 0, flip: false, by: me.id });
      note(it.id, it);
      send(it.id, "add");
      step({ take: it.id });
      return it.id;
    },
    remove: (x: StuckBy) => (take(x), step({ back: x })),
    /** Null when there's nothing to undo. */
    undo: ((): (() => void) | null => {
      const there = (id: string) => list.find((x) => x.id === id);
      // Somebody else may have removed one since, and then there's nothing to undo about it.
      const at = steps.findLastIndex((x) => ("back" in x ? !there(x.back.id) : !!there("take" in x ? x.take : x.was.id)));
      if (at < 0) return null;
      return () => {
        const x = steps[at];
        setSteps(steps.slice(0, at));
        if ("take" in x) take(there(x.take)!);
        else if ("was" in x) change(x.was, "now");
        else {
          note(x.back.id, x.back);
          send(x.back.id, "back");
        }
      };
    })(),
  };
}
export type Stickers = ReturnType<typeof useStickers>;

export const sized = (wide: number) => Math.min(BIGGEST, Math.max(SMALLEST, wide));
const degrees = (y: number, x: number) => (Math.atan2(y, x) * 180) / Math.PI;
/** Nothing is dragged this few pixels by a tap. */
const STILL = 4;

interface Fingers { list: readonly StuckBy[]; picked: string | null; pick: (id: string | null) => void; of: Stickers; shape: number }
/**
 * What fingers do on the picture. One on a sticker moves it, one anywhere else slides the picture, and two turn and resize whatever is picked. `photo` is the
 * picture and `clip` is as much of it as shows.
 */
export function useFingers(photo: RefObject<HTMLElement>, clip: RefObject<HTMLElement>, now: Fingers) {
  const latest = useRef(now);
  latest.current = now;
  /** Where something on the screen is on the picture, in parts of its width and of its height. */
  const at = useCallback((e: { clientX: number; clientY: number }) => {
    const r = photo.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, across: r.width };
  }, [photo]);
  useEffect(() => {
    const el = photo.current!, box = clip.current!;
    const down = new Map<number, { x: number; y: number }>();
    let drag: { id?: string; dx: number; dy: number; from: [number, number]; slid: [number, number]; moved: boolean; pinch?: { far: number; way: number; was: StuckBy } } | null = null;
    const find = (id: string | null | undefined) => latest.current.list.find((s) => s.id === id);
    const hit = (e: { clientX: number; clientY: number }) => {
      const p = at(e), { list, picked, shape } = latest.current;
      return hitBy(list, { x: p.x, y: p.y / shape }, { least: 22 / p.across, shape, tall: tallOf, held: picked });
    };
    const spread = () => {
      const [a, b] = [...down.values()];
      return { far: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), way: degrees(b.y - a.y, b.x - a.x) };
    };
    // Or an iPhone may pick up or zoom what's under a finger that's held on a sticker, or under two.
    const touch = (e: TouchEvent) => {
      if ((e.touches.length > 1 && latest.current.picked) || hit(e.changedTouches[0])) e.preventDefault();
    };
    const press = (e: PointerEvent) => {
      if (e.button) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      const held = find(latest.current.picked);
      if (down.size === 2 && held) {
        if (!drag?.moved || !drag.id) latest.current.of.keep(held);
        drag = { dx: 0, dy: 0, from: [0, 0], slid: [0, 0], moved: true, id: held.id, pinch: { ...spread(), was: held } };
        return;
      }
      if (down.size > 1) return;
      const it = hit(e), p = at(e);
      drag = { id: it?.id, dx: it ? it.x - p.x : 0, dy: it ? it.y - p.y : 0, from: [e.clientX, e.clientY], slid: [box.scrollLeft, box.scrollTop], moved: false };
      if (it) latest.current.pick(it.id);
    };
    const move = (e: PointerEvent) => {
      if (!down.has(e.pointerId) || !drag) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const { of } = latest.current, it = find(drag.id);
      if (drag.pinch) {
        if (down.size < 2 || !it) return;
        const { far, way } = spread(), { was } = drag.pinch;
        return of.change({ ...it, wide: sized((was.wide * far) / drag.pinch.far), turn: was.turn + way - drag.pinch.way }, "later");
      }
      const x = e.clientX - drag.from[0], y = e.clientY - drag.from[1];
      if (!drag.moved && Math.hypot(x, y) < STILL) return;
      if (!drag.id) {
        drag.moved = true;
        return box.scrollTo(drag.slid[0] - x, drag.slid[1] - y);
      }
      if (!it) return;
      if (!drag.moved) of.keep(it);
      drag.moved = true;
      const p = at(e);
      of.change({ ...it, x: p.x + drag.dx, y: p.y + drag.dy }, "later");
    };
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId) || !drag) return;
      const it = find(drag.id);
      if (it && drag.moved) latest.current.of.change(it, "now");
      // A tap on the picture itself lets go of the one that's picked.
      if (!drag.id && !drag.moved && e.type === "pointerup") latest.current.pick(null);
      // The one still down after two has nothing hold of until it's lifted too.
      drag = null;
    };
    el.addEventListener("touchstart", touch, { passive: false });
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("touchstart", touch);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [photo, clip, at]);
  /** The corner of what's picked does both: further out is bigger, and around turns it. */
  const grip = useCallback((e: { clientX: number; clientY: number; pointerId: number; currentTarget: HTMLElement; stopPropagation: () => void }) => {
    const was = latest.current.list.find((s) => s.id === latest.current.picked), el = e.currentTarget, { pointerId } = e;
    e.stopPropagation();
    if (!was) return;
    const from = (m: { clientX: number; clientY: number }) => {
      const p = at(m), x = p.x - was.x, y = (p.y - was.y) / latest.current.shape;
      return { far: Math.max(10 / p.across, Math.hypot(x, y)), way: degrees(y, x) };
    };
    const start = from(e);
    let to: StuckBy | null = null;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      if (!to) latest.current.of.keep(was);
      const { far, way } = from(m), turn = ((((was.turn + way - start.way + 180) % 360) + 360) % 360) - 180;
      // Nearly straight is straight.
      latest.current.of.change((to = { ...was, wide: sized((was.wide * far) / start.far), turn: Math.abs(turn) < 4 ? 0 : turn }), "later");
    };
    const up = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (to) latest.current.of.change(to, "now");
    };
    el.setPointerCapture(pointerId);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }, [at]);
  return { at, grip };
}

/** How far over a finger something is held while it's dragged onto the picture, so it can be seen. */
const LIFT = 46;
/**
 * Lifting one out of the strip. Sideways, a finger slides the strip. `ghost` is what's in the air, and `drop` is told where it was let go, which may be off the
 * picture.
 */
export function useLifting(across: () => number, drop: (kind: Sticker, at: { clientX: number; clientY: number }) => void) {
  const [lifted, setLifted] = useState<{ kind: Sticker; w: number; h: number } | null>(null);
  const strip = useRef<HTMLDivElement>(null), ghost = useRef<HTMLDivElement>(null), where = useRef({ x: 0, y: 0 }), up = useRef(false), slid = useRef(false);
  const place = () => { if (ghost.current) ghost.current.style.transform = `translate(${where.current.x}px, ${where.current.y}px) translate(-50%, -50%)`; };
  useLayoutEffect(place, [lifted]);
  useEffect(() => {
    // The strip would slide along with it.
    const el = strip.current, still = (e: TouchEvent) => { if (up.current) e.preventDefault(); };
    el?.addEventListener("touchmove", still, { passive: false });
    return () => el?.removeEventListener("touchmove", still);
  });
  const press = (kind: Sticker, e: { button: number; pointerId: number; pointerType: string; clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (e.button) return;
    const el = e.currentTarget, { pointerId, clientX, clientY } = e, mouse = e.pointerType === "mouse", lift = mouse ? 0 : LIFT;
    slid.current = false;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      const dx = m.clientX - clientX, dy = m.clientY - clientY;
      where.current = { x: m.clientX, y: m.clientY - lift };
      if (up.current) return place();
      if (Math.hypot(dx, dy) < 6 || (!mouse && Math.abs(dx) > Math.abs(dy))) return;
      up.current = slid.current = true;
      el.setPointerCapture(pointerId);
      const w = kind.wide * across();
      setLifted({ kind, w, h: w * tallOf({ sticker: kind.id, color: firstColor(kind.id) }) });
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      const lifting = up.current;
      up.current = false;
      setLifted(null);
      if (lifting && m.type === "pointerup") drop(kind, { clientX: m.clientX, clientY: m.clientY - lift });
    };
    // On the window, because a quick mouse is off the button before it's lifted.
    addEventListener("pointermove", move);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };
  /** Whether a click is only the end of a drag. */
  const dragged = () => { const was = slid.current; slid.current = false; return was; };
  return { strip, ghost, lifted, press, dragged };
}
