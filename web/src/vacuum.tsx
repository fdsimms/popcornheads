import { useEffect, useRef, useState } from "react";
import { Art } from "./art.tsx";
import { CREAM, CYAN, GOLD, HAIR, RED, THIN, bit, looseArt, num, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import { GRIPPING } from "./outlast.ts";
import { hatAlone } from "./parts.ts";
import type { Mood } from "../../shared/boxes.ts";
import { type Outfit, hairOf, sitsOf } from "../../shared/outfit.ts";
import { type Flavor, seatOf } from "../../shared/pile.ts";
import { type Room, TIPPED, type Toss } from "../../shared/toss.ts";

// The hand vacuum on Now (toss.tsx), which comes out when there's a lot of popcorn lying about. While it waits it lies flat on the floor, among
// what it's there for (the owner's choice, 27 December 2026, over waiting tipped above it, poking in from the edge, or sitting in a round button).
// Taken hold of, it tips: its mouth is below the finger and to the left, pointing down at the popcorn, so what it's taking can be seen. What it does to the popcorn is in shared/toss.ts.

/** Where the mouth goes from the finger, and where it waits from the bottom right corner of the room. */
const AHEAD = [-48, 56] as const, WAITS = [-96, -17] as const;
/** Where the mouth is in the button, from its top left corner (styles.css). */
const GRIP = [14, 80] as const;

const less = matchMedia("(prefers-reduced-motion: reduce)");

interface Holder { toss: Toss; wake: () => void; room: () => Room }

export class HandVacuum {
  el: HTMLElement | null = null;
  /** The finger on it: where it is, and how far the mouth is from it, which eases to `AHEAD` so it doesn't jump when it's taken. */
  private hand: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private stage: Holder;
  constructor(stage: Holder) {
    this.stage = stage;
  }

  private home({ w, floor }: Room): [number, number] {
    return [w + WAITS[0], floor + WAITS[1]];
  }
  press(pointer: number, x: number, y: number) {
    // From where it is on the page: the styles lift it over a message.
    const r = this.el!.firstElementChild!.getBoundingClientRect();
    this.hand = { id: pointer, x, y, dx: r.x + GRIP[0] - x, dy: r.y + GRIP[1] - y };
    this.stage.wake();
  }
  move(pointer: number, x: number, y: number) {
    if (this.hand?.id === pointer) Object.assign(this.hand, { x, y });
  }
  release(pointer: number) {
    if (this.hand?.id !== pointer) return;
    this.hand = null;
    this.stage.toss.vacuumOff();
    this.stage.wake();
  }
  all() {
    this.stage.toss.vacuumAll();
    this.stage.wake();
  }
  /** Each frame, before anything moves. */
  run(dt: number, room: Room) {
    const h = this.hand;
    if (!h) return;
    const k = Math.min(1, dt * 14);
    h.dx += (AHEAD[0] - h.dx) * k;
    h.dy += (AHEAD[1] - h.dy) * k;
    // Never so far off the left that it can't be seen.
    this.stage.toss.vacuum(Math.max(12, h.x + h.dx), Math.min(room.floor - 14, h.y + h.dy));
  }
  draw(room: Room, tall: number) {
    if (!this.el) return;
    // On its way out, it goes from wherever it was let go of.
    if (!this.stage.toss.cluttered) return this.el.classList.remove("running");
    const h = this.hand, [x, y] = h ? [Math.max(12, h.x + h.dx), Math.min(room.floor - 14, h.y + h.dy)] : this.home(room);
    // From the bottom of the window, as the loose popcorn is.
    this.el.style.transform = `translate(${x}px, ${y - tall}px)`;
    this.el.classList.toggle("running", !!h);
    this.el.classList.toggle("resting", !h);
  }
}

// Drawn lying flat with the mouth at 0, 0, then tipped so it points down and to the left. While it waits, the styles turn it back.
const WIND = ["M-8 -9q-5 -2 -9 -6", "M-10 0q-6 0 -11 0", "M-8 9q-5 2 -9 6"].map((d) => pen(d, 2.6, CREAM));
const HANDLE = strap("M54 -15C54 -35 85 -33 82 -8", 7, "#6A3F86", THIN);
const NOZZLE = solid("M0 -13Q-3 0 0 13L27 9V-9Z", "#6A3F86", THIN) + pen("M5 -8V8", 2, "#2B1020", 0.45);
const CUP = solid(tile(24, -16, 30, 32, 9), "#BFE9F7", THIN);
/** What can be seen through it. */
const GLASS = `<clipPath id="cup"><path d="${tile(26, -14, 26, 28, 7)}"/></clipPath>`;
const SHINE = pen("M30 -10h9", 3, CREAM);
const MOTOR = solid("M50 -17H70Q84 -15 84 0Q84 15 70 17H50Z", RED) + bit(oval(64, -7, 3.4), GOLD) + pen("M62 4h12M62 9h9", 2.2, "#2B1020", 0.45) + solid(tile(48, -17, 7, 34, 3), CYAN, HAIR);
/** Where each piece it has taken sits in the cup. */
const INSIDE = [[31, 8], [41, 9], [48, 6], [34, 0], [44, 0], [39, -6], [47, -6]] as const;

/** Where hats sit in the cup, in front of the popcorn: one, two or three of them. Any more than that aren't seen. */
const HATS = [[[39, 0]], [[33, 3], [45, -3]], [[32, 4], [46, 4], [39, -5]]] as const;
/** How wide and how tall one can be in there. */
const ROOMY = [23, 23] as const;
interface Hatted { outfit: Outfit; mood: Mood }
const kept = (hats: Hatted[]) => {
  const seen = hats.slice(0, HATS.length);
  const drawn = seen.map(({ outfit, mood }, i) => {
    // They can have put on something else just now, and then theirs is about to be gone from here.
    const { size } = sitsOf(outfit.hat);
    if (!size) return "";
    const fits = Math.min(ROOMY[0] / (size[0] * 2), ROOMY[1] / size[1]) * (seen.length > 1 ? 0.7 : 1);
    // Upright while the vacuum is tipped.
    return turn(`translate(${HATS[seen.length - 1][i].join(" ")}) rotate(${TIPPED}) scale(${num(fits)})`, hatAlone(outfit, seatOf(hairOf(outfit), mood)[2]));
  }).join("");
  return drawn && `${GLASS}<g clip-path="url(#cup)">${drawn}</g>`;
};

/** `out` is whether there's a use for it. When that ends it stays long enough to be seen leaving, with what it had caught (styles.css). `hats` are the ones inside it. `clinging` is the hands of whatever hangs from its rim, which go in front of it. */
export function Vacuum({ tool, out, inside, hats, clinging }: { tool: HandVacuum; out: boolean; inside: { flavor: Flavor; popped: boolean }[]; hats: Hatted[]; clinging: Toss["clinging"] }) {
  const [here, setHere] = useState(out);
  if (out && !here) setHere(true);
  const had = useRef(inside);
  if (out) had.current = inside;
  // It swells when a hat goes in, and again when they all come out.
  const drawing = useRef<SVGSVGElement>(null), many = useRef(0);
  useEffect(() => {
    if (out && many.current !== hats.length) drawing.current?.animate([{ scale: 1 }, { scale: 1.22, offset: 0.35 }, { scale: 0.95, offset: 0.7 }, { scale: 1 }], 280);
    many.current = hats.length;
  }, [out, hats.length]);
  if (!out && (!here || less.matches)) return null;
  const caught = had.current.map((p, i) => turn(`translate(${INSIDE[i].join(" ")}) scale(.55)`, p.popped ? looseArt(p.flavor, i) : bit(oval(0, 0, 8), GOLD))).join("");
  // Only the top one while something hangs there, or they'd go across its face.
  const wind = WIND.slice(0, clinging.length ? 1 : 3).join("");
  const hands = clinging.map(({ along, k }) => turn(`translate(0 ${along}) scale(${num(k)})`, GRIPPING)).join("");
  return (
    <div
      // Left to React, so it mustn't change the classes `draw` puts here.
      data-leaving={out ? undefined : ""}
      className="vacuum"
      ref={(el) => {
        tool.el = el;
        el?.style.setProperty("--tipped", `${TIPPED}deg`);
      }}
      onAnimationEnd={(e) => e.animationName === "vacuum-out" && setHere(false)}
    >
      <button
        type="button"
        aria-label="Vacuum up the loose popcorn"
        onPointerDown={(e) => {
          if (e.button) return;
          e.preventDefault();
          tool.press(e.pointerId, e.clientX, e.clientY);
        }}
        onTouchEnd={(e) => e.preventDefault()}
        onClick={(e) => e.detail === 0 && tool.all()}
      >
        <svg viewBox="0 0 1 1" aria-hidden="true" ref={drawing}>
          <Art svg={turn(`rotate(${-TIPPED})`, wind)} className="wind" />
          <Art svg={turn(`rotate(${-TIPPED})`, HANDLE + NOZZLE + CUP + caught + kept(hats) + SHINE + MOTOR + hands)} className="body" />
        </svg>
      </button>
    </div>
  );
}
