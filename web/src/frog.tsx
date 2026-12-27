import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { Art } from "./art.tsx";
import { CATCH, SNAP } from "./outlast.ts";
import { useOutline } from "./outline.tsx";

// The tree frog, which does things by itself while it sits on a box: now and then it ribbits, and sometimes a fly comes by and it catches
// it. What moves is by class name in its drawing (outlast.ts), and how is in styles.css. When it has been knocked off, the way it hops back
// is shared/hat.ts, and toss.tsx says how it's holding itself.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** Everything it does, and how long each takes, in milliseconds: the same as in styles.css. `down` is having just landed, and `gulp` having just eaten popcorn. */
const TAKES = { ribbit: 1500, fly: 3400, down: 380, gulp: 520 };
type Act = keyof typeof TAKES;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** What it's doing, and the side the fly comes from. */
type Doing = { act: Act; side: 1 | -1 } | null;

/** What the frog on a box is up to. It isn't there while it's `off`, and only a `lively` one does anything. While it `licks`, it's catching popcorn, and nothing else, and while it `sings`, in the rain, it ribbits without a break. */
export function useFrog(lively: boolean, off: boolean, licks: boolean, sings: boolean): Doing {
  const [doing, setDoing] = useState<Doing>(null);
  const wasOff = useRef(off), licked = useRef(licks);
  useLayoutEffect(() => {
    const back = wasOff.current && !off;
    const ate = licked.current && !licks;
    wasOff.current = off;
    licked.current = licks;
    if (!lively || off || licks || less.matches) return setDoing(null);
    let timer = 0, last: Act | null = null, flies = 0;
    const start = (act: Act) => {
      last = act;
      if (act === "fly") flies++;
      setDoing({ act, side: Math.random() < 0.5 ? 1 : -1 });
      timer = window.setTimeout(() => (setDoing(null), wait(sings ? 40 : flies ? between(3500, 8000) : between(900, 2200))), TAKES[act]);
    };
    // It ribbits first, and the first fly comes right after. From then on it's never two flies in a row, and nothing while nobody is looking.
    const next = (): Act => (sings ? "ribbit" : last === "ribbit" && (!flies || Math.random() < 0.6) ? "fly" : "ribbit");
    const wait = (ms: number) => void (timer = window.setTimeout(() => (document.hidden ? wait(3000) : start(next())), ms));
    if (back) start("down");
    else if (ate) start("gulp");
    else wait(sings ? between(150, 500) : between(900, 2200));
    return () => clearTimeout(timer);
  }, [lively, off, licks, sings]);
  return doing;
}

/** `at` is where it sits, and `licks` the side its tongue is out on to catch popcorn (toss.tsx). */
export function Frog({ svg, at, doing, licks }: { svg: string; at?: string; doing: Doing; licks: 1 | -1 | 0 }) {
  // What it says has a line of its own around it.
  const words = !useOutline() && !licks && doing?.act === "ribbit";
  return (
    <g transform={at} className={licks ? "frog lick" : doing ? `frog ${doing.act}` : "frog"} style={{ "--side": licks || (doing?.side ?? 1) } as CSSProperties}>
      <Art svg={svg} />
      {/* For the left side all of it is mirrored, its lean with the frog's body too, so in here it leans as for the right. */}
      {doing?.act === "fly" && !licks && <g style={{ "--side": 1 } as CSSProperties}><Art svg={CATCH} at={`scale(${doing.side} 1)`} /></g>}
      {licks !== 0 && <Art svg={SNAP} at={`scale(${licks} 1)`} />}
      {words && ["rib", "bit"].map((word, i) => <g key={word} transform={i ? "translate(17 -23) rotate(14)" : "translate(-17 -21) rotate(-14)"}><text className={word} textAnchor={i ? "start" : "end"}>{word}</text></g>)}
    </g>
  );
}
