import { type HTMLAttributes, type MouseEvent, type PointerEvent as Press, type ReactNode, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { HANDS } from "./parts.ts";
import { HOLD, SLIP } from "./reactions.tsx";
import { type Outfit, nameOf, offeredBySet } from "../../shared/outfit.ts";
import { type Trick, trickOf } from "../../shared/tricks.ts";
import type { Person } from "../../shared/types.ts";

// Changing what's in your hand on Now, without going to Settings: hold your own box, slide to something else and let go. Letting go first and then
// tapping one does the same, and so does a tap when there's nothing in your hand (the owner's choice, 27 December 2026, over a button under the
// boxes and a row along the bottom that stays open). Your box tries on whatever the finger is over, so both of yours do. A pick is saved right
// away, and there's nothing to press after it. A plain tap still uses what you're holding.

type Thing = Outfit["hand"];

/** What a tap on your box does with each, beside its name. In toss.tsx is the same for a screen reader, about the box itself. */
const TAP: Record<Trick, string> = {
  flare: "Fires a flare",
  remote: "Pauses everything",
  clap: "Puts everything back",
  torch: "Pops popcorn",
  wave: "Starts a wave",
  sword: "Cuts popcorn in half",
  umbrella: "Keeps popcorn off",
  toucan: "Eats some popcorn",
  balloon: "Bursts at the third tap",
  raise: "Goes up in the air",
  cash: "Rains on everyone",
  crab: "Wears popcorn",
  soda: "Fizzes over",
  handful: "Goes up in the air",
  pizza: "Gone in three bites",
  fling: "Gone in three bites",
  jump: "Makes everyone jump",
};
const tapText = (hand: Thing) => (hand === "none" ? "" : TAP[trickOf(hand)]);

interface Hand {
  /** What's in it, saved or about to be. */
  has: Thing;
  /** What the box has on instead while a finger is over it. */
  tried: Thing | null;
  tryOn: (hand: Thing | null) => void;
  pick: (hand: Thing) => void;
  /** Whether this device has been told that a box can be held. */
  told: boolean;
  tell: () => void;
}
const Yours = createContext<Hand | null>(null);

/** Nothing on the screen shows that a box can be held, so it's said once on each device, until they've done it or tapped OK. */
const TOLD = "told-hold";
const wasTold = () => {
  try {
    return localStorage.getItem(TOLD) !== null;
  } catch {
    // It couldn't be kept, so it would say so every time.
    return true;
  }
};

/** Goes around a screen with your own box on it. */
export function Holding({ children }: { children: ReactNode }) {
  const { me, act } = useApp();
  const [tried, tryOn] = useState<Thing | null>(null);
  // Only until it's saved. If that doesn't work, `act` says why and the old one is back.
  const [picked, setPicked] = useState<Thing | null>(null);
  const [told, setTold] = useState(wasTold);
  const has = picked ?? me.outfit.hand;
  const now = useRef({ outfit: me.outfit, has }), picks = useRef(0);
  now.current = { outfit: me.outfit, has };
  const pick = useCallback((hand: Thing) => {
    tryOn(null);
    if (hand === now.current.has) return;
    const n = ++picks.current;
    setPicked(hand);
    void act("/me", { outfit: { ...now.current.outfit, hand } }).then(() => n === picks.current && setPicked(null));
  }, [act]);
  const tell = useCallback(() => {
    setTold(true);
    try {
      localStorage.setItem(TOLD, "1");
    } catch {}
  }, []);
  const hand = useMemo(() => ({ has, tried, tryOn, pick, told, tell }), [has, tried, pick, told, tell]);
  return <Yours.Provider value={hand}>{children}</Yours.Provider>;
}

/** Somebody as they are, or you with what you're trying on. */
export function useTried(p: Person): Person {
  const { s } = useApp(), { has, tried } = useContext(Yours)!;
  const hand = p.id === s.me.id ? (tried ?? has) : p.outfit.hand;
  return useMemo(() => (hand === p.outfit.hand ? p : { ...p, outfit: { ...p.outfit, hand } }), [p, hand]);
}

/** What the finger is over, however the press began. */
const thingAt = ({ clientX: x, clientY: y }: PointerEvent) => (document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-thing]")?.dataset.thing as Thing | undefined) ?? null;

/**
 * Holding one of your own boxes on Now. `hold` goes on its element and `swap` in it. `menu` goes beside it, because a press on something React has inside
 * the box is a press on the box as well, wherever on the page it is. None of it is for anyone else's (`mine`). `stop` is for the one box that a
 * keyboard stops at. `box` is its element, `floor` is where the tabs begin, and `drop` lets go of the popcorn that a finger is on.
 */
export function useHolding({ mine, stop, box, floor, drop }: { mine: boolean; stop: boolean; box: () => HTMLElement | undefined; floor: () => number; drop: (pointer: number) => void }) {
  const { has, tryOn, pick, told, tell } = useContext(Yours)!;
  const [open, setOpen] = useState(false);
  const [el, setEl] = useState<HTMLElement>();
  useLayoutEffect(() => setEl(mine ? box() : undefined), [mine]);
  /** The press that's going on, and how to forget it. */
  const press = useRef<AbortController | null>(null);
  /** It opened the menu and is still down, so sliding it doesn't scroll the page, and lifting it isn't a tap. */
  const held = useRef(false), skip = useRef(false), finger = useRef(false);
  const show = () => (tell(), setOpen(true));

  useEffect(() => {
    if (!el) return;
    // It has to be there before the finger is, or an iPhone scrolls anyway.
    const stay = (e: TouchEvent) => held.current && e.cancelable && e.preventDefault();
    el.addEventListener("touchmove", stay, { passive: false });
    return () => {
      el.removeEventListener("touchmove", stay);
      press.current?.abort();
    };
  }, [el]);

  const hold = {
    onPointerDown: (e: Press) => {
      skip.current = false;
      finger.current = e.pointerType !== "mouse";
      if (e.button || !e.isPrimary) return;
      press.current?.abort();
      const { pointerId, clientX: x, clientY: y } = e, all = (press.current = new AbortController());
      const timer = setTimeout(() => {
        held.current = skip.current = true;
        drop(pointerId);
        show();
      }, HOLD);
      all.signal.addEventListener("abort", () => (clearTimeout(timer), (held.current = false)));
      const on = (name: "pointermove" | "pointerup" | "pointercancel", what: (e: PointerEvent) => void) => addEventListener(name, (e) => e.pointerId === pointerId && what(e), { signal: all.signal });
      on("pointermove", (e) => {
        if (held.current) tryOn(thingAt(e));
        else if (Math.hypot(e.clientX - x, e.clientY - y) > SLIP) all.abort();
      });
      on("pointerup", (e) => {
        const thing = held.current ? thingAt(e) : null;
        all.abort();
        // Let go anywhere else, it stays open to tap one.
        if (thing) (pick(thing), setOpen(false));
      });
      on("pointercancel", () => (all.abort(), tryOn(null)));
    },
    onClickCapture: (e: MouseEvent) => {
      if (!skip.current) return;
      skip.current = false;
      e.stopPropagation();
    },
    // The other button of a mouse opens it too.
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (!finger.current) show();
    },
  };
  // In the page rather than over it, so it has the page's colors.
  const sheet = el?.closest(".sheet");
  return {
    hold: mine ? hold : {},
    open: show,
    // Nobody can hold a box with a keyboard or a screen reader. With nothing in their hand, the box itself opens the menu.
    swap: stop && has !== "none" && <button type="button" className="swap" aria-label="Change what's in your hand" aria-haspopup="dialog" onClick={show} />,
    menu: el && sheet && createPortal(open ? <Menu box={el} floor={floor} close={() => setOpen(false)} /> : !told && stop && <Tip box={el} floor={floor} close={tell} />, sheet),
  };
}

/** How far over a box a bubble starts, by how wide the box is, so most hats still show. */
const OVER = 0.3;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** A bubble over a box that points at it, or under it when there's more room there. It goes with the page when that scrolls. */
function Bubble({ box, floor, children, ...rest }: { box: HTMLElement; floor: () => number } & HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const fit = () => {
      el.style.maxHeight = "";
      const at = box.getBoundingClientRect(), wide = document.documentElement.clientWidth, { offsetWidth: w, offsetHeight: h } = el;
      // How near it comes to the edges, which on a phone leaves the notch clear.
      const { scrollMarginTop, scrollMarginLeft } = getComputedStyle(el), side = parseFloat(scrollMarginLeft);
      const mid = at.left + at.width / 2, left = clamp(mid - w / 2, side, wide - side - w), top = at.top - at.width * OVER;
      const above = top - parseFloat(scrollMarginTop), below = floor() - at.bottom - side * 2, under = h > above && below > above;
      el.toggleAttribute("data-under", under);
      el.style.maxHeight = `${under ? below : above}px`;
      el.style.left = `${left + scrollX}px`;
      el.style.top = `${(under ? at.bottom + side : top) + scrollY}px`;
      el.style.setProperty("--tip", `${clamp(mid - left, 30, w - 30)}px`);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(document.body);
    watch.observe(box);
    addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      removeEventListener("resize", fit);
    };
  }, [box, floor]);
  return <div ref={root} className="holding" {...rest}>{children}</div>;
}

const Tip = ({ close, ...at }: { box: HTMLElement; floor: () => number; close: () => void }) => (
  <Bubble {...at} role="note" className="holding tip">
    <span>Hold your box to change what's in your hand.</span>
    <button type="button" className="btn small" onClick={close}>OK</button>
  </Bubble>
);

function Menu({ box, floor, close }: { box: HTMLElement; floor: () => number; close: () => void }) {
  const { me } = useApp(), { has, tried, tryOn, pick } = useContext(Yours)!;
  // Something that's been put away can still be gone back to until this closes.
  const [things] = useState(() => offeredBySet("hand", [has]).flatMap((set) => set.things));
  const all = useRef<HTMLDivElement>(null), shut = useRef(close);
  shut.current = close;
  const before = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    const list = all.current!, on = list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? list.querySelector("button")!;
    on.focus({ preventScroll: true });
    list.scrollTop = on.offsetTop - (list.clientHeight - on.offsetHeight) / 2;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("keydown", esc);
      tryOn(null);
      // What had it inside is gone by now.
      if (document.activeElement === document.body) before.current?.focus({ preventScroll: true });
    };
  }, [tryOn]);
  // The press that opened it began on the box, so what comes of that isn't a tap beside the menu.
  const beside = useRef(false);
  const on = tried ?? has;
  return (
    <>
      <div className="beside" onPointerDown={() => (beside.current = true)} onClick={() => beside.current && close()} onContextMenu={(e) => e.preventDefault()} />
      <Bubble box={box} floor={floor} role="dialog" aria-label="In your hand" onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()} onContextMenu={(e) => e.preventDefault()}>
        <p aria-hidden="true"><b>{nameOf("hand", on)}</b><span>{tapText(on)}</span></p>
        <div ref={all} className="things" onPointerLeave={(e) => e.pointerType === "mouse" && tryOn(null)} onPointerCancel={() => tryOn(null)}>
          {things.map(({ id, name }) => (
            <button
              key={id} type="button" data-thing={id} aria-label={[name, tapText(id as Thing)].filter(Boolean).join(". ")} aria-pressed={id === on}
              onPointerEnter={() => tryOn(id as Thing)} onFocus={() => tryOn(id as Thing)} onClick={() => (pick(id as Thing), close())}
            >
              <Alone hand={id as Thing} flavor={me.outfit.flavor} />
            </button>
          ))}
        </div>
      </Bubble>
    </>
  );
}

/** Something to hold, without a box, as big as fits. */
function Alone({ hand, flavor }: { hand: Thing; flavor: Outfit["flavor"] }) {
  const root = useRef<SVGSVGElement>(null), svg = HANDS[hand].draw(flavor, "in");
  useLayoutEffect(() => {
    if (!svg) return;
    // What only shows while it's being used would leave room for itself.
    for (const it of root.current!.querySelectorAll('[opacity="0"]')) it.remove();
    // It doesn't count the line around it, which is half inside.
    const { x, y, width, height } = root.current!.querySelector("g")!.getBBox();
    root.current!.setAttribute("viewBox", `${x - 2} ${y - 2} ${width + 4} ${height + 4}`);
  }, [svg]);
  if (!svg) return <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M11 0A11 11 0 1 1 -11 0A11 11 0 1 1 11 0ZM-7.8 7.8L7.8 -7.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>;
  return <svg ref={root} aria-hidden="true"><Art svg={svg} /></svg>;
}
