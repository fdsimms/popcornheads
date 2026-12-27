import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { buzz } from "./buzz.ts";
import { keepTyping } from "./keyboard.ts";
import { Chips, Picker, reactionsText, useHold } from "./reactions.tsx";
import type { Talk, Unsent } from "./talk.ts";
import { Box, Corn, NOBODY } from "./popcorn.tsx";
import { saw, send as sendThrown, useVolleys } from "./thrown.ts";
import { ICONS, Icon } from "./ui.tsx";
import type { Mood } from "../../shared/boxes.ts";
import { HELD } from "../../shared/buzz.ts";
import { hairOf } from "../../shared/outfit.ts";
import { type Flavor, fullHeap } from "../../shared/pile.ts";
import type { Person } from "../../shared/types.ts";
import { BEFORE, type Line, MOST_PIECES, threwText } from "../../shared/talk.ts";
import { tapped } from "../../shared/thrown.ts";
import { clockText } from "../../shared/together.ts";
import { hitText } from "../../shared/toss.ts";

// Everyone's boxes in a row, with what they say popping out of the top (the owner's choice, 26 December 2026, over a list of messages).
// Apart from that it's used like any other chat: whatever was said last is nearest the boxes, the rest is there to scroll back to, and your own
// words are on the right, over your own box.

/** What someone said, as it's shown over their box. */
interface Puff {
  id: string;
  /** Said a while before this phone got it. */
  late: boolean;
  /** Not there yet when the page opened. */
  fresh: boolean;
}
/** One piece in the air: whose box it came out of, who it's thrown at, and how it flies. */
interface Flight {
  key: number;
  by: string;
  to: string | null;
  flavor: Flavor;
  /** False for a kernel, from someone who isn't ready yet. */
  popped: boolean;
  /** A blade on Now has cut it, so it's only half a piece. */
  half: boolean;
  /** Their blade or their umbrella kept it off them, so they don't feel it. */
  blocked: boolean;
  after: number;
  across: number;
  up: number;
  turn: number;
}
const LATE = 8000;
const NONE = new Map<never, never>();
/** Scrolled up this far, someone is reading back, so what's new doesn't move the page. */
const BACK = 60;
const EACH = 75;
/** Taps this close together are one handful. */
const HANDFUL = 700;
/** How long someone who's been hit makes a face. */
const OUCH = 550;

/** What there is to do with the boxes, for `children`. */
export const HOW = "Say something, or tap a box to throw popcorn.";

/** Someone who's just been hit. */
const STILL = { x: 0, y: 0, hat: 0, tip: 0, off: false, licks: 0, short: false, crabs: null, doing: "ouch" } as const;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let flights = 0, taps = 0;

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

/** Draws the edge of each puff, and puts it over the box of whoever said it. Yours are put on the right by styles.css. What's on its corner sticks out as far as there's room. */
function place(el: HTMLElement) {
  const stage = el.querySelector<HTMLElement>(".stage")!;
  const wide = stage.clientWidth;
  const { left } = stage.getBoundingClientRect();
  const middles = new Map<string, number>();
  const found = [...stage.querySelectorAll<HTMLElement>(".puff")].map((li) => {
    const by = li.dataset.by!;
    if (!middles.has(by)) {
      const r = seatOf(el, by)?.getBoundingClientRect();
      middles.set(by, r ? r.left - left + r.width / 2 : 0);
    }
    return { li, w: li.offsetWidth, h: li.offsetHeight, middle: middles.get(by)! };
  });
  for (const { li, w, h, middle } of found) {
    li.querySelector("path")!.setAttribute("d", puffPath(w, h));
    const x = Math.max(EDGE, Math.min(wide - w - YOURS, middle - w / 2));
    li.style.setProperty("--x", `${x}px`);
    const on = li.querySelector<HTMLElement>(".reacts");
    if (on) li.style.setProperty("--out", `${Math.min(on.offsetWidth - IN, wide - w - (li.classList.contains("yours") ? EDGE : x) - 2)}px`);
  }
}
/** How far a puff's edge sticks out, and what everyone else's leave clear on the right, where yours are. */
const EDGE = 9, YOURS = 36;
/** How far reactions go in over the corner of what they're on. */
const IN = 17;

/**
 * `at` is where your own TV is. With `throws`, tapping your box throws popcorn up in the air, and tapping someone else's throws it at them. On
 * "talk" it's kept with what's said, at that minute. On "room" it's thrown at them wherever they have the app open, as on Now (thrown.ts), and isn't kept with what's said.
 * `children` is what's there while nobody has said anything. `list` is what scrolls.
 */
export function Stage({ talk, at, mood, word, throws, children, list: given }: { talk: Talk; at: number; mood: (p: Person) => Mood; word: (p: Person) => string; throws?: "talk" | "room"; children?: ReactNode; list?: RefObject<HTMLDivElement> }) {
  const { s, me, name, person, say } = useApp();
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [air, setAir] = useState<Flight[]>([]);
  /** How many times each box has hopped, so it can do it again. */
  const [hops, setHops] = useState<Record<string, number>>({});
  /** How many pieces each person is still making a face about. */
  const [hurt, setHurt] = useState<Record<string, number>>({});
  const words = useId();
  const known = useRef<Set<string> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLDivElement>(null);
  const list = given ?? own;
  const now = useRef(at);
  now.current = at;

  const hop = (ids: string[]) => setHops((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, (old[id] ?? 0) + 1])) }));
  const toss = (by: string, to: string | null, pieces: number, { popped, half = false, flavor, blocked = false }: { popped: boolean; half?: boolean; flavor: Flavor; blocked?: boolean } = { popped: true, flavor: (person(by) ?? NOBODY).outfit.flavor }, first = 0) =>
    setAir((old) => [...old, ...Array.from({ length: pieces }, (_, i): Flight => ({ key: flights++, by, to, popped, half, flavor, blocked, after: first + i * EACH, across: Math.random() - 0.5, up: Math.random(), turn: (Math.random() - 0.5) * 900 }))]);
  const hit = (id: string) => {
    const more = (by: number) => setHurt((old) => ({ ...old, [id]: (old[id] ?? 0) + by }));
    more(1);
    setTimeout(() => more(-1), OUCH);
  };

  const { lines, unsent } = talk;
  /** Everything that's been said, with your own words from the moment you say them. */
  const all = useMemo(() => {
    const m = new Map<string, Line & { state?: Unsent["state"] }>(lines.map((l) => [l.id, l]));
    for (const u of unsent) if (!m.has(u.id)) m.set(u.id, { id: u.id, by: me.id, at: BEFORE, words: u.words, pieces: 0, to: null, state: u.state });
    return m;
  }, [lines, unsent, me.id]);
  /** Reading back, and how much has been said since. */
  const [back, setBack] = useState(false);
  const [missed, setMissed] = useState(0);
  useEffect(() => {
    const first = known.current === null;
    const seen = (known.current ??= new Set());
    const fresh = [...all.values()].filter((l) => !seen.has(l.id));
    for (const l of fresh) seen.add(l.id);
    const still = calm();
    const shown = fresh.filter((l) => l.words || (still && !first)).map((l): Puff => ({ id: l.id, late: l.at !== BEFORE && now.current - l.at > LATE, fresh: !first }));
    setPuffs((old) => [...old.filter((p) => all.has(p.id)), ...shown]);
    if (first || !fresh.length) return;
    hop(fresh.map((l) => l.by));
    if (shown.some((p) => all.get(p.id)!.by === me.id)) toEnd(list.current);
    else if (reading(list.current)) setMissed((n) => n + shown.length);
    // Your own is in the air from the moment you tap. After the phone was locked for a while, only what's just been thrown flies.
    if (!still) for (const l of fresh) if (l.pieces && l.by !== me.id && now.current - l.at <= LATE) toss(l.by, l.to, l.pieces);
  }, [all, me.id]);

  // While everyone is getting ready, what's thrown comes by itself.
  useVolleys(throws === "room", (v) => {
    // What people are holding only does something on Now, and only there does popcorn stay on a box. In here it just bounces off whoever had a blade or an umbrella up.
    if (v.used || v.touched || v.tooled) return;
    hop([v.by]);
    const at = v.thrown.filter((t) => t.to === me.id && !t.blocked).length;
    if (!calm()) v.thrown.forEach((t, i) => toss(v.by, t.to, 1, t, i * EACH));
    else if (at) say(hitText([name(v.by)], at));
    if (v.saved) saw([v.saved]);
  });

  // Whoever reacts hops too.
  const marked = useRef<Set<string> | null>(null);
  useEffect(() => {
    const each = [...talk.on].flatMap(([id, on]) => [...on].map(([by, what]) => ({ by, key: `${id} ${by} ${what}` })));
    const fresh = each.filter((x) => marked.current && !marked.current.has(x.key));
    marked.current = new Set(each.map((x) => x.key));
    if (fresh.length) hop(fresh.map((x) => x.by));
  }, [talk.on]);
  /** What's being reacted to. */
  const [picking, setPicking] = useState<{ id: string; held: boolean } | null>(null);
  const hold = useHold((id, held) => {
    if (held) buzz(HELD);
    setPicking({ id, held });
  });

  // What's new comes up from behind the boxes and pushes the rest up with it.
  const tall = useRef<number | null>(null);
  useLayoutEffect(() => {
    place(root.current!);
    const said = list.current!.querySelector("ol")!;
    const more = said.offsetHeight - (tall.current ?? 0);
    const first = tall.current === null || !said.querySelector(".fresh");
    tall.current = said.offsetHeight;
    if (first || more <= 0) return;
    if (reading(list.current)) list.current!.scrollTop -= more;
    else if (!calm()) said.animate([{ transform: `translateY(${more}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.3, 1.45, 0.6, 1)" });
  }, [puffs, all, talk.on]);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => {
      place(root.current!);
      tall.current = list.current!.querySelector("ol")!.offsetHeight;
    });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);
  const scrolled = () => {
    const up = reading(list.current);
    setBack(up);
    if (!up) setMissed(0);
  };

  // A tap is a piece in the air right away, and quick taps at the same box go to everyone else as one handful.
  const [thrown, setThrown] = useState(false);
  const hand = useRef<{ pieces: number; to: string | null; timer?: ReturnType<typeof setTimeout> }>({ pieces: 0, to: null });
  const send = useRef(talk.send);
  send.current = talk.send;
  const letGo = () => {
    const { pieces, to, timer } = hand.current;
    clearTimeout(timer);
    hand.current = { pieces: 0, to: null };
    if (pieces) void send.current("throw", { pieces, to });
  };
  /** Someone who isn't ready yet has kernels. */
  const popped = mood(me) !== "wait";
  useEffect(() => letGo, []);
  const tap = (to: string | null) => {
    setThrown(true);
    hop([me.id]);
    const { flavor } = me.outfit;
    if (!calm()) toss(me.id, to, 1, { popped: popped || throws === "talk", flavor });
    if (throws === "room") return sendThrown([tapped({ id: me.id, flavor }, to, popped, taps++)]);
    if (hand.current.to !== to) letGo();
    clearTimeout(hand.current.timer);
    hand.current.to = to;
    if (++hand.current.pieces >= MOST_PIECES) letGo();
    else hand.current.timer = setTimeout(letGo, HANDFUL);
  };

  /** Said by whoever said the one before it, so it doesn't have their name again. */
  const same = (i: number) => i > 0 && !puffs[i].late && !puffs[i - 1].late && all.get(puffs[i - 1].id)?.by === all.get(puffs[i].id)?.by;
  const inside = (p: Puff, i: number, l: Line & { state?: Unsent["state"] }) => {
    const yours = l.by === me.id;
    return (
      <div>
        <span className={(yours || same(i)) && !p.late ? "off" : "by"}>
          {!yours && <Box of={person(l.by) ?? NOBODY} size="1.15rem" />}
          <b className={yours ? "off" : undefined}>{name(l.by)}</b>
          {p.late && <span>at {clockText(l.at)}</span>}
        </span>
        <p>{l.words || threwText(l, me.id, name)}</p>
        {l.state === "failed" && <button type="button" className="retry" onMouseDown={keepTyping} onClick={() => talk.again(l.id)}>Not sent. Tap to try again.</button>}
      </div>
    );
  };
  /** Whether it can be reacted to: words that are with everyone else by now, of something that isn't over. */
  const open = (l: Line & { state?: Unsent["state"] }) => !talk.done && !!l.words && !l.state;
  const picked = picking ? puffs.findIndex((p) => p.id === picking.id) : -1;
  const to = picking && all.get(picking.id);

  // Catching up on another night, a guest has a seat once they've said something.
  const tonight = s.together?.title.id === talk.title.id && s.together.episode === talk.episode;
  const guests = tonight ? s.together!.guests : s.guests.filter((g) => lines.some((l) => l.by === g.id));
  const seats = [...[...s.people, ...guests].filter((p) => p.id !== me.id), me];

  return (
    <section className={`show${puffs.length ? " talking" : ""}`} ref={root} aria-label="What people are saying">
      <div className="heard">
        <div className="stage" ref={list} onScroll={scrolled}>
          {!puffs.length && children}
          <ol role="log" {...hold}>
            {puffs.map((p, i) => {
              const l = all.get(p.id);
              // Taken back, and about to go.
              if (!l) return null;
              const yours = l.by === me.id;
              const on = talk.on.get(l.id);
              return (
                <li key={p.id} className={`puff${p.fresh ? " fresh" : ""}${yours ? " yours" : ""}${same(i) ? " same" : ""}${l.state ? ` ${l.state}` : ""}`} data-by={l.by} data-line={open(l) ? l.id : undefined}>
                  <svg aria-hidden="true"><path /></svg>
                  {inside(p, i, l)}
                  {(open(l) || on) && (
                    <button type="button" className={on ? "reacts" : "reacts none"} aria-label={on ? `Reactions. ${reactionsText(on, name)}` : `React to "${l.words}"`} onMouseDown={keepTyping} onClick={() => open(l) && setPicking({ id: l.id, held: false })}>
                      {on ? <Chips on={on} /> : <Icon d={ICONS.react} size={20} />}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        {!talk.live && <p className="wait lost" role="status">Connecting. More may have been said.</p>}
        {back && (
          <button type="button" className="btn small newest" aria-label={missed ? `Go to the ${missed} new` : "Go to the newest"} onMouseDown={keepTyping} onClick={() => toEnd(list.current)}>
            {missed > 0 && <span>{missed} new</span>}
            <Icon d={ICONS.down} size={20} />
          </button>
        )}
      </div>
      <div className="people">
        {seats.map((p) => {
          const m = mood(p);
          const mine = p.id === me.id;
          const under = word(p) || (throws && mine && !thrown ? "Tap to throw" : "");
          const seat = (
            <>
              <Box key={`${m}:${hops[p.id] ?? 0}`} of={p} mood={m} size="var(--seat, min(100%, 4rem))" pop={!!hops[p.id] || mine} look={hurt[p.id] ? { ...STILL, heap: fullHeap(hairOf(p.outfit), m, p.outfit.body) } : undefined} />
              <span className="b">{name(p.id)}</span>
              <span className="w" id={`${words}${p.id}`}>{under}</span>
            </>
          );
          return (
            <div key={p.id} data-seat={p.id}>
              {throws ? (
                <button type="button" className="seat" aria-label={mine ? "Throw popcorn in the air" : `Throw popcorn at ${p.name}`} aria-describedby={`${words}${p.id}`} onMouseDown={keepTyping} onClick={() => tap(mine ? null : p.id)}>{seat}</button>
              ) : seat}
            </div>
          );
        })}
      </div>
      {picking && to && picked >= 0 && open(to) && (
        <Picker key={picking.id} line={to} on={talk.on.get(to.id) ?? NONE} held={picking.held} yours={to.by === me.id} pick={(what) => talk.react(to.id, what)} close={() => setPicking(null)}>
          {inside(puffs[picked], picked, to)}
        </Picker>
      )}
      <div className="sky" aria-hidden="true">
        {air.map((f) => <Piece key={f.key} f={f} hit={() => hit(f.to!)} done={() => setAir((old) => old.filter((x) => x.key !== f.key))} />)}
      </div>
    </section>
  );
}
/** The newest is at the bottom, which is 0, and further back is less than that (`column-reverse`, styles.css). So it stays at the newest by itself. */
const reading = (list: HTMLElement | null) => !!list && list.scrollTop < -BACK;
export const toEnd = (list: HTMLElement | null) => list?.scrollTo({ top: 0 });
const seatOf = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-seat="${CSS.escape(id)}"] .box`);

const STEPS = 18;
const FALL = 850;
/** How long a piece is in the air, in seconds: up and down again, across to somebody, and off them. */
const UP = 1.5, ACROSS = 0.6, OFF = 0.8;
/** Where somebody's face is, from the top of their box. */
const FACE = 0.6;
/** Up out of a box and down again, bouncing off the sides. One that's thrown at someone goes over to them and bounces off. */
function Piece({ f, hit, done }: { f: Flight; hit: () => void; done: () => void }) {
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
      if (!f.blocked) now.current.hit();
      // Knocked back a little.
      if (!f.blocked) seatOf(show, f.to!)?.animate(
        [{ transform: "none" }, { transform: `translateX(${way * 5}px) rotate(${way * 9}deg)` }, { transform: `translateX(${way * -2}px) rotate(${way * -4}deg)` }, { transform: "none" }].map((k) => ({ ...k, transformOrigin: "50% 100%" })),
        { duration: 320, easing: "ease-out" },
      );
      air = fly(OFF, 0, (t) => [toX - way * (50 + f.up * 90) * t, toY - 230 * t + FALL * t * t, f.turn * (ACROSS - t)]);
      air.onfinish = () => now.current.done();
    };
    return () => air.cancel();
  }, [f]);
  return <span ref={ref}><Corn popped={f.popped} half={f.half ? 1 : 0} v={f.key} flavor={f.flavor} size={f.popped ? "100%" : "68%"} outlined /></span>;
}
