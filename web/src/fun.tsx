import { Fragment, type ReactNode, memo, useEffect, useLayoutEffect, useReducer } from "react";
import { Linked } from "./linked.tsx";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { buzz } from "./buzz.ts";
import { RED, heartD, solid } from "./draw.ts";
import { Box, Corn, NOBODY, Sitting } from "./popcorn.tsx";
import { Air, Stage as Engine } from "./toss.tsx";
import { type Act, type Grown, MOST_STUCK, type Stuck, louder } from "../../shared/acting.ts";
import type { Mood } from "../../shared/boxes.ts";
import type { Tap } from "../../shared/buzz.ts";
import { hairOf, raisedBy } from "../../shared/outfit.ts";
import { fullHeap } from "../../shared/pile.ts";
import type { Used } from "../../shared/thrown.ts";
import type { Doing, Room } from "../../shared/toss.ts";
import { TAKES, trickOf } from "../../shared/tricks.ts";
import type { Person } from "../../shared/types.ts";

// What makes talking during a show as much fun as Now (the owner's choice, 27 December 2026: all four of what was mocked). What somebody is
// holding does here what it does there, words are drawn the way they're said, popcorn sticks to what somebody has said, and everyone goes off at
// once when enough of them are loud. What decides all of that is shared/acting.ts, and stage.tsx puts it together. All of it is short, and
// nothing here moves by itself, because eyes are on the TV.

// ===== What they're holding =====

const ROW = "chat";
export const seatKey = (person: string) => `${ROW}/${person}`;
/** How long after a tap of yours something can still come of it for you to feel, in milliseconds. */
const FELT = 1500;
/** What's used on Now, in the window where everyone talks. The names under the boxes are the ground, and popcorn doesn't stay on it. */
export class ChatEngine extends Engine {
  /** The window it's all in. */
  show: HTMLElement | null = null;
  /** Whether it stays inside that window. */
  framed = false;
  /** Tells the others that you've used what you're holding. */
  used: (what: Omit<Used, "hand">) => void = () => {};
  private watching = new Set<() => void>();
  private mine = 0;
  constructor() {
    super();
    this.toss.oneRow = true;
    this.toss.keeps = false;
    this.draw = () => this.watching.forEach((draw) => draw());
  }
  /** Calls `draw` when something is there that wasn't, so only what shows it is drawn again. Answers how to stop. */
  watch(draw: () => void) {
    this.watching.add(draw);
    return () => void this.watching.delete(draw);
  }
  override open() {
    const close = super.open(), clip = () => this.clip(), size = new ResizeObserver(clip);
    // What tricks leave lying about would be in the way, so it goes once it has come to rest.
    const tidying = setInterval(() => this.toss.bits.length && this.toss.tidyAway() && this.wake(), 260);
    clip();
    if (this.show) size.observe(this.show);
    addEventListener("scroll", clip, { passive: true });
    return () => (close(), clearInterval(tidying), size.disconnect(), removeEventListener("scroll", clip));
  }
  override room(): Room {
    // Not their names, which aren't there when the screen is short.
    const box = this.show?.querySelector(".in-seat")?.getBoundingClientRect();
    return { ...super.room(), shelf: null, scenery: null, ...(box && { floor: box.bottom + 5 }) };
  }
  private clip() {
    if (!this.show || !this.air || !this.framed) return;
    const r = this.show.getBoundingClientRect(), line = this.show.clientLeft;
    this.air.style.clipPath = `inset(${r.top + line}px ${innerWidth - r.right + line}px ${this.air.clientHeight - r.bottom + line}px ${r.left + line}px round 21px)`;
  }
  override use(key: string) {
    const { hand } = this.toss.tubs.get(key) ?? {};
    this.mine = performance.now() + (hand ? TAKES[trickOf(hand)] * 1000 : 0) + FELT;
    super.use(key);
  }
  protected override tapped(what: Omit<Used, "hand">) {
    this.used(what);
  }
  /** Popcorn that a torch sends over to somebody never hit them, as far as anyone else knows. What's thrown at them is in what's said. */
  protected override tell() {}
  /** What others do during a show doesn't buzz. */
  protected override feel(tap: Tap) {
    if (performance.now() < this.mine) buzz(tap);
  }
  /** Something is up in front of them that keeps popcorn off. */
  guarded(person: string) {
    const act = this.toss.tubs.get(seatKey(person))?.act;
    return act?.trick === "umbrella" || act?.trick === "sword";
  }
}
function useDrawn(engine: ChatEngine) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => engine.watch(draw), [engine]);
}
/** What has come off everyone's boxes, over the window. */
export function ChatAir({ engine }: { engine: ChatEngine }) {
  useDrawn(engine);
  return createPortal(<Air stage={engine} />, document.body);
}

/** A box nobody has touched. */
const STILL = { x: 0, y: 0, hat: 0, tip: 0, off: false, licks: 0, short: false, crabs: null, wets: false } as const;
/** Somebody's box under what's said. `hop` is how many times it has hopped, `doing` is what their face is doing about something, and `lift` is how much higher they sit, in the canoe. */
export function ChatBox({ engine, p, mood, hop, doing, lift }: { engine: ChatEngine; p: Person; mood: Mood; hop: number; doing: Doing; lift: number }) {
  useDrawn(engine);
  const key = seatKey(p.id), mine = p.id === engine.me, shape = hairOf(p.outfit), { flavor, hat, body, print, face, hand } = p.outfit, raised = lift ? 0 : raisedBy(p.outfit);
  useLayoutEffect(() => engine.sit(key, { me: mine, shape, flavor, hat, body, print, face, hand, mood, raised }), [engine, key, mine, shape, flavor, hat, body, print, face, hand, mood, raised]);
  useLayoutEffect(() => () => engine.sit(key, null), [engine, key]);
  const t = engine.toss.tubs.get(key), look = t?.mood === mood && t.shape === shape ? t.look : undefined;
  return (
    <span className="in-seat">
      <span className="tosser" style={lift ? { translate: `0 ${-lift}px` } : undefined} ref={(el) => void (el ? engine.boxes.set(key, el) : engine.boxes.delete(key))}>
        <span ref={(el) => void (el ? engine.rocks.set(key, el) : engine.rocks.delete(key))}>
          <Sitting.Provider value={lift > 0}><Drawn key={`${mood}:${hop}`} of={p} mood={mood} size="100%" pop={!!hop || mine} look={doing ? { ...(look ?? { ...STILL, heap: fullHeap(shape, mood, body) }), doing } : look} /></Sitting.Provider>
        </span>
      </span>
    </span>
  );
}
const Drawn = memo(Box);

// ===== How it's said =====

/** The edge of something shouted: points all the way round, no two next to each other the same. */
export function burstPath(w: number, h: number): string {
  const IN = 5, W = w - 2 * IN, H = h - 2 * IN, around = 2 * (W + H), points = Math.max(10, Math.round(around / 25));
  /** Where that far around is, and which way is out from there. */
  const at = (far: number): [x: number, y: number, outX: number, outY: number] => {
    const d = far % around;
    if (d < W) return [IN + d, IN, 0, -1];
    if (d < W + H) return [IN + W, IN + d - W, 1, 0];
    if (d < 2 * W + H) return [IN + W - (d - W - H), IN + H, 0, 1];
    return [IN, IN + H - (d - 2 * W - H), -1, 0];
  };
  const corners = Array.from({ length: points }, (_, i) => {
    const [x, y] = at((i / points) * around), [px, py, outX, outY] = at(((i + 0.5 + 0.13 * Math.sin(i * 2.7)) / points) * around), out = 9.5 + 4 * Math.sin(i * 1.9 + w);
    // It leans away from the middle, so the ones near a corner go around it.
    const lean = outX ? ((py - h / 2) / h) * 9 : ((px - w / 2) / w) * 16;
    return `${x} ${y}L${px + outX * out + (outY ? lean : 0)} ${py + outY * out + (outX ? lean : 0)}`;
  });
  return `M${corners.join("L")}Z`;
}

/** One letter that moves by itself, a little after the one before it. `size` is for one that goes on and on. */
const Letter = ({ c, after, size }: { c: string; after: number; size?: number }) => <i className={size ? "more" : undefined} style={{ animationDelay: `${after}ms`, ...(size && { fontSize: `${size}em` }) }}>{c}</i>;
/** A word this long or longer can break onto the next line. */
const LONG = 12;
/** What's said, the way it's said. A screen reader is only told the words. */
export function Words({ words, act }: { words: string; act: Act | null }): ReactNode {
  const laughs = act === "laugh", cut = words.split(" ").map(louder);
  // However many letters go on, only so many of them wait their turn.
  const grown = (g: Grown) => <Letter key={g.nth} c={g.c} after={Math.min(g.nth, 16) * 75} size={g.size} />;
  if (!act || (!laughs && !cut.some((parts) => parts.some((x) => typeof x !== "string")))) return <p>{act === "shout" ? <span>{words}</span> : <Linked words={words} />}</p>;
  const drawn = (
    <>
      <span className="off">{words}</span>
      <span aria-hidden="true">
        {words.split(" ").map((w, n) => {
          let i = 0;
          return (
            <Fragment key={n}>
              {n > 0 && " "}
              <span className={w.length < LONG ? "word" : undefined}>
                {cut[n].map((x, k) => {
                  // In a laugh every letter bounces, and in anything else only the ones that go on are by themselves.
                  if (!laughs) return typeof x === "string" ? x : <Fragment key={k}>{x.map(grown)}</Fragment>;
                  return (typeof x === "string" ? [...x].map((c) => ({ c, size: undefined })) : x).map(({ c, size }) => <Letter key={i} c={c} after={(i++ + n * 3) * 45} size={size} />);
                })}
              </span>
            </Fragment>
          );
        })}
      </span>
    </>
  );
  // The span around a shout is for measuring how wide it is (`place`, stage.tsx).
  return <p>{act === "shout" ? <span>{drawn}</span> : drawn}</p>;
}
const heart = (key: number, size: number) => <svg key={key} viewBox="0 0 24 24" className={`h${key}`} style={{ width: `${size}rem` }}><Art svg={solid(heartD(12, 12.6, 8.6), RED, 1.7)} /></svg>;
/** Two that stay on the corner, and a few that go up once. */
export const Hearts = () => (
  <>
    <span className="tied" aria-hidden="true">{heart(5, 1.5)}{heart(6, 1.05)}</span>
    <span className="rising" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => heart(i, 1 + (i % 3) * 0.25))}</span>
  </>
);

// ===== Popcorn that sticks =====

// It's few, small, and tucked behind the edge of what they said, all the way round it (the owner's choice, 27 December 2026, over only along the
// top, and over the top and sides). It stays clear of the corner where reactions go, because on top of it, it took away from those.

/**
 * Where one goes across or down what was said: this `part` of the way, and then so many pixels, rem and `clears` (how far it stays from the
 * reactions, `--clear`). `min` is in rem from the top.
 */
interface Along { part: number; px?: number; rem?: number; clears?: number; min?: number }
/** Along the top there's less room, between half a rem from one end and clear of the reactions at the other. */
const top = (at: number): [Along, Along] => [{ part: at, rem: 0.5 * (1 - at), clears: -at }, { part: 0, px: 1 }];
const bottom = (at: number): [Along, Along] => [{ part: at }, { part: 1, px: -1 }];
/** For what somebody else said, whose reactions are on the right, in the order they fill up. */
const SPOTS = [top(0.45), [{ part: 1, px: -1 }, { part: 0.62, min: 1.75 }], bottom(0.28), [{ part: 0, px: 1 }, { part: 0.5 }], bottom(0.74)] satisfies [Along, Along][];
/** Yours have their reactions on the left, so it's the other way round. */
export const spotOf = (i: number, yours: boolean): [across: Along, down: Along] => {
  const [x, y] = SPOTS[i % MOST_STUCK];
  return yours ? [{ part: 1 - x.part, px: -(x.px ?? 0), rem: -(x.rem ?? 0), clears: -(x.clears ?? 0) }, y] : [x, y];
};
/** In pixels, on something this long. */
export const along = ({ part, px = 0, rem = 0, clears = 0, min }: Along, length: number, oneRem: number, clear: number) =>
  Math.max(part * length + px + rem * oneRem + clears * clear, (min ?? -Infinity) * oneRem);
/** The same, for the style of what it's on. */
const css = ({ part, px = 0, rem = 0, clears = 0, min }: Along) => {
  const at = `calc(${part * 100}% + ${px}px + ${rem}rem + var(--clear, 2rem) * ${clears})`;
  return min === undefined ? at : `max(${at}, ${min}rem)`;
};
/** Which piece of popcorn it looks like, the same in the air as when it's stuck. */
export const lookOf = (key: string) => [...key].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
/** `flying` are still on their way there. */
export function StuckOn({ all, flying, yours }: { all: readonly Stuck[]; flying: ReadonlySet<string>; yours: boolean }) {
  const { person } = useApp();
  return (
    <span className="stuck" aria-hidden="true">
      {all.map((s, i) => {
        const [x, y] = spotOf(i, yours), v = lookOf(s.key);
        return !flying.has(s.key) && <span key={s.key} style={{ left: css(x), top: css(y), rotate: `${(v * 67) % 360}deg` }}><Corn popped v={v} flavor={(person(s.by) ?? NOBODY).outfit.flavor} size="1.45rem" /></span>;
      })}
    </span>
  );
}
