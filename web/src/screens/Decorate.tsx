import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app.tsx";
import { Arriving } from "../arriving.tsx";
import { titleIn } from "../asking.tsx";
import { AllStickers, backToPicture } from "../decorated.tsx";
import { sized, useFingers, useLifting, useStickers } from "../decorating.ts";
import { Edge } from "../popcorn.tsx";
import { A, go } from "../route.tsx";
import { DYES, drawingOf, firstColor, tallOf } from "../stickers.ts";
import { ICONS, Icon, Page } from "../ui.tsx";
import { FULL, KINDS, type KindId, STICKERS, type StuckBy, pictureOf, stickerFor } from "../../../shared/stickers.ts";
import type { Title } from "../../../shared/types.ts";

/**
 * `/decorate/:id`: putting stickers on a show's picture. It has a screen of its own, where the picture is twice as big and slides around, so a face isn't too small
 * to hit (the owner's choice from a mock, 29 December 2026, over the stickers opening under the picture on its card).
 */
export function Decorate({ id, back }: { id: string; back: string }) {
  const { s } = useApp(), t = titleIn(s, id), gone = !pictureOf(t);
  useEffect(() => {
    if (gone) go(back, true);
  }, [gone, back]);
  return t && !gone ? <Decorating t={t} back={back} /> : null;
}

const SHAPE = 16 / 9;
/** How far each arrow key moves one, as a part of the picture's width. */
const NUDGE = 0.005;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const GROWS = 1.15;

function Decorating({ t, back }: { t: Title; back: string }) {
  const { name } = useApp(), of = useStickers(t), { list } = of;
  const [shape, setShape] = useState(SHAPE), [broken, setBroken] = useState(false);
  const [picked, pick] = useState<string | null>(null), [kind, setKind] = useState<KindId>("mustaches"), [fresh, setFresh] = useState<string | null>(null), [full, setFull] = useState(false);
  const pic = useRef<HTMLDivElement>(null), clip = useRef<HTMLDivElement>(null), photo = useRef<HTMLDivElement>(null), hold = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null);
  // Somebody else may have just removed it.
  const chosen = list.find((x) => x.id === picked), about = chosen && stickerFor(chosen.sticker)!;
  const { at, grip } = useFingers(photo, clip, { list, picked: chosen?.id ?? null, pick, of, shape });
  useEffect(() => { if (!of.full) setFull(false); }, [of.full]);

  const add = (sticker: (typeof STICKERS)[number], x: number, y: number) => {
    if (of.full) return setFull(true);
    const id = of.add(sticker, x, y);
    setFresh(id);
    pick(id);
  };
  const lifting = useLifting(() => photo.current!.getBoundingClientRect().width, (sticker, where) => {
    const c = clip.current!.getBoundingClientRect(), { x, y } = at(where);
    // Let go anywhere else, it goes back.
    if (where.clientX > c.left && where.clientX < c.right && where.clientY > c.top && where.clientY < c.bottom) add(sticker, x, y);
  });
  /** A tap puts it in the middle of what shows, each a bit further along so they aren't all in one pile. */
  const tapped = (sticker: (typeof STICKERS)[number]) => {
    if (lifting.dragged()) return;
    const c = clip.current!.getBoundingClientRect(), { x, y } = at({ clientX: c.left + c.width / 2, clientY: c.top + c.height * 0.45 }), along = (list.length % 5) * 0.02 - 0.04;
    add(sticker, x + along, y + along);
  };
  const edit = (to: Partial<StuckBy>, when: "now" | "soon" = "now") => {
    if (!chosen) return;
    of.keep(chosen);
    of.change({ ...chosen, ...to }, when);
  };
  const remove = () => { if (chosen) of.remove(chosen), pick(null); };
  const grow = (by: number) => chosen && edit({ wide: sized(chosen.wide * by) }, "soon");

  // It opens on the top middle, where faces mostly are.
  useLayoutEffect(() => {
    const c = clip.current!;
    c.scrollTo((c.scrollWidth - c.clientWidth) / 2, (c.scrollHeight - c.clientHeight) * 0.25);
  }, [shape]);
  /** What's around the one that's picked. Never so tight around a small one that a finger on it gets a corner instead. */
  const around = () => {
    const el = hold.current;
    if (!el || !chosen) return;
    const p = photo.current!.getBoundingClientRect(), r = pic.current!.getBoundingClientRect(), c = clip.current!.getBoundingClientRect();
    const x = p.left + chosen.x * p.width, y = p.top + chosen.y * p.height, w = Math.max(96, chosen.wide * p.width + 18), h = Math.max(84, chosen.wide * tallOf(chosen) * p.width + 18);
    // Slid out of sight, it has nothing around it.
    el.hidden = x < c.left || x > c.right || y < c.top || y > c.bottom;
    Object.assign(el.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${x - r.left - w / 2}px, ${y - r.top - h / 2}px) rotate(${chosen.turn}deg)` });
  };
  const latest = useRef(around);
  latest.current = around;
  useLayoutEffect(around);
  useEffect(() => {
    const c = clip.current!, look = () => latest.current(), size = new ResizeObserver(look);
    c.addEventListener("scroll", look);
    size.observe(c);
    size.observe(photo.current!);
    return () => {
      c.removeEventListener("scroll", look);
      size.disconnect();
    };
  }, []);

  // What had the keyboard is gone when what's under the picture changes.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (!document.activeElement || document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  }, [chosen?.id]);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (!chosen || e.metaKey || e.ctrlKey || e.altKey) return;
    const by = KEYS[e.key];
    if (by) edit({ x: chosen.x + by[0] * NUDGE, y: chosen.y + by[1] * NUDGE * shape }, "soon");
    else if (e.key === "+" || e.key === "=") grow(GROWS);
    else if (e.key === "-") grow(1 / GROWS);
    else if (e.key === "Delete" || e.key === "Backspace") remove();
    else if (e.key === "Escape") pick(null);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => keys.current(e);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const everyone = <p>Everyone in the group sees what you change.</p>;
  const says = (x: StuckBy) => `${name(x.by)} added this`;
  return (
    <Page of={t} lay="deco">
      <header className="deco-top">
        <h1>Stickers</h1>
        <button type="button" className="btn round" aria-label="Undo" disabled={!of.undo} onClick={() => of.undo?.()}><Icon d={ICONS.undo} size={20} /></button>
        <A href={back} className="btn main small" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); backToPicture(back); }}>Done</A>
      </header>
      <div className="deco-pic" ref={pic} style={{ "--shape": shape } as CSSProperties}>
        <div className="deco-clip" ref={clip}>
          <div className="deco-photo" ref={photo}>
            {broken ? <p>Couldn't load the picture. Go back, then try again.</p> : <Arriving src={pictureOf(t)!} alt={`The picture for ${t.name}`} draggable={false} onError={() => setBroken(true)} onShape={setShape} />}
            {!broken && <AllStickers list={list} shape={shape} fresh={fresh} />}
            {/* Fingers get them through the picture (`hitBy`). These are for a keyboard, and for hearing what's there. */}
            {!broken && list.map((x) => <button key={x.id} type="button" className="deco-at" style={{ left: `${x.x * 100}%`, top: `${x.y * 100}%` }} aria-label={`${stickerFor(x.sticker)?.name}. ${says(x)}`} aria-pressed={x.id === chosen?.id} onClick={() => pick(x.id)} />)}
          </div>
        </div>
        <Edge />
        {/* The buttons under the picture do all of this too. */}
        {chosen && (
          <div className="deco-hold" ref={hold} aria-hidden="true">
            <button type="button" tabIndex={-1} className="deco-x" onClick={remove}><span><Icon d={ICONS.no} size={15} /></span></button>
            <button type="button" tabIndex={-1} className="deco-grip" onPointerDown={grip}><span><Icon d={ICONS.corner} size={16} /></span></button>
          </div>
        )}
      </div>
      <main className="deco-panel" ref={panel} tabIndex={-1}>
        {broken ? null : chosen && about ? (
          <>
            <div className="deco-about">
              <div>
                <h2>{about.name}</h2>
                <p>{says(chosen)}</p>
              </div>
              <button type="button" className="btn small" onClick={() => pick(null)}>Add another</button>
            </div>
            <div className="deco-tools">
              <Tool d={ICONS.minus} run={() => grow(1 / GROWS)}>Smaller</Tool>
              <Tool d={ICONS.plus} run={() => grow(GROWS)}>Bigger</Tool>
              <Tool d={ICONS.tilt} run={() => edit({ turn: chosen.turn + 15 }, "soon")}>Tilt</Tool>
              <Tool d={ICONS.flip} run={() => edit({ flip: !chosen.flip })}>Flip</Tool>
              <Tool d={ICONS.trash} run={remove}>Remove</Tool>
            </div>
            {about.colors.length ? (
              <div className="deco-dyes" role="group" aria-label="Color">
                {about.colors.map((c) => <button key={c.id} type="button" aria-label={c.name} aria-pressed={c.id === chosen.color} onClick={() => edit({ color: c.id })}><i style={{ background: DYES[c.id] }} /></button>)}
              </div>
            ) : everyone}
          </>
        ) : (
          <>
            <p role={full ? "alert" : undefined}>{full ? FULL : <>Drag one on.<span className="deco-slides"> Slide the picture to see the rest.</span></>}</p>
            <div className="deco-kinds" role="group" aria-label="Kind of sticker">
              {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={k.id === kind} onClick={(e) => (setKind(k.id), e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }))}>{k.name}</button>)}
            </div>
            <div className="deco-strip" ref={lifting.strip} key={kind}>
              {STICKERS.filter((x) => x.kind === kind).map((x) => <button key={x.id} type="button" aria-label={`Add ${x.name}`} onPointerDown={(e) => lifting.press(x, e)} onClick={() => tapped(x)}><Drawn id={x.id} /></button>)}
            </div>
            {everyone}
          </>
        )}
      </main>
      {lifting.lifted && <div className="deco-ghost" ref={lifting.ghost} style={{ width: lifting.lifted.w, height: lifting.lifted.h }}><Drawn id={lifting.lifted.kind.id} /></div>}
    </Page>
  );
}

const Tool = ({ d, run, children }: { d: string; run: () => void; children: ReactNode }) => <button type="button" onClick={run}><Icon d={d} size={21} />{children}</button>;
/** One by itself, as big as fits. */
function Drawn({ id }: { id: string }) {
  const d = drawingOf(id, firstColor(id));
  return d && <svg viewBox={d.box.join(" ")} aria-hidden="true" dangerouslySetInnerHTML={{ __html: d.svg }} />;
}
