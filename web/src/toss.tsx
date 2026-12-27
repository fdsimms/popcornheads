import { type PointerEvent as Press, type ReactNode, createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useApp } from "./app.tsx";
import { Box, Corn, CrabAlone, HatAlone, NOBODY } from "./popcorn.tsx";
import { landed, saw, send, useVolleys } from "./thrown.ts";
import { People } from "./ui.tsx";
import type { Mood } from "../../shared/boxes.ts";
import { poseOf } from "../../shared/hat.ts";
import { hairOf } from "../../shared/outfit.ts";
import type { Flavor } from "../../shared/pile.ts";
import type { Thrown } from "../../shared/thrown.ts";
import { type Room, type Seated, Toss, WIDE, hitText } from "../../shared/toss.ts";
import type { Person, State } from "../../shared/types.ts";

// The boxes on Now, whose popcorn can be pulled off and thrown. What happens to it is worked out in shared/toss.ts. This finds where
// things are on the page, passes on fingers and the mouse, and draws it all once a frame until everything is still.
//
// Everyone can be there twice, in the front row and on the ticket. Popcorn goes from either to either, and a hit on one is a hit on them.
//
// A hit goes to everyone else who has the app open (thrown.ts), and is played again there.

const less = matchMedia("(prefers-reduced-motion: reduce)");
const keyOf = (row: string, person: string) => `${row}/${person}`;
const personOf = (key: string) => key.slice(key.indexOf("/") + 1);
const rowOf = (key: string) => key.slice(0, key.indexOf("/"));
/** How long after each other pieces that were sent together are thrown, in milliseconds. */
const EACH = 90;

class Stage {
  toss = new Toss({
    hit: (key, b, { popped, ...hit }) => {
      const to = personOf(key);
      if (to !== this.me) send([{ to, from: b.from && personOf(b.from), popped, flavor: b.flavor, piece: b.id, hit: { row: rowOf(key), ...hit } }]);
    },
    crumbs: (x, y, n) => this.crumbs(x, y, n),
  });
  /** Whose boxes are on the page, from the top down. */
  private sitting = new Map<string, Omit<Seated, "id">>();
  /** The elements everything is drawn in. */
  boxes = new Map<string, HTMLElement>();
  rocks = new Map<string, HTMLElement>();
  bits = new Map<number, HTMLElement>();
  fallen = new Map<string, HTMLElement>();
  air: HTMLElement | null = null;
  dust: HTMLElement | null = null;
  me = "";
  draw = () => {};
  /** How tall the window is. */
  private tall = 0;
  private frame = 0;
  private last = 0;
  private timers: number[] = [];

  /** Listens to the page. Answers how to stop. */
  open() {
    const move = (e: PointerEvent) => {
      this.toss.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    };
    const up = (e: PointerEvent) => {
      this.toss.release(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.type === "pointercancel");
    };
    const moved = () => {
      if (this.toss.bits.length) this.wake();
    };
    let scrolledTo = scrollY;
    const scrolled = () => {
      const by = scrollY - scrolledTo;
      scrolledTo = scrollY;
      this.toss.still = less.matches;
      this.toss.jolt(by);
      moved();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("scroll", scrolled, { passive: true });
    addEventListener("resize", moved);
    // Something above the boxes opening or loading moves them too.
    const size = new ResizeObserver(moved);
    size.observe(document.body);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("scroll", scrolled);
      removeEventListener("resize", moved);
      size.disconnect();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.timers.forEach(clearTimeout);
    };
  }

  private room(): Room {
    const nav = document.querySelector<HTMLElement>(".nav");
    const tall = (this.tall = this.air?.clientHeight ?? innerHeight);
    const boxes: Room["boxes"] = new Map();
    let ticket: DOMRect | undefined;
    for (const [id, el] of this.boxes) {
      const { x, y, width } = el.getBoundingClientRect(), k = width / WIDE;
      // The drawing starts a little above and to the left of its 0.
      boxes.set(id, { x: x + 2 * k, y: y + 8 * k, k });
      ticket ??= el.closest(".ticket")?.getBoundingClientRect();
    }
    return {
      w: this.air?.clientWidth ?? innerWidth,
      // The tabs are fixed along the bottom of a phone, and along the top of a wide window. Only their height is asked, never where they are,
      // which a phone can answer wrongly while the page is pulled past one of its ends.
      floor: nav && getComputedStyle(nav).position === "fixed" ? tall - nav.offsetHeight : tall,
      shelf: ticket ? { y: ticket.top, left: ticket.left + 6, right: ticket.right - 6 } : null,
      boxes,
    };
  }
  /** Somebody's box, when all of one is in view: the one in `row` if there's a choice. */
  find(person: string, row?: string) {
    const { floor } = this.room();
    const inView = [...this.boxes].filter(([key, el]) => {
      const { top, bottom } = el.getBoundingClientRect();
      return personOf(key) === person && top >= 0 && bottom <= floor;
    });
    return (inView.find(([key]) => rowOf(key) === row) ?? inView[0])?.[0] ?? null;
  }
  sit(key: string, who: Omit<Seated, "id"> | null) {
    if (who) this.sitting.set(key, who);
    else this.sitting.delete(key);
    this.toss.seat([...this.sitting].map(([id, w]) => ({ id, ...w })));
    if (this.toss.stale) this.wake();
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
    // Where things are changes every frame, so it goes past React. It's from the bottom of the window, as the tabs are, so when a phone's
    // browser puts its own bars away, what's lying on the tabs moves with them by itself instead of a frame behind.
    for (const b of toss.bits) {
      const el = this.bits.get(b.id);
      if (el) el.style.transform = `translate(${b.x}px, ${b.y - this.tall}px) rotate(${b.turn}rad) scale(${b.scale})`;
    }
    for (const { key, loose } of toss.fallen) {
      const el = this.fallen.get(key);
      if (!el) continue;
      el.style.transform = `translate(${loose.x}px, ${loose.y - this.tall}px) rotate(${loose.turn}rad)`;
      // Only an animal is drawn differently for it (styles.css).
      el.dataset.pose = poseOf(loose);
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
  hop(key: string) {
    this.toss.place(this.room());
    this.toss.hop(key);
    this.wake();
  }

  // ===== Hits =====

  private later(ms: number, what: () => void) {
    this.timers.push(window.setTimeout(what, ms));
  }
  /** Throws what they were hit with at one of their own boxes, then calls `after`. `from` is the popcorn of whoever threw each. */
  pelt(key: string, from: Flavor[], after: () => void) {
    const pieces = from.length;
    if (less.matches) return after();
    from.forEach((flavor, i) => this.later(i * 170, () => (this.toss.arrive(key, i, flavor), this.wake())));
    this.later(pieces * 170 + 700, after);
  }
  /** Somebody is throwing right now. What hits a box that isn't in view isn't shown. */
  play(by: string, thrown: Thrown[]) {
    if (less.matches) return;
    thrown.forEach((t, i) => this.later(i * EACH, () => {
      const to = this.find(t.to ?? by, t.hit?.row), row = to ? rowOf(to) : undefined;
      if (!to) return;
      this.toss.place(this.room());
      if (t.to === null) this.toss.hop(to);
      else this.toss.replay({ ...t, of: `${by} ${t.piece}`, by: this.find(by, row), from: t.from && this.find(t.from, row), to });
      this.wake();
    }));
  }
}

const Around = createContext<{ stage: Stage; drawn: number } | null>(null);

/** Goes around a screen whose boxes have popcorn to throw. When it hits someone, it hits them on their own phone too: now if they're here, or else the next time they are. */
export function Tossing({ children }: { children: ReactNode }) {
  const { s, say, name, person } = useApp();
  const [stage] = useState(() => new Stage());
  const [drawn, draw] = useReducer((n: number) => n + 1, 0);
  const around = useMemo(() => ({ stage, drawn }), [stage, drawn]);
  stage.me = s.me.id;
  stage.draw = draw;
  useEffect(() => stage.open(), [stage]);

  /** Thrown at them just now, with their own box out of view. */
  const [missed, setMissed] = useState<State["hits"]>([]);
  /** Who has hit them while they're here. They're told the first time. After that they can see it, unless nothing moves. */
  const told = useRef(new Set<string>());
  const news = useRef<string[]>([]);
  const tell = useRef(() => {});
  tell.current = () => {
    const by = news.current.splice(0);
    say(hitText([...new Set(by)].map((id) => name(id)), by.length));
  };
  useVolleys(true, (v) => {
    const at = v.thrown.filter((t) => t.to === stage.me), { saved } = v;
    const here = less.matches || stage.find(stage.me) !== null;
    stage.play(v.by, here ? v.thrown : v.thrown.filter((t) => !at.includes(t)));
    if (!at.length) return;
    if (!here) return void (saved && setMissed((old) => [...old, { id: saved, from: v.by, pieces: at.length }]));
    if (saved) saw([saved]);
    if (told.current.has(v.by) && !less.matches) return;
    told.current.add(v.by);
    if (!news.current.length) setTimeout(() => tell.current(), 1000);
    news.current.push(...at.map(() => v.by));
  });

  // What they were hit with waits until their own box has been on the screen for a moment, so they see it land.
  const hits = [...s.hits, ...missed.filter((h) => !s.hits.some((o) => o.id === h.id))].filter((h) => !landed.has(h.id));
  const latest = useRef(hits);
  latest.current = hits;
  const waiting = hits.length > 0;
  useEffect(() => {
    if (!waiting) return;
    let looks = 0;
    const timer = setInterval(() => {
      const mine = document.visibilityState === "visible" ? stage.find(stage.me) : null;
      looks = mine ? looks + 1 : 0;
      if (!mine || looks < 2) return;
      looks = 0;
      const now = latest.current.filter((h) => !landed.has(h.id));
      if (!now.length) return;
      for (const h of now) landed.add(h.id);
      const from = now.flatMap((h) => Array<Flavor>(h.pieces).fill((person(h.from) ?? NOBODY).outfit.flavor));
      stage.pelt(mine, from, () => {
        say(hitText([...new Set(now.map((h) => h.from))].map((id) => name(id)), from.length));
        saw(now.map((h) => h.id));
      });
    }, 400);
    return () => clearInterval(timer);
  }, [waiting, stage]);

  return (
    <Around.Provider value={around}>
      {children}
      {createPortal(
        <div className="air" aria-hidden="true" ref={(el) => void (stage.air = el)}>
          {stage.toss.fallen.map(({ key, box, mood, crab, loose: { k } }) => (
            <div key={key} className="fallen" ref={(el) => void (el ? stage.fallen.set(key, el) : stage.fallen.delete(key))}>
              {crab ? <CrabAlone crab={crab} size={k * WIDE} /> : <HatAlone outfit={(person(personOf(box)) ?? NOBODY).outfit} mood={mood} size={k * WIDE} />}
            </div>
          ))}
          {stage.toss.bits.map((b) => <Loose key={b.id} id={b.id} popped={b.popped} flavor={b.flavor} held={b.held} size={stage.toss.size} stage={stage} />)}
          <div ref={(el) => void (stage.dust = el)} />
        </div>,
        document.body,
      )}
    </Around.Provider>
  );
}

/** Someone's box, with popcorn to pull off and throw, inside `Tossing`. `row` says which of their boxes it is. */
export function TossBox({ row, p, mood, size }: { row: "front" | "group" | "night"; p: Person; mood: Mood; size: string }) {
  const { s } = useApp();
  const { stage } = useContext(Around)!;
  const key = keyOf(row, p.id), mine = p.id === s.me.id;
  const shape = hairOf(p.outfit), { flavor, hat, print, face } = p.outfit;
  useLayoutEffect(() => stage.sit(key, { shape, flavor, hat, print, face, mood }), [stage, key, shape, flavor, hat, print, face, mood]);
  useLayoutEffect(() => () => stage.sit(key, null), [stage, key]);
  const t = stage.toss.tubs.get(key);
  const grab = { className: "grab", onPointerDown: (e: Press) => stage.press(e, { box: key }) };
  return (
    <div className="tosser" style={{ width: size }} ref={(el) => void (el ? stage.boxes.set(key, el) : stage.boxes.delete(key))}>
      <div ref={(el) => void (el ? stage.rocks.set(key, el) : stage.rocks.delete(key))}>
        <Drawn key={mood} of={p} mood={mood} size="100%" pop={mine} lively look={t?.mood === mood && t.shape === shape ? t.look : undefined} />
      </div>
      {/* What a finger lands on: the popcorn, and a little round it. Throwing takes a hand, so only their own box is a stop for a keyboard, once, where one hops out. */}
      {mood !== "out" &&
        (mine && row !== "night" ? (
          <button type="button" aria-label="Take a piece of popcorn from your box" onClick={(e) => e.detail === 0 && stage.hop(key)} {...grab} />
        ) : (
          <div {...grab} />
        ))}
    </div>
  );
}

/** Everyone's box, as in `People`. */
export const TossPeople = ({ row, size = "4rem", ...rest }: { row: "group" | "night"; mood: (p: Person) => Mood; word?: (p: Person) => string; size?: string }) => (
  <People {...rest} draw={(p, mood) => <TossBox row={row} p={p} mood={mood} size={`min(100%, ${size})`} />} />
);
const Drawn = memo(Box);

/** A piece that's been pulled off. A tap eats it, and that tap doesn't also press whatever it was lying on. */
const Loose = memo(function Loose({ id, popped, flavor, held, size, stage }: { id: number; popped: boolean; flavor: Flavor; held: boolean; size: number; stage: Stage }) {
  return (
    <div className={held ? "bit held" : "bit"} ref={(el) => void (el ? stage.bits.set(id, el) : stage.bits.delete(id))} onPointerDown={(e) => stage.press(e, { bit: id })} onTouchEnd={(e) => e.preventDefault()}>
      <Corn popped={popped} v={id} flavor={flavor} size={`${(popped ? 31 : 21) * size}px`} />
    </div>
  );
});
