import { useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { go } from "./route.tsx";
import { LIGHTS, type Light } from "../../shared/daylight.ts";
import { PLACES } from "../../shared/scenery.ts";

// The Test panel (server/src/testing.ts), which only the developer's own demo has. It's along the bottom, so what it changes can be seen above it.

/** Playing the way in again is up to what's on Now (unveiling.tsx), which may not be on screen when it's asked for. */
export const replay = {
  wanted: false,
  play: null as (() => void) | null,
  ask() {
    if (this.play) this.play();
    else (this.wanted = true), go("/");
  },
};

const LIGHT_NAMES: Record<Light, string> = { day: "Day", sunset: "Sunset", night: "Night" };

function Count({ label, value, low, high, set }: { label: string; value: number; low: number; high: number; set: (to: number) => void }) {
  return (
    <div className="test-count">
      <span>{label}</span>
      <button type="button" className="btn" disabled={value <= low} onClick={() => set(value - 1)} aria-label={`${label}: one less`}>−</button>
      <output className="b">{value}</output>
      <button type="button" className="btn" disabled={value >= high} onClick={() => set(value + 1)} aria-label={`${label}: one more`}>+</button>
    </div>
  );
}

export function Test() {
  const { s, act } = useApp(), [open, setOpen] = useState(false);
  const t = s.now, testing = s.testing;
  if (!testing) return null;
  const set = (to: { name?: string; season?: number; watched?: number }) => t && void act("/test", { name: t.name, season: t.season ?? 1, watched: t.watched, ...to });
  const lights = [null, ...LIGHTS];
  return (
    <>
      <button type="button" className="test-open" aria-expanded={open} onClick={() => setOpen(!open)}>Test</button>
      {open && createPortal(
        <section className="test-panel" aria-label="Test">
          <div className="test-head">
            <h2 className="h">Test</h2>
            <button type="button" className="link" onClick={() => setOpen(false)}>Close</button>
          </div>
          {t ? (
            <>
              <fieldset>
                <legend>What's on</legend>
                {[...PLACES.map((p) => p.name), testing.plain].map((name) => <button type="button" key={name} aria-pressed={t.name === name} onClick={() => set({ name })}>{name}</button>)}
              </fieldset>
              <Count label="Season" value={t.season ?? 1} low={1} high={20} set={(season) => set({ season })} />
              <Count label="Episodes seen" value={t.watched} low={0} high={11} set={(watched) => set({ watched })} />
            </>
          ) : <p>Nothing is on. Leave the demo and start it again.</p>}
          <fieldset>
            <legend>Time of day</legend>
            {lights.map((light) => <button type="button" key={light ?? "now"} aria-pressed={testing.light === light} onClick={() => void act("/test", { light })}>{light ? LIGHT_NAMES[light] : "Now"}</button>)}
          </fieldset>
          <button type="button" className="btn main" disabled={!t} onClick={() => (setOpen(false), replay.ask())}>Play the reveal again</button>
        </section>,
        document.body,
      )}
    </>
  );
}
