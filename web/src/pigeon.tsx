import { useLayoutEffect, useRef, useState } from "react";
import { Art } from "./art.tsx";
import { useOutline } from "./outline.tsx";

// The pigeon, which gets up to things by itself while it sits on a box, as the tree frog does: now and then it puffs up and coos, and pecks at the popcorn, which is
// never any less for it. In the rain it washes. What moves is by class name in its drawing (paris.ts), and how is in styles.css. What it does when it has been knocked
// off, or the vacuum comes near, is shared/hat.ts, and toss.tsx says how it's holding itself.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** Everything it does, and how long each takes, in milliseconds: the same as in styles.css. `down` is having just landed, and `gulp` having just eaten popcorn. */
const TAKES = { coo: 1900, peck: 1700, wash: 2600, down: 420, gulp: 620 };
type Act = keyof typeof TAKES;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** What it's doing, and which way it's facing. */
type Doing = { act: Act | null; side: 1 | -1 };
const SITS: Doing = { act: null, side: 1 };

/** What the pigeon on a box is up to. It isn't there while it's `off`, and only a `lively` one does anything. While it `licks`, it's catching popcorn on that side, and nothing else, and while it `washes`, it's raining on it. */
export function usePigeon(lively: boolean, off: boolean, licks: 1 | -1 | 0, washes: boolean): Doing {
  const [doing, setDoing] = useState(SITS);
  const wasOff = useRef(off), licked = useRef(licks);
  useLayoutEffect(() => {
    const back = wasOff.current && !off, ate = licks ? 0 : licked.current;
    wasOff.current = off;
    licked.current = licks;
    if (!lively || off || licks || less.matches) return setDoing(SITS);
    let timer = 0, last: Act | null = null;
    const start = (act: Act, side: Doing["side"] = 1) => {
      last = act;
      setDoing({ act, side });
      timer = window.setTimeout(() => (setDoing(SITS), wait(washes ? between(500, 1200) : between(4000, 8500))), TAKES[act]);
    };
    // One and then the other, and it never does anything while nobody is looking.
    const next = (): Act => (washes ? "wash" : last === "coo" ? "peck" : "coo");
    const wait = (ms: number) => void (timer = window.setTimeout(() => (document.hidden ? wait(3000) : start(next())), ms));
    if (back) start("down");
    else if (ate) start("gulp", ate);
    else {
      setDoing(SITS);
      wait(washes ? between(150, 500) : between(900, 2600));
    }
    return () => clearTimeout(timer);
  }, [lively, off, licks, washes]);
  return doing;
}

/** `at` is where it sits, and `licks` the side it's catching popcorn on (toss.tsx). */
export function Pigeon({ svg, at, doing: { act, side }, licks }: { svg: string; at?: string; doing: Doing; licks: 1 | -1 | 0 }) {
  // What it says has a line of its own around it.
  const words = !useOutline() && !licks && act === "coo";
  return (
    <g transform={at} className={licks ? "pigeon catch" : act ? `pigeon ${act}` : "pigeon"}>
      <g transform={(licks || side) < 0 ? "scale(-1 1)" : undefined}><Art svg={svg} className="plump" /></g>
      {words && [0, 1].map((i) => <g key={i} transform={i ? "translate(37 -28) rotate(12)" : "translate(-20 -26) rotate(-12)"}><text className={`coo${i}`} textAnchor={i ? "start" : "end"}>coo</text></g>)}
    </g>
  );
}
