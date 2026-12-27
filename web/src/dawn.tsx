import { type ReactNode, useEffect, useState } from "react";
import { useApp } from "./app.tsx";
import { ICONS, Icon } from "./ui.tsx";
import { type Light, nextLight } from "../../shared/daylight.ts";

// The light the scenery is in (shared/daylight.ts), as it's shown: one comes up over the one before it, while the sun goes down or the moon comes up (styles.css).

/** How long that takes, in seconds. The same as in styles.css. */
export const TAKES = 1.8;
/** What's drawn in some light. When that changes, it's there twice for a moment, the new one coming up over the old one, which keeps whatever is moving in it. */
export function Dawning({ light, children }: { light: Light; children: (light: Light) => ReactNode }) {
  const [{ now, was }, set] = useState<{ now: Light; was: Light | null }>({ now: light, was: null });
  if (now !== light) set({ now: light, was: now });
  useEffect(() => {
    if (!was) return;
    const timer = setTimeout(() => set((old) => ({ ...old, was: null })), TAKES * 1000);
    return () => clearTimeout(timer);
  }, [now, was]);
  return (
    <>
      {was && was !== now && <g key={was} className={`goes to-${now}`}>{children(was)}</g>}
      <g key={now} className={was ? "dawns" : undefined}>{children(now)}</g>
    </>
  );
}

/** The group's, and how to change it for everyone. */
export function useLight(): { light: Light; setLight: (to: Light) => void } {
  const { s, act } = useApp();
  // The one picked here last, until it's saved. When it can't be, it goes back to what it was.
  const [picked, pick] = useState<Light | null>(null);
  const setLight = (to: Light) => {
    pick(to);
    // It may have been tapped again since.
    void act("/scenery", { light: to }).then(() => pick((now) => (now === to ? null : now)));
  };
  return { light: picked ?? s.light, setLight };
}

const MAKE: Record<Light, { label: string; icon: string }> = {
  day: { label: "Make it day", icon: ICONS.sun },
  sunset: { label: "Make it sunset", icon: ICONS.sunset },
  night: { label: "Make it night", icon: ICONS.night },
};
/** It shows what a tap makes it, as the rain's does. */
export function LightButton({ light, setLight }: { light: Light; setLight: (to: Light) => void }) {
  const next = nextLight(light), { label, icon } = MAKE[next];
  return <button type="button" className="arrange lights" onClick={() => setLight(next)} aria-label={label}><Icon d={icon} size={22} /></button>;
}
