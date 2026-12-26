import { type PointerEvent as Press, type ReactNode, memo, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ApiError, api } from "./api.ts";
import { useApp } from "./app.tsx";
import { Box, Corn } from "./popcorn.tsx";
import { People } from "./ui.tsx";
import type { Mood } from "../../shared/boxes.ts";
import { MOST_WAITING, Toss, hitText, type Room } from "../../shared/toss.ts";
import type { Person, State } from "../../shared/types.ts";

// The boxes on Now, whose popcorn can be pulled off and thrown. What happens to it is worked out in shared/toss.ts. This finds where
// things are on the page, passes on fingers and the mouse, and draws it all once a frame until everything is still.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** Hits that have landed on this screen. The server is told, but an answer already on its way can still have them. */
const landed = new Set<string>();

class Stage {
  toss = new Toss({ hit: (id) => this.hit(id), crumbs: (x, y, n) => this.crumbs(x, y, n) });
  /** The elements everything is drawn in. */
  boxes = new Map<string, HTMLElement>();
  rocks = new Map<string, HTMLElement>();
  bits = new Map<number, HTMLElement>();
  air: HTMLElement | null = null;
  dust: HTMLElement | null = null;
  me = "";
  draw = () => {};
  private frame = 0;
  private last = 0;
  private scrolled = 0;
  private timers: number[] = [];
  /** Who has been hit since the server was last told. */
  private hits = new Map<string, number>();
  private telling = 0;

  /** Listens to the page. Answers how to stop. */
  open() {
    const move = (e: PointerEvent) => {
      this.toss.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    };
    const up = (e: PointerEvent) => {
      this.toss.release(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.type === "pointercancel");
    };
    const scroll = () => {
      const by = scrollY - this.scrolled;
      this.scrolled = scrollY;
      if (!this.toss.bits.length) return;
      this.toss.place(this.room());
      this.toss.jolt(by);
      this.wake();
    };
    const resize = () => {
      if (this.toss.bits.length) this.wake();
    };
    const leave = () => document.visibilityState === "hidden" && this.tell(true);
    this.scrolled = scrollY;
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("resize", resize);
    document.addEventListener("visibilitychange", leave);
    // Something above the boxes opening or loading moves them too.
    const size = new ResizeObserver(resize);
    size.observe(document.body);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("scroll", scroll);
      removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", leave);
      size.disconnect();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.timers.forEach(clearTimeout);
      this.tell(true);
    };
  }

  private room(): Room {
    const nav = document.querySelector(".nav")?.getBoundingClientRect();
    const tall = this.air?.clientHeight ?? innerHeight;
    const boxes: Room["boxes"] = new Map();
    let ticket: DOMRect | undefined;
    for (const [id, el] of this.boxes) {
      const { x, y, width } = el.getBoundingClientRect(), k = width / 120;
      // The drawing starts a little above its 0.
      boxes.set(id, { x, y: y + 4 * k, k });
      ticket ??= el.closest(".ticket")?.getBoundingClientRect();
    }
    return {
      w: this.air?.clientWidth ?? innerWidth,
      // The tabs are along the bottom of a phone, and along the top of a wide window.
      floor: nav && nav.top > tall / 2 ? nav.top : tall,
      shelf: ticket ? { y: ticket.top, left: ticket.left + 6, right: ticket.right - 6 } : null,
      boxes,
    };
  }
  onScreen(id: string) {
    const el = this.boxes.get(id)?.getBoundingClientRect();
    return !!el && el.top >= 0 && el.bottom <= this.room().floor;
  }

  // ===== Drawing =====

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
    toss.place(this.room());
    toss.tick(dt);
    // Straight away, so a piece is never gone from the air before it's drawn in the box, or the other way round.
    if (toss.stale) {
      toss.stale = false;
      flushSync(this.draw);
    }
    // Where things are changes every frame, so it goes past React.
    for (const b of toss.bits) {
      const el = this.bits.get(b.id);
      if (el) el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.turn}rad) scale(${b.scale})`;
    }
    for (const [id, el] of this.rocks) {
      const t = toss.tubs.get(id);
      const lean = Math.max(-0.5, Math.min(0.5, t?.rock ?? 0)), squash = Math.max(-0.25, Math.min(0.25, t?.squash ?? 0));
      el.style.transform = Math.abs(lean) + Math.abs(squash) > 0.002 ? `rotate(${lean}rad) scale(${1 + squash * 0.7}, ${1 - squash})` : "";
    }
    this.frame = toss.settled ? 0 : requestAnimationFrame(this.next);
  };
  private crumbs(x: number, y: number, howMany: number) {
    for (let i = 0; i < howMany; i++) {
      const c = document.createElement("i"), size = 4 + Math.random() * 3, dx = Math.random() * 68 - 34, dy = Math.random() * -34;
      c.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
      this.dust?.append(c);
      c.animate(
        [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px)`, offset: 0.4 }, { transform: `translate(${dx * 1.4}px, ${dy + 60}px)`, opacity: 0 }],
        { duration: 520, easing: "ease-out" },
      ).onfinish = () => c.remove();
    }
  }

  // ===== Hands =====

  press(e: Press, what: { box: string } | { bit: number }) {
    if (e.button) return;
    e.preventDefault();
    this.toss.place(this.room());
    this.toss.press(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse", what);
    this.wake();
  }
  hop(id: string) {
    this.toss.place(this.room());
    this.toss.hop(id);
    this.wake();
  }

  // ===== Hits =====

  private hit(id: string) {
    if (id === this.me) return;
    this.hits.set(id, Math.min(MOST_WAITING, (this.hits.get(id) ?? 0) + 1));
    // A few at a time, not a request for each.
    this.telling ||= window.setTimeout(() => this.tell(), 1500);
  }
  private tell(last = false) {
    clearTimeout(this.telling);
    this.telling = 0;
    for (const [id, pieces] of this.hits) {
      this.hits.delete(id);
      // It's only popcorn, so nothing is said when it doesn't get there. With no connection it goes with the next one.
      api<State>("POST", `/people/${id}/hit`, { pieces }, last).catch((e) => {
        if (e instanceof ApiError && !e.status) this.hits.set(id, Math.min(MOST_WAITING, pieces + (this.hits.get(id) ?? 0)));
      });
    }
  }
  /** Throws what they were hit with at their own box, then calls `after`. */
  pelt(pieces: number, after: () => void) {
    const later = (ms: number, what: () => void) => this.timers.push(window.setTimeout(what, ms));
    if (less.matches) return after();
    for (let i = 0; i < pieces; i++) later(i * 170, () => (this.toss.arrive(this.me, i), this.wake()));
    later(pieces * 170 + 700, after);
  }
}

/** Everyone's box, as in `People`, with popcorn to pull off and throw. When it hits someone, it hits them too the next time they're here. */
export function TossRow({ mood, word, size = "4rem" }: { mood: (p: Person) => Mood; word?: (p: Person) => string; size?: string }) {
  const { s, say, name } = useApp();
  const [stage] = useState(() => new Stage());
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const { toss } = stage;
  const people = s.people.map((p) => ({ id: p.id, box: p.box, mood: mood(p) }));

  useEffect(() => stage.open(), [stage]);
  useLayoutEffect(() => {
    stage.me = s.me.id;
    stage.draw = draw;
    toss.seat(people);
    if (toss.stale) stage.wake();
  }, [people.map((p) => `${p.id} ${p.box} ${p.mood}`).join(), s.me.id]);

  // What they were hit with waits until their own box has been on the screen for a moment, so they see it land.
  const hits = s.hits.filter((h) => !landed.has(h.id));
  const latest = useRef(hits);
  latest.current = hits;
  const waiting = hits.length > 0;
  useEffect(() => {
    if (!waiting) return;
    let looks = 0;
    const timer = setInterval(() => {
      looks = document.visibilityState === "visible" && stage.onScreen(stage.me) ? looks + 1 : 0;
      if (looks < 2) return;
      looks = 0;
      const now = latest.current.filter((h) => !landed.has(h.id));
      if (!now.length) return;
      for (const h of now) landed.add(h.id);
      const pieces = now.reduce((sum, h) => sum + h.pieces, 0);
      stage.pelt(pieces, () => {
        say(hitText([...new Set(now.map((h) => h.from))].map((id) => name(id)), pieces));
        // If this doesn't get there, it lands again another time.
        void api<State>("POST", "/hits/seen", { ids: now.map((h) => h.id) }).catch(() => {});
      });
    }, 400);
    return () => clearInterval(timer);
  }, [waiting, stage]);

  const box = (p: Person, m: Mood): ReactNode => {
    const t = toss.tubs.get(p.id), mine = p.id === s.me.id;
    const grab = { className: "grab", onPointerDown: (e: Press) => stage.press(e, { box: p.id }) };
    return (
      <div className="tosser" style={{ width: `min(100%, ${size})` }} ref={(el) => void (el ? stage.boxes.set(p.id, el) : stage.boxes.delete(p.id))}>
        <div ref={(el) => void (el ? stage.rocks.set(p.id, el) : stage.rocks.delete(p.id))}>
          <Drawn key={m} box={p.box} mood={m} size="100%" pop={mine} look={t?.mood === m && t.box === p.box ? t.look : undefined} />
        </div>
        {/* What a finger lands on: the popcorn, and a little round it. Throwing takes a hand, so only their own box is a stop for a keyboard, where one hops out. */}
        {m !== "out" && (mine ? <button type="button" aria-label="Take a piece of popcorn from your box" onClick={(e) => e.detail === 0 && stage.hop(p.id)} {...grab} /> : <div {...grab} />)}
      </div>
    );
  };
  return (
    <>
      <People mood={mood} word={word} draw={box} />
      {createPortal(
        <div className="air" aria-hidden="true" ref={(el) => void (stage.air = el)}>
          {toss.bits.map((b) => <Loose key={b.id} id={b.id} popped={b.popped} held={b.held} size={toss.size} stage={stage} />)}
          <div ref={(el) => void (stage.dust = el)} />
        </div>,
        document.body,
      )}
    </>
  );
}
const Drawn = memo(Box);

/** A piece that's been pulled off. A tap eats it, and that tap doesn't also press whatever it was lying on. */
const Loose = memo(function Loose({ id, popped, held, size, stage }: { id: number; popped: boolean; held: boolean; size: number; stage: Stage }) {
  return (
    <div className={held ? "bit held" : "bit"} ref={(el) => void (el ? stage.bits.set(id, el) : stage.bits.delete(id))} onPointerDown={(e) => stage.press(e, { bit: id })} onTouchEnd={(e) => e.preventDefault()}>
      <Corn popped={popped} v={id} size={`${(popped ? 31 : 25) * size}px`} />
    </div>
  );
});
