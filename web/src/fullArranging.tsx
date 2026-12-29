import { useEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { CaughtUp, waitingFor } from "./asking.tsx";
import { Backgrounds, Handling, Says, type Scenery, Things } from "./scenery.tsx";
import { thingFor } from "../../shared/scenery.ts";

// Changing the scenery in full screen, where there's nothing under the picture to put it in (the owner's choice from a mock, 29 December 2026: buttons on the
// picture with the rest in a sheet, over a sheet that's always open, which covered everyone, and over only moving things).

/** Done, over the picture. It has the keyboard when this starts. */
function Done({ run }: { run: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return <button type="button" ref={ref} className="btn main small full-done" onClick={run}>Done</button>;
}

/** In a scene from History, things can only be moved, the same as under it (screens/Scene.tsx). */
export const FullMoving = ({ of }: { of: { edit: (on: boolean) => void } }) => <Done run={() => of.edit(false)} />;

export function FullArranging({ of }: { of: Scenery }) {
  const { s } = useApp(), [open, setOpen] = useState(false), head = useRef<HTMLHeadingElement>(null), add = useRef<HTMLButtonElement>(null);
  const { things, later, picked, change, edit } = of, chosen = picked ? things.find((p) => p.id === picked) : undefined;
  const close = () => (setOpen(false), requestAnimationFrame(() => add.current?.focus({ preventScroll: true })));
  useEffect(() => {
    if (!open) return;
    head.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Or it would leave full screen too.
      e.stopImmediatePropagation();
      close();
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [open]);
  if (open) {
    return (
      <section className="full-sheet stack" aria-labelledby="full-things">
        <div className="row fit">
          <h2 id="full-things" ref={head} tabIndex={-1}>Add things</h2>
          <button type="button" className="btn main small" onClick={close}>Close</button>
        </div>
        <Backgrounds of={of} />
        <Things of={of} />
        {chosen?.id === "camp-sign" && <Says key={chosen.id} p={chosen} change={change} />}
        {later !== null && <CaughtUp t={s.now!} to={later} text={waitingFor(s.now!, later)} />}
        <p>Everyone in the group sees what you change.</p>
      </section>
    );
  }
  return (
    <>
      <button type="button" ref={add} className="btn small full-add" onClick={() => setOpen(true)}>Add things</button>
      <Done run={() => edit(false)} />
      {chosen && (
        <div className="full-handling" role="group" aria-label={thingFor(chosen.id).name}>
          {chosen.id === "camp-sign" && <button type="button" className="btn small" onClick={() => setOpen(true)}>Change what it says</button>}
          <Handling p={chosen} of={of} />
        </div>
      )}
    </>
  );
}
