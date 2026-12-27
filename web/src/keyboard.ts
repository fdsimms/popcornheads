import { type MouseEvent, useLayoutEffect } from "react";

// A phone's keyboard covers the page instead of making it smaller, so a screen that should stay over it has to be told how much is left.

/** Shorter than any phone's keyboard, and taller than a browser's own bars coming and going. */
const KEYBOARD = 150;

/** While the keyboard is up, `--tall` is how much of the page shows over it and `--down` is how far the phone has moved the page up. */
export function useKeyboard() {
  useLayoutEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const root = document.documentElement;
    const clear = () => ["--tall", "--down"].forEach((x) => root.style.removeProperty(x));
    const fit = () => {
      // Zoomed in, less of the page shows, and that isn't a keyboard.
      if (seen.scale > 1.01) return;
      if (seen.height > root.clientHeight - KEYBOARD) return clear();
      root.style.setProperty("--tall", `${seen.height}px`);
      root.style.setProperty("--down", `${seen.offsetTop}px`);
    };
    fit();
    seen.addEventListener("resize", fit);
    seen.addEventListener("scroll", fit);
    return () => {
      seen.removeEventListener("resize", fit);
      seen.removeEventListener("scroll", fit);
      clear();
    };
  }, []);
}

/** What's being typed in to say something, if it is. */
export const typing = () => (document.activeElement instanceof HTMLTextAreaElement && document.activeElement.closest(".say") ? document.activeElement : null);
/** For a tap that starts it, which has to be in the tap itself: an iPhone doesn't bring the keyboard up for anything later. */
export const startTyping = () => document.querySelector<HTMLTextAreaElement>(".say textarea")?.focus({ preventScroll: true });
/** For what's tapped while typing. The keyboard would otherwise go away, and the page would move from under the tap. */
export const keepTyping = (e: MouseEvent) => {
  if (typing() && e.target !== typing()) e.preventDefault();
};
export const stopTyping = () => typing()?.blur();
