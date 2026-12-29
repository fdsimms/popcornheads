import type { RefObject } from "react";
import { createPortal } from "react-dom";
import { A } from "./route.tsx";
import { ICONS, Icon } from "./ui.tsx";
import { useDropdown } from "./dropdown.ts";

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
  const { at, list, toggle, close } = useDropdown(button);
  const inside = (c: Choice) => <><Icon d={c.icon} size={20} />{c.label}</>;
  return (
    <>
      <button type="button" ref={button} className="arrange scene-menu" aria-label="Scenery menu" aria-expanded={!!at} onClick={toggle}><Icon d={ICONS.more} size={20} /></button>
      {at && createPortal(
        <div ref={list} className="scene-menu-list" style={{ top: at.top, right: at.right, maxHeight: `calc(100dvh - ${at.top + 8}px)` }}>
          {choices.map((c) => (c.href
            ? <A key={c.label} href={c.href}>{inside(c)}</A>
            : <button key={c.label} type="button" onClick={() => { close(); button.current?.focus({ preventScroll: true }); c.run!(); }}>{inside(c)}</button>))}
        </div>,
        at.in,
      )}
    </>
  );
}
