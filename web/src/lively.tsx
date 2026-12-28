import { useState } from "react";
import { Box, Corn } from "./popcorn.tsx";
import { daysBetween, isDay } from "../../shared/rules.ts";
import type { Person } from "../../shared/types.ts";

// What makes the cards on the shelf lively (the owner's choice, 27 December 2026, over standing them on a drawn shelf as cases): the box on top
// sways and throws popcorn when it's poked, an idea that has waited a long time has a cobweb, and one that isn't out and has no picture
// has a curtain (the owner's choice, 28 December 2026, over a curtain over the picture too).
// All of it is only on this phone. Nothing is sent or saved.

/** How many pieces one poke throws, and how long they're in the air, in milliseconds. */
const PIECES = 7, FLIGHT = 1300;

/** Whoever added an idea, sitting on top of it, with whose idea it is beside them. */
export function Sitter({ who, says, label }: { who: Person; says: string; label: string }) {
  const [pokes, setPokes] = useState<{ n: number; to: number[][] }[]>([]), [start] = useState(() => -Math.random() * 4);
  const poke = () => {
    const n = (pokes.at(-1)?.n ?? 0) + 1;
    setPokes((old) => [...old.slice(-3), { n, to: Array.from({ length: PIECES }, () => [Math.random() * 12 - 9, -2 - Math.random() * 3.5]) }]);
    setTimeout(() => setPokes((old) => old.filter((x) => x.n !== n)), FLIGHT);
  };
  return (
    <button type="button" className="sitting" aria-label={label} onClick={poke}>
      <span className="sways" style={{ animationDelay: `${start}s` }}>
        <span key={pokes.at(-1)?.n ?? 0} className={pokes.length ? "hops" : undefined}><Box of={who} size="3rem" /></span>
      </span>
      <span className="whose">{says}</span>
      {pokes.map(({ n, to }) => to.map(([x, y], i) => (
        <span key={`${n}-${i}`} className="bit" aria-hidden="true" style={{ "--x": `${x}rem`, "--y": `${y}rem` } as object}>
          <Corn popped outlined v={i} flavor={who.outfit.flavor} size="1.2rem" />
        </span>
      )))}
    </button>
  );
}

export const Cobweb = () => (
  <svg className="cobweb" viewBox="0 0 90 90" aria-hidden="true">
    <path d="M0 0L88 14M0 0L68 56M0 0L40 80M0 0L8 88M30 5Q22 14 24 20Q16 22 14 28Q8 26 3 32M58 9Q44 26 46 38Q30 40 27 54Q14 50 5 62" />
  </svg>
);

/** Where the picture would be for something that isn't out and has none, saying how long there is when the day is known. A tap draws it aside. */
export function Curtain({ on, today, name }: { on: string | null; today: string; name: string }) {
  const [open, setOpen] = useState(false);
  const days = isDay(on) ? daysBetween(today, on) : 0;
  return (
    <button type="button" className="curtain" aria-pressed={open} aria-label={`Curtain over ${name}`} onClick={() => setOpen(!open)}>
      <span className="h">{days > 0 ? `${days} ${days === 1 ? "day" : "days"}` : "Soon"}</span>
    </button>
  );
}
