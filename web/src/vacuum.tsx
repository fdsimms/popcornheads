import { Art } from "./art.tsx";
import { CREAM, CYAN, GOLD, HAIR, RED, THIN, bit, looseArt, oval, pen, solid, strap, tile, turn } from "./draw.ts";
import type { Flavor } from "../../shared/pile.ts";
import type { Room, Toss } from "../../shared/toss.ts";

// The hand vacuum on Now (toss.tsx), which comes out when there's a lot of popcorn lying about. It's taken by the handle and its mouth goes
// ahead of the finger, up and to the left, so what it's taking can be seen. What it does to the popcorn is in shared/toss.ts.

/** Where the mouth goes from the finger, and where it waits from the bottom right corner of the room. */
const AHEAD = [-58, -48] as const, WAITS = [-96, -62] as const;
/** Where the mouth is in the button, from its top left corner (styles.css). */
const GRIP = [14, 20] as const;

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
    // It has gone, with a finger still on it: the last piece is in.
    if (h && !this.stage.toss.cluttered) this.hand = null;
    if (!this.hand || !h) return;
    const k = Math.min(1, dt * 14);
    h.dx += (AHEAD[0] - h.dx) * k;
    h.dy += (AHEAD[1] - h.dy) * k;
    // Never so far off the left that it can't be seen.
    this.stage.toss.vacuum(Math.max(12, h.x + h.dx), Math.min(room.floor - 14, h.y + h.dy));
  }
  draw(room: Room, tall: number) {
    if (!this.el) return;
    const h = this.hand, [x, y] = h ? [Math.max(12, h.x + h.dx), Math.min(room.floor - 14, h.y + h.dy)] : this.home(room);
    // From the bottom of the window, as the loose popcorn is.
    this.el.style.transform = `translate(${x}px, ${y - tall}px)`;
    this.el.classList.toggle("running", !!h);
    this.el.classList.toggle("resting", !h);
  }
}

// Drawn lying flat with the mouth at 0, 0, then tipped so it points up and to the left.
const WIND = ["M-8 -9q-5 -2 -9 -6", "M-10 0q-6 0 -11 0", "M-8 9q-5 2 -9 6"].map((d) => pen(d, 2.6, CREAM)).join("");
const HANDLE = strap("M54 -15C54 -35 85 -33 82 -8", 7, "#6A3F86", THIN);
const NOZZLE = solid("M0 -13Q-3 0 0 13L27 9V-9Z", "#6A3F86", THIN) + pen("M5 -8V8", 2, "#2B1020", 0.45);
const CUP = solid(tile(24, -16, 30, 32, 9), "#BFE9F7", THIN);
const SHINE = pen("M30 -10h9", 3, CREAM);
const MOTOR = solid("M50 -17H70Q84 -15 84 0Q84 15 70 17H50Z", RED) + bit(oval(64, -7, 3.4), GOLD) + pen("M62 4h12M62 9h9", 2.2, "#2B1020", 0.45) + solid(tile(48, -17, 7, 34, 3), CYAN, HAIR);
/** Where each piece it has taken sits in the cup. */
const INSIDE = [[31, 8], [41, 9], [48, 6], [34, 0], [44, 0], [39, -6], [47, -6]] as const;

export function Vacuum({ tool, inside }: { tool: HandVacuum; inside: { flavor: Flavor; popped: boolean }[] }) {
  const caught = inside.map((p, i) => turn(`translate(${INSIDE[i].join(" ")}) scale(.55)`, p.popped ? looseArt(p.flavor, i) : bit(oval(0, 0, 8), GOLD))).join("");
  return (
    <div className="vacuum" ref={(el) => void (tool.el = el)}>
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
        <svg viewBox="0 0 1 1" aria-hidden="true">
          <Art svg={turn("rotate(38)", WIND)} className="wind" />
          <Art svg={turn("rotate(38)", HANDLE + NOZZLE + CUP + caught + SHINE + MOTOR)} className="body" />
        </svg>
      </button>
    </div>
  );
}
