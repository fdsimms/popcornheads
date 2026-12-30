import { useState } from "react";

// What comes and goes in a list does it in front of you. Something taken away pops and fades where it was, whatever moves up or down into the
// room slides there, and something new grows in. It's for one list's own children, given to it as its `ref`. It only moves whole elements, which
// costs next to nothing to draw.

/** More than this at once is a page filling in or emptying, not something somebody did. */
const MANY = 6;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface At { x: number; y: number; w: number; h: number }

/**
 * `fromEnd` is for a list that stays put at its bottom, as the chat does. `arrives` is false where what's new comes in its own way.
 */
/** For something that's being closed. It goes first, and `then` takes it away. `grows` is false where its size is already taken by where it is. */
export function fadeOut(el: Element | null | undefined, then: () => void, grows = true) {
  if (!el || calm()) return then();
  (el as HTMLElement).style.pointerEvents = "none";
  const out = el.animate(grows ? [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.9 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" });
  // Something else may have taken its place by then, which this mustn't close.
  out.onfinish = () => el.isConnected && then();
}

export function watchComings(list: HTMLElement, { fromEnd = false, arrives = true } = {}): () => void {
  if (getComputedStyle(list).position === "static") list.style.position = "relative";
  /** Where each one was last, which is where it goes from. */
  let was = new Map<Element, At>();
  const ghosts = new WeakSet<Node>();
  const at = (el: Element): At => {
    const low = fromEnd ? list.offsetHeight : 0;
    if (el instanceof HTMLElement) return { x: el.offsetLeft, y: el.offsetTop - low, w: el.offsetWidth, h: el.offsetHeight };
    const r = el.getBoundingClientRect(), o = list.getBoundingClientRect();
    return { x: r.left - o.left, y: r.top - o.top - low, w: r.width, h: r.height };
  };
  const sizes = new ResizeObserver(() => note());
  const note = () => {
    was = new Map([...list.children].filter((el) => !ghosts.has(el)).map((el) => [el, at(el)]));
  };
  const watch = () => {
    sizes.observe(list);
    for (const el of list.children) sizes.observe(el);
  };
  const seen = new MutationObserver((changes) => {
    // One that was only moved is taken out and put back, so it's still there.
    const gone = changes.flatMap((c) => [...c.removedNodes]).filter((n): n is HTMLElement | SVGElement => (n instanceof HTMLElement || n instanceof SVGElement) && !ghosts.has(n) && !n.isConnected && was.has(n));
    const came = changes.flatMap((c) => [...c.addedNodes]).filter((n): n is HTMLElement | SVGElement => (n instanceof HTMLElement || n instanceof SVGElement) && !ghosts.has(n) && n.isConnected && !was.has(n));
    if (!gone.length && !came.length) return note();
    const before = was;
    watch();
    note();
    // Where what's new comes in its own way, it moves the rest itself too.
    if (calm() || gone.length > MANY || came.length > MANY || (!arrives && !gone.length)) return;
    for (const [el, now] of was) {
      const old = before.get(el);
      // What can't be seen is drawn as well, so only what's in view slides.
      if (old && (old.x !== now.x || old.y !== now.y) && inView(el, Math.abs(old.y - now.y))) el.animate([{ translate: `${old.x - now.x}px ${old.y - now.y}px` }, { translate: "0px 0px" }], { duration: 320, easing: "cubic-bezier(0.3, 1.25, 0.6, 1)" });
    }
    if (arrives) for (const el of came) el.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], { duration: 280, easing: "cubic-bezier(0.3, 1.45, 0.6, 1)" });
    for (const el of gone) leave(el, before.get(el)!);
  });
  /** Whether it shows, or will have on the way, in what the list is inside. */
  const inView = (el: Element, far: number) => {
    const r = el.getBoundingClientRect(), of = list.parentElement!.getBoundingClientRect();
    return r.bottom + far > Math.max(0, of.top) && r.top - far < Math.min(innerHeight, of.bottom);
  };
  /** Puts what was taken out back where it was, only to be looked at, for as long as it takes to go. */
  const leave = (el: HTMLElement | SVGElement, old: At) => {
    ghosts.add(el);
    // Nothing that looks for the real ones finds it.
    el.removeAttribute("data-puff");
    el.removeAttribute("data-line");
    el.removeAttribute("data-mark");
    el.classList.remove("fresh");
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("inert", "");
    const low = fromEnd ? list.offsetHeight : 0;
    Object.assign(el.style, { position: "absolute", left: `${old.x}px`, top: `${old.y + low}px`, width: `${old.w}px`, height: `${old.h}px`, margin: "0", boxSizing: "border-box", pointerEvents: "none" });
    list.appendChild(el);
    el.animate([{ opacity: 1, scale: 1 }, { opacity: 1, scale: 1.08, offset: 0.25 }, { opacity: 0, scale: 0.4 }], { duration: 300, easing: "ease-in", fill: "forwards" }).onfinish = () => el.remove();
  };
  watch();
  note();
  seen.observe(list, { childList: true });
  return () => (seen.disconnect(), sizes.disconnect());
}

/** A `ref` for a list, which can be on as many as there are. */
export function useComings(options?: Parameters<typeof watchComings>[1]) {
  const [ref] = useState(() => {
    const stops = new Map<HTMLElement, () => void>();
    return (list: HTMLElement | null) => {
      // React says null without saying which one, so the ones that have left the page are let go of.
      for (const [el, stop] of stops) if (!el.isConnected) (stop(), stops.delete(el));
      if (list && !stops.has(list)) stops.set(list, watchComings(list, options));
    };
  });
  return ref;
}
