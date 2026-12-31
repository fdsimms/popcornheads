import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { poseThing } from "./camp.ts";
import { lightCamp } from "./firelight.tsx";
import { faces } from "./idle.ts";
import { Box, Corn } from "./popcorn.tsx";
import { calm } from "./reveal.tsx";
import { Backdrop } from "./scenery.tsx";
import { StillScene } from "./still.tsx";
import { replay } from "./testing.tsx";
import { Title as ShowTitle, board } from "./titles.tsx";
import { useStage } from "./toss.tsx";
import { ICONS, Icon, Name, inLook, initial, lookOf } from "./ui.tsx";
import { sharp } from "../../shared/pictures.ts";
import { ACROSS, CURTAIN, DRAPE, UP, VALANCE, WAYS } from "./ways.ts";
import type { Mood } from "../../shared/boxes.ts";
import type { Light } from "../../shared/daylight.ts";
import { lightOf } from "../../shared/firelight.ts";
import { showFor } from "../../shared/outfit.ts";
import { type BackgroundId, LASTS, type PlaceId, type Placed, TALL, type ThingId, WIDE, hasWay, placeOf } from "../../shared/scenery.ts";
import type { Person, Title } from "../../shared/types.ts";
import { AHEAD, COMES_UP, GROWS, HOPS_IN, KNOCKS, type Part, type Plan, type View, type Way, goingIn, lookAt, planOf, showsOff } from "../../shared/unveil.ts";
import { Arriving } from "./arriving.tsx";

// Unveiling a new show on Now (shared/unveil.ts says what happens when, and what was picked over what). Until somebody has, what's behind everyone is covered
// up, with their boxes in front of it as usual. Then it's played once over the whole screen, and ends where it began, with the cover gone.

/** Unveiled on this phone since the page was opened, in case the server never hears. */
const been = new Set<string>();
/** What the button says, before and after, and what it looks like. */
const buttonFor = (place: PlaceId | null) => (hasWay(place) ? WAYS[place] : CURTAIN);

/** Whether what's on is still covered up, and how to unveil it. `things` is all the scenery that's there. */
export function useUnveiling(things: readonly Placed[]) {
  const { s, act } = useApp(), t = s.now, place = t && placeOf(t), key = `${t?.id} ${place}`, { go, again } = buttonFor(place);
  // Which one is playing, and what was there when it started: something that's put there in the meantime still has to come up on Now.
  const [shown, setShown] = useState<{ key: string; ids: ThingId[]; again: boolean } | null>(null), playing = shown?.key === key;
  const covered = !!t && !!s.unveil?.covered && !been.has(key);
  const ids = things.map((p) => p.id), saw = (seen: ThingId[]) => {
    been.add(key);
    if (t) void act("/unveiled", { title: t.id, things: seen });
  };
  // With less motion turned on there's nothing to play, so there's no cover either.
  const still = covered && calm(), latest = useRef(() => {});
  latest.current = () => saw(ids);
  useEffect(() => {
    if (still) latest.current();
  }, [still, key]);
  // The developer's Test panel can have it played whenever.
  const play = () => setShown({ key, ids, again: !covered }), asked = useRef(play);
  asked.current = play;
  useEffect(() => {
    replay.play = () => asked.current();
    if (replay.wanted) (replay.wanted = false), asked.current();
    return () => void (replay.play = null);
  }, []);
  return { covered: covered && !still && !playing, playing: playing && !!t, repeated: !!shown?.again, go, again, place, play, done: () => (setShown(null), covered && saw(shown?.ids ?? ids)) };
}
export type Unveils = ReturnType<typeof useUnveiling>;

/** What it's covered up with: on Now, and as it starts. */
const CoverArt = ({ place }: { place: PlaceId | null }) => {
  // By the window and not by how big this is, so it's the same leaves on Now and over the whole screen.
  const way = hasWay(place) && WAYS[place], [wide] = useState(() => innerWidth > innerHeight || innerWidth > 700);
  return way ? (
    <>
      <i className="deep" style={{ background: way.deep }} />
      {way.rows(wide).map((halves, row) => halves.map((art, side) => {
        const half = <svg key={`${row}${side}`} className={way.swings ? undefined : "leaves"} data-row={row} data-side={side} viewBox={`0 ${-UP} ${wide ? ACROSS * 2 : ACROSS} ${UP}`} preserveAspectRatio="xMidYMax slice"><Art svg={art} /></svg>;
        // It gets darker as it turns away.
        return way.swings ? <span key={side} className="door" data-side={side}>{half}<i /></span> : half;
      }))}
    </>
  ) : (
    <>
      {[0, 1].map((side) => <span key={side} className="drape"><svg data-side={side} viewBox="0 0 172 640" preserveAspectRatio="none"><Art svg={DRAPE} /></svg></span>)}
      <svg className="valance" viewBox="0 0 320 74" preserveAspectRatio="xMidYMin meet"><Art svg={VALANCE} /></svg>
    </>
  );
};
/** Behind everyone on Now until it's unveiled. */
export const Cover = ({ of }: { of: Unveils }) => <span className="cover" aria-hidden="true" onClick={of.play}><CoverArt place={of.place} /></span>;
export const Uncover = ({ of }: { of: Unveils }) => {
  const { art, ink, shadow, top, padding } = buttonFor(of.place).sign;
  const look: CSSProperties = { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(art)}")`, color: ink, textShadow: shadow && `0 2px 0 ${shadow}`, top, padding };
  return <button type="button" className="uncover" style={look} onClick={of.play}>{of.go}</button>;
};
/** In the corner of the picture of something without scenery, where the buttons for that would be. With scenery it's with what there is to change. */
export const Again = ({ of }: { of: Unveils }) => (calm() ? null : <button type="button" className="arrange" onClick={of.play} aria-label={of.again}><Icon d={ICONS.again} size={20} /></button>);

/** The show's picture, over the whole screen: the tall one on a phone. */
function Picture({ t }: { t: Title }) {
  const [broken, setBroken] = useState(false);
  const tall = sharp(t.art), src = innerHeight > innerWidth ? (tall ?? t.wide) : (t.wide ?? tall);
  return src && !broken ? <Arriving src={src} alt="" onError={() => setBroken(true)} /> : <span className="letter h">{initial(t.name)}</span>;
}

/** How many pieces fly out of each box, and where one goes: how far across and up, in box widths, and how far around. It looks picked at random, and is the same every time. */
const PIECES = 7;
const some = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const flies = (i: number, j: number) => ({ x: some(i * 17.3 + j * 41.7 + 1) * 2.6 - 1.3, y: 0.9 + some(i * 17.3 + j * 41.7 + 2) * 2.4, turn: (j % 2 ? 1 : -1) * (160 + j * 40) });

/** All of it is in four boxes, one in the other, each as big as the window, and each moved to have one of its corners at that corner of the picture on Now. So what's in all four of them is what's
 * in the picture. Moving them is something Safari does together with making everything in them bigger. A `clip-path` isn't: it was ahead of that or behind it, and cut everyone in half. */
const CORNERS = ["TopLeft", "BottomRight", "TopRight", "BottomLeft"] as const;

/** Holds what the style sheet moves on the page underneath, which would be drawn again in every frame though nobody can see it: fires, crabs, and whoever starts to snore in the lean-to
 * in the meantime. Answers how to let go of it. Never with `pause` on each of them: after that, the remote can't stop them anymore (`.stopped`, styles.css). */
function holdStill(root: HTMLElement): () => void {
  const page = [...document.body.children].filter((el) => el !== root);
  for (const el of page) el.classList.add("beneath");
  return () => page.forEach((el) => el.classList.remove("beneath"));
}

interface Unveiled { t: Title; place: PlaceId | null; /** What's behind the scenery, and null while there is none. */ background: BackgroundId | null; light: Light; things: readonly Placed[]; people: { p: Person; mood: Mood }[]; way: Way }
/** `repeated` is when it isn't covered up anymore, and is played again. */
export function Unveiling({ moods, repeated, onDone, ...of }: Omit<Unveiled, "people" | "way"> & { moods: (p: Person) => Mood; repeated: boolean; onDone: () => void }) {
  const { s } = useApp(), stage = useStage(), root = useRef<HTMLDivElement>(null), end = useRef(onDone);
  end.current = onDone;
  // Worked out and put together once. So what anybody changes in the meantime doesn't move things about while it's playing, and nothing that
  // happens in the group, which in the demo is all the time, has all of it worked out again in the middle of something moving.
  const [{ way, plan, whole }] = useState(() => {
    const way: Way = !hasWay(of.place) ? "curtain" : WAYS[of.place].swings ? "doors" : "in";
    return { way, plan: planOf(way, of.things, s.people.length), whole: <Whole {...of} way={way} people={s.people.map((p) => ({ p, mood: moods(p) }))} /> };
  });
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null, el = root.current!;
    el.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    const stop = play(el, way, plan, repeated, () => end.current()), letGo = holdStill(el);
    const key = (e: KeyboardEvent) => e.key === "Escape" && end.current();
    addEventListener("keydown", key);
    faces.covered = true;
    stage.cover(true);
    return () => (stop(), letGo(), removeEventListener("keydown", key), (faces.covered = false), stage.cover(false), was?.isConnected ? was.focus({ preventScroll: true }) : undefined);
  }, [way, plan, stage]);
  return createPortal(
    <div className={`unveiling look ${way}`} ref={root} style={inLook(lookOf(of.t))} role="dialog" aria-modal="true" aria-label={`Unveiling ${of.t.name}`}>
      {CORNERS.reduceRight<ReactNode>((inside, corner) => <div className="unveil-corner" data-corner={corner}>{inside}</div>, whole)}
      <button type="button" className="skip" onClick={onDone}>Skip</button>
    </div>,
    document.body,
  );
}
/** Everything in it, before any of it moves. */
function Whole({ t, place, background, light, things, people, way }: Unveiled) {
  const show = showFor(t);
  // Popcorn comes out of whichever ones cheer: once they've gone in, that's the ones in there, and otherwise it's the ones in front of the curtain.
  const box = ({ p, mood }: (typeof people)[number], i: number, cheers: boolean) => (
    <>
      <Box of={p} mood={mood} size="100%" />
      {cheers && Array.from({ length: PIECES }, (_, j) => <span key={j} className="piece"><Corn popped v={i + j} flavor={p.outfit.flavor} size="100%" outlined /></span>)}
    </>
  );
  return (
    <div className="unveil-whole">
      <div className="view">
        {background ? <Backdrop of={background} light={light} /> : <Picture t={t} />}
        <StillScene
          apart
          background={background}
          light={light}
          things={things}
          boxes={people.map((one, i) => ({ id: one.p.id, none: false, box: box(one, i, way !== "curtain") }))}
        />
      </div>
      <span className="cover" aria-hidden="true"><CoverArt place={place} /></span>
      {way === "curtain" && (
        <>
          <i className="dark" />
          <svg className="spots" viewBox="0 0 320 640" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 -30H10L70 470Q10 510 -60 470Z" /><path d="M310 -30H340L380 470Q310 510 250 470Z" /></svg>
        </>
      )}
      <div className="seats before">{people.map((one, i) => <span key={one.p.id}>{box(one, i, way === "curtain")}</span>)}</div>
      {/* There's a knock at a door before anyone goes through it (the owner asked for it, 28 December 2026). */}
      {way === "doors" && <div className="knocks" aria-hidden="true">{KNOCKS.map((at) => <span key={at} className="knock h">KNOCK</span>)}</div>}
      <div className="billing">
        {way === "curtain" && <i className="ropes" />}
        {show ? <div className="band" style={board(show)}><ShowTitle show={show} card /></div> : <div className="placard"><Name as="span" most={2.4}>{t.name}</Name></div>}
      </div>
    </div>
  );
}

/** How often the light of a fire and the shadows on the ground move, a second. They're all in one dark (firelight.tsx), so all of it is drawn again each time. In every frame, that was
 * most of what a phone had to draw at night. The light goes in steps anyway (`wavers`, styles.css), and what a shadow is of still moves in every frame. */
const DARK_MOVES = 20;
const SPRINGS: Keyframe[] = [{ transform: "scale(1, 0)" }, { transform: "scale(0.86, 1.2)", offset: 0.45 }, { transform: "scale(1.07, 0.92)", offset: 0.7 }, { transform: "scale(1, 1)" }];
const CHEERS: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.08, 0.88)", offset: 0.2, easing: "ease-out" }, { transform: "translateY(-32%) rotate(5deg) scale(0.95, 1.07)", offset: 0.5, easing: "ease-in" }, { transform: "scale(1.08, 0.9)", offset: 0.84 }, { transform: "none" }];
const OUT = "cubic-bezier(0.2, 0.7, 0.2, 1)", SMOOTH = "cubic-bezier(0.6, 0, 0.3, 1)";
/** For where they're looking. Anything sharper is a jerk when it's the whole room that moves. */
const GENTLE = "cubic-bezier(0.37, 0, 0.63, 1)";
/** Back and forth `n` times, starting and ending as it is. */
const shakes = (n: number, one: string, other: string): Keyframe[] => Array.from({ length: n }, (_, i) => ({ transform: i % (n - 1) === 0 ? "none" : i % 2 ? one : other }));

/** `n` hops, one after the other, leaning one way and then the other, `high` in pixels. */
const hopping = (n: number, high: number, lean = 0): Keyframe[] => [
  { transform: "none" },
  ...Array.from({ length: n }, (_, i): Keyframe[] => [
    { transform: "scale(1.07, 0.9)", offset: (i + 0.14) / n, easing: "ease-out" },
    { transform: `translateY(${-high}px) rotate(${i % 2 ? -lean : lean}deg) scale(0.97, 1.05)`, offset: (i + 0.5) / n, easing: "ease-in" },
    { transform: "scale(1.06, 0.91)", offset: (i + 0.88) / n, easing: "ease-out" },
  ]).flat(),
  { transform: "none" },
];
/** How long a hop takes while they're walking, how far a door swings open, in degrees, and how long that takes. */
const HOP = 0.4, OPEN = 84, SWINGS = 1.25;

/** Plays all of it. When it's `repeated`, what's behind everyone is there to start with, so it's covered up again first. Answers how to stop. Times are in seconds. */
function play(root: HTMLElement, way: Way, plan: Plan, repeated: boolean, done: () => void): () => void {
  const w = root.clientWidth, h = root.clientHeight;
  const $ = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s), $$ = <E extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<E>(s)];
  const running: Animation[] = [];
  // What fills "both" is as it starts until then, so only the first thing that happens to something does. Never keep something as it is with frames that are all the
  // same: to a browser that's still moving, so it's drawn again in every one, and all of the room with it.
  const go = (el: Element | null, at: number, lasts: number, frames: Keyframe[], easing = "ease", fill: FillMode = "both") => {
    const a = el?.animate(frames, { delay: at * 1000, duration: lasts * 1000, easing, fill });
    if (a) running.push(a);
    return a;
  };
  const { title, opens, shrinks, cheers, ends } = plan;
  // Whoever is thrown in moves inside their seat. The seat stays put, because the canoe is measured by where the seats are (`useRow`).
  const whole = $(".unveil-whole"), view = $(".view"), before = $$(".before > span"), inside = $$(".view .seats > span > span"), billing = $(".billing");
  // Where each is, before anything moves.
  const stand = before.map((el) => el.getBoundingClientRect());

  // It grows out of the picture on Now, and goes back into it. It's fit to the bottom, where everyone is standing.
  const poster = document.querySelector<HTMLElement>(".page.now > .poster");
  poster?.scrollIntoView({ block: "nearest", behavior: "instant" });
  const r = poster?.getBoundingClientRect();
  if (r?.width) {
    const small = Math.max(Math.min(r.width / 768, r.height / 420) / Math.min(w / 768, h / 420), r.width / w, r.height / h);
    const left = r.left + r.width / 2 - (w * small) / 2, top = r.bottom - h * small, round = getComputedStyle(poster!).borderTopLeftRadius;
    // Nothing of this stays on once it's there, or all of the screen would go through it in every frame from then on.
    const both = (el: Element | null, now: Keyframe, full: Keyframe) => (go(el, 0, GROWS, [now, full], SMOOTH, "backwards"), go(el, shrinks, GROWS, [full, now], SMOOTH, "forwards"));
    // Each box is in the one before it, so it only goes the rest of the way. Two of them are enough when the corners aren't round.
    let x = 0, y = 0;
    for (const corner of parseFloat(round) ? CORNERS : CORNERS.slice(0, 2)) {
      const el = $(`.unveil-corner[data-corner="${corner}"]`), over = corner.endsWith("Left") ? r.left : r.right - w, down = corner.startsWith("Top") ? r.top : r.bottom - h;
      both(el, { transform: `translate(${over - x}px, ${down - y}px)` }, { transform: "translate(0px, 0px)" });
      if (parseFloat(round)) both(el, { [`border${corner}Radius`]: round }, { [`border${corner}Radius`]: "0px" });
      [x, y] = [over, down];
    }
    both(whole, { transform: `translate(${left - x}px, ${top - y}px) scale(${small})` }, { transform: "translate(0px, 0px) scale(1)" });
    // The front row on Now is a little higher up and further apart, so each comes from where they are there and ends up there. Otherwise there are two of everybody as this goes.
    const seats = [...poster!.querySelectorAll<HTMLElement>(".seats > span")], places = $$(".view .seats > span");
    if (seats.length === stand.length) stand.forEach((mine, i) => {
      const it = seats[i].getBoundingClientRect(), x = (it.left + it.width / 2 - left) / small - mine.left - mine.width / 2, y = (it.bottom - top) / small - mine.bottom;
      const scale = `${it.width / small / mine.width}`, here = { translate: "0px 0px", scale: "1" };
      // Whoever is in the canoe sits higher up in it there. It's the canoe that says how high, so at the end they're in their place already (`--moves`, styles.css).
      const sits = seats[i].matches(".aboard") ? (parseFloat(getComputedStyle(seats[i]).getPropertyValue("--lift")) || 0) / small : 0;
      go(before[i], 0, GROWS, [{ translate: `${x}px ${y - sits}px`, scale }, here], SMOOTH, "backwards");
      go(places[i], shrinks, GROWS, [here, { translate: `${x}px calc(var(--moves, 1) * ${y}px)`, scale }], SMOOTH, "forwards");
    });
  }
  // Nobody can see the rest of the page meanwhile, and a phone has enough to draw. It's back a little before it can be seen again, because Safari takes a moment to draw all
  // of it, and was blank around the picture as that went back to its place. Not by `visibility`: what a drawing in here is cut to is looked up by its id, which finds the
  // same one on the page first, and when that's hidden the stripes on a box and what's out of the windows are gone in here too.
  for (const el of document.body.children) if (el !== root) {
    go(el, GROWS, 0.001, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards");
    go(el, shrinks - 0.5, 0.001, [{ opacity: 0 }, { opacity: 1 }], "linear", "forwards");
  }
  const all = go(root, shrinks + GROWS, ends - shrinks - GROWS, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards")!;
  all.onfinish = done;
  go($(".skip"), 0.4, 0.3, [{ opacity: 0 }, { opacity: 1 }]);
  go($(".skip"), shrinks, 0.2, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");

  const things = new Map([...plan.up.keys()].map((id) => [id, $$<SVGElement>(`[data-thing="${id}"]`)]));
  // Whatever is there already stays until it's covered up.
  const covered = repeated ? GROWS : 0;
  /** As it is on Now, until it's covered up. */
  const meanwhile = (el: Element | null, as: Keyframe) => repeated && go(el, covered, 0.001, [as, as], "linear", "backwards");
  // Its own drawing, and its shadow on the ground in the one with the dark. Nothing stays on once it's up, or it's drawn together with the room again (`.layer-of`, styles.css).
  const shadows: Animation[] = [];
  for (const [id, at] of plan.up) for (const el of $$(`[data-comes="${id}"], [data-thing="${id}"] > .up`)) {
    const a = go(el, at, COMES_UP, SPRINGS, "ease-out", "backwards")!;
    if (!el.matches(".alone")) (running.pop(), shadows.push(a));
    meanwhile(el, { transform: "none" });
  }
  const leaves = $$<SVGElement>(".leaves"), doors = $$(".door"), drapes = $$<SVGElement>(".drape > svg"), deep = $(".deep");
  const sideOf = (el: HTMLElement | SVGElement) => (el.dataset.side === "1" ? 1 : -1);
  const swung = (el: HTMLElement, by: number) => ({ transform: `rotateY(${-sideOf(el) * by}deg)` });
  const past = (el: SVGElement, by = 0.55) => ({ transform: `translate(${sideOf(el) * w * by}px, ${h * 0.06}px) rotate(${sideOf(el) * 16}deg) scale(1.8)` });
  if (repeated) {
    for (const el of leaves) go(el, +el.dataset.row! * 0.06, 0.48, [past(el, 1.6), { transform: "none" }], OUT, "backwards");
    for (const el of doors) {
      // From so far open that it's seen edge on, so it isn't suddenly there.
      go(el, 0, 0.6, [swung(el, 102), swung(el, 0)], SMOOTH, "backwards");
      go(el.querySelector("i"), 0, 0.6, [{ opacity: 1 }, { opacity: 0 }], SMOOTH, "backwards");
    }
    go(deep, 0.3, 0.25, [{ opacity: 0 }, { opacity: 1 }], "linear", "backwards");
    for (const el of drapes) go(el, 0, 0.6, [{ transform: "scaleX(0.09)" }, { transform: "scaleX(1)" }], SMOOTH, "backwards");
    go($(".valance"), 0, 0.45, [{ transform: "translateY(-120%)" }, { transform: "none" }], OUT, "backwards");
  }

  // Through the doors everyone is standing in front of it, so it's looked at over them, and nothing comes so close that it's bigger than they are.
  const row = way === "doors" ? Math.max(0, ...before.map((el) => el.offsetHeight)) : 0, most = way === "doors" ? Math.max(1, stand[0].width / 66 / Math.min(w / WIDE, h / TALL)) : undefined;
  const seen = ({ x, y, z }: View) => ({ transform: `translate(${x}px, ${y}px) scale(${z})` }), look = (part: Part, closer?: number) => lookAt(part, w, h, { closer, row, most }), to = (part: Part, closer?: number) => seen(look(part, closer));
  /** From the first part that's looked at to the last, and then back to all of it. */
  const lookAround = () => {
    const { stops } = plan, last = stops.at(-1)!;
    stops.slice(1).forEach((stop, i) => go(view, stops[i].until, stop.at - stops[i].until, [to(stops[i]), to(stop)], GENTLE, "forwards"));
    go(view, last.until, plan.back - last.until, [to(last), { transform: "translate(0px, 0px) scale(1)" }], GENTLE, "forwards");
  };
  const pops = (lean: number): Keyframe[] => [{ transform: `scale(0.3) rotate(${-lean * 5}deg)`, opacity: 0 }, { transform: `scale(1.08) rotate(${lean}deg)`, opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }];
  /** The name comes up on the way in, flies off, and comes `back` at the end. */
  const announce = (back: number) => {
    go(billing, title[0], 0.65, pops(1.5), OUT);
    go(billing, title[1], 0.52, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.7}px) scale(1.25) rotate(-5deg)`, opacity: 1 }], "ease-in", "forwards");
    go(billing, back, 0.6, pops(-1.5), OUT, "forwards");
    go(billing, shrinks - 0.3, 0.35, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.7}px)`, opacity: 1 }], "ease-in", "forwards");
  };
  /** From then on it's the one in the scene that's shown, and not the one in front of it. Until then it isn't. */
  const swap = (i: number, at: number) => (go(before[i], at, 0.001, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards"), go(inside[i], at, 0.001, [{ opacity: 0 }, { opacity: 1 }], "linear"));

  if (way === "in") {
    before.forEach((el, i) => {
      const x = (w / 2 - stand[i].left - stand[i].width / 2) * 0.5, y = -h * 0.17;
      go(el, plan.leaves[i], 0.56, [{ transform: "none", opacity: 1 }, { transform: "scale(1.1, 0.86)", offset: 0.2 }, { transform: `translate(${x}px, ${y}px) scale(0.8)`, offset: 0.72, opacity: 1 }, { transform: `translate(${x * 1.25}px, ${y * 0.86}px) scale(0.5)`, opacity: 0 }], "ease-out");
      const from = Math.sign(x || 1) * -w * 0.55;
      go(inside[i], plan.inside[i], 0.62, [{ transform: `translate(${from}px, 0px)`, opacity: 1 }, { transform: `translate(${from / 2}px, -${h * 0.09}px) scale(0.94, 1.08)`, offset: 0.5, easing: "ease-in", opacity: 1 }, { transform: "translate(0px, 0px) scale(1.1, 0.88)", offset: 0.86, opacity: 1 }, { transform: "none", opacity: 1 }], "ease-out", "both");
      inside[i].style.opacity = "0";
    });
    for (const el of leaves) {
      const row = +el.dataset.row!, side = sideOf(el), at = opens + (2 - row) * 0.33;
      // They shake where everyone goes in, and then go by on both sides, the closest first.
      go(el, plan.leaves[0] + 0.3 + row * 0.07, 1.5, shakes(11, `rotate(${side * 1.3}deg)`, `rotate(${side * -0.9}deg)`), "linear", "none");
      go(el, at, 1.15, [{ transform: "none" }, past(el)], "cubic-bezier(0.4, 0, 0.8, 0.6)", "forwards");
      go(el, at + 1.05, 0.12, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards");
    }
    go(deep, opens + 0.55, 0.35, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");
    // Where they'll look first is there from when nobody can see it move.
    go(view, opens + 0.55, 1.4, [to(plan.stops[0], 1.25), to(plan.stops[0])], OUT);
    meanwhile(view, { transform: "none" });
    lookAround();
    announce(cheers - 0.4);
  } else if (way === "doors") {
    // Everyone stays in front the whole way, and it's the doors and the room that go by them. So they go in where they are, and end up standing where they do on Now.
    const high = Math.min(w, h) * 0.05, apart = Math.min(0.04, 0.16 / before.length);
    for (const el of doors) {
      const shade = el.querySelector("i");
      // Each knock rattles them on their hinges.
      for (const at of KNOCKS) go(el, at, 0.34, [swung(el, 0), swung(el, 4.5), swung(el, 0.6), swung(el, 2.2), swung(el, 0)], "linear", "none");
      go(el, opens, SWINGS, [swung(el, 0), swung(el, OPEN)], "cubic-bezier(0.5, 0, 0.25, 1)", "forwards");
      go(shade, opens, SWINGS, [{ opacity: 0 }, { opacity: 1 }], "cubic-bezier(0.5, 0, 0.25, 1)", "forwards");
    }
    $$(".knock").forEach((el, i) => {
      go(el, KNOCKS[i], 0.28, [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(0.9)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], OUT);
      go(el, opens - 0.1, 0.2, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");
    });
    // It's bright inside, and then there's the room. The doors go by on both sides as everyone walks in.
    go(deep, opens + 0.32, 0.4, [{ opacity: 1 }, { opacity: 0 }], "ease-in-out", "forwards");
    go($(".cover"), opens + 0.75, 1.3, [{ transform: "scale(1)" }, { transform: "scale(2.6)" }], "cubic-bezier(0.45, 0, 0.8, 0.7)", "forwards");
    go($(".cover"), opens + 2.05, 0.001, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards");
    const first = plan.stops[0], lasts = first.at - opens, frames = Math.ceil(lasts * 30), [ahead, closer, over] = [look(AHEAD), look(AHEAD, 1.25), look(first)];
    go(view, opens, lasts, Array.from({ length: frames + 1 }, (_, i) => seen(goingIn(plan, ahead, closer, over, opens + (i / frames) * lasts))), "linear");
    meanwhile(view, { transform: "none" });
    lookAround();
    before.forEach((el, i) => {
      for (const at of KNOCKS) go(el, at + 0.03, 0.26, [{ transform: "none" }, { transform: "scale(1.03, 0.95)", offset: 0.4 }, { transform: "none" }], "ease-out", "none");
      go(el, opens + 0.12 + i * apart, HOP, hopping(1, high * 1.4), "linear", "none");
      for (const [from, until] of plan.walks) { const n = Math.round((until - from) / HOP); go(el, from + i * apart, until - from, hopping(n, high, 3), "linear", "none"); }
      const lands = hopping(1, h * 0.07);
      go(el, plan.inside[i], HOPS_IN, lands, "linear", "none");
      go(inside[i], plan.inside[i], HOPS_IN, lands, "linear", "none");
      swap(i, plan.inside[i] + HOPS_IN / 2);
    });
    announce(plan.back - 0.15);
  } else {
    const dark = $(".dark"), spots = $$<SVGElement>(".spots path");
    go(dark, 0.3, 0.6, [{ opacity: 0 }, { opacity: 0.62 }]);
    go($(".spots"), 0.7, 0.3, [{ opacity: 0 }, { opacity: 1 }]);
    spots.forEach((el, i) => { const k = i ? -1 : 1; go(el, 0.7, 2.1, [{ transform: "none" }, { transform: `translateX(${190 * k}px)`, offset: 0.35 }, { transform: `translateX(${30 * k}px)`, offset: 0.68 }, { transform: `translateX(${155 * k}px)` }], "ease-in-out"); });
    go(billing, title[0], 0.9, [{ transform: `translateY(${-h * 0.6}px)`, opacity: 1 }, { transform: "translateY(16px)", opacity: 1, offset: 0.62 }, { transform: "translateY(-8px)", opacity: 1, offset: 0.82 }, { transform: "none", opacity: 1 }], "ease-in");
    go(billing, title[1], 0.5, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.6}px)`, opacity: 1 }], "ease-in", "forwards");
    // The drumroll.
    for (const el of drapes) go(el, opens - 0.8, 0.76, shakes(17, "translateX(1.2%)", "translateX(0%)"), "linear", "none");
    before.forEach((el, i) => go(el, opens - 0.9 + i * 0.04, 0.86, shakes(15, "translate(1.6px, -2px) rotate(1.6deg)", "translate(-1.6px, 0px) rotate(-1.6deg)"), "linear"));
    for (const el of drapes) go(el, opens, 1.2, [{ transform: "scaleX(1)" }, { transform: "scaleX(0.09)" }], SMOOTH, "forwards");
    go(dark, opens, 0.9, [{ opacity: 0.62 }, { opacity: 0 }], "ease", "forwards");
    go($(".spots"), opens + 0.25, 0.9, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");
    go(view, opens, 1.9, [{ transform: `translate(${-w * 0.06}px, ${-h * 0.12}px) scale(1.12)` }, { transform: "translate(0px, 0px) scale(1)" }], OUT, "forwards");
    go($(".cover"), shrinks - 0.3, 0.5, [{ transform: "none", opacity: 1 }, { transform: "translateY(-4%)", opacity: 0 }], "ease-in", "forwards");
    // They're in front of the curtain until it's gone. Then it's the ones in the scene, where they are on Now.
    before.forEach((_, i) => swap(i, shrinks));
  }
  (way === "curtain" ? before : inside).forEach((el, i) => {
    const wide = el.offsetWidth;
    for (const again of [0, 1]) go(el, cheers + again * 0.75 + i * 0.06, 0.65, CHEERS, "ease", "forwards");
    [...el.querySelectorAll(".piece")].forEach((piece, j) => {
      const { x, y, turn } = flies(i, j);
      go(piece, cheers + 0.05 + i * 0.05 + j * 0.022, 1.3, [
        { transform: "translate(0px, 0px) scale(0.5)", opacity: 1 },
        { transform: `translate(${x * 0.6 * wide}px, ${-y * wide}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: `translate(${x * 1.3 * wide}px, ${wide * 1.4}px) rotate(${turn}deg)`, opacity: 1 },
      ], "cubic-bezier(0.1, 0.6, 0.4, 1)", "none");
    });
  });

  // Once it's up, each thing does what it does when it's tapped. At night it's all dark until the fire comes up and lights it.
  const lit = plan.up.get("campfire");
  const doing = new Set<ThingId>();
  let frame = 0, later = 0, moved = -1;
  const pose = () => {
    const now = Number(all.currentTime ?? 0) / 1000, move = Math.floor(now * DARK_MOVES), due = move !== moved;
    moved = move;
    if (due) for (const a of shadows) a.currentTime = now * 1000;
    if (due && lit !== undefined) lightCamp(root, now < covered ? 1 : lightOf(now - lit - COMES_UP, Math.max(0, (now - lit) / COMES_UP)));
    for (const [id, at] of plan.up) {
      const since = now - at - COMES_UP, on = showsOff(id) && since > 0 && since < LASTS[id];
      if (!on && !doing.has(id)) continue;
      for (const el of things.get(id)!) if (due || !on || el.closest(".alone")) poseThing(el, id, on ? since : null);
      if (on) doing.add(id);
      else doing.delete(id);
    }
    return now;
  };
  const next = () => {
    const now = pose();
    // Only while something here is moving: a frame asked for in between is one more to draw.
    const starts = Math.min(...[...plan.up].filter(([id, at]) => showsOff(id) && at + COMES_UP >= now).map(([, at]) => at + COMES_UP - now));
    if (doing.size || lit !== undefined) frame = requestAnimationFrame(next);
    else if (starts < Infinity) later = window.setTimeout(next, starts * 1000 + 5);
  };
  // All of it is drawn before any of it moves, and then it all starts at once. It looks just like Now until then. Otherwise the first frames are gone before a phone has drawn them.
  for (const a of [...running, ...shadows]) a.pause();
  pose();
  frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => {
    const from = document.timeline.currentTime;
    for (const a of running) a.startTime = from;
    next();
  })));
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(later);
    all.onfinish = null;
    for (const a of [...running, ...shadows]) a.cancel();
  };
}
