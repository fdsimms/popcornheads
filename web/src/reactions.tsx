import { fadeOut } from "./comings.ts";
import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { type Do, Doing, type useSwipe } from "./answers.tsx";
import { Art } from "./art.tsx";
import { CREAM, GOLD, RED, TINTS, bit, creamOn, heartD, oval, solid, strap, tile, turn } from "./draw.ts";
import { keepTyping, typing } from "./keyboard.ts";
import { FLECKS } from "./landing.ts";
import { Box, NOBODY } from "./popcorn.tsx";
import { onlyEmoji } from "../../shared/acting.ts";
import { boxColor } from "../../shared/boxes.ts";
import { picName } from "../../shared/pics.ts";
import { type Line, REACTIONS, type Reaction } from "../../shared/talk.ts";

// Reacting to what someone said, as in iMessage: hold it or tap it twice, then pick one of six. With a mouse there's a button beside it. What
// people have put on something sits on its corner, each in the color of whoever put it there. Under it is what else there is to do (answers.tsx).

const NAMES: Record<Reaction, string> = { heart: "Heart", up: "Thumbs up", down: "Thumbs down", haha: "Ha ha", wow: "Exclamation points", what: "Question mark" };
const COLORS: Record<Reaction, string> = { heart: RED, up: GOLD, down: GOLD, haha: TINTS.pink, wow: "#FF8A34", what: TINTS.blue };

const EDGE = 1.5;
const thumb = (c: string) =>
  solid("M8.4 11.2L11.3 4.2Q11.9 2.6 13.5 3.1Q15.6 3.9 15.1 6.4L14.5 9.3H18.6Q21.2 9.5 20.8 12L19.7 18.4Q19.2 20.8 16.8 20.8H8.4Z", c, EDGE) + solid(tile(3, 11, 4.4, 9.8, 1.6), c, EDGE);
const ha = (x: number, y: number) => `M${x} ${y}v7.4M${x} ${y + 3.7}h4M${x + 4} ${y}v7.4M${x + 8} ${y + 7.4}l2.9 -7.4l2.9 7.4M${x + 9} ${y + 5.2}h3.8`;
/** Each of them, in a square 24 across. */
const DRAWN: Record<Reaction, (c: string) => string> = {
  heart: (c) => solid(heartD(12, 12.4, 8.4), c, EDGE),
  up: thumb,
  down: (c) => turn("matrix(1 0 0 -1 0 24)", thumb(c)),
  haha: (c) => strap(ha(2.6, 3) + ha(6.9, 13.8), 2.3, c, 1.2),
  wow: (c) => turn("rotate(8 12 12)", [8, 15.6].map((x) => strap(`M${x} 4.4V13.6`, 3.8, c, 1.1) + solid(oval(x, 19.6, 2.1), c, EDGE)).join("")),
  what: (c) => strap("M7.6 8.2Q7.6 3.9 12 3.9Q16.6 3.9 16.6 8Q16.6 10.6 13.8 11.9Q12 12.8 12 14.4", 3.6, c, 1.1) + solid(oval(12, 19.6, 2.2), c, EDGE),
};

/** One reaction, in the color of the box of whoever put it there. */
const Chip = ({ of, what }: { of: number; what: Reaction }) => (
  <svg viewBox="0 0 36 36" className="chip" aria-hidden="true">
    <Art svg={solid(oval(18, 18, 15.8), boxColor(of), 2.2) + turn("translate(6 6)", DRAWN[what](creamOn(of)))} />
  </svg>
);
/** One on something that was said. When it has just been put there, the small ones that fly off as it lands are in it too (landing.ts). */
function Mark({ by, of, what, fresh }: { by: string; of: number; what: Reaction; fresh: boolean }) {
  const [landing] = useState(fresh);
  return (
    <span className="put-on" data-mark={by}>
      {landing && Array.from({ length: FLECKS }, (_, i) => <svg key={i} viewBox="0 0 24 24" className="fleck" aria-hidden="true"><Art svg={DRAWN[what](boxColor(of))} /></svg>)}
      <Chip of={of} what={what} />
    </span>
  );
}
/** More than this many cover the words, so the first ones are only counted. */
const MOST = 4;
/** What's on something, by person. */
export type On = ReadonlyMap<string, Reaction>;
/** `fresh` says which have just been put there, where that shows. */
export function Chips({ on, fresh }: { on: On; fresh?: (by: string, what: Reaction) => boolean }) {
  const { person } = useApp();
  const all = [...on], more = all.length > MOST ? all.length - MOST + 1 : 0;
  return (
    <>
      {more > 0 && <b>+{more}</b>}
      {all.slice(more).map(([id, what]) => <Mark key={`${id}:${what}`} by={id} of={(person(id) ?? NOBODY).box} what={what} fresh={!!fresh?.(id, what)} />)}
    </>
  );
}
/** The same in words: "Cam: Heart. You: Ha ha". */
export const reactionsText = (on: On, name: (id: string) => string) => [...on].map(([id, what]) => `${name(id)}: ${NAMES[what]}`).join(". ");

/** What the button for it is called, and what it opens. */
export const reactText = (l: Line) => `React or reply to ${l.pic ? `the ${picName(l.pic)}` : `"${l.words}"`}`;

/** How long a finger has to stay, how far it can slip meanwhile, and how soon a second tap makes it two. In milliseconds and pixels. */
export const HOLD = 400, SLIP = 10;
const TWICE = 350;
const lineAt = (t: EventTarget) => ((t as Element).closest("button:not(.quote), a:not(.link-card)") ? undefined : ((t as Element).closest<HTMLElement>("[data-line]") ?? undefined));
/** For a finger on whatever has a `data-line`. `held` is when it's still down as this opens. `swipe` is for one that goes to the right on it. */
export function useHold(open: (id: string, held: boolean) => void, swipe: ReturnType<typeof useSwipe>) {
  const down = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout>; li: HTMLElement; sideways?: true } | null>(null);
  const tapped = useRef<{ id?: string; at: number }>({ at: 0 });
  const finger = useRef(false);
  /** Letting go of a hold isn't a tap on what's under it. */
  const held = useRef(false);
  const lift = (lifted = false) => {
    clearTimeout(down.current?.timer);
    if (down.current?.sideways) swipe?.end(lifted);
    down.current = null;
  };
  useEffect(() => () => lift(), []);
  return {
    onPointerDown: (e: PointerEvent) => {
      lift();
      held.current = false;
      finger.current = e.pointerType !== "mouse";
      const li = finger.current && e.isPrimary ? lineAt(e.target) : undefined;
      if (!li) return;
      const timer = setTimeout(() => {
        lift();
        tapped.current = { at: 0 };
        held.current = true;
        open(li.dataset.line!, true);
      }, HOLD);
      down.current = { x: e.clientX, y: e.clientY, timer, li };
    },
    onPointerMove: (e: PointerEvent) => {
      const from = down.current;
      if (!from || !e.isPrimary) return;
      const x = e.clientX - from.x, y = e.clientY - from.y;
      if (from.sideways) return swipe!.move(from.li, x - SLIP);
      if (Math.hypot(x, y) <= SLIP) return;
      if (!swipe || x < Math.abs(y) * 1.5) return lift();
      clearTimeout(from.timer);
      from.sideways = true;
      swipe.move(from.li, x - SLIP);
    },
    onPointerUp: () => lift(true),
    onPointerCancel: () => lift(),
    onClickCapture: (e: MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onClick: (e: MouseEvent) => {
      const id = finger.current ? lineAt(e.target)?.dataset.line : undefined;
      const twice = !!id && id === tapped.current.id && e.timeStamp - tapped.current.at < TWICE;
      tapped.current = twice ? { at: 0 } : { id, at: e.timeStamp };
      if (twice) open(id, false);
    },
    onContextMenu: (e: MouseEvent) => finger.current && e.preventDefault(),
    onMouseDown: (e: MouseEvent) => finger.current && keepTyping(e),
  };
}

/** How much of the screen what was said takes at most, while one is picked. */
const PART = 0.42;
/** The six to pick from, over everything else, with the words they're for where they already are, and `does` under them. `children` is those words, and `pick` is told where on the screen it was. */
export function Picker({ line, on, held, yours, does, pick, close, children }: { line: Line; on: On; held: boolean; yours: boolean; does: Do[]; pick: (what: Reaction | null, from: DOMRect) => void; close: () => void; children: ReactNode }) {
  const { me, name, person } = useApp();
  const root = useRef<HTMLDivElement>(null);
  // The whole page dims behind it, so it only fades.
  const leave = () => fadeOut(root.current, close, false);
  const shut = useRef(leave);
  shut.current = leave;
  useLayoutEffect(() => {
    const el = root.current!, card = el.firstElementChild as HTMLElement, words = card.querySelector<HTMLElement>(".puff")!;
    const from = document.querySelector<HTMLElement>(`[data-line="${CSS.escape(line.id)}"]`);
    if (!from) return shut.current();
    words.querySelector("path")!.setAttribute("d", from.querySelector("path")!.getAttribute("d")!);
    const fit = () => {
      const all = el.getBoundingClientRect(), at = from.getBoundingClientRect();
      words.style.width = `${at.width}px`;
      // Only the start of something long, or there'd be no room for the rest.
      words.classList.toggle("cut", at.height > el.clientHeight * PART);
      card.style.setProperty("--in", `${yours ? all.right - at.right : at.left - all.left}px`);
      card.style.setProperty("--at", `${at.top - all.top - words.offsetTop}px`);
      card.style.setProperty("--high", `${card.offsetHeight}px`);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    watch.observe(from);
    return () => watch.disconnect();
  }, [line.id, yours]);
  const before = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    // The keyboard stays up for someone who's typing. Anyone else goes on from here, and back to where they were.
    if (!typing()) (root.current!.querySelector<HTMLElement>('[aria-pressed="true"]') ?? root.current!.querySelector("button"))!.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("keydown", esc);
      // What had it inside is gone by now.
      if (document.activeElement === document.body) before.current?.focus({ preventScroll: true });
    };
  }, []);
  // The finger that opened this by holding is still down, and lifting it isn't a tap on whatever is under it now.
  const ready = useRef(!held);
  useEffect(() => {
    if (ready.current) return;
    let timer: ReturnType<typeof setTimeout>;
    const up = () => (timer = setTimeout(() => (ready.current = true), 60));
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      clearTimeout(timer);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, []);
  const mine = on.get(me.id);
  return (
    <div
      ref={root} className="reacting" role="dialog" aria-label={reactText(line)} onMouseDown={keepTyping} onClickCapture={(e) => !ready.current && (e.preventDefault(), e.stopPropagation())} onClick={leave}
      onBlur={(e) => e.relatedTarget && !root.current!.contains(e.relatedTarget) && leave()}
    >
      <div className={yours ? "card yours" : "card"}>
        <div className="six" role="group" aria-label="Reactions">
          {REACTIONS.map((what) => (
            <button key={what} type="button" aria-label={NAMES[what]} aria-pressed={mine === what} onClick={(e) => pick(mine === what ? null : what, e.currentTarget.querySelector("svg")!.getBoundingClientRect())}>
              {mine === what ? <Chip of={me.box} what={what} /> : <svg viewBox="-6 -6 36 36" className="chip" aria-hidden="true"><Art svg={turn("translate(-1.8 -1.8) scale(1.15)", DRAWN[what](COLORS[what]))} /></svg>}
            </button>
          ))}
        </div>
        <div className={`puff${yours ? " yours" : ""}${onlyEmoji(line.words) ? " emoji" : ""}`}>
          <svg aria-hidden="true"><path /></svg>
          {children}
        </div>
        <Doing all={does} />
        {on.size > 0 && (
          <ul className="who">
            {[...on].map(([id, what]) => (
              <li key={id}>
                <Box of={person(id) ?? NOBODY} size="1.5rem" />
                <b>{name(id)}</b>
                <Chip of={(person(id) ?? NOBODY).box} what={what} />
                <span className="off">{NAMES[what]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
