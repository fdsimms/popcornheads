import { FrontRow } from "./Now.tsx";
import { useApp } from "../app.tsx";
import { CaughtUp, waitingFor } from "../asking.tsx";
import { A, go } from "../route.tsx";
import { Backdrop, InScenery, useVisiting } from "../scenery.tsx";
import { Tossing } from "../toss.tsx";
import { FullMoving } from "../fullArranging.tsx";
import { Page, Poster, kindText } from "../ui.tsx";
import { useEffect } from "react";
import { placeOf } from "../../../shared/scenery.ts";

/**
 * The scenery something was left with, from History, with everyone in front of it (the owner's choice, 27 December 2026, over a section of them at the top
 * of History). Its card there shows it too, only to look at (past.tsx). It can be tapped, thrown about in and moved around, all on this phone only. It's called a scene, because not every
 * show's is a camp (the owner's choice, 27 December 2026).
 */
export function Scene({ id, back }: { id: string; back: string | null }) {
  const { s } = useApp();
  const p = s.history.find((x) => x.title.id === id), place = p && placeOf(p.title);
  // It may have just been taken out of History.
  const gone = !p?.scene || !place;
  const visiting = useVisiting(p?.scene?.things ?? [], p?.scene?.light ?? "day");
  useEffect(() => {
    if (gone) go("/history", true);
  }, [gone]);
  if (!p?.scene || !place) return null;
  const { later, background } = p.scene;
  return (
    <Tossing local place={place} key={id}>
      <Page tab="/history" lay="scene" of={p.title}>
        <Poster t={p.title} back={<Backdrop of={background} light={visiting.light} whole={visiting.full} />}>
          <InScenery of={{ ...visiting, place, background }}>{(aboard, stay, casts) => <FrontRow aboard={aboard} stay={stay} casts={casts} full />}</InScenery>
          {visiting.full && visiting.editing && <FullMoving of={visiting} />}
        </Poster>
        <main>
          <A href={back ?? "/history"} className="link">{back ? "Back" : "Back to History"}</A>
          <div className="tight">
            <h1>The scene</h1>
            <p>{p.title.name}</p>
            <p>{kindText(p.title)}</p>
          </div>
          {visiting.editing ? (
            <>
              <p>Drag things to move them.</p>
              <p>They go back when you leave.</p>
              <button type="button" className="btn main" onClick={() => visiting.edit(false)}>Done</button>
            </>
          ) : <p>Tap anything to see it move.</p>}
          {later !== null && <CaughtUp t={p.title} to={later} text={waitingFor(p.title, later)} />}
        </main>
      </Page>
    </Tossing>
  );
}
