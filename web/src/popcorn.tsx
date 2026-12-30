import { type CSSProperties, createContext, memo, useContext, useMemo, useState } from "react";
import { Art } from "./art.tsx";
import { BODIES, inside } from "./bodies.ts";
import { KERNEL, MY, bit, halfArt, heapArt, inkOf, looseArt, num, pen, solid, turn } from "./draw.ts";
import { Frog, useFrog } from "./frog.tsx";
import { useIdle } from "./idle.ts";
import { type Moves, agape } from "./moves.ts";
import { Pigeon, usePigeon } from "./pigeon.tsx";
import { OUT_OF_MOUTH, ROUND, crabArt } from "./outlast.ts";
import { Outline, Silhouette, useOutline } from "./outline.tsx";
import { Shade, Thrown } from "./shading.tsx";
import { DOING, type Dressed, EYES, GLASSES, MOUTHS, dazed, dress, hatAlone, shocked, smitten, squeezed } from "./parts.ts";
import { KERNELS, type Mood } from "../../shared/boxes.ts";
import { type Crab, crabsOn } from "../../shared/crabs.ts";
import { type Outfit, hairOf, plainOutfit, raisedBy, sitsOf } from "../../shared/outfit.ts";
import { type Flavor, type Piece, behindOf, crest, fullHeap, seatOf } from "../../shared/pile.ts";
import { LID, type Look, WIDE } from "../../shared/toss.ts";

// The drawings: everyone's popcorn box, the single pieces and kernels that ratings are made of, and the edges and heaps made of them.
// How they're drawn is draw.ts, the box itself is bodies.ts, and what it can wear is parts.ts.

/** What every drawing shares: the front of each kind of box, which a pattern on it is cut to. */
export const Fronts = () => (
  <defs>
    {Object.entries(BODIES).map(([body, { front }]) => <clipPath key={body} id={`front-${body}`}><path d={front} /></clipPath>)}
    <clipPath id="frog"><path d={ROUND} clipRule="evenodd" /></clipPath>
    <clipPath id="tongue">{OUT_OF_MOUTH.map((d) => <path key={d} d={d} />)}</clipPath>
  </defs>
);
/** The same for a whole page, once, before anything that's drawn. */
export const Shared = () => <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><Fronts /></svg>;

/** Where someone looks when nothing is going on: straight ahead, or away while they haven't said. */
const AHEAD = { x: 0, y: 0, hat: 0, tip: 0, off: false, licks: 0 as const, short: false, crabs: null, doing: null }, AWAY = { ...AHEAD, x: 2, y: -3 };
/** For what's left of somebody who isn't in the group anymore. */
export const NOBODY: Dressed = { box: 0, outfit: plainOutfit(0) };

/**
 * True for whoever is sitting: in a canoe, or in a picture that's drawn around somebody with nothing on their feet. Their legs are out of sight, so they aren't drawn, and
 * nobody is any higher for having shoes on.
 */
export const Sitting = createContext(false);
/** How much higher somebody is for what's on their feet (`raisedBy`), where they are. */
export const useRaised = (outfit: Outfit): number => (useContext(Sitting) ? 0 : raisedBy(outfit));
/** The same in pixels, for somebody on the page who's inside `el`. */
export function raisedIn(el: Element): number {
  const svg = el.querySelector<SVGSVGElement>("svg.box");
  return svg ? ((svg.viewBox.baseVal.y + 8) * svg.getBoundingClientRect().width) / WIDE : 0;
}
/** As high as anything on somebody's head goes, in the units of the drawing. */
const HIGHEST = -50;
/** Everything an outfit has, from the top of a hat down to the ground. */
export const wholeView = (outfit: Outfit) => (raisedBy(outfit) ? `-52 ${HIGHEST} 226 226` : `-42 ${HIGHEST} 206 206`);

/**
 * Someone's popcorn box: full of popcorn when they're in, full of unpopped kernels while they haven't said, shut when they can't. `size` is
 * how wide it is, as a CSS length. It pops as it appears with `pop`, so give it a new key to do it again. Give it a `label` when nothing beside
 * it says the same. `look` is for one whose popcorn is being pulled off (toss.tsx). `view` is for only part of it. With shoes on, somebody
 * takes up as much room as anyone, with their feet on the ground, and their popcorn is over the top of it, where hats are. An animal on a
 * `lively` one does things by itself (frog.tsx, pigeon.tsx, and the crabs), and so does the face of one that `idles` (idle.ts), which is for the bigger ones: a chat
 * full of them would never sit still. An `alive` one does both, and moves its arm too (screens/Dress.tsx). A `shadow` is only its shape (firelight.tsx).
 * A hat goes over the top of the drawing without taking up room there, so one with words over it is `clear`, which leaves room for the tallest.
 */
/** The seconds from one of a crab's wiggles to its next, as in styles.css, and how many crabs come before the first on each part. */
const WIGGLES = 7, BEFORE: Record<Crab["on"], number> = { print: 0, face: 8, hat: 11 };
export function Box({ of, mood = "in", size, label, style, pop, look, view, alive, lively = !!alive, idles = !!alive, shadow, clear }: { of: Dressed; mood?: Mood; size: string; label?: string; style?: CSSProperties; pop?: boolean; look?: Look; view?: string; alive?: boolean; lively?: boolean; idles?: boolean; shadow?: boolean; clear?: boolean }) {
  const Around = shadow ? Silhouette : Outline;
  const { box, outfit, gray, left, spent, asleep } = of, raised = useRaised(outfit), sits = useContext(Sitting);
  const parts = useMemo(() => dress({ box, outfit, gray, left, spent }, mood), [box, outfit, mood, gray, left, spent]);
  const { x, y, hat, tip, off, licks, short, ...rest } = look ?? (mood === "wait" ? AWAY : AHEAD), doing = asleep ? undefined : rest.doing;
  const { moves, ref } = useIdle(idles && !asleep, outfit, mood);
  // What's happening to somebody goes before what they'd do by themselves.
  const does: Moves = (doing ? null : moves) ?? {}, squeezes = doing === "ouch" || doing === "laugh" || !!does.squeezed;
  const { mx = 0, my = 0, mouthSize = 1, down = 0, lean = 0 } = does;
  const hair = hairOf(outfit), behind = behindOf(hair), jumped = does.popped?.length ?? 0;
  const heap = look?.heap ?? without(fullHeap(hair, mood, outfit.body), jumped);
  // As far as an eye can go is 1.
  // Asleep, their eyes are shut as they are when somebody can't make it. What's over their head still says whether they can.
  const face = { ...does, mood: asleep ? ("out" as const) : mood, x: does.x ?? x / 3.2, y: does.y ?? y / 3.2, skin: parts.skin };
  const mouth = asleep ? agape(4.6, 3.8) : doing && doing !== "love" && doing !== "dizzy" ? DOING[doing]() : (does.mouth ?? MOUTHS[outfit.mouth](mood));
  const crabs = look?.crabs ?? crabsOn({ ...outfit, shape: hair }, mood, heap);
  // On a lively box each crab wiggles now and then, at its own moment (the owner's choice, 27 December 2026, over wiggling without stopping,
  // and over holding still on Now). How long between wiggles is in styles.css.
  const [start] = useState(() => Math.random() * WIGGLES);
  const turnOf = (c: Crab) => (start + (BEFORE[c.on] + Number(c.id.slice(c.on.length))) * WIGGLES * 0.618) % WIGGLES;
  const climbing = (on: Crab["on"]) => crabs.filter((c) => c.on === on).map((c) => <g key={c.id} transform={`translate(${c.x} ${c.y}) rotate(${c.turn})`}><Art svg={crabArt(c)} className={lively ? "climb" : undefined} style={lively ? { animationDelay: `${-turnOf(c)}s` } : undefined} /></g>);
  const frog = useFrog(outfit.hat === "tree-frog" && lively, off, licks !== 0, !!look?.wets);
  const pigeon = usePigeon(outfit.hat === "pigeon" && lively, off, licks, !!look?.wets);
  const hangs = (p: Piece) => p.id >= behind && p.id < heapArt(hair, outfit.flavor).length;
  const hands = (
    <>
      <Art svg={parts.floating} className={alive ? "arm bob" : "arm"} />
      <Art svg={parts.hand} className="arm" />
      <Art svg={parts.other} className="other" />
    </>
  );
  const all = (
    <>
        {look && parts.shade && <g className="shade" opacity="0"><Art svg={parts.shade[0]} /></g>}
        <Art svg={parts.back} />
        {!sits && <Art svg={parts.feet} />}
        {parts.ears && <Art {...parts.hat(hat, heap, does.tip ?? tip)} />}
        {(mood === "wait" || short || jumped > 0) && <Art svg={inside(outfit.body)} />}
        <Heap pieces={heap.filter((p) => !hangs(p))} mood={mood} outfit={outfit} />
        <Art svg={parts.front} />
        {climbing("print")}
        <Thrown front={BODIES[outfit.body].front}>{hands}</Thrown>
        <g transform={down ? `translate(0 ${num(down)})` : undefined}>
          <Art svg={parts.beard} />
          <Art svg={squeezes ? squeezed(outfit.eyes) : doing === "bare" ? shocked(outfit.eyes, face) : doing === "dizzy" ? dazed(outfit.eyes) : doing === "love" ? smitten(outfit.eyes) : EYES[outfit.eyes](face, outfit.glasses !== "none")} inner />
          <Art svg={mx || my || mouthSize !== 1 ? turn(`translate(${num(60 + mx)} ${num(MY + my)}) scale(${num(mouthSize)}) translate(-60 ${-MY})`, mouth) : mouth} inner />
          <Art svg={parts.face} />
          {climbing("face")}
          <Art svg={GLASSES[outfit.glasses](squeezes ? { ...face, mood: "out" } : face)} />
        </g>
        <Heap pieces={heap.filter(hangs)} mood={mood} outfit={outfit} />
        {outfit.hat === "tree-frog" ? !off && <Frog {...parts.hat(hat, heap, does.tip ?? tip)} doing={frog} licks={licks} /> : outfit.hat === "pigeon" ? !off && <Pigeon {...parts.hat(hat, heap, does.tip ?? tip)} doing={pigeon} licks={licks} /> : !parts.ears && !off && <Art {...parts.hat(hat, heap, does.tip ?? tip)} />}
        {climbing("hat")}
        {look && parts.shade && <g className="shade" opacity="0"><Art svg={parts.shade[1]} /></g>}
        {/* The arm, which moves when what it holds is tapped (toss.tsx). */}
        {hands}
        <Art svg={does.off ?? ""} />
    </>
  );
  return (
    <svg viewBox={view ?? `-2 ${raised - 8} 124 156`} data-raised={raised || undefined} className={["box", pop && "pop", lively && "lively", shadow && "shape"].filter(Boolean).join(" ")} style={{ width: size, ...(clear && { marginTop: `calc(${size} * ${(raised - 8 - HIGHEST) / 124})` }), ...style, ...(lean && { transform: `rotate(${num(lean)}deg)`, transformOrigin: "50% 94%" }) }} ref={ref} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <Around>{all}</Around>
      {!shadow && <Shade>{all}</Shade>}
      {does.popped && <Outline>{does.popped.map((p) => <Art key={p.v} svg={looseArt(outfit.flavor, p.v)} at={p.at} />)}</Outline>}
      {look?.wets && <Patter look={look} mood={mood} outfit={outfit} />}
      {does.word && <g className="word" transform={does.word.at}><text textAnchor="middle">{does.word.text}</text></g>}
    </svg>
  );
}
/** Rain on somebody's head: little splashes on the popcorn, or on whatever is over it. */
function Patter({ look, mood, outfit }: { look: Look; mood: Mood; outfit: Outfit }) {
  const [x, y, turned] = seatOf(hairOf(outfit), mood), { size } = sitsOf(outfit.hat), hatted = !!size && !look.off, turn = Math.tan((turned * Math.PI) / 180);
  const on = (u: number) => {
    const top = mood === "out" ? LID : crest(look.heap, u);
    return hatted && Math.abs(u - x) < size[0] * 0.8 ? Math.min(top, y + look.hat + (u - x) * turn - size[1] * (1 - ((u - x) / size[0]) ** 2)) : top;
  };
  const splash = (u: number) => { const v = num(on(u)); return `M${u - 6} ${num(v - 5)}l-3.6 -4M${u} ${num(v - 7)}v-5.4M${u + 6} ${num(v - 5)}l3.6 -4`; };
  return <>{[[31, 72, 95], [52, 88], [41, 62, 82]].map((xs, i) => <g key={i} className="patter" style={{ animationDelay: `${-i * 0.13}s` }}><Art svg={pen(xs.map(splash).join(""), 2.2, "#DCEFF5")} /></g>)}</>;
}
/** What's left of a heap when that many have jumped out of the top of it. */
function without(heap: Piece[], howMany: number): Piece[] {
  if (!howMany) return heap;
  const gone = new Set([...heap].sort((a, b) => a.y - b.y).slice(0, Math.min(howMany, heap.length >> 1)));
  return heap.filter((p) => !gone.has(p));
}
/** The pieces in a box, or the kernels. Any of them can be somebody else's, and one that landed on top is a loose one. */
function Heap({ pieces, mood, outfit }: { pieces: Piece[]; mood: Mood; outfit: Outfit }) {
  const outline = useOutline(), mine = heapArt(hairOf(outfit), outfit.flavor);
  const puff = ({ id, flavor }: Piece) => (flavor ? heapArt(hairOf(outfit), flavor) : mine)[id];
  const at = (p: Piece) => (mood === "wait" ? `translate(${p.x} ${p.y}) rotate(${KERNELS[p.id][2]}) scale(${p.r / 9})` : `translate(${p.x} ${p.y})${puff(p) ? "" : ` scale(${p.r / 10})`}`);
  const corn = (p: Piece) => (mood === "wait" ? KERNEL : (puff(p)?.corn ?? looseArt(p.flavor ?? outfit.flavor, p.id)));
  const line = (p: Piece) => (mood === "wait" ? undefined : puff(p)?.line);
  // The outline of all of it at once, because one for each piece was slow where there are many boxes (screens/Dress.tsx). A piece's line goes further than it does.
  if (outline) return <Art svg={pieces.map((p) => turn(at(p), line(p) ?? corn(p))).join("")} />;
  // Every line first, so that popcorn covers them all but the one around the outside.
  return (
    <>
      {pieces.map((p) => <Art key={p.id} svg={line(p) ?? ""} at={at(p)} />)}
      {pieces.map((p) => <Art key={p.id} svg={corn(p)} at={at(p)} />)}
    </>
  );
}

/** Someone's hat by itself, once it has been knocked off a box as wide as `size` pixels. */
export function HatAlone({ outfit, mood, size }: { outfit: Outfit; mood: Mood; size: number }) {
  const art = useMemo(() => hatAlone(outfit, seatOf(hairOf(outfit), mood)[2]), [outfit, mood]);
  const width = (size * 128) / WIDE;
  return <svg viewBox="-64 -64 128 128" style={{ width, height: width, margin: `0 0 ${-width / 2}px ${-width / 2}px` }}><Outline><Art svg={art} /></Outline></svg>;
}

/** The same for a crab. */
export const CrabAlone = memo(function CrabAlone({ crab, size }: { crab: Parameters<typeof crabArt>[0]; size: number }) {
  const width = (size * 128) / WIDE;
  return <svg viewBox="-64 -64 128 128" style={{ width, height: width, margin: `0 0 ${-width / 2}px ${-width / 2}px` }}><Outline><Art svg={crabArt(crab)} /></Outline></svg>;
});

/** One piece of popcorn, or one kernel that hasn't popped. With `half`, only the left (-1) or the right (1) of it, after a blade. One that came off somebody's box is `outlined`, as the box is. */
export function Corn({ popped, half = 0, v = 0, flavor = "butter", size, style, pop, outlined }: { popped: boolean; half?: -1 | 0 | 1; v?: number; flavor?: Flavor; size?: string; style?: CSSProperties; pop?: boolean; outlined?: boolean }) {
  const art = <Art svg={half ? halfArt(popped, flavor, v, half) : popped ? looseArt(flavor, v) : KERNEL} />;
  return (
    <svg viewBox="-13 -13 26 26" className={pop ? "corn pop" : "corn"} style={{ width: size, ...style }} aria-hidden="true">
      {outlined ? <Outline wide={2.5}>{art}</Outline> : art}
    </svg>
  );
}
/** One in a bigger drawing, about as big as the one in `Corn` is at 36 across. */
const Loose = ({ at: [x, y, size, turn], v }: { at: readonly [x: number, y: number, size: number, turn: number]; v: number }) => <Art svg={looseArt("butter", v)} at={`translate(${x} ${y}) rotate(${turn}) scale(${size * 1.36})`} />;

/** Where a picture meets the page: a heaped edge in the page's color, like the top of a full box. */
export function Edge() {
  const sizes = [36, 30, 42, 34, 36, 42, 30, 34, 42, 36, 30, 34];
  let d = "M-14 30V24";
  for (let x = -14, i = 0; x < 1100; x += sizes[i % sizes.length], i++) {
    const s = sizes[i % sizes.length];
    d += `a${s / 2 + 1} ${s / 2 + 1} 0 0 1 ${s} 0`;
  }
  return (
    <svg className="edge" width="1100" height="28" viewBox="0 0 1100 28" aria-hidden="true">
      <path d={`${d}V30Z`} fill="var(--page)" />
    </svg>
  );
}

/** Pieces flying about: x and y are percentages, and how big each is depends on the space. */
const FLYING: [x: number, y: number, size: number, turn: number][] = [
  [3, 9, 2.1, 20], [16, 30, 1.6, 140], [8, 54, 2.6, 250], [27, 8, 2.6, 75], [22, 67, 1.9, 310], [65, 6, 3, 190], [75, 27, 2.1, 40], [87, 10, 2.6, 285],
  [84, 52, 1.6, 110], [71, 73, 3, 5], [4, 79, 2.1, 200], [89, 78, 2.6, 335], [43, 4, 1.6, 90], [58, 20, 1.9, 260],
];
export const Flying = ({ drop, few }: { drop?: boolean; few?: boolean }) => (
  <div className="flying" aria-hidden="true">
    {FLYING.filter(([, y], i) => !few || (i % 2 === 0 && y > 15)).map(([x, y, size, turn], i) => (
      <span key={i} className={drop ? "drop" : ""} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * 60}ms` }}>
        <Corn popped v={i} size={`${size}rem`} style={{ transform: `rotate(${turn}deg)` }} />
      </span>
    ))}
  </div>
);

const TOP: [x: number, y: number, size: number, turn: number, v: number][] = [
  [152, 86, 2.5, 12, 0], [212, 80, 2.7, 200, 1], [274, 88, 2.3, 95, 0], [96, 106, 2.5, 300, 1], [322, 102, 2.5, 160, 0], [178, 122, 2.7, 45, 1], [248, 118, 2.5, 250, 0],
  [42, 138, 2.3, 130, 1], [126, 134, 2.5, 15, 0], [294, 138, 2.7, 340, 1], [364, 134, 2.3, 80, 0], [6, 160, 2.5, 220, 1], [84, 156, 2.7, 170, 0], [162, 162, 2.5, 60, 1],
  [214, 156, 2.3, 280, 0], [264, 160, 2.5, 110, 1], [336, 156, 2.7, 30, 0], [40, 186, 2.5, 320, 1], [118, 182, 2.5, 90, 0], [188, 188, 2.7, 210, 1], [240, 182, 2.5, 0, 0],
  [302, 186, 2.3, 140, 1], [386, 182, 2.5, 260, 0], [-4, 210, 2.7, 50, 1], [78, 206, 2.5, 190, 0], [150, 212, 2.3, 330, 1], [216, 206, 2.7, 100, 0], [278, 210, 2.5, 230, 1],
  [340, 206, 2.5, 15, 0], [38, 230, 2.5, 290, 1], [112, 226, 2.7, 120, 0], [180, 232, 2.3, 40, 1], [252, 226, 2.5, 180, 0], [310, 230, 2.7, 70, 1], [374, 226, 2.5, 305, 0],
];
/** The colors of the big box, which the page people join on is too (`.carton`, styles.css). */
const CHERRY = "#C8203A", WHITE = "#FFF7E0";
/** The rim of a big box: a point for each of its eleven stripes. */
const rimOf = (left: number, right: number, top: number, deep: number) => {
  const step = (right - left) / 11;
  return `M${left} ${top}H${right}V${top + deep}${`l${-step / 2} 26l${-step / 2} -26`.repeat(11)}Z`;
};
/** The heap and the rim of a box as wide as the page, for the page people join on. */
export function BigBox() {
  return (
    <svg className="bigbox" viewBox="0 0 390 272" aria-hidden="true">
      <rect width="390" height="214" fill="var(--page)" />
      <svg width="390" height="214" overflow="hidden" data-grab="">{TOP.map(([x, y, size, turn, v], i) => <Loose key={i} at={[x, y, size, turn]} v={v + i} />)}</svg>
      <Art svg={solid(rimOf(-6, 396, 206, 34), CHERRY, 5)} />
    </svg>
  );
}

/** Back to front, across one repeat. */
const SPILL: [x: number, y: number, size: number, turn: number][] = [
  [36, 52, 1.9, 200], [128, 40, 2.1, 20], [214, 56, 1.9, 310], [292, 44, 2, 95], [80, 76, 2.1, 130], [172, 74, 2, 250], [254, 80, 2.1, 60], [338, 74, 1.9, 170],
  [30, 104, 2, 330], [118, 106, 2.1, 80], [206, 104, 1.9, 190], [298, 108, 2.1, 10],
];
/** Popcorn along the bottom of a wide window, however wide it is. */
export function Floor() {
  const wide = 360;
  return (
    <svg className="floor" width="100%" height="96" aria-hidden="true" data-grab="">
      <defs>
        <pattern id="spill" width={wide} height="96" patternUnits="userSpaceOnUse">
          {SPILL.flatMap(([x, y, size, turn], i) => [-wide, 0, wide].map((by) => <Loose key={`${i}${by}`} at={[x + by, y, size, turn]} v={i} />))}
        </pattern>
      </defs>
      <rect width="100%" height="96" fill="url(#spill)" />
    </svg>
  );
}

/** The whole box, for beside the form when there's room. The heap spills over its sides. */
export function Tub() {
  const [top, bottom, left, right, foot] = [212, 716, 62, 478, 54];
  const at = (n: number, y: "top" | "bottom") => (y === "top" ? left + ((right - left) * n) / 9 : left + foot + ((right - left - foot * 2) * n) / 9);
  const body = `M${left} ${top}H${right}L${right - foot} ${bottom - 12}Q${right - foot - 2} ${bottom} ${right - foot - 14} ${bottom}H${left + foot + 14}Q${left + foot + 2} ${bottom} ${left + foot} ${bottom - 12}Z`;
  const stripe = (n: number) => `M${at(n, "top")} ${top}H${at(n + 1, "top")}L${at(n + 1, "bottom")} ${bottom - 5}H${at(n, "bottom")}Z`;
  return (
    <svg className="whole" viewBox="0 0 540 724" aria-hidden="true">
      <g transform="translate(66 -6) scale(1.045)" data-grab="">{TOP.map(([x, y, size, turn, v], i) => <Loose key={i} at={[x, y, size, turn]} v={v + i} />)}</g>
      <Art svg={bit(body, WHITE) + [0, 2, 4, 6, 8].map((n) => bit(stripe(n), CHERRY)).join("") + `<path d="${body}" fill="none" stroke="${inkOf(CHERRY)}" stroke-width="7" stroke-linejoin="round"/>` + solid(rimOf(left - 14, right + 14, top - 6, 40), CHERRY, 7)} />
    </svg>
  );
}

/** A starburst, for something new. */
export function Sticker({ children }: { children: string }) {
  const points = Array.from({ length: 28 }, (_, i) => {
    const [a, r] = [(Math.PI * 2 * i) / 28, i % 2 ? 47 : 40];
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  });
  return (
    <span className="sticker">
      <svg viewBox="0 0 100 100" aria-hidden="true"><Art svg={solid(`M${points.join("L")}Z`, "#FF5F87", 2.4)} /></svg>
      <b>{children}</b>
    </span>
  );
}
