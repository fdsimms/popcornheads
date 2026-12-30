import { type HTMLAttributes, type MouseEvent, type PointerEvent as Press, type ReactNode, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Alone } from "./art.tsx";
import { wonBy } from "./asking.tsx";
import { buzz } from "./buzz.ts";
import { HANDS } from "./parts.ts";
import { HOLD, SLIP } from "./reactions.tsx";
import { A } from "./route.tsx";
import { Box, raisedIn, wholeView } from "./popcorn.tsx";
import { Strip, board } from "./titles.tsx";
import { HELD } from "../../shared/buzz.ts";
import { type Outfit, nameOf, offeredBySet, sameOutfit, showName, wornIn } from "../../shared/outfit.ts";
import { type Trick, trickOf } from "../../shared/tricks.ts";
import type { Person } from "../../shared/types.ts";
import { NOTHING } from "./ui.tsx";

// Changing what's in your hand on Now, or putting on a saved outfit, without going to Settings: hold your own box, slide to something else and let go. Letting go first and then
// tapping one does the same, and so does a tap when there's nothing in your hand (the owner's choice, 27 December 2026, over a button under the
// boxes and a row along the bottom that stays open). Your box tries on whatever the finger is over, so both of yours do. A pick is saved right
// away, and there's nothing to press after it. A plain tap still uses what you're holding.
//
// Under them all is the way to the page where somebody dresses theirs, for what this doesn't change.
//
// The everyday things are first, and then each show's under its title, as where somebody dresses theirs (the owner's choice, 27 December 2026, over a badge on
// each thing, and over the show's name only beside what the finger is on). The tray's tools are sorted the same way (tools.tsx).

type Thing = Outfit["hand"];

/** What a tap on your box does with each, beside its name. In toss.tsx is the same for a screen reader, about the box itself. */
const TAP: Record<Trick, string> = {
  flare: "Fires a flare",
  fireworks: "Sets off fireworks",
  clink: "Gives out hearts",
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
  gull: "Shoots at a seagull",
  spray: "Sprays everyone",
  scent: "Sprays whoever's near",
  selfie: "Takes photos",
  croissant: "Gone in three bites",
  flip: "Flips the omelette",
  sing: "Everyone sways",
  macaron: "Gone in three bites",
  bop: "Bops whoever's near",
  spell: "Casts a spell",
  toast: "Makes a toast",
  unlock: "Unlocks something",
  tear: "Gets torn",
};
const tapText = (hand: Thing) => (hand === "none" ? "" : TAP[trickOf(hand)]);

/** One thing in the menu: something for your hand, or a saved outfit, which is put on whole. */
type Choice = `hand:${Thing}` | `outfit:${string}`;

interface Hand {
  /** What you have on, saved or about to be. */
  has: Outfit;
  /** What the box has on instead while a finger is over something. */
  tried: Outfit | null;
  /** Which thing in the menu that finger is over. */
  over: Choice | null;
  tryOn: (choice: Choice | null) => void;
  pick: (choice: Choice) => void;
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
  const { me, s, act } = useApp();
  const [over, tryOn] = useState<Choice | null>(null);
  // Only until it's saved. If that doesn't work, `act` says why and the old one is back.
  const [picked, setPicked] = useState<Outfit | null>(null);
  const [told, setTold] = useState(wasTold);
  const has = picked ?? me.outfit;
  /** What you'd have on with one thing from the menu. Null for a saved outfit that has been removed since. */
  const wear = (choice: Choice): Outfit | null => {
    const [kind, id] = choice.split(":");
    return kind === "hand" ? { ...has, hand: id as Thing } : (s.me.outfits.find((o) => o.id === id)?.outfit ?? null);
  };
  const now = useRef({ has, wear }), picks = useRef(0);
  now.current = { has, wear };
  const pick = useCallback((choice: Choice) => {
    tryOn(null);
    const next = now.current.wear(choice);
    if (!next || sameOutfit(next, now.current.has)) return;
    const n = ++picks.current;
    setPicked(next);
    void act("/me", { outfit: next }).then(() => n === picks.current && setPicked(null));
  }, [act]);
  const tell = useCallback(() => {
    setTold(true);
    try {
      localStorage.setItem(TOLD, "1");
    } catch {}
  }, []);
  const tried = over && wear(over);
  return <Yours.Provider value={{ has, tried, over, tryOn, pick, told, tell }}>{children}</Yours.Provider>;
}

/** Somebody as they are, or you with what you're trying on. */
export function useTried(p: Person & { /** They're on their way to the island (exile.tsx), and what they look like then isn't up to them. */ rides?: true }): Person {
  const { s } = useApp(), { has, tried } = useContext(Yours)!;
  const outfit = p.id === s.me.id && !p.rides ? (tried ?? has) : p.outfit;
  // What's tried on is made new each time, so it's compared by what's in it.
  const worn = useRef(outfit);
  if (!sameOutfit(worn.current, outfit)) worn.current = outfit;
  const on = worn.current;
  return useMemo(() => (sameOutfit(on, p.outfit) ? p : { ...p, outfit: on }), [p, on]);
}

/** What the finger is over, however the press began. */
const choiceAt = ({ clientX: x, clientY: y }: PointerEvent) => (document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-choice]")?.dataset.choice as Choice | undefined) ?? null;

/**
 * Holding one of your own boxes on Now. `hold` goes on its element and `swap` in it. `menu` goes beside it, because a press on something React has inside
 * the box is a press on the box as well, wherever on the page it is. None of it is for anyone else's (`mine`). `stop` is for the one box that a
 * keyboard stops at. `box` is its element, `floor` is where the tabs begin, and `drop` lets go of the popcorn that a finger is on.
 */
export function useHolding({ mine, stop, box, floor, drop }: { mine: boolean; stop: boolean; box: () => HTMLElement | undefined; floor: () => number; drop: (pointer: number) => void }) {
  const { has, tryOn, pick, told, tell } = useContext(Yours)!;
  const { s } = useApp(), outfits = s.me.outfits.length > 0;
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
        buzz(HELD);
        show();
      }, HOLD);
      all.signal.addEventListener("abort", () => (clearTimeout(timer), (held.current = false)));
      const on = (name: "pointermove" | "pointerup" | "pointercancel", what: (e: PointerEvent) => void) => addEventListener(name, (e) => e.pointerId === pointerId && what(e), { signal: all.signal });
      on("pointermove", (e) => {
        if (held.current) tryOn(choiceAt(e));
        else if (Math.hypot(e.clientX - x, e.clientY - y) > SLIP) all.abort();
      });
      on("pointerup", (e) => {
        const choice = held.current ? choiceAt(e) : null;
        all.abort();
        // Let go anywhere else, it stays open to tap one.
        if (choice) (pick(choice), setOpen(false));
      });
      on("pointercancel", () => (all.abort(), tryOn(null)));
    },
    onClickCapture: (e: MouseEvent) => {
      // A key's press isn't the end of a hold, which gets no click at all when it's let go somewhere else.
      if (!skip.current || !e.detail) return;
      skip.current = false;
      e.stopPropagation();
    },
    // The other button of a mouse opens it too.
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (!finger.current) show();
    },
  };
  // In the page rather than over it, so it has the page's colors. The tip waits until a new show is unveiled, because it would be over the button for that.
  const sheet = el?.closest(".sheet");
  return {
    hold: mine ? hold : {},
    open: show,
    // Nobody can hold a box with a keyboard or a screen reader. With nothing in their hand, the box itself opens the menu.
    swap: stop && has.hand !== "none" && <button type="button" className="swap" aria-label={outfits ? "Change your outfit or what's in your hand" : "Change what's in your hand"} aria-haspopup="dialog" onClick={show} />,
    menu: el && sheet && createPortal(open ? <Menu box={el} floor={floor} close={() => setOpen(false)} /> : !told && stop && !s.unveil?.covered && <Tip outfits={outfits} box={el} floor={floor} close={tell} />, sheet),
  };
}

/** How far over a box a bubble starts, by how wide the box is, so most hats still show. */
const OVER = 0.3;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** A bubble over a box that points at it, or under it when there's more room there. It goes with the page when that scrolls. */
function Bubble({ box, floor, children, ...rest }: { box: HTMLElement; floor: () => number } & HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current!, list = el.querySelector(".wardrobe");
    const fit = () => {
      // At its full height nothing scrolls, so it would be back at the top.
      const down = list?.scrollTop ?? 0;
      el.style.maxHeight = "";
      const at = box.getBoundingClientRect(), wide = document.documentElement.clientWidth, { offsetWidth: w, offsetHeight: h } = el;
      // How near it comes to the edges, which on a phone leaves the notch clear.
      const { scrollMarginTop, scrollMarginLeft } = getComputedStyle(el), side = parseFloat(scrollMarginLeft);
      const mid = at.left + at.width / 2, left = clamp(mid - w / 2, side, wide - side - w), top = at.top - at.width * OVER - raisedIn(box);
      const above = top - parseFloat(scrollMarginTop), below = floor() - at.bottom - side * 2, under = h > above && below > above;
      el.toggleAttribute("data-under", under);
      el.style.maxHeight = `${under ? below : above}px`;
      if (list) list.scrollTop = down;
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

const Tip = ({ outfits, close, ...at }: { outfits: boolean; box: HTMLElement; floor: () => number; close: () => void }) => (
  <Bubble {...at} role="note" className="holding tip">
    <span>Hold your popcornhead to change {outfits ? "your outfit or what's in your hand" : "what's in your hand"}.</span>
    <button type="button" className="btn small" onClick={close}>OK</button>
  </Bubble>
);

function Menu({ box, floor, close }: { box: HTMLElement; floor: () => number; close: () => void }) {
  const { me, s } = useApp(), { has, tried, over, tryOn, pick } = useContext(Yours)!;
  const { outfits } = s.me;
  // Something that's been put away can still be gone back to until this closes.
  const [sets] = useState(() => offeredBySet("hand", [has.hand, ...wonBy(s, "hand")], s.sets));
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
  const on = (tried ?? has).hand;
  // Only one thing is marked: the outfit that's being tried, or else what's in your hand.
  const outfit = over?.startsWith("outfit:") ? outfits.findIndex((o) => `outfit:${o.id}` === over) : -1;
  /** What a button for one thing does. */
  const chooses = (choice: Choice) => ({
    type: "button" as const, "data-choice": choice,
    onPointerEnter: () => tryOn(choice), onFocus: () => tryOn(choice), onClick: () => (pick(choice), close()),
  });
  const away = { onPointerLeave: (e: Press) => e.pointerType === "mouse" && tryOn(null), onPointerCancel: () => tryOn(null) };
  return (
    <>
      <div className="beside" onPointerDown={() => (beside.current = true)} onClick={() => beside.current && close()} onContextMenu={(e) => e.preventDefault()} />
      <Bubble box={box} floor={floor} role="dialog" aria-label={outfits.length ? "In your hand, and saved outfits" : "In your hand"} onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()} onContextMenu={(e) => e.preventDefault()}>
        {/* An empty hand has no name line: the ⊘ button, marked, already says it (the owner's choice, 28 December 2026, over an icon on the line and
            moving the button down there). The line is on the far side from the tip, so no button moves when it comes and goes. */}
        {(outfit >= 0 || on !== "none") && <p aria-hidden="true">{outfit < 0 ? <><b>{nameOf("hand", on)}</b><span>{tapText(on)}</span></> : <><b>Outfit {outfit + 1}</b><span>Saved outfit</span></>}</p>}
        <div ref={all} className="wardrobe" {...away}>
          {outfits.length > 0 && (
            <div className="outfits">
              {outfits.map((o, i) => (
                <button key={o.id} {...chooses(`outfit:${o.id}`)} aria-label={`Outfit ${i + 1}: ${wornIn(o.outfit)}`} aria-pressed={i === outfit}>
                  <Box of={{ box: me.box, outfit: o.outfit }} size="100%" view={wholeView(o.outfit)} />
                </button>
              ))}
            </div>
          )}
          {sets.map(({ show, things }) => (
            <div key={show ?? ""} role="group" aria-label={show ? showName(show) : "Everyday"} className="holding-from">
              {show && <div className="band" style={board(show)}><Strip show={show} /></div>}
              <div className="things">
                {things.map(({ id, name }) => (
                  <button key={id} {...chooses(`hand:${id as Thing}`)} aria-label={[name, tapText(id as Thing)].filter(Boolean).join(". ")} aria-pressed={outfit < 0 && id === on}>
                    {id === "none" ? NOTHING : <Alone svg={HANDS[id as Thing].draw(has.flavor, "in")} />}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="dress"><A href="/box" className="btn small">Change your popcornhead</A></div>
        </div>
      </Bubble>
    </>
  );
}

/** An empty hand. */
