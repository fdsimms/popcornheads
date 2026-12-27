import { type CSSProperties, type ReactNode, useRef } from "react";
import { flushSync } from "react-dom";
import { Art } from "./art.tsx";
import { type ShowTitle, inkOf } from "./draw.ts";
import { TITLES } from "./parts.ts";
import { ICONS, Icon, wideness } from "./ui.tsx";
import { SHOWS, type ShowId } from "../../shared/outfit.ts";

// The titles of the shows there are things to wear from, on the page where somebody dresses their box (screens/Dress.tsx). Each is drawn for its
// show: its name in crooked letters, on a color of its own, with something from the show at each end (`TITLES`, parts.ts).

/** How far each letter in turn leans, in degrees, and how far down it is. */
const LEAN = [-5, 4, -3, 5, -4, 3, -5, 4, -2, 5, -4, 3], DOWN = [0, -3, 3, -2, 2, -3, 1, 2, -3, 2, -1, 3];
const nth = (all: number[], i: number) => all[i % all.length];
/** How wide a line of the name is, in ems. */
const across = (line: string) => line.split(" ").reduce((n, word) => n + wideness(word) + 0.26, -0.26);
/** The name around `x` and `y`, as big as fits in `room` by `tall`. All of its lines go under all of its letters, so none is drawn over a letter. */
function Letters({ of: { lines, ink, bob }, x, y, room, tall }: { of: ShowTitle; x: number; y: number; room: number; tall: number }) {
  const size = Math.min(tall / (lines.length * 0.86), room / Math.max(...lines.map(across)));
  const set = lines.map((line, i) => {
    const down = [...line].map((_, j) => (nth(DOWN, j + i * 5) * bob * size) / 46);
    return {
      line,
      y: y + size * (0.34 + (i - (lines.length - 1) / 2) * 0.9),
      // Each is from where the letter before it is.
      dy: down.map((d, j) => (d - (down[j - 1] ?? 0)).toFixed(2)).join(" "),
      rotate: [...line].map((_, j) => (nth(LEAN, j + i * 3) * bob).toFixed(1)).join(" "),
    };
  });
  const each = (how: object) => set.map(({ line, ...at }, i) => <text key={i} x={x} {...at} textAnchor="middle" fontSize={size} fontFamily="Bagel Fat One" {...how}>{line}</text>);
  return <>{each({ fill: "none", stroke: inkOf(ink), strokeWidth: 6.4, strokeLinejoin: "round" })}{each({ fill: ink })}</>;
}
/** One show's title: along a band, or on a card with the name over what's from the show. */
function Title({ show, card }: { show: ShowId; card?: boolean }) {
  const of = TITLES[show], two = of.lines.length > 1;
  const [y, k] = !card ? [36, 1] : two ? [85, 0.8] : [76, 0.96];
  return (
    <svg className="title" viewBox={card ? "0 0 168 112" : "0 0 340 72"} role="img" aria-label={of.lines.join(" ")}>
      <Art svg={of.left} at={`translate(${card ? 42 : 36} ${y}) scale(${k})`} />
      <Art svg={of.right} at={`translate(${card ? 126 : 304} ${y}) scale(${k})`} />
      {card ? <Letters of={of} x={84} y={two ? 30 : 29} room={150} tall={two ? 50 : 38} /> : <Letters of={of} x={170} y={36} room={208} tall={two ? 60 : 47} />}
    </svg>
  );
}
const board = (show: ShowId) => ({ "--board": TITLES[show].ground, "--edge": inkOf(TITLES[show].ground) }) as CSSProperties;

/** The show that's open to begin with: the only one there is, or none, which is all of their titles. */
export const FIRST: ShowId | null = SHOWS.length < 2 ? SHOWS[0].id : null;
/**
 * Every show's title on a wall, to pick one from, or the title of the one that's `open` (the owner's choice, 27 December 2026, over folding the shows up
 * in one list, and over a row to swipe). While there's only one show, its title is all there is.
 */
export function Titles({ open, onOpen }: { open: ShowId | null; onOpen: (show: ShowId | null) => void }) {
  const all = useRef<HTMLDivElement>(null), from = useRef(0);
  /** Opens one at its top, and goes back to where the wall was. */
  const see = (show: ShowId | null) => {
    if (show) from.current = scrollY;
    flushSync(() => onOpen(show));
    scrollTo(0, show ? 0 : from.current);
    // What was pressed is gone.
    all.current?.querySelector<HTMLElement>(show ? ".link" : `[data-show="${open}"]`)?.focus({ preventScroll: true });
  };
  return (
    <div className="titles" ref={all}>
      {open ? (
        <>
          {!FIRST && <button type="button" className="link" onClick={() => see(null)}>All shows</button>}
          <div className="band" style={board(open)}><Title show={open} /></div>
        </>
      ) : (
        <div className="wall">{SHOWS.map(({ id }) => <button key={id} type="button" className="band" data-show={id} style={board(id)} onClick={() => see(id)}><Title show={id} card /></button>)}</div>
      )}
    </div>
  );
}

/** Some of what there is for one part, which folds up: the everyday things, or a show's, under its title. */
export function Fold({ show, open, onFold, children }: { show?: ShowId; open: boolean; onFold: () => void; children: ReactNode }) {
  return (
    <div className="fold">
      <button type="button" className="band" style={show && board(show)} aria-expanded={open} onClick={onFold}>
        {show ? <Title show={show} /> : <span className="h">Everyday</span>}
        <i><Icon d={ICONS.down} size={18} /></i>
      </button>
      {open && children}
    </div>
  );
}
