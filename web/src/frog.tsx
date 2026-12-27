import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { Art } from "./art.tsx";
import { CATCH } from "./outlast.ts";
import { useOutline } from "./outline.tsx";

// The tree frog, which does things by itself while it sits on a box: now and then it ribbits, and sometimes a fly comes by and it catches
// it. What moves is by class name in its drawing (outlast.ts), and how is in styles.css. When it has been knocked off, the way it hops back
// is shared/hat.ts, and toss.tsx says how it's holding itself.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** Everything it does, and how long each takes, in milliseconds: the same as in styles.css. `down` is having just landed. */
const TAKES = { ribbit: 1500, fly: 3400, down: 380 };
type Act = keyof typeof TAKES;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** What it's doing, and the side the fly comes from. */
type Doing = { act: Act; side: 1 | -1 } | null;

/** What the frog on a box is up to. It isn't there while it's `off`, and only a `lively` one does anything. */
export function useFrog(lively: boolean, off: boolean): Doing {
  const [doing, setDoing] = useState<Doing>(null);
  const wasOff = useRef(off);
  useLayoutEffect(() => {
    const back = wasOff.current && !off;
    wasOff.current = off;
    if (!lively || off || less.matches) return setDoing(null);
    let timer = 0, last: Act | null = null, flies = 0;
    const start = (act: Act) => {
      last = act;
      if (act === "fly") flies++;
      setDoing({ act, side: Math.random() < 0.5 ? 1 : -1 });
      timer = window.setTimeout(() => (setDoing(null), wait(flies ? between(3500, 8000) : between(900, 2200))), TAKES[act]);
    };
    // It ribbits first, and the first fly comes right after. From then on it's never two flies in a row, and nothing while nobody is looking.
    const next = (): Act => (last === "ribbit" && (!flies || Math.random() < 0.6) ? "fly" : "ribbit");
    const wait = (ms: number) => void (timer = window.setTimeout(() => (document.hidden ? wait(3000) : start(next())), ms));
    if (back) start("down");
    else wait(between(900, 2200));
    return () => clearTimeout(timer);
  }, [lively, off]);
  return doing;
}

/** `at` is where it sits. */
export function Frog({ svg, at, doing }: { svg: string; at?: string; doing: Doing }) {
  // What it says has a line of its own around it.
  const words = !useOutline() && doing?.act === "ribbit";
  return (
    <g transform={at} className={doing ? `frog ${doing.act}` : "frog"} style={{ "--side": doing?.side ?? 1 } as CSSProperties}>
      <Art svg={svg} />
      {/* For the left side all of it is mirrored, its lean with the frog's body too, so in here it leans as for the right. */}
      {doing?.act === "fly" && <g style={{ "--side": 1 } as CSSProperties}><Art svg={CATCH} at={`scale(${doing.side} 1)`} /></g>}
      {words && ["rib", "bit"].map((word, i) => <g key={word} transform={i ? "translate(17 -23) rotate(14)" : "translate(-17 -21) rotate(-14)"}><text className={word} textAnchor={i ? "start" : "end"}>{word}</text></g>)}
    </g>
  );
}
