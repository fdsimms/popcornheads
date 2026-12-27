import { type CSSProperties, type ReactNode, useRef } from "react";
import { flushSync } from "react-dom";
import { Art } from "./art.tsx";
import { CREAM, type ShowTitle, inkOf, num } from "./draw.ts";
import { TITLES } from "./parts.ts";
import { ICONS, Icon, wideness } from "./ui.tsx";
import { type ShowId, shortName, showName } from "../../shared/outfit.ts";

// The titles of the shows there are things to wear from, on the page where somebody dresses their box (screens/Dress.tsx). Each is drawn for its
// show: its name in crooked letters, on a color of its own, with something from the show at each end (`TITLES`, parts.ts).

/** How far each letter in turn leans, in degrees, and how far down it is. */
const LEAN = [-5, 4, -3, 5, -4, 3, -5, 4, -2, 5, -4, 3], DOWN = [0, -3, 3, -2, 2, -3, 1, 2, -3, 2, -1, 3];
const nth = (all: number[], i: number) => all[i % all.length];
/** How wide a line of the name is, in ems. */
const across = (line: string) => line.split(" ").reduce((n, word) => n + wideness(word) + 0.26, -0.26);
/** How line `i` of something leans and goes up and down, for a `text`. */
const crooked = (line: string, i: number, bob: number, size: number) => {
  const down = [...line].map((_, j) => (nth(DOWN, j + i * 5) * bob * size) / 46);
  return {
    // Each is from where the letter before it is.
    dy: down.map((d, j) => (d - (down[j - 1] ?? 0)).toFixed(2)).join(" "),
    rotate: [...line].map((_, j) => (nth(LEAN, j + i * 3) * bob).toFixed(1)).join(" "),
  };
};
/** The name around `x` and `y`, as big as fits in `room` by `tall`. All of its lines go under all of its letters, so none is drawn over a letter. */
function Letters({ of: { lines, ink, bob }, x, y, room, tall }: { of: ShowTitle; x: number; y: number; room: number; tall: number }) {
  const size = Math.min(tall / (lines.length * 0.86), room / Math.max(...lines.map(across)));
  const set = lines.map((line, i) => ({ line, y: y + size * (0.34 + (i - (lines.length - 1) / 2) * 0.9), ...crooked(line, i, bob, size) }));
  const each = (how: object) => set.map(({ line, ...at }, i) => <text key={i} x={x} {...at} textAnchor="middle" fontSize={size} fontFamily="Bagel Fat One" {...how}>{line}</text>);
  return <>{each({ fill: "none", stroke: inkOf(ink), strokeWidth: 6.4, strokeLinejoin: "round" })}{each({ fill: ink })}</>;
}
/** A long name on two lines, as even as they can be, so it doesn't have to be tiny. */
function inTwo(text: string): string[] {
  if (across(text) < 6) return [text];
  const words = text.split(" ");
  // A last initial stays beside the name.
  const ways = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]).filter((lines) => lines.every((l) => l.length > 2));
  if (!ways.length) return [text];
  const widest = (lines: string[]) => Math.max(...lines.map(across));
  return ways.reduce((a, b) => (widest(b) < widest(a) ? b : a));
}
/**
 * Somebody's name, or a few words, in the same crooked letters, with the cream outline that boxes have. So it can be read on a page of any color, in a
 * color that's never changed to suit the page. Like a title's, that has to be a light one. `size` is how big the letters are, as a CSS length, when there's room.
 */
export function Sticker({ children: text, color, size, lines = inTwo(text) }: { children: string; color: string; size: string; lines?: string[] }) {
  const each = (how: object) => lines.map((line, i) => <text key={i} x="0" y={50 * i} {...crooked(line, i, 1, 50)} textAnchor="middle" fontSize="50" fontFamily="Bagel Fat One" strokeLinejoin="round" {...how}>{line}</text>);
  const wide = num(Math.max(...lines.map(across)) * 50 + 24);
  return (
    <svg className="nameplate" viewBox={`${-wide / 2} -50 ${wide} ${50 * lines.length + 18}`} style={{ width: `min(100%, ${num(wide / 50)} * ${size})` }} role="img" aria-label={text}>
      {each({ fill: CREAM, stroke: CREAM, strokeWidth: 15 })}{each({ fill: "none", stroke: inkOf(color), strokeWidth: 7 })}{each({ fill: color })}
    </svg>
  );
}
/** One show's title: along a band, or on a card with the name over what's from the show. */
export function Title({ show, card }: { show: ShowId; card?: boolean }) {
  const of = TITLES[show], two = of.lines.length > 1;
  const [y, k] = !card ? [36, 1] : two ? [85, 0.8] : [76, 0.96];
  return (
    <svg className="title" viewBox={card ? "0 0 168 112" : "0 0 340 72"} role="img" aria-label={showName(show)}>
      <Art svg={of.left} at={`translate(${card ? 42 : 36} ${y}) scale(${k})`} />
      <Art svg={of.right} at={`translate(${card ? 126 : 304} ${y}) scale(${k})`} />
      {card ? <Letters of={of} x={84} y={two ? 30 : 29} room={150} tall={two ? 50 : 38} /> : <Letters of={of} x={170} y={36} room={208} tall={two ? 60 : 47} />}
    </svg>
  );
}
/** The same on one line, for over a show's things in a small menu (holding.tsx). What it's over is a group that says which show it is, so this is only for looking at. */
export function Strip({ show }: { show: ShowId }) {
  const of = TITLES[show];
  return (
    <svg className="title" viewBox="0 0 340 34" aria-hidden="true">
      <Art svg={of.left} at="translate(30 18) scale(.6)" />
      <Art svg={of.right} at="translate(310 18) scale(.6)" />
      <Letters of={{ ...of, lines: [showName(show)] }} x={170} y={18} room={222} tall={23} />
    </svg>
  );
}
/** Only its name, for over a tool or two in the tray (tools.tsx). */
export function Tag({ show }: { show: ShowId }) {
  const name = shortName(show), wide = num(across(name) * 20 + 10);
  return <svg className="tray-name" viewBox={`0 0 ${wide} 26`} aria-hidden="true"><Letters of={{ ...TITLES[show], lines: [name] }} x={wide / 2} y={13} room={wide} tall={17.2} /></svg>;
}
export const board = (show: ShowId) => ({ "--board": TITLES[show].ground, "--edge": inkOf(TITLES[show].ground) }) as CSSProperties;

/**
 * Every show's title on a wall, to pick one from, or the title of the one that's `open` (the owner's choice, 27 December 2026, over folding the shows up
 * in one list, and over a row to swipe). While there's only one show, its title is all there is.
 * `sets` is the shows whose things are out: one that waits isn't here at all.
 */
export function Titles({ sets, open, onOpen }: { sets: readonly ShowId[]; open: ShowId | null; onOpen: (show: ShowId | null) => void }) {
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
          {sets.length > 1 && <button type="button" className="link" onClick={() => see(null)}>All shows</button>}
          <div className="band" style={board(open)}><Title show={open} /></div>
        </>
      ) : (
        <div className="wall">{sets.map((id) => <button key={id} type="button" className="band" data-show={id} style={board(id)} onClick={() => see(id)}><Title show={id} card /></button>)}</div>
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
