import { type RefObject, useEffect, useRef, useState } from "react";

/** A list that opens under its button. It's put in the page, or whatever the button is on would cut it off, and still in the page's colors.
 * A tap or a focus anywhere else closes it, and so does Escape. */
export function useDropdown(button: RefObject<HTMLButtonElement | null>) {
  const [at, setAt] = useState<{ in: Element; top: number; left: number; right: number } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const open = () => {
    const el = button.current!, r = el.getBoundingClientRect();
    setAt({ in: el.closest(".page") ?? el.closest(".sheet")!, top: r.bottom + 6, left: r.left, right: document.documentElement.clientWidth - r.right });
  };
  const shown = !!at;
  useEffect(() => {
    if (!shown) return;
    list.current!.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const close = () => setAt(null);
    const outside = (e: Event) => !list.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Or it would leave full screen too.
      e.stopImmediatePropagation();
      close();
      button.current?.focus({ preventScroll: true });
    };
    addEventListener("pointerdown", outside, true);
    addEventListener("focusin", outside);
    addEventListener("keydown", key, true);
    // It goes along with its button.
    addEventListener("scroll", open);
    addEventListener("resize", open);
    return () => {
      removeEventListener("pointerdown", outside, true);
      removeEventListener("focusin", outside);
      removeEventListener("keydown", key, true);
      removeEventListener("scroll", open);
      removeEventListener("resize", open);
    };
  }, [shown, button]);
  return { at, list, toggle: () => (at ? setAt(null) : open()), close: () => setAt(null) };
}
