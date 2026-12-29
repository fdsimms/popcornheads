import type { AnchorHTMLAttributes } from "react";
import { flushSync } from "react-dom";
import { A, BASE, go } from "./route.tsx";
import type { Title } from "../../shared/types.ts";
import { fullName } from "../../shared/rules.ts";

// Opening the page for one show, game or movie (screens/Title.tsx) from its card: the card grows into the page, and going back it shrinks into its
// place in the list again. The browser draws it (a view transition). One that can't, or somebody with less motion turned on, just gets the page.

/** `back` is where it goes back to, when that isn't the list it's on. */
export const titlePath = (t: Pick<Title, "id">, back?: string) => `/title/${t.id}${back ? `?${new URLSearchParams({ back })}` : ""}`;

/** Which card was opened last, on which page and how far down, so going back is to the same place. */
let left: { from: string; at: number } | null = null;
const cardOf = (id: string) => document.querySelector<HTMLElement>(`[data-title="${id}"]`);
const page = () => document.querySelector<HTMLElement>(".page");
const here = () => location.pathname.slice(BASE.length) || "/";

/** Goes from what `before` finds to what `after` finds, as one thing changing its shape. */
function morph(before: HTMLElement | null, after: () => HTMLElement | null, change: () => void, opening: boolean) {
  if (!before || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const name = (el: HTMLElement | null, on: boolean) => el && (el.style.viewTransitionName = on ? "opened" : "");
  // The page has no color of its own, since what's behind it is the window's, so it gets one while it's a card's size.
  const { style, dataset } = document.documentElement;
  dataset.morph = opening ? "open" : "close";
  style.setProperty("--opening", opening ? "0.46s" : "0.34s");
  style.setProperty("--under", opening ? "var(--back)" : "none");
  name(before, true);
  let to: HTMLElement | null = null;
  const move = document.startViewTransition(() => {
    flushSync(change);
    name(before, false);
    name((to = after()), true);
  });
  // It's only a picture of a change that has happened, so one that's cut short is nothing to report.
  move.ready.catch(() => {});
  void move.finished.catch(() => {}).then(() => name(to, false));
}

/** What makes a whole card open its page. It's under everything else on the card that can be tapped (`.opens`, styles.css). */
export function Opens({ t, to }: { t: Pick<Title, "id" | "kind" | "name" | "season">; /** A page of its own, for what isn't a title yet. */ to?: string }) {
  const href = to ?? titlePath(t);
  return (
    <A
      href={href} className="opens" aria-label={fullName(t)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        left = { from: here(), at: scrollY };
        morph(cardOf(t.id), page, () => go(href), true);
      }}
    />
  );
}

/** The way back from the page, to where in the list its card is. */
export function Closes({ t, to, ...rest }: { t: Pick<Title, "id">; to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <A
      {...rest} href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        const place = left?.from === to ? left.at : null;
        const change = () => {
          go(to);
          if (place !== null) scrollTo(0, place);
        };
        // From further down the page there's nothing of its top to shrink into the card.
        if (place === null || scrollY > innerHeight) change();
        else morph(page(), () => cardOf(t.id), change, false);
      }}
    />
  );
}
