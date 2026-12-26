import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import type { Talk } from "./talk.ts";
import { Box, Corn, NOBODY } from "./popcorn.tsx";
import type { Mood } from "../../shared/boxes.ts";
import type { Flavor } from "../../shared/pile.ts";
import type { Person } from "../../shared/types.ts";
import { BEFORE, type Line, MOST_PIECES } from "../../shared/talk.ts";
import { clockText } from "../../shared/together.ts";

// Everyone's boxes in a row, with what they say popping out of the top (the owner's choice, 26 December 2026, over a list of messages).
// Whatever was said last is nearest the boxes, and older things are pushed up and off.

/** What someone said, as it's shown over their box. `late` is when it was said a while before this phone got it. */
interface Puff extends Line {
  late: boolean;
}
/** One piece in the air: whose box it came out of, and how it flies. */
interface Flight {
  key: number;
  by: string;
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

/** `at` is where your own TV is. With `throws`, tapping your box throws popcorn. `children` is what's there while nobody has said anything. */
export function Stage({ talk, at, mood, word, throws, children }: { talk: Talk | null; at: number; mood: (p: Person) => Mood; word: (p: Person) => string; throws?: boolean; children?: ReactNode }) {
  const { s, me, name, person } = useApp();
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [air, setAir] = useState<Flight[]>([]);
  /** How many times each box has hopped, so it can do it again. */
  const [hops, setHops] = useState<Record<string, number>>({});
  const known = useRef<Set<string> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const now = useRef(at);
  now.current = at;

  const hop = (ids: string[]) => setHops((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, (old[id] ?? 0) + 1])) }));
  const toss = (by: string, pieces: number) =>
    setAir((old) => [...old, ...Array.from({ length: pieces }, (_, i): Flight => ({ key: flights++, by, after: i * EACH, across: (Math.random() - 0.5) * 460, up: 620 + Math.random() * 420, turn: (Math.random() - 0.5) * 900 }))]);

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
    if (!still) for (const l of fresh) if (l.pieces && l.by !== me.id && now.current - l.at <= LATE) toss(l.by, l.pieces);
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

  // A tap is a piece in the air right away, and quick taps go to everyone else as one handful.
  const [thrown, setThrown] = useState(false);
  const hand = useRef<{ pieces: number; timer?: ReturnType<typeof setTimeout> }>({ pieces: 0 });
  const send = useRef(talk?.send);
  send.current = talk?.send;
  const letGo = () => {
    const { pieces, timer } = hand.current;
    clearTimeout(timer);
    hand.current = { pieces: 0 };
    if (pieces) void send.current?.("throw", { pieces });
  };
  useEffect(() => letGo, []);
  const tap = () => {
    setThrown(true);
    hop([me.id]);
    if (!calm()) toss(me.id, 1);
    clearTimeout(hand.current.timer);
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
                <p>{p.words || "Threw popcorn"}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="people">
        {s.people.map((p) => {
          const m = mood(p);
          const mine = throws && p.id === me.id;
          const seat = (
            <>
              <Box key={`${m}:${hops[p.id] ?? 0}`} of={p} mood={m} size="min(100%, 4rem)" pop={!!hops[p.id] || p.id === me.id} />
              <span className="b">{name(p.id)}</span>
              <span className="w">{mine && !thrown ? "Tap to throw popcorn" : word(p)}</span>
            </>
          );
          return (
            <div key={p.id} data-seat={p.id}>
              {mine ? <button type="button" className="seat" aria-label="Throw popcorn" onClick={tap}>{seat}</button> : seat}
            </div>
          );
        })}
      </div>
      <div className="sky" aria-hidden="true">
        {air.map((f) => <Piece key={f.key} f={f} flavor={(person(f.by) ?? NOBODY).outfit.flavor} done={() => setAir((old) => old.filter((x) => x.key !== f.key))} />)}
      </div>
    </section>
  );
}
const seatOf = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-seat="${CSS.escape(id)}"] .box`);

const SECONDS = 1.5;
const FALL = 850;
const STEPS = 18;
/** Up out of a box and down again, bouncing off the sides. */
function Piece({ f, flavor, done }: { f: Flight; flavor: Flavor; done: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const over = useRef(done);
  over.current = done;
  useLayoutEffect(() => {
    const el = ref.current!;
    const sky = el.parentElement!.getBoundingClientRect();
    const from = seatOf(el.closest<HTMLElement>(".show")!, f.by)?.getBoundingClientRect();
    if (!from) return over.current();
    const size = el.offsetWidth;
    const wide = sky.width - size;
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = (i / STEPS) * SECONDS;
      const x = Math.abs(from.left - sky.left + from.width / 2 - size / 2 + f.across * t);
      const y = from.top - sky.top - f.up * t + FALL * t * t;
      return { opacity: 1, transform: `translate(${x > wide ? 2 * wide - x : x}px, ${y}px) rotate(${f.turn * t}deg)` };
    });
    const fly = el.animate(frames, { duration: SECONDS * 1000, delay: f.after });
    fly.onfinish = () => over.current();
    return () => fly.cancel();
  }, [f]);
  return <span ref={ref}><Corn popped v={f.key} flavor={flavor} size="100%" /></span>;
}
