import { type AnchorHTMLAttributes, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Which screen is showing, from the page's address, so a link in a message can open any of them.

/** In the demo (demo.tsx). Everything in it has this in front of its address, so a link in a message always opens the real group. */
export const DEMO = /^\/demo(\/|$)/.test(location.pathname);
export const BASE = DEMO ? "/demo" : "";

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
addEventListener("popstate", tell);

export function go(to: string, replace = false) {
  if (replace) history.replaceState(null, "", BASE + to);
  else history.pushState(null, "", BASE + to);
  scrollTo(0, 0);
  tell();
}
/** For a page that a notification is about. What it's for may have happened since this was last asked for, so that's done again (`AppState`). */
export function goFresh(to: string) {
  go(to);
  dispatchEvent(new Event(FRESH));
}
export const FRESH = "popcornheads-fresh";
const here = () => (location.pathname.slice(BASE.length) || "/") + location.search;
export const useAddress = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, here);

let steps = Date.now();
/**
 * Something picked on a page that has no address of its own, as a step of it: going back, or swiping, only leaves the step. What was typed before it is
 * still there. `open` goes to one, and `close` goes back.
 */
export function useStep<T>(): [now: T | null, open: (what: T) => void, close: () => void] {
  const [now, setNow] = useState<T | null>(null);
  const mine = useRef<{ n: number; what: T } | null>(null);
  useEffect(() => {
    const moved = () => {
      const n = (history.state as { steps?: number[] } | null)?.steps;
      setNow(mine.current && n?.includes(mine.current.n) ? mine.current.what : null);
    };
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
  }, []);
  const open = (what: T) => {
    mine.current = { n: ++steps, what };
    history.pushState({ steps: [...((history.state as { steps?: number[] } | null)?.steps ?? []), steps] }, "");
    setNow(what);
    scrollTo(0, 0);
  };
  return [now, open, () => history.back()];
}

/** Only an address inside this app, for one that came in a link. */
export const inside = (to: string | null) => (to && /^\/(?![/\\])/.test(to) ? to : "/");

export function A({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      {...rest}
      href={BASE + href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(href);
      }}
    />
  );
}
