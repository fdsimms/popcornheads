import { useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { CREAM, THIN, strap } from "./draw.ts";
import { Hut, type Stay } from "./lodger.ts";
import { useStage } from "./toss.tsx";
import { napAt } from "../../shared/hut.ts";
import { raisedBy } from "../../shared/outfit.ts";

// Somebody having a nap in the lean-to, or out of the rain under it (shared/hut.ts), as far as React draws it. What moves them is lodger.ts.

/** Whoever that is, and how far they've got. `naps` is what's on, for Now: in a scene from History nobody sleeps, but they do go in when it rains. While the scenery is being changed, everyone is in their place. */
export function useHut({ naps, coming, editing }: { naps?: string; /** What's coming up for the first time (scenery.tsx). */ coming: string; editing: boolean }): Stay | null {
  const { s } = useApp(), stage = useStage();
  const [now, show] = useState<Stay | null>(null), [hut] = useState(() => new Hut(stage, show));
  hut.people = s.people.map((p) => ({ id: p.id, body: p.outfit.body, raised: raisedBy(p.outfit), away: !!naps && s.exile?.who === p.id }));
  const everyone = s.people.map((p) => p.id).join(" "), opened = useRef(false);
  // Nobody is asleep in it while it's still coming up.
  const on = coming.split(" ").includes("lean-to") ? undefined : naps;
  useLayoutEffect(() => {
    stage.hut = hut;
    return () => {
      hut.end();
      stage.hut = null;
      opened.current = false;
    };
  }, [stage, hut]);
  useLayoutEffect(() => {
    if (editing) return hut.end();
    if (!on) return void (opened.current = true);
    const look = (first = false) => hut.nap(napAt(on, everyone.split(" "), Date.now() / 1000), first);
    // Before anything is drawn, so nobody is in two places as the page opens. After that, they walk there.
    look(!opened.current);
    opened.current = true;
    const timer = setInterval(() => look(), 1000);
    return () => clearInterval(timer);
  }, [hut, on, editing, everyone]);
  // Something has changed size, or somebody has moved the lean-to or taken it away.
  useLayoutEffect(() => {
    if (hut.now && !hut.place()) hut.end();
  });
  // A finger that can see them wakes them. Where it can take popcorn off somebody in the front row goes on past what's drawn of them, and is over whoever is asleep behind it.
  const asleep = isAsleep(now);
  useLayoutEffect(() => {
    const el = stage.camp?.el;
    if (!asleep || !el) return;
    let pressed = false;
    const down = (e: PointerEvent) => {
      pressed = !e.button && touches(e.clientX, e.clientY);
      if (pressed) e.stopPropagation();
    };
    const click = (e: MouseEvent) => {
      if (!pressed || !touches(e.clientX, e.clientY)) return;
      e.stopPropagation();
      stage.touch({ id: "lean-to" });
    };
    el.addEventListener("pointerdown", down, true);
    el.addEventListener("click", click, true);
    return () => (el.removeEventListener("pointerdown", down, true), el.removeEventListener("click", click, true));
  }, [stage, asleep]);
  return now;
}
/** What's drawn at this place on the screen is whoever is asleep, or the lean-to around them. What isn't drawn is only there for fingers. */
const touches = (x: number, y: number) => document.elementsFromPoint(x, y).find((it) => it instanceof SVGGraphicsElement && !(it instanceof SVGSVGElement) && it.getAttribute("fill") !== "transparent")?.closest('.asleep, [data-thing="lean-to"]') != null;
/** They're lying there with their eyes shut. */
export const isAsleep = (stay: Stay | null) => stay?.why === "nap" && stay.leg === "in";

const Z = strap("M-6 -7H6L-6 7H6", 4.6, CREAM, THIN);
/** Over somebody who's asleep, in the units of the lean-to. Each is somewhere else on the way up (styles.css), so with nothing moving they're in a row. */
export const Snores = () => <>{[0, 1, 2].map((i) => <g key={i} className={`snore z${i}`}><Art svg={Z} /></g>)}</>;
