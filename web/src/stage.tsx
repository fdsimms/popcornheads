import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import type { Talk } from "./talk.ts";
import { Box, Corn, NOBODY } from "./popcorn.tsx";
import type { Mood } from "../../shared/boxes.ts";
import { type Flavor, fullHeap } from "../../shared/pile.ts";
import type { Person } from "../../shared/types.ts";
import { BEFORE, type Line, MOST_PIECES, threwText } from "../../shared/talk.ts";
import { clockText } from "../../shared/together.ts";

// Everyone's boxes in a row, with what they say popping out of the top (the owner's choice, 26 December 2026, over a list of messages).
// Whatever was said last is nearest the boxes, and older things are pushed up and off.

/** What someone said, as it's shown over their box. `late` is when it was said a while before this phone got it. */
interface Puff extends Line {
  late: boolean;
}
/** One piece in the air: whose box it came out of, who it's thrown at, and how it flies. */
interface Flight {
  key: number;
  by: string;
  to: string | null;
  after: number;
  across: number;
  up: number;
  turn: number;
}
/** When this many have been said, the first are long gone off the top. */
const KEPT = 14;
const LATE = 8000;
const EACH = 75;
/** Taps this close together are one handful. */
const HANDFUL = 700;
/** How long someone who's been hit makes a face. */
const OUCH = 550;

/** Someone who's just been hit. */
const STILL = { x: 0, y: 0, hat: 0, doing: "ouch" } as const;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let flights = 0;

/** The edge of a puff, as big as what's in it: small arcs all the way round, no two next to each other the same. */
function puffPath(w: number, h: number): string {
  const IN = 7;
  const side = (length: number, x: number, y: number) => {
    const sizes = Array.from({ length: Math.max(1, Math.round(length / 25)) }, (_, i) => 1 + 0.16 * Math.sin(i * 2.3 + length));
    const all = sizes.reduce((a, b) => a + b, 0);
    return sizes.map((s) => (s / all) * length).map((l) => `a${l * 0.56} ${l * 0.56} 0 0 1 ${l * x} ${l * y}`).join("");
  };
  const [W, H] = [w - 2 * IN, h - 2 * IN];
  return `M${IN} ${IN}${side(W, 1, 0)}${side(H, 0, 1)}${side(W, -1, 0)}${side(H, 0, -1)}Z`;
}

/** `at` is where your own TV is. With `throws`, tapping your box throws popcorn up in the air, and tapping someone else's throws it at them. `children` is what's there while nobody has said anything. */
export function Stage({ talk, at, mood, word, throws, children }: { talk: Talk | null; at: number; mood: (p: Person) => Mood; word: (p: Person) => string; throws?: boolean; children?: ReactNode }) {
  const { s, me, name, person } = useApp();
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [air, setAir] = useState<Flight[]>([]);
  /** How many times each box has hopped, so it can do it again. */
  const [hops, setHops] = useState<Record<string, number>>({});
  /** How many pieces each person is still making a face about. */
  const [hurt, setHurt] = useState<Record<string, number>>({});
  const words = useId();
  const known = useRef<Set<string> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const now = useRef(at);
  now.current = at;

  const hop = (ids: string[]) => setHops((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, (old[id] ?? 0) + 1])) }));
  const toss = (by: string, to: string | null, pieces: number) =>
    setAir((old) => [...old, ...Array.from({ length: pieces }, (_, i): Flight => ({ key: flights++, by, to, after: i * EACH, across: Math.random() - 0.5, up: Math.random(), turn: (Math.random() - 0.5) * 900 }))]);
  const hit = (id: string) => {
    const more = (by: number) => setHurt((old) => ({ ...old, [id]: (old[id] ?? 0) + by }));
    more(1);
    setTimeout(() => more(-1), OUCH);
  };

  const lines = talk?.lines;
  useEffect(() => {
    if (!lines) return;
    const first = known.current === null;
    const seen = (known.current ??= new Set());
    const fresh = lines.filter((l) => !seen.has(l.id));
    for (const l of fresh) seen.add(l.id);
    const still = calm();
    const shown = fresh.filter((l) => l.words || (still && !first)).map((l): Puff => ({ ...l, late: l.at !== BEFORE && now.current - l.at > LATE }));
    setPuffs((old) => [...old.filter((p) => lines.some((l) => l.id === p.id)), ...shown].slice(-KEPT));
    if (first || !fresh.length) return;
    hop(fresh.map((l) => l.by));
    // Your own is in the air from the moment you tap. After the phone was locked for a while, only what's just been thrown flies.
    if (!still) for (const l of fresh) if (l.pieces && l.by !== me.id && now.current - l.at <= LATE) toss(l.by, l.to, l.pieces);
  }, [lines, me.id]);

  // Each puff sits over the box of whoever said it, on top of the ones said since.
  useLayoutEffect(() => {
    const el = root.current!;
    const place = () => {
      const stage = el.querySelector<HTMLElement>(".stage")!;
      const box = stage.getBoundingClientRect();
      let y = 0;
      for (const li of [...stage.querySelectorAll<HTMLElement>(".puff")].reverse()) {
        const [w, h] = [li.offsetWidth, li.offsetHeight];
        const by = seatOf(el, li.dataset.by!)?.getBoundingClientRect();
        const x = by ? by.left - box.left + by.width / 2 - w / 2 : 0;
        for (const path of li.querySelectorAll(":scope > svg > path")) path.setAttribute("d", puffPath(w, h));
        li.style.transform = `translate(${Math.max(9, Math.min(box.width - w - 9, x))}px, ${-y}px)`;
        li.style.visibility = "visible";
        y += h + 7;
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [puffs]);

  // A tap is a piece in the air right away, and quick taps at the same box go to everyone else as one handful.
  const [thrown, setThrown] = useState(false);
  const hand = useRef<{ pieces: number; to: string | null; timer?: ReturnType<typeof setTimeout> }>({ pieces: 0, to: null });
  const send = useRef(talk?.send);
  send.current = talk?.send;
  const letGo = () => {
    const { pieces, to, timer } = hand.current;
    clearTimeout(timer);
    hand.current = { pieces: 0, to: null };
    if (pieces) void send.current?.("throw", { pieces, to });
  };
  useEffect(() => letGo, []);
  const tap = (to: string | null) => {
    setThrown(true);
    hop([me.id]);
    if (!calm()) toss(me.id, to, 1);
    if (hand.current.to !== to) letGo();
    clearTimeout(hand.current.timer);
    hand.current.to = to;
    if (++hand.current.pieces >= MOST_PIECES) letGo();
    else hand.current.timer = setTimeout(letGo, HANDFUL);
  };

  return (
    <section className={`show${puffs.length ? " talking" : ""}`} ref={root} aria-label="What people are saying">
      <div className="stage">
        {!puffs.length && children}
        <ol role="log">
          {puffs.map((p) => (
            <li key={p.id} className="puff" data-by={p.by} style={{ visibility: "hidden" }}>
              <svg aria-hidden="true"><path className="far" /><path className="near" /><path /></svg>
              <div>
                <span className="by">
                  <Box of={person(p.by) ?? NOBODY} size="1.15rem" />
                  <b>{name(p.by)}</b>
                  {p.late && <span>at {clockText(p.at)}</span>}
                </span>
                <p>{p.words || threwText(p, me.id, name)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="people">
        {s.people.map((p) => {
          const m = mood(p);
          const mine = p.id === me.id;
          const under = throws && mine && !thrown ? "Tap a box to throw" : word(p);
          const seat = (
            <>
              <Box key={`${m}:${hops[p.id] ?? 0}`} of={p} mood={m} size="min(100%, 4rem)" pop={!!hops[p.id] || mine} look={hurt[p.id] ? { ...STILL, heap: fullHeap(p.outfit.shape, m) } : undefined} />
              <span className="b">{name(p.id)}</span>
              <span className="w" id={`${words}${p.id}`}>{under}</span>
            </>
          );
          return (
            <div key={p.id} data-seat={p.id}>
              {throws ? (
                <button type="button" className="seat" aria-label={mine ? "Throw popcorn in the air" : `Throw popcorn at ${p.name}`} aria-describedby={`${words}${p.id}`} onClick={() => tap(mine ? null : p.id)}>{seat}</button>
              ) : seat}
            </div>
          );
        })}
      </div>
      <div className="sky" aria-hidden="true">
        {air.map((f) => <Piece key={f.key} f={f} flavor={(person(f.by) ?? NOBODY).outfit.flavor} hit={() => hit(f.to!)} done={() => setAir((old) => old.filter((x) => x.key !== f.key))} />)}
      </div>
    </section>
  );
}
const seatOf = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-seat="${CSS.escape(id)}"] .box`);

const STEPS = 18;
const FALL = 850;
/** How long a piece is in the air, in seconds: up and down again, across to somebody, and off them. */
const UP = 1.5, ACROSS = 0.6, OFF = 0.8;
/** Where somebody's face is, from the top of their box. */
const FACE = 0.6;
/** Up out of a box and down again, bouncing off the sides. One that's thrown at someone goes over to them and bounces off. */
function Piece({ f, flavor, hit, done }: { f: Flight; flavor: Flavor; hit: () => void; done: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const now = useRef({ hit, done });
  now.current = { hit, done };
  useLayoutEffect(() => {
    const el = ref.current!;
    const show = el.closest<HTMLElement>(".show")!;
    const sky = el.parentElement!.getBoundingClientRect();
    const size = el.offsetWidth;
    const wide = sky.width - size;
    /** Where in the sky a piece is when it's over the middle of someone's box, this far down it. */
    const over = (box: Element, down: number) => {
      const r = box.getBoundingClientRect();
      return [r.left - sky.left + r.width / 2 - size / 2, r.top - sky.top + r.height * down];
    };
    /** `where` says how far across and down it is, and how far it has turned, after this many seconds. */
    const fly = (seconds: number, after: number, where: (t: number) => [x: number, y: number, turn: number]) =>
      el.animate(
        Array.from({ length: STEPS + 1 }, (_, i) => {
          const [across, y, turn] = where((i / STEPS) * seconds), x = Math.abs(across);
          return { opacity: 1, transform: `translate(${x > wide ? 2 * wide - x : x}px, ${y}px) rotate(${turn}deg)` };
        }),
        { duration: seconds * 1000, delay: after },
      );
    const box = seatOf(show, f.by), target = f.to && seatOf(show, f.to);
    if (!box || (f.to && !target)) return now.current.done();
    const [x, y] = over(box, 0);
    if (!target) {
      const air = fly(UP, f.after, (t) => [x + f.across * 460 * t, y - (620 + f.up * 420) * t + FALL * t * t, f.turn * t]);
      air.onfinish = () => now.current.done();
      return () => air.cancel();
    }
    const [face, down] = over(target, FACE);
    const toX = face + f.across * 22, toY = down - size / 2 + f.up * 8, way = toX < x ? -1 : 1;
    let air = fly(ACROSS, f.after, (t) => {
      const k = t / ACROSS;
      return [x + (toX - x) * k, y + (toY - y) * k - (300 + f.up * 200) * k * (1 - k), f.turn * t];
    });
    air.onfinish = () => {
      now.current.hit();
      // Knocked back a little, a few frames at a time as everything here moves.
      seatOf(show, f.to!)?.animate(
        [{ transform: "none" }, { transform: `translateX(${way * 5}px) rotate(${way * 9}deg)` }, { transform: `translateX(${way * -2}px) rotate(${way * -4}deg)` }, { transform: "none" }].map((k) => ({ ...k, transformOrigin: "50% 100%" })),
        { duration: 320, easing: "steps(6)" },
      );
      air = fly(OFF, 0, (t) => [toX - way * (50 + f.up * 90) * t, toY - 230 * t + FALL * t * t, f.turn * (ACROSS - t)]);
      air.onfinish = () => now.current.done();
    };
    return () => air.cancel();
  }, [f]);
  return <span ref={ref}><Corn popped v={f.key} flavor={flavor} size="100%" /></span>;
}
