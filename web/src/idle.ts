import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { BLINK, type Moves, blinkAt, movesAt } from "./moves.ts";
import type { Dressed } from "./parts.ts";
import type { Mood } from "../../shared/boxes.ts";
import { ACHOO, ACTS, type Doing, Idle, type Side, type Sitting, blinks } from "../../shared/idle.ts";
import { sameOutfit } from "../../shared/outfit.ts";
import { takesRain } from "../../shared/wet.ts";
import { wetMoves } from "./wet.ts";

// Runs what faces do when nothing is going on: one timer for everyone on the page, and frames only while a face is moving. What they do is worked out
// on each phone by itself and never sent, so it says nothing about who has the app open. It's only for boxes that ask for it (`idles`, popcorn.tsx):
// on Now, your own in Settings and the one being dressed. In a chat or a list it would only be in the way.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** How long until it looks again when nobody can do anything, in seconds, and how long a page is still for when it opens. */
const AGAIN = 2.5, FIRST = 4;
const now = () => performance.now() / 1000;

/** For a box whose popcorn is real (toss.tsx): whether nothing is going on around it, what a sneeze does to it, how the rain on it is going, with whether they're under something, or null when there is none, and whose face it has, for a duster that tickles it. */
export interface Real { calm: () => boolean; sneeze: (side: Side) => void; soaked: () => { s: number; done: number; dry: boolean } | null; actor?: Actor }
export const RealPopcorn = createContext<Real | null>(null);

/** One box on the page, and what its face is doing. */
export class Actor {
  outfit!: Dressed["outfit"];
  mood!: Mood;
  el: SVGSVGElement | null = null;
  real: Real | null = null;
  private doing: (Doing & { at: number; out: boolean; tickled?: boolean }) | null = null;
  private shutAt: number[] = [];
  private timer = 0;
  /** When they were last drawn in the rain, how long it had been raining then, which way they turn first, and how much later than the others they notice it. */
  private drawn = 0;
  private wetAt = 0;
  private wetSide: Side = Math.random() < 0.5 ? -1 : 1;
  private lag = Math.random() * 0.35;
  constructor(readonly id: string, private show: (moves: Moves | null) => void) {}

  private get calm() {
    return !faces.covered && (this.real?.calm() ?? true);
  }
  /** All of it is on the screen, and nothing is going on around it. */
  get free() {
    if (this.doing || !this.el || !this.calm) return false;
    const { top, bottom, width } = this.el.getBoundingClientRect();
    return width > 0 && top >= 0 && bottom <= innerHeight;
  }
  get sitting(): Sitting {
    const { x, y, width } = this.el!.getBoundingClientRect();
    return { id: this.id, outfit: this.outfit, mood: this.mood, x, y, w: width };
  }
  play(doing: Doing, after = 0) {
    this.doing = { ...doing, at: now() + after, out: false };
    faces.move(this);
  }
  /** Tickled into a sneeze, whatever else is going on. */
  tickled(side: Side) {
    this.doing = { who: this.id, act: "sneeze", side, at: now(), out: false, tickled: true };
    faces.move(this);
  }
  blinking() {
    clearTimeout(this.timer);
    const { after, twice } = faces.idle.blink();
    this.timer = window.setTimeout(() => {
      if (!document.hidden && !less.matches && blinks(this) && this.free) {
        this.shutAt = twice ? [now(), now() + 0.26] : [now()];
        faces.move(this);
      }
      this.blinking();
    }, after * 1000);
  }
  /** Back to how it always is, at once. */
  stop() {
    this.doing = null;
    this.shutAt = [];
    this.show(null);
  }
  leave() {
    clearTimeout(this.timer);
    this.stop();
  }
  /** One frame. Whether there's another. */
  step(): boolean {
    const t = now(), { doing } = this, wet = doing?.tickled ? null : this.real?.soaked();
    if (wet) {
      // Everybody at once is a lot to draw, so it's 30 times a second, and once when a remote has stopped it.
      if (t - this.drawn < 0.03 || wet.s === this.wetAt) return true;
      [this.drawn, this.wetAt, this.doing] = [t, wet.s, null];
      return this.show(wetMoves(wet.dry && this.mood === "in" ? "dry" : takesRain(this), wet.s, wet.done, this.wetSide, this.lag, this.outfit)), true;
    }
    // Something has started going on, and what's going on comes first. What came out of a sneeze is the exception, because it's their own.
    if (!doing?.out && !doing?.tickled && !this.calm) return this.stop(), false;
    if (doing && !doing.out && doing.act === "sneeze" && t - doing.at >= ACHOO) {
      doing.out = true;
      this.real?.sneeze(doing.side);
    }
    if (doing && t - doing.at >= ACTS[doing.act].takes) this.doing = null;
    this.shutAt = this.shutAt.filter((at) => t - at < BLINK);
    const lid = Math.max(0, ...this.shutAt.map((at) => blinkAt(t - at)));
    const moves = this.doing && t >= this.doing.at ? movesAt(this.doing.act, t - this.doing.at, this.doing.side, this.outfit, !this.real) : null;
    this.show(lid ? { ...moves, lid: Math.max(lid, moves?.lid ?? 0) } : moves);
    return !!this.doing || this.shutAt.length > 0;
  }
}

/** Everyone on the page. */
class Faces {
  readonly here = new Map<string, Actor>();
  idle = new Idle();
  /** Something is playing over the whole page (unveiling.tsx). Every face that's drawn again has the browser go over everything on the page, and on a phone that shows in what's playing. */
  covered = false;
  private moving = new Set<Actor>();
  private timer = 0;
  private frame = 0;
  join(a: Actor) {
    this.here.set(a.id, a);
    a.blinking();
    if (this.here.size === 1) this.wait(FIRST);
  }
  leave(a: Actor) {
    this.here.delete(a.id);
    this.moving.delete(a);
    a.leave();
    if (!this.here.size) clearTimeout(this.timer);
  }
  move(a: Actor) {
    this.moving.add(a);
    this.frame ||= requestAnimationFrame(this.step);
  }
  private step = () => {
    for (const a of this.moving) if (!a.step()) this.moving.delete(a);
    this.frame = this.moving.size ? requestAnimationFrame(this.step) : 0;
  };
  private wait(seconds: number) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.wait(this.next() ? this.idle.rest(this.here.size) : AGAIN), seconds * 1000);
  }
  private next(): boolean {
    if (document.hidden || less.matches) return false;
    const turn = this.idle.next([...this.here.values()].filter((a) => a.free).map((a) => a.sitting), now());
    if (!turn) return false;
    this.here.get(turn.who)?.play(turn);
    if (turn.then) this.here.get(turn.then.who)?.play(turn.then, turn.then.after);
    return true;
  }
}
export const faces = new Faces();

let boxes = 0;
/** What somebody's face is doing by itself right now, or null, and where to put their box's element. Nothing ever happens unless it `idles`. */
export function useIdle(idles: boolean, outfit: Dressed["outfit"], mood: Mood) {
  const [moves, show] = useState<Moves | null>(null);
  const real = useContext(RealPopcorn), ref = useRef<SVGSVGElement>(null), was = useRef<Actor | null>(null);
  useLayoutEffect(() => {
    if (!idles) return;
    const a = (was.current = new Actor(`${boxes++}`, show));
    faces.join(a);
    return () => {
      was.current = null;
      faces.leave(a);
    };
  }, [idles]);
  useLayoutEffect(() => {
    const a = was.current;
    if (!a) return;
    // What they were doing may not go with what they've just put on.
    if (a.outfit && (a.mood !== mood || !sameOutfit(a.outfit, outfit))) a.stop();
    Object.assign(a, { outfit, mood, real, el: ref.current });
    if (real) real.actor = a;
    // A box is drawn again when it starts to rain on it, and one that has only just come is, too.
    if (real?.soaked()) faces.move(a);
  });
  return { moves, ref };
}
