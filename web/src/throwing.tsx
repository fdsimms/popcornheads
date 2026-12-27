import { type ReactNode, useEffect, useReducer, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Loose, crumbsIn } from "./toss.tsx";
import { Tools, Tray } from "./tools.tsx";
import { type Room, Toss } from "../../shared/toss.ts";

// The popcorn on the pages for getting in (screens/Join.tsx), which can be pulled off and thrown. Nobody is signed in there, so there are no
// boxes to hit and nothing is sent anywhere. It flies as it does on Now (shared/toss.ts): anything marked `data-grab` gives up a piece.
// The hand vacuum waits in the corner, and there are no other tools, because there's nobody here to use them on.

const less = matchMedia("(prefers-reduced-motion: reduce)");

class Yard {
  toss = new Toss({ crumbs: (x, y, n) => crumbsIn(this.dust, x, y, n) });
  tools = new Tools(this, ["vacuum"]);
  bits = new Map<number, HTMLElement>();
  air: HTMLElement | null = null;
  dust: HTMLElement | null = null;
  draw = () => {};
  private frame = 0;
  private last = 0;

  /** Listens to the page. Answers how to stop. */
  open() {
    const taken = (e: Event) => e.target instanceof Element && !!e.target.closest("[data-grab]");
    const down = (e: PointerEvent) => {
      if (e.button || !taken(e)) return;
      e.preventDefault();
      this.ready();
      this.toss.pick(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse", "butter");
      this.wake();
    };
    // Or a finger on the popcorn would scroll the page instead. A drawing can't be told that with `touch-action`.
    const touch = (e: TouchEvent) => taken(e) && e.preventDefault();
    const move = (e: PointerEvent) => {
      this.tools.move(e);
      this.toss.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    };
    const up = (e: PointerEvent) => {
      this.tools.release(e);
      this.toss.release(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.type === "pointercancel");
    };
    const moved = () => this.wake();
    let scrolledTo = scrollY;
    const scrolled = () => {
      const by = scrollY - scrolledTo;
      scrolledTo = scrollY;
      this.toss.still = less.matches;
      this.toss.jolt(by);
      moved();
    };
    addEventListener("pointerdown", down);
    addEventListener("touchstart", touch, { passive: false });
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("scroll", scrolled, { passive: true });
    addEventListener("resize", moved);
    // The form growing or shrinking moves what's lying on it. This also puts the vacuum in its place to begin with.
    const size = new ResizeObserver(moved);
    size.observe(document.body);
    return () => {
      removeEventListener("pointerdown", down);
      removeEventListener("touchstart", touch);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("scroll", scrolled);
      removeEventListener("resize", moved);
      size.disconnect();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    };
  }

  room(): Room {
    const w = this.air?.clientWidth ?? innerWidth, floor = this.air?.clientHeight ?? innerHeight;
    // Only with the form beside the box does its top catch popcorn. On a phone what lies there would be over the name.
    const form = document.querySelector(".carton .whole")?.getBoundingClientRect().width ? document.querySelector(".carton > .dark")?.getBoundingClientRect() : undefined;
    return { w, floor, shelf: form ? { y: form.top, left: form.left + 20, right: form.right - 20 } : null, tray: this.tools.corner(w), boxes: new Map() };
  }
  /** Pieces are about as big as the ones they're pulled from: the whole box beside the form, or else the top of one across the page. */
  private ready() {
    const whole = document.querySelector(".carton .whole")?.getBoundingClientRect(), wide = document.querySelector(".carton .bigbox")?.getBoundingClientRect();
    const k = whole?.width ? Math.min(whole.width / 540, whole.height / 724) : (wide?.width ?? 390) / 390;
    this.toss.size = Math.max(1.4, Math.min(3, (k * 33) / 12));
    this.toss.reach = 1.125;
    this.toss.still = less.matches;
    this.toss.place(this.room());
  }

  wake() {
    if (this.frame) return;
    this.toss.still = less.matches;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }
  private next = (now: number) => {
    const { toss } = this;
    const dt = Math.max(0.001, Math.min(0.034, (now - this.last) / 1000));
    this.last = now;
    const room = this.room();
    toss.place(room);
    this.tools.run(dt, room);
    toss.tick(dt);
    if (toss.stale) {
      toss.stale = false;
      flushSync(this.draw);
    }
    // From the bottom of the window, as on Now (toss.tsx).
    for (const b of toss.bits) {
      const el = this.bits.get(b.id);
      if (el) el.style.transform = `translate(${b.x}px, ${b.y - room.floor}px) rotate(${b.turn}rad) scale(${b.scale})`;
    }
    const moving = this.tools.draw(dt, room, room.floor);
    this.frame = toss.settled && !moving && !toss.stale ? 0 : requestAnimationFrame(this.next);
  };

  press(e: { button: number; pointerId: number; clientX: number; clientY: number; timeStamp: number; pointerType: string; preventDefault: () => void }, what: { bit: number } | { box: string }) {
    if (e.button) return;
    e.preventDefault();
    this.toss.place(this.room());
    this.toss.press(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse", what);
    this.wake();
  }
}

export function Throwing(): ReactNode {
  const [yard] = useState(() => new Yard());
  const [, draw] = useReducer((n: number) => n + 1, 0);
  yard.draw = draw;
  useEffect(() => yard.open(), [yard]);
  return (
    <>
      {createPortal(
        <div className="air" aria-hidden="true" ref={(el) => void (yard.air = el)}>
          {yard.toss.bits.map((b) => <Loose key={b.id} id={b.id} v={b.drawn} popped={b.popped} half={b.half} flavor={b.flavor} held={b.held} size={yard.toss.size} stage={yard} />)}
          <div ref={(el) => void (yard.dust = el)} />
        </div>,
        document.body,
      )}
      {createPortal(<Tray tools={yard.tools} inside={yard.toss.inside} load={yard.toss.load} hats={[]} clinging={yard.toss.clinging} />, document.body)}
    </>
  );
}
