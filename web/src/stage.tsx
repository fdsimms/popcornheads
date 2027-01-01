import { useComings } from "./comings.ts";
import { LinkCard } from "./linked.tsx";
import { besideLink } from "../../shared/links.ts";
import { type CSSProperties, type ReactNode, type RefObject, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Quote, useDoing, useSwipe } from "./answers.tsx";
import { useApp } from "./app.tsx";
import { Behind, CanoeFront, castsAround, useAround } from "./behind.tsx";
import { buzz, play } from "./buzz.ts";
import { ChatAir, ChatBox, ChatEngine, Hearts, StuckOn, Words, along, burstPath, lookOf, seatKey, spotOf } from "./fun.tsx";
import { keepTyping, startTyping } from "./keyboard.ts";
import { land } from "./landing.ts";
import { Chips, Picker, reactText, reactionsText, useHold } from "./reactions.tsx";
import { ByFire } from "./shading.tsx";
import { type Talk, type Unsent, makeId } from "./talk.ts";
import { Corn, NOBODY, raisedIn } from "./popcorn.tsx";
import { Small } from "./small.tsx";
import { Picture } from "./pics.tsx";
import { saw, sendUsed, send as sendThrown, useVolleys } from "./thrown.ts";
import { ICONS, Icon } from "./ui.tsx";
import { AGAIN, actOf, drawnAs, keptOff, onlyEmoji, pieceKey, rainOf, stuckOn, uproars, worksHere } from "../../shared/acting.ts";
import type { Mood } from "../../shared/boxes.ts";
import { HELD, REACTION_FEELS } from "../../shared/buzz.ts";
import type { Outfit } from "../../shared/outfit.ts";
import type { Flavor } from "../../shared/pile.ts";
import { backgroundsOf, placeOf } from "../../shared/scenery.ts";
import type { Person } from "../../shared/types.ts";
import { dayText } from "../../shared/rules.ts";
import { AFTER, BEFORE, type Line, MOST_PIECES, type Reaction, during, threwText } from "../../shared/talk.ts";
import { tapped } from "../../shared/thrown.ts";
import { clockText } from "../../shared/together.ts";
import { type Doing } from "../../shared/toss.ts";
import { TAKES, trickOf } from "../../shared/tricks.ts";

// Everyone's boxes in a row, with what they say popping out of the top (the owner's choice, 26 December 2026, over a list of messages).
// Apart from that it's used like any other chat: whatever was said last is nearest the boxes, the rest is there to scroll back to, and your own
// words are on the right, over your own box.
//
// It's as lively as Now (the owner asked for that, 27 December 2026): see fun.tsx.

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
  /** Which piece it is of what sticks to words (`Stuck`), and how it looks. It can turn out that it doesn't stick to anything. */
  piece?: string;
  look: number;
  /** It comes down on something from over the window, when everyone goes off. */
  rains?: boolean;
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
export const HOW = "Say something, or tap a popcornhead to throw popcorn.";

/** What the face of whoever said something does about a reaction to it. */
const FEELS: Record<Reaction, Doing> = { heart: "love", haha: "laugh", wow: "bare", down: "ouch", up: "open", what: "bare" };
const markKey = (line: string, by: string, what: Reaction) => `${line} ${by} ${what}`;
const NOWHERE: ReadonlySet<string> = new Set();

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
  // Something shouted that takes more than one line is only as wide as its longest, or its edge would be around nothing on the right.
  const shouted = [...stage.querySelectorAll<HTMLElement>(".shouted")];
  for (const li of shouted) li.style.width = "";
  const widths = shouted.map((li) => {
    const said = li.querySelector("p")!, by = li.querySelector<HTMLElement>(".by");
    const need = [said.querySelector("span")!.offsetWidth, ...[...(by?.children ?? [])].map((c) => (c instanceof HTMLElement ? c.offsetLeft + c.offsetWidth : 0) - said.offsetLeft)];
    // These are whole pixels, so one that fits as it is keeps its own width, or it could end up a hair too narrow.
    const spare = said.offsetWidth - Math.max(...need) - 1;
    return spare > 1 ? `${li.offsetWidth - spare}px` : "";
  });
  shouted.forEach((li, i) => (li.style.width = widths[i]));
  const middles = new Map<string, number>();
  const found = [...stage.querySelectorAll<HTMLElement>(".puff")].map((li) => {
    const by = li.dataset.by!;
    if (!middles.has(by)) {
      const r = seatOf(el, by)?.getBoundingClientRect();
      middles.set(by, r ? r.left - left + r.width / 2 : 0);
    }
    // Everything is read before anything is written, or the page is laid out again for each of them.
    return { li, w: li.offsetWidth, h: li.offsetHeight, middle: middles.get(by)!, marks: li.querySelector<HTMLElement>(".reacts")?.offsetWidth };
  });
  for (const { li, w, h, middle, marks } of found) {
    const edge = li.querySelector(":scope > svg > path")!, is = `${w} ${h} ${li.classList.contains("shouted")}`;
    if (edgeOf.get(edge) !== is) {
      edgeOf.set(edge, is);
      edge.setAttribute("d", li.classList.contains("shouted") ? burstPath(w, h) : puffPath(w, h));
    }
    const x = Math.max(EDGE, Math.min(wide - w - YOURS, middle - w / 2));
    put(li, "--x", x);
    const out = marks === undefined ? 0 : Math.min(marks - IN, wide - w - (li.classList.contains("yours") ? EDGE : x) - 2);
    put(li, "--out", out);
    // Popcorn that's stuck to it stays clear of that corner, and of where the first reaction will go.
    put(li, "--clear", Math.max(IN, marks === undefined ? 0 : marks - out) + CLEAR);
  }
}
/** The size that each edge was drawn for. */
const edgeOf = new WeakMap<Element, string>();
/** Only when it's another one: in a long chat, writing what's there already took longer than everything else. */
const put = (li: HTMLElement, name: string, px: number) => {
  if (li.style.getPropertyValue(name) !== `${px}px`) li.style.setProperty(name, `${px}px`);
};
/** How far a puff's edge sticks out, and what everyone else's leave clear on the right, where yours are. */
const EDGE = 9, YOURS = 36;
/** How far reactions go in over the corner of what they're on. */
const IN = 17;
/** How far popcorn that's stuck to something stays from them. */
const CLEAR = 12;

/**
 * `at` is where your own TV is. With `throws`, tapping your box uses what you're holding, or throws popcorn up in the air when that does nothing
 * here (`worksHere`), and tapping someone else's throws it at them. On "talk" it's kept with what's said, at that minute. On "room" it goes
 * wherever they have the app open, as on Now (thrown.ts), and isn't kept with what's said.
 * `after` is for once it's over, and what to call it: what's said after the end is under what was said during it. Anywhere else that's left out.
 * `children` is what's there while nobody has said anything. `list` is what scrolls. `framed` is while it's on, when all of this is in a window of
 * its own, with the place from Now behind it.
 */
export function Stage({ talk, at, mood, word, throws, framed = false, after, children, list: given }: { talk: Talk; at: number; mood: (p: Person) => Mood; word: (p: Person) => string; throws?: "talk" | "room"; framed?: boolean; after?: string; children?: ReactNode; list?: RefObject<HTMLDivElement> }) {
  const { s, me, name, person, say } = useApp();
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [air, setAir] = useState<Flight[]>([]);
  /** How many times each box has hopped, so it can do it again. */
  const [hops, setHops] = useState<Record<string, number>>({});
  /** How many pieces each person is still making a face about. */
  const [hurt, setHurt] = useState<Record<string, number>>({});
  const words = useId();
  // What's new comes up from behind the boxes (below), so this only sees to what's taken back.
  const lineComings = useComings({ fromEnd: true, arrives: false });
  const marks = useComings();
  const known = useRef<Set<string> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLDivElement>(null);
  const list = given ?? own;
  const now = useRef(at);
  now.current = at;

  const hop = (ids: string[]) => setHops((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, (old[id] ?? 0) + 1])) }));
  /** `line` is what they're in, for the ones that can stick to something. */
  const toss = (by: string, to: string | null, pieces: number, { popped, half = false, flavor, blocked = false }: { popped: boolean; half?: boolean; flavor: Flavor; blocked?: boolean } = { popped: true, flavor: (person(by) ?? NOBODY).outfit.flavor }, first = 0, line?: { id: string; from: number }) =>
    setAir((old) => [...old, ...Array.from({ length: pieces }, (_, i): Flight => {
      const key = flights++, piece = line && pieceKey(line.id, line.from + i);
      return { key, by, to, popped, half, flavor, blocked, piece, look: piece ? lookOf(piece) : key, after: first + i * EACH, across: Math.random() - 0.5, up: Math.random(), turn: (Math.random() - 0.5) * 900 };
    })]);
  const later = useLater();
  /** What each person's face is doing about something. */
  const [faces, face] = useBriefly<Doing>(later);
  /** What somebody used, for whoever has something else in their hand by now. */
  const [held, takeUp] = useBriefly<Outfit["hand"]>(later);
  const hit = (id: string) => face(id, "ouch", OUCH);
  const boxOf = (id: string) => root.current && seatOf(root.current, id);
  /** Everyone who's there, by id. */
  const there = useRef<string[]>([]);

  /** Somebody has said something, so their box says it with them, and the others hear it. */
  const act = ({ by, words }: Line) => {
    const how = actOf(words), box = boxOf(by);
    if (!how) return face(by, "open", 260), later(420, () => face(by, "open", 260));
    if (how === "love") face(by, "love", 2600), jump(box, 7);
    if (how === "drawn") {
      face(by, "open", 1900);
      box?.animate([{ transform: "none" }, { transform: "scale(0.86, 1.2)", offset: 0.25 }, { transform: "scale(0.88, 1.17)", offset: 0.7 }, { transform: "scale(1.08, 0.9)", offset: 0.86 }, { transform: "none" }].map(standing), { duration: 1900, easing: "ease-in-out" });
    }
    if (how === "laugh") {
      face(by, "laugh", 2100);
      box?.animate(Array.from({ length: 15 }, (_, i) => standing({ transform: i % 14 ? `translateY(${i % 2 ? -5 : 0}px) rotate(${i % 4 < 2 ? 5 : -5}deg)` : "none" })), { duration: 1900 });
      // It shakes some out.
      for (const ms of [0, 420, 900]) later(ms, () => toss(by, null, 1));
    }
    if (how !== "shout") return;
    face(by, "open", 1500);
    jump(box, 16);
    root.current?.querySelector(".heard")?.animate([0, -5, 4, -3, 2, 0].map((x) => ({ transform: `translate(${x}px, ${-x / 2}px)` })), { duration: 380, delay: 90 });
    const from = box?.getBoundingClientRect().left ?? 0;
    for (const id of there.current.filter((x) => x !== by)) {
      const other = boxOf(id), away = (other?.getBoundingClientRect().left ?? 0) < from ? -1 : 1;
      later(110, () => face(id, "bare", 1100));
      other?.animate([0, 1, 0.85, 0].map((k) => standing({ transform: `rotate(${away * k * 13}deg) scale(${1 - k * 0.05}, ${1 - k * 0.09})` })), { duration: 1000, delay: 110, easing: "cubic-bezier(0.2, 1.4, 0.5, 1)" });
    }
  };

  // What everyone is holding does what it does on Now.
  const [engine] = useState(() => new ChatEngine());
  engine.me = me.id;
  engine.framed = framed;
  engine.used = ({ to }) => (throws === "room" ? sendUsed({ of: me.id, row: "chat", on: true, to }) : void talk.send("use", { to }));
  useEffect(() => {
    engine.show = root.current;
    return engine.open();
  }, [engine]);
  /** Somebody else has used something. */
  const use = (by: string, hand: Outfit["hand"], to?: string) => {
    const has = person(by)?.outfit.hand === hand;
    if (!has) takeUp(by, hand, TAKES[trickOf(hand)] * 1000 + 800);
    // Once it's in their hand.
    later(has ? 0 : 40, () => engine.follow({ of: by, row: "chat", hand, on: true, to }));
  };

  const { unsent } = talk;
  const lines = useMemo(() => (after ? talk.lines : during(talk.lines)), [talk.lines, after]);
  /** What you've thrown that hasn't come back from the server yet. */
  const [threw, setThrew] = useState<Line[]>([]);
  const loud = useMemo(() => uproars(lines), [lines]);
  const stuck = useMemo(() => stuckOn([...lines, ...threw.filter((l) => !lines.some((o) => o.id === l.id))], loud), [lines, threw, loud]);
  const onWords = useRef(stuck);
  onWords.current = stuck;
  /** The pieces that aren't on what they'll stick to yet. */
  const [flying, setFlying] = useState(NOWHERE);
  const fly = (keys: string[]) => keys.length && setFlying((old) => new Set([...old, ...keys]));
  const done = (f: Flight) => {
    setAir((old) => old.filter((x) => x.key !== f.key));
    if (f.piece) setFlying((old) => (old.has(f.piece!) ? new Set([...old].filter((x) => x !== f.piece)) : old));
  };
  const lands = (f: Flight) => {
    done(f);
    const [id] = landing(onWords.current, f.piece) ?? [], way = f.look % 2 ? 1.6 : -1.6;
    if (id) puffOf(root.current, id)?.animate([{ transform: "none" }, { transform: `translateY(4px) rotate(${way}deg)` }, { transform: "translateY(-1px)" }, { transform: "none" }], { duration: 260 });
  };

  /** Enough of them were loud at once, so everyone there goes off, and popcorn comes down on the last few things that were said. */
  const goOff = () => {
    const ids = there.current, each = Math.min(5, Math.ceil(30 / ids.length));
    ids.forEach((id, i) => later(i * 95, () => {
      face(id, "laugh", 2300);
      jump(boxOf(id), 30, 3);
      toss(id, null, each);
      later(620, () => toss(id, null, each - 2));
    }));
    const view = list.current?.getBoundingClientRect();
    const shown = view ? [...list.current!.querySelectorAll<HTMLElement>(".puff")].filter((x) => { const r = x.getBoundingClientRect(); return r.bottom > view.top && r.top < view.bottom; }).reverse() : [];
    shown.forEach((x, i) => x.animate([{ transform: "none" }, { transform: `translateY(-9px) rotate(${i % 2 ? 2 : -2}deg)` }, { transform: "translateY(3px)" }, { transform: "none" }], { duration: 460, delay: 120 + i * 80, easing: "ease-out" }));
  };
  /** Everything that's been said, with your own words from the moment you say them. */
  const all = useMemo(() => {
    const m = new Map<string, Line & { state?: Unsent["state"] }>(lines.map((l) => [l.id, l]));
    for (const u of unsent) if (!m.has(u.id)) m.set(u.id, { id: u.id, by: me.id, at: after ? AFTER : BEFORE, words: u.words, pieces: 0, to: null, state: u.state, ...(u.re && { re: u.re }), ...(after && { on: s.today }) });
    return m;
  }, [lines, unsent, me.id, after, s.today]);
  /** Reading back, and how much has been said since. */
  const [back, setBack] = useState(false);
  const [missed, setMissed] = useState(0);
  /** The uproars there were already, and the minute of the last one that this phone has shown. */
  const over = useRef(new Set<string>()), wentOff = useRef(-Infinity);
  // Before anything is drawn, so popcorn that's about to fly to something isn't on it for a moment first.
  useLayoutEffect(() => {
    const first = known.current === null;
    const seen = (known.current ??= new Set());
    const fresh = [...all.values()].filter((l) => !seen.has(l.id));
    for (const l of fresh) seen.add(l.id);
    const still = calm();
    const late = (l: { at: number }) => l.at !== BEFORE && now.current - l.at > LATE;
    // With less motion, popcorn is in words. What somebody used is only ever seen.
    const shown = fresh.filter((l) => l.words || l.pic || (still && !first && l.pieces)).map((l): Puff => ({ id: l.id, late: late(l), fresh: !first }));
    const ups = loud.filter((u) => !over.current.has(u.id));
    for (const u of ups) over.current.add(u.id);
    setPuffs((old) => [...old.filter((p) => all.has(p.id)), ...shown]);
    setThrew((old) => (old.some((l) => all.has(l.id)) ? old.filter((l) => !all.has(l.id)) : old));
    if (first || !fresh.length) return;
    hop(fresh.filter((l) => !l.used).map((l) => l.by));
    if (shown.some((p) => all.get(p.id)!.by === me.id)) toEnd(list.current);
    else if (reading(list.current)) setMissed((n) => n + shown.length);
    // Your own is in the air from the moment you tap. After the phone was locked for a while, only what's just been thrown flies.
    for (const l of fresh) if (l.used && l.by !== me.id && !late(l)) use(l.by, l.used, l.to ?? undefined);
    if (still) return;
    // After the end there are no minutes to tell what's old, so of many at once it's only the last.
    const last = fresh.findLast((l) => l.at === AFTER);
    for (const l of fresh) {
      if (late(l)) continue;
      // Once it's there to be said.
      if ((l.words || l.pic) && (l.at !== AFTER || l === last)) later(30, () => act(l));
      if (!l.pieces || l.by === me.id) continue;
      toss(l.by, l.to, l.pieces, { popped: true, flavor: (person(l.by) ?? NOBODY).outfit.flavor, blocked: keptOff(l, lines) }, 0, { id: l.id, from: 0 });
      fly(keysFrom(stuck, l.id));
    }
    const up = ups.at(-1);
    if (!up || late(up) || Math.abs(up.at - wentOff.current) < AGAIN) return;
    wentOff.current = up.at;
    // The last of what it took is seen first.
    later(900, goOff);
    const rain = [...stuck.values()].flat().filter((x) => x.from === rainOf(up));
    fly(rain.map((x) => x.key));
    setAir((old) => [...old, ...rain.map((x, i): Flight => ({ key: flights++, by: x.by, to: null, popped: true, half: false, flavor: (person(x.by) ?? NOBODY).outfit.flavor, blocked: false, piece: x.key, look: lookOf(x.key), rains: true, after: 2050 + i * 85, across: Math.random() - 0.5, up: 0, turn: (Math.random() - 0.5) * 900 }))]);
  }, [all, me.id]);

  // While everyone is getting ready, what's thrown comes by itself.
  useVolleys(throws === "room", (v) => {
    // Scenery and tools are only on Now.
    if (v.touched || v.tooled) return;
    // Somebody tapped what they're holding, here or on Now.
    if (v.used) return void (v.used.on && !v.used.left && worksHere(v.used.hand) && use(v.used.of, v.used.hand, v.used.to));
    // Only on Now does popcorn stay on a box, or lie about.
    hop([v.by]);
    if (!calm()) v.thrown.forEach((t, i) => toss(v.by, t.to, 1, t, i * EACH));
    if (v.saved) saw([v.saved]);
  });

  /** The reactions this has shown already. Null until it has been drawn once. */
  const marked = useRef<Set<string> | null>(null);
  /** Where on the screen you've just picked one. */
  const reached = useRef<DOMRect | null>(null);
  /** What's being reacted to. */
  const [picking, setPicking] = useState<{ id: string; held: boolean } | null>(null);
  const doing = useDoing(talk, !!throws);
  const swipe = useSwipe(throws && ((id) => {
    const line = all.get(id);
    if (line) (talk.setAbout({ how: "reply", line }), startTyping());
  }));
  const hold = useHold((id, held) => {
    if (held) buzz(HELD);
    setPicking({ id, held });
  }, swipe);
  /** Shows what a reply is to. */
  const goTo = (id: string) => {
    const puff = puffOf(root.current, id), view = list.current?.getBoundingClientRect();
    if (!puff || !view || picking) return;
    const at = puff.getBoundingClientRect(), still = calm();
    list.current!.scrollBy({ top: at.top + at.height / 2 - view.top - view.height / 2, behavior: still ? "auto" : "smooth" });
    puff.animate(still ? [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }] : [{ scale: 1 }, { scale: 1.08 }, { scale: 0.98 }, { scale: 1 }], { duration: 420, delay: still ? 0 : 280, easing: "ease-in-out" });
  };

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
  // Whoever reacts hops too. This is after `place`, which says where the corner is.
  useLayoutEffect(() => {
    const each = [...talk.on].flatMap(([id, on]) => [...on].map(([by, what]) => ({ id, by, what, key: markKey(id, by, what) })));
    const fresh = each.filter((x) => marked.current && !marked.current.has(x.key));
    marked.current = new Set(each.map((x) => x.key));
    if (!fresh.length) return;
    hop(fresh.map((x) => x.by));
    const picked = reached.current;
    reached.current = null;
    for (const { id, by, what } of fresh) {
      // Only what's picked on this phone is felt on it.
      const from = by === me.id ? picked : null, feel = REACTION_FEELS[what];
      // With less motion it's there at once, so that's all there is to feel.
      if (calm()) {
        if (from) buzz(feel[0][1]);
        continue;
      }
      // After the phone was locked for a while, the ones from before are just there.
      const at = from ? BEFORE : talk.reactions.findLast((r) => r.line === id && r.by === by)?.at ?? BEFORE;
      if (!all.has(id) || (at !== BEFORE && now.current - at > LATE) || (at === AFTER && fresh.length > 2)) continue;
      const puff = puffOf(root.current, id), mark = puff?.querySelector<HTMLElement>(`[data-mark="${CSS.escape(by)}"]`);
      const lands = puff && mark ? land(puff, mark, what, from) : 0;
      // Whoever said it feels it.
      later(lands, () => {
        face(all.get(id)!.by, FEELS[what], what === "heart" ? 2200 : 1300);
        if (from) play(feel);
      });
    }
  }, [talk.on]);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => {
      place(root.current!);
      tall.current = list.current!.querySelector("ol")!.offsetHeight;
    });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);
  /** A bubble got taller by itself, so its cloud is drawn again. Whoever is reading further up stays where they were. */
  const grew = useCallback(() => {
    place(root.current!);
    const height = list.current!.querySelector("ol")!.offsetHeight;
    if (reading(list.current)) list.current!.scrollTop -= height - (tall.current ?? height);
    tall.current = height;
  }, []);
  const scrolled = () => {
    const up = reading(list.current);
    setBack(up);
    if (!up) setMissed(0);
  };

  // A tap is a piece in the air right away, and quick taps at the same box go to everyone else as one handful.
  const [thrown, setThrown] = useState(false);
  const hand = useRef<{ id: string; pieces: number; to: string | null; timer?: ReturnType<typeof setTimeout> }>({ id: "", pieces: 0, to: null });
  const send = useRef(talk.send);
  send.current = talk.send;
  const letGo = () => {
    const { id, pieces, to, timer } = hand.current;
    clearTimeout(timer);
    hand.current = { id: "", pieces: 0, to: null };
    // What couldn't be thrown comes off again.
    if (pieces) void send.current("throw", { id, pieces, to }).then((sent) => sent || setThrew((old) => old.filter((l) => l.id !== id)));
  };
  /** Someone who isn't ready yet has kernels. */
  const popped = mood(me) !== "wait";
  useEffect(() => letGo, []);
  /** Whether your own box uses what you're holding. */
  const uses = !!throws && worksHere(me.outfit.hand);
  const tap = (to: string | null) => {
    if (!to && uses) return engine.use(seatKey(me.id));
    setThrown(true);
    hop([me.id]);
    const { flavor } = me.outfit;
    const how = { popped: popped || throws === "talk", flavor, blocked: !!to && engine.guarded(to) };
    if (throws === "room") {
      if (!calm()) toss(me.id, to, 1, how);
      return sendThrown([tapped({ id: me.id, flavor }, to, popped, taps++)]);
    }
    const h = hand.current;
    if (h.to !== to) letGo();
    clearTimeout(hand.current.timer);
    if (!hand.current.pieces) hand.current = { id: makeId(), pieces: 0, to };
    const { id, pieces } = hand.current;
    if (to) setThrew((old) => [...old.filter((l) => l.id !== id), { id, by: me.id, at: now.current, words: "", pieces: pieces + 1, to }]);
    if (!calm()) (toss(me.id, to, 1, how, 0, { id, from: pieces }), fly([pieceKey(id, pieces)]));
    if (++hand.current.pieces >= MOST_PIECES) letGo();
    else hand.current.timer = setTimeout(letGo, HANDFUL);
  };

  // Somebody who's still watching can say something once there are already words after the end, so those are kept under it.
  const isAfter = (p: Puff | undefined) => !!p && all.get(p.id)?.at === AFTER;
  const said = after ? [...puffs.filter((p) => !isAfter(p)), ...puffs.filter(isAfter)] : puffs;
  /** Where the end is, among those. */
  const end = after ? said.length - puffs.filter(isAfter).length : -1;
  /** The day it was said, when that's another one than the one before it. */
  const day = (i: number) => {
    if (i < end || !after) return null;
    const on = all.get(said[i].id)?.on, before = i > end ? all.get(said[i - 1].id)?.on : s.today;
    return on && on !== before ? dayText(on, s.today) : null;
  };
  /** Said by whoever said the one before it, so it doesn't have their name again. */
  const same = (i: number) => i > 0 && i !== end && !said[i].late && !said[i - 1].late && !day(i) && all.get(said[i - 1].id)?.by === all.get(said[i].id)?.by;
  /** `still` is while it's picked, when a tap on what it's a reply to only closes that. */
  const inside = (p: Puff, i: number, l: Line & { state?: Unsent["state"] }, still = false) => {
    const yours = l.by === me.id, big = onlyEmoji(l.words), re = l.re && all.get(l.re);
    return (
      <div>
        <span className={(yours || same(i)) && !p.late ? "off" : "by"}>
          {!yours && <Small of={person(l.by) ?? NOBODY} size="1.15rem" />}
          <b className={yours ? "off" : undefined}>{name(l.by)}</b>
          {p.late && <span>at {clockText(l.at)}</span>}
        </span>
        {re && <Quote line={re} go={still ? undefined : () => goTo(re.id)} />}
        {l.pic ? <Picture pic={l.pic} id={l.id} by={yours ? "you" : name(l.by)} /> : l.words ? (l.preview ? <>{besideLink(l.words) && <Words words={besideLink(l.words)} act={drawnAs(l.words)} />}<LinkCard of={l.preview} /></> : <Words words={l.words} act={big ? null : drawnAs(l.words)} />) : <p>{threwText(l, me.id, name)}</p>}
        {l.edited && <span className="edited">Edited</span>}
        {l.state === "going" && <Sending grew={grew} />}
        {l.state === "failed" && <button type="button" className="retry" onMouseDown={keepTyping} onClick={() => talk.again(l.id)}>Not sent. Tap to try again.</button>}
      </div>
    );
  };
  /** Whether it can be reacted to: words or a picture that are with everyone else by now. */
  const open = (l: Line & { state?: Unsent["state"] }) => !!(l.words || l.pic) && !l.state;
  const picked = picking ? said.findIndex((p) => p.id === picking.id) : -1;
  const to = picking && all.get(picking.id);

  // Catching up on another night, a guest has a seat once they've said something.
  const tonight = s.together?.title.id === talk.title.id && s.together.episode === talk.episode;
  const guests = tonight ? s.together!.guests : s.guests.filter((g) => lines.some((l) => l.by === g.id));
  const seats = [...[...s.people, ...guests].filter((p) => p.id !== me.id), me];
  there.current = seats.filter((p) => mood(p) !== "out" && (throws === "room" || mood(p) === "in")).map((p) => p.id);

  // The scenery goes with what the group is watching now, once I've unveiled it. A guest is only sent what's for their night, so they see the place without anything of the group's in it.
  const where = !framed ? null : s.visit ? placeOf(talk.title) : s.now?.id === talk.title.id && !s.unveil?.covered ? placeOf(s.now) : null;
  const things = !where ? null : (s.scenery?.things ?? NOTHING);
  const around = useAround(root, things, seats.length), casts = around && castsAround(around, things ?? NOTHING, s.light);
  return (
    <section className={`show${puffs.length ? " talking" : ""}${around ? " scene" : ""}`} ref={root} style={around ? ({ "--lift": `${around.lift}px` } as CSSProperties) : undefined} aria-label="What people are saying">
      {where && around && <Behind background={s.scenery?.background ?? backgroundsOf(where)[0].id} light={s.light} things={things!} at={around} />}
      <div className="heard">
        <div className="stage" ref={list} onScroll={scrolled}>
          {!puffs.length && children}
          <ol role="log" ref={lineComings} {...hold}>
            {said.flatMap((p, i) => {
              const l = all.get(p.id);
              // Taken back, and about to go.
              if (!l) return null;
              const yours = l.by === me.id;
              const on = talk.on.get(l.id), big = onlyEmoji(l.words), how = big ? null : drawnAs(l.words), today = day(i);
              return [
                i === end && <End key="end" of={after!} />,
                today && <li key={`${p.id} day`} className="said-on">{today}</li>,
                <li key={p.id} className={`puff${big ? " emoji" : ""}${how ? ` ${AS[how]}` : ""}${p.fresh ? " fresh" : ""}${yours ? " yours" : ""}${same(i) ? " same" : ""}${l.state ? ` is-${l.state}` : ""}`} data-by={l.by} data-puff={l.id} data-line={open(l) ? l.id : undefined}>
                  {stuck.has(l.id) && <StuckOn all={stuck.get(l.id)!} flying={flying} yours={yours} />}
                  <svg aria-hidden="true"><path /></svg>
                  {inside(p, i, l)}
                  {how === "love" && <Hearts />}
                  {(open(l) || on) && (
                    <button type="button" ref={marks} className={on ? "reacts" : "reacts none"} aria-label={on ? `Reactions. ${reactionsText(on, name)}` : reactText(l)} onMouseDown={keepTyping} onClick={() => open(l) && setPicking({ id: l.id, held: false })}>
                      {on ? <Chips on={on} fresh={(by, what) => !!marked.current && !marked.current.has(markKey(l.id, by, what))} /> : <Icon d={ICONS.react} size={20} />}
                    </button>
                  )}
                </li>,
              ];
            })}
            {!!said.length && end === said.length && <End of={after!} />}
          </ol>
        </div>
        {!talk.live && <p className="wait unheard lost" role="status">Can't connect. New messages may be missing.</p>}
        {back && (
          <button type="button" className="btn small newest" aria-label={missed ? `Go to the ${missed} new` : "Go to the newest"} onMouseDown={keepTyping} onClick={() => toEnd(list.current)}>
            {missed > 0 && <span>{missed} new</span>}
            <Icon d={ICONS.down} size={20} />
          </button>
        )}
      </div>
      <div className="people">
        {seats.map((p, i) => {
          const m = mood(p);
          const mine = p.id === me.id;
          // Nothing says so when it uses what they're holding (the owner's choice, 27 December 2026).
          const under = word(p) || (throws && mine && !thrown && !uses ? "Tap to throw" : "");
          const hand = held[p.id];
          const seat = (
            <>
              <ByFire casts={casts?.[i] ?? null}><ChatBox engine={engine} p={hand ? { ...p, outfit: { ...p.outfit, hand } } : p} mood={m} hop={hops[p.id] ?? 0} doing={faces[p.id] ?? null} lift={around?.riders.includes(i) ? around.lift : 0} /></ByFire>
              <span className="b">{name(p.id)}</span>
              <span className="w" id={`${words}${p.id}`}>{under}</span>
            </>
          );
          return (
            <div key={p.id} data-seat={p.id}>
              {throws ? (
                <button type="button" className="seat" aria-label={mine ? (uses ? "Use what you're holding" : "Throw popcorn in the air") : `Throw popcorn at ${p.name}`} aria-describedby={`${words}${p.id}`} onMouseDown={keepTyping} onClick={() => tap(mine ? null : p.id)}>{seat}</button>
              ) : seat}
            </div>
          );
        })}
      </div>
      {around && <CanoeFront light={s.light} things={things!} at={around} />}
      {picking && to && picked >= 0 && open(to) && (
        <Picker key={picking.id} line={to} on={talk.on.get(to.id) ?? NONE} held={picking.held} yours={to.by === me.id} does={doing(to)} pick={(what, from) => { reached.current = what && from; talk.react(to.id, what); }} close={() => setPicking(null)}>
          {inside(said[picked], picked, to, true)}
        </Picker>
      )}
      <div className="sky" aria-hidden="true">
        {air.map((f) => <Piece key={f.key} f={f} hit={() => hit(f.to!)} spot={() => landing(onWords.current, f.piece)} lands={() => lands(f)} done={() => done(f)} />)}
      </div>
      <ChatAir engine={engine} />
    </section>
  );
}
/** Says that your own words haven't got there yet. Only when it's taking a while, as they fade (styles.css). */
function Sending({ grew }: { grew: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 600);
    return () => clearTimeout(t);
  }, []);
  useLayoutEffect(() => {
    if (slow) grew();
  }, [slow, grew]);
  return slow && <span className="sending">Sending</span>;
}
/** Between what was said during it and since. */
const End = ({ of }: { of: string }) => <li className="the-end"><b>The end</b><span>Only people who've finished {of} can see what's below.</span></li>;
/** The newest is at the bottom, which is 0, and further back is less than that (`column-reverse`, styles.css). So it stays at the newest by itself. */
const reading = (list: HTMLElement | null) => !!list && list.scrollTop < -BACK;
/** An iPhone carries on with a flick after the list has been moved, so for a moment it can't scroll at all. That takes a frame to reach the phone's scrolling, hence two. */
export const toEnd = (list: HTMLElement | null) => {
  if (!list?.scrollTop) return;
  list.style.overflow = "hidden";
  list.scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => (list.style.overflow = "")));
};
const NOTHING: readonly never[] = [];
/** How each way of saying something is drawn (styles.css). */
const AS = { shout: "shouted", laugh: "laughed", love: "loved", drawn: "drawn" } as const;
/** Moving with its feet on the ground. */
const standing = <T extends object>(k: T) => ({ ...k, transformOrigin: "50% 100%" });
const jump = (box: HTMLElement | null, high: number, times = 1) =>
  box?.animate(
    [...Array.from({ length: times }, (_, i) => high * (1 - i * 0.3)).flatMap((h) => [{ transform: "scale(1.08, 0.88)" }, { transform: `translateY(${-h}px) scale(0.94, 1.1)` }]), { transform: "none" }].map(standing),
    { duration: 430 * times, easing: "ease-in-out" },
  );
/** Does something after so many milliseconds, unless the screen has gone by then. */
function useLater() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return useCallback((ms: number, what: () => void) => {
    const t = setTimeout(() => (timers.current.delete(t), what()), ms);
    timers.current.add(t);
  }, []);
}
/** What's so for somebody only for a moment. The last thing counts, for as long as it was given. */
function useBriefly<T>(later: ReturnType<typeof useLater>) {
  const [all, setAll] = useState<Record<string, { what: T; n: number }>>({}), last = useRef(0);
  const set = (id: string, what: T, ms: number) => {
    const n = ++last.current;
    setAll((old) => ({ ...old, [id]: { what, n } }));
    later(ms, () => setAll((old) => (old[id]?.n === n ? Object.fromEntries(Object.entries(old).filter(([k]) => k !== id)) : old)));
  };
  return [Object.fromEntries(Object.entries(all).map(([id, { what }]) => [id, what])) as Partial<Record<string, T>>, set] as const;
}
type OnWords = ReturnType<typeof stuckOn>;
/** The pieces that came with one thing. */
const keysFrom = (stuck: OnWords, from: string) => [...stuck.values()].flat().filter((x) => x.from === from).map((x) => x.key);
/** Which words a piece is on, and the how manieth it is there. */
function landing(stuck: OnWords, piece: string | undefined): [id: string, i: number] | null {
  for (const [id, all] of stuck) {
    const i = all.findIndex((x) => x.key === piece);
    if (i >= 0) return [id, i];
  }
  return null;
}
const puffOf = (el: HTMLElement | null, id: string) => el?.querySelector<HTMLElement>(`[data-puff="${CSS.escape(id)}"]`);
const seatOf = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-seat="${CSS.escape(id)}"] .box`);

const STEPS = 18;
const FALL = 850;
/** How long a piece is in the air, in seconds: up and down again, across to somebody, off them, and over to what they said. */
const UP = 1.5, ACROSS = 0.6, OFF = 0.8, ONTO = 0.42;
/** Where somebody's face is, from the top of their box. */
const FACE = 0.6;
/**
 * Up out of a box and down again, bouncing off the sides. One that's thrown at someone goes over to them, and from there to what they said last,
 * where it sticks (`spot`), or bounces off when there's nothing for it to stick to.
 */
function Piece({ f, hit, spot, lands, done }: { f: Flight; hit: () => void; spot: () => [id: string, i: number] | null; lands: () => void; done: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const now = useRef({ hit, spot, lands, done });
  now.current = { hit, spot, lands, done };
  useLayoutEffect(() => {
    const el = ref.current!;
    const show = el.closest<HTMLElement>(".show")!;
    const sky = el.parentElement!.getBoundingClientRect();
    const size = el.offsetWidth;
    const wide = sky.width - size;
    /** Where in the sky a piece is when it's over the middle of someone's box, this far down it. */
    const over = (box: Element, down: number) => {
      const r = box.getBoundingClientRect();
      return [r.left - sky.left + r.width / 2 - size / 2, r.top - sky.top + r.height * down - raisedIn(box)];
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
    /** Where that is, unless it has gone out of the window since. */
    const sticks = (): [x: number, y: number] | null => {
      const [id, i] = now.current.spot() ?? [], r = id && puffOf(show, id)?.getBoundingClientRect(), view = show.querySelector(".stage")!.getBoundingClientRect();
      if (!r || r.top < view.top || r.top > view.bottom - 6) return null;
      // The same place as when it's stuck there (fun.tsx).
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), li = puffOf(show, id)!, clear = parseFloat(li.style.getPropertyValue("--clear")) || 2 * rem, yours = li.classList.contains("yours");
      const [x, y] = spotOf(i!, yours);
      return [r.left - sky.left + along(x, r.width, rem, clear) - size / 2, r.top - sky.top + along(y, r.height, rem, clear) - size / 2];
    };
    if (f.rains) {
      const to = sticks();
      if (!to) return now.current.done();
      const down = el.animate([{ opacity: 1, transform: `translate(${to[0] + f.across * 90}px, -50px) rotate(${f.turn}deg)` }, { opacity: 1, transform: `translate(${to[0]}px, ${to[1]}px)` }], { duration: 480 + to[1] * 0.7, delay: f.after, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" });
      down.onfinish = () => now.current.lands();
      return () => down.cancel();
    }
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
      const to = f.blocked ? null : sticks();
      if (to) {
        air = fly(ONTO, 0, (t) => { const k = t / ONTO; return [toX + (to[0] - toX) * k, toY + (to[1] - toY) * k - 136 * k * (1 - k), f.turn * (ACROSS + t)]; });
        return void (air.onfinish = () => now.current.lands());
      }
      air = fly(OFF, 0, (t) => [toX - way * (50 + f.up * 90) * t, toY - 230 * t + FALL * t * t, f.turn * (ACROSS - t)]);
      air.onfinish = () => now.current.done();
    };
    return () => air.cancel();
  }, [f]);
  return <span ref={ref}><Corn popped={f.popped} half={f.half ? 1 : 0} v={f.look} flavor={f.flavor} size={f.popped ? "100%" : "68%"} outlined /></span>;
}
