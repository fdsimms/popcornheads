import { type AnchorHTMLAttributes, useSyncExternalStore } from "react";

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
const here = () => (location.pathname.slice(BASE.length) || "/") + location.search;
export const useAddress = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, here);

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
