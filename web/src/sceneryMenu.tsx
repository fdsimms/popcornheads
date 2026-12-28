import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { A } from "./route.tsx";
import { ICONS, Icon } from "./ui.tsx";

// The one button on the scenery, and the menu of everything that can be done with it (the owner's choice, 27 December 2026, over a button for each on the picture,
// which covered it, over a row of them under it and over smaller ones in a row). There's no button to hide it: that one couldn't be seen while it was on.

export interface Choice {
  label: string;
  icon: string;
  /** Where it goes, for one that's a link. */
  href?: string;
  run?: () => void;
}

export function SceneryMenu({ choices, button }: { choices: readonly Choice[]; button: RefObject<HTMLButtonElement> }) {
  // Where it's put: in the page, or the picture would cut it off, and still in the page's colors.
  const [at, setAt] = useState<{ in: Element; top: number; right: number } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const open = () => {
    const el = button.current!, r = el.getBoundingClientRect();
    setAt({ in: el.closest(".page")!, top: r.bottom + 6, right: document.documentElement.clientWidth - r.right });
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
  const inside = (c: Choice) => <><Icon d={c.icon} size={20} />{c.label}</>;
  return (
    <>
      <button type="button" ref={button} className="arrange scene-menu" aria-label="Scenery menu" aria-expanded={!!at} onClick={() => (at ? setAt(null) : open())}><Icon d={ICONS.more} size={20} /></button>
      {at && createPortal(
        <div ref={list} className="scene-menu-list" style={{ top: at.top, right: at.right, maxHeight: `calc(100dvh - ${at.top + 8}px)` }}>
          {choices.map((c) => (c.href
            ? <A key={c.label} href={c.href}>{inside(c)}</A>
            : <button key={c.label} type="button" onClick={() => { setAt(null); button.current?.focus({ preventScroll: true }); c.run!(); }}>{inside(c)}</button>))}
        </div>,
        at.in,
      )}
    </>
  );
}
