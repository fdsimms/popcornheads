import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { poseThing } from "./camp.ts";
import { lightCamp } from "./firelight.tsx";
import { Box, Corn } from "./popcorn.tsx";
import { calm } from "./reveal.tsx";
import { Backdrop } from "./scenery.tsx";
import { StillScene } from "./still.tsx";
import { replay } from "./testing.tsx";
import { Title as ShowTitle, board } from "./titles.tsx";
import { ICONS, Icon, Name, inLook, initial, lookOf, sharp } from "./ui.tsx";
import { ACROSS, DRAPE, UP, VALANCE, WAYS, type WayIn } from "./ways.ts";
import type { Mood } from "../../shared/boxes.ts";
import type { Light } from "../../shared/daylight.ts";
import { lightOf } from "../../shared/firelight.ts";
import { showFor } from "../../shared/outfit.ts";
import { type BackgroundId, LASTS, type PlaceId, type Placed, type ThingId, hasWay, placeOf } from "../../shared/scenery.ts";
import type { Person, Title } from "../../shared/types.ts";
import { COMES_UP, GROWS, KNOCKING, KNOCKS, type Part, type Plan, type Way, lookAt, planOf, showsOff } from "../../shared/unveil.ts";
import { Arriving } from "./arriving.tsx";

// Unveiling a new show on Now (shared/unveil.ts says what happens when, and what was picked over what). Until somebody has, what's behind everyone is covered
// up, with their boxes in front of it as usual. Then it's played once over the whole screen, and ends where it began, with the cover gone.

/** Unveiled on this phone since the page was opened, in case the server never hears. */
const been = new Set<string>();
/** What the button says, before and after. */
const wordsFor = (place: PlaceId | null): Pick<WayIn, "go" | "again"> => (hasWay(place) && WAYS[place]) || { go: "Open the curtain", again: "Open the curtain again" };

/** Whether what's on is still covered up, and how to unveil it. `things` is all the scenery that's there. */
export function useUnveiling(things: readonly Placed[]) {
  const { s, act } = useApp(), t = s.now, place = t && placeOf(t), key = `${t?.id} ${place}`, { go, again } = wordsFor(place);
  // Which one is playing, and what was there when it started: something that's put there in the meantime still has to come up on Now.
  const [shown, setShown] = useState<{ key: string; ids: ThingId[] } | null>(null), playing = shown?.key === key;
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
  const play = () => setShown({ key, ids }), asked = useRef(play);
  asked.current = play;
  useEffect(() => {
    replay.play = () => asked.current();
    if (replay.wanted) (replay.wanted = false), asked.current();
    return () => void (replay.play = null);
  }, []);
  return { covered: covered && !still && !playing, playing: playing && !!t, go, again, place, play, done: () => (setShown(null), covered && saw(shown?.ids ?? ids)) };
}
export type Unveils = ReturnType<typeof useUnveiling>;

/** What it's covered up with: on Now, and as it starts. */
const CoverArt = ({ place }: { place: PlaceId | null }) => {
  // By the window and not by how big this is, so it's the same leaves on Now and over the whole screen.
  const way = hasWay(place) && WAYS[place], [wide] = useState(() => innerWidth > innerHeight || innerWidth > 700);
  return way ? (
    <>
      <i className="deep" style={{ background: way.deep }} />
      {way.rows(wide).map((halves, row) => halves.map((art, side) => <svg key={`${row}${side}`} className={way.swings ? "leaves door" : "leaves"} data-row={row} data-side={side} viewBox={`0 ${-UP} ${wide ? ACROSS * 2 : ACROSS} ${UP}`} preserveAspectRatio="xMidYMax slice"><Art svg={art} /></svg>))}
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
export const Uncover = ({ of }: { of: Unveils }) => <button type="button" className="uncover" onClick={of.play}>{of.go}</button>;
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

/** `background` is what's behind the scenery, and null while there is none. */
export function Unveiling({ t, place, background: picked, light, things, moods, onDone }: { t: Title; place: PlaceId | null; background: BackgroundId | null; light: Light; things: readonly Placed[]; moods: (p: Person) => Mood; onDone: () => void }) {
  const { s } = useApp(), root = useRef<HTMLDivElement>(null), end = useRef(onDone);
  end.current = onDone;
  // Worked out once, so what anybody changes in the meantime doesn't move things about while it's playing.
  const [{ way, knocks, plan, all, background, people }] = useState(() => {
    const way: Way = hasWay(place) ? "in" : "curtain";
    // There's a knock at a door before anyone goes through it (the owner asked for it, 28 December 2026).
    const knocks = hasWay(place) && !!WAYS[place].swings;
    return { way, knocks, plan: planOf(way, things, s.people.length, knocks ? KNOCKING : 0), all: things, background: picked, people: s.people.map((p) => ({ p, mood: moods(p) })) };
  });
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null, el = root.current!;
    el.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    const stop = play(el, way, plan, () => end.current());
    const key = (e: KeyboardEvent) => e.key === "Escape" && end.current();
    addEventListener("keydown", key);
    return () => (stop(), removeEventListener("keydown", key), was?.isConnected ? was.focus({ preventScroll: true }) : undefined);
  }, [way, plan]);
  const show = showFor(t);
  // Popcorn comes out of whichever ones cheer: once they've gone in, that's the ones in there, and otherwise it's the ones in front of the curtain.
  const box = ({ p, mood }: (typeof people)[number], i: number, cheers: boolean) => (
    <>
      <Box of={p} mood={mood} size="100%" />
      {cheers && Array.from({ length: PIECES }, (_, j) => <span key={j} className="piece"><Corn popped v={i + j} flavor={p.outfit.flavor} size="100%" outlined /></span>)}
    </>
  );
  return createPortal(
    <div className={`unveiling look ${way}`} ref={root} style={inLook(lookOf(t))} role="dialog" aria-modal="true" aria-label={`Unveiling ${t.name}`}>
      <div className="unveil-whole">
        <div className="view">
          {background ? <Backdrop of={background} light={light} /> : <Picture t={t} />}
          <StillScene
            background={background}
            light={light}
            things={all}
            boxes={people.map((one, i) => ({ id: one.p.id, none: false, box: box(one, i, way === "in") }))}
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
        {knocks && <div className="knocks" aria-hidden="true">{KNOCKS.map((at) => <span key={at} className="knock h">KNOCK</span>)}</div>}
        <div className="billing">
          {way === "curtain" && <i className="ropes" />}
          {show ? <div className="band" style={board(show)}><ShowTitle show={show} card /></div> : <div className="placard"><Name as="span" most={2.4}>{t.name}</Name></div>}
        </div>
      </div>
      <button type="button" className="skip" onClick={onDone}>Skip</button>
    </div>,
    document.body,
  );
}

const SPRINGS: Keyframe[] = [{ transform: "scale(1, 0)" }, { transform: "scale(0.86, 1.2)", offset: 0.45 }, { transform: "scale(1.07, 0.92)", offset: 0.7 }, { transform: "scale(1, 1)" }];
const CHEERS: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.08, 0.88)", offset: 0.2, easing: "ease-out" }, { transform: "translateY(-32%) rotate(5deg) scale(0.95, 1.07)", offset: 0.5, easing: "ease-in" }, { transform: "scale(1.08, 0.9)", offset: 0.84 }, { transform: "none" }];
const OUT = "cubic-bezier(0.2, 0.7, 0.2, 1)", SMOOTH = "cubic-bezier(0.6, 0, 0.3, 1)";
/** Back and forth `n` times, starting and ending as it is. */
const shakes = (n: number, one: string, other: string): Keyframe[] => Array.from({ length: n }, (_, i) => ({ transform: i % (n - 1) === 0 ? "none" : i % 2 ? one : other }));

/** Plays all of it. Answers how to stop. Times are in seconds. */
function play(root: HTMLElement, way: Way, plan: Plan, done: () => void): () => void {
  const w = root.clientWidth, h = root.clientHeight;
  const $ = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s), $$ = <E extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<E>(s)];
  const running: Animation[] = [];
  // What fills "both" is as it starts until then, so only the first thing that happens to something does.
  const go = (el: Element | null, at: number, lasts: number, frames: Keyframe[], easing = "ease", fill: FillMode = "both") => {
    const a = el?.animate(frames, { delay: at * 1000, duration: lasts * 1000, easing, fill });
    if (a) running.push(a);
    return a;
  };
  const { title, opens, shrinks, cheers, ends } = plan;
  // Whoever is thrown in moves inside their seat. The seat stays put, because the canoe is measured by where the seats are (`useRow`).
  const whole = $(".unveil-whole"), view = $(".view"), before = $$(".before > span"), inside = $$(".view .seats > span > span"), billing = $(".billing");
  // How far each is from the middle, before anything moves.
  const off = before.map((el) => { const box = el.getBoundingClientRect(); return w / 2 - box.left - box.width / 2; });

  // It grows out of the picture on Now, and goes back into it. It's fit to the bottom, where everyone is standing.
  const poster = document.querySelector<HTMLElement>(".page.now > .poster"), r = poster?.getBoundingClientRect();
  if (r?.width) {
    const small = Math.max(Math.min(r.width / 768, r.height / 420) / Math.min(w / 768, h / 420), r.width / w, r.height / h);
    const at = `translate(${r.left + r.width / 2 - (w * small) / 2}px, ${r.bottom - h * small}px) scale(${small})`, home = "translate(0px, 0px) scale(1)";
    const cut = `inset(${r.top}px ${w - r.right}px ${h - r.bottom}px ${r.left}px round ${getComputedStyle(poster!).borderTopLeftRadius})`, open = "inset(0px 0px 0px 0px round 0px)";
    go(whole, 0, GROWS, [{ transform: at }, { transform: home }], SMOOTH);
    go(root, 0, GROWS, [{ clipPath: cut }, { clipPath: open }], SMOOTH);
    go(whole, shrinks, GROWS, [{ transform: home }, { transform: at }], SMOOTH, "forwards");
    go(root, shrinks, GROWS, [{ clipPath: open }, { clipPath: cut }], SMOOTH, "forwards");
  }
  const all = go(root, 0, ends, [{ opacity: 1 }, { opacity: 1, offset: 1 - 0.2 / ends }, { opacity: 0 }], "linear")!;
  all.onfinish = done;
  go($(".skip"), 0.4, 0.3, [{ opacity: 0 }, { opacity: 1 }]);
  go($(".skip"), shrinks, 0.2, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");

  const things = new Map([...plan.up.keys()].map((id) => [id, $$<SVGElement>(`[data-thing="${id}"]`)]));
  for (const [id, at] of plan.up) for (const el of things.get(id)!) go(el.querySelector(".up"), at, COMES_UP, SPRINGS, "ease-out");

  if (way === "in") {
    before.forEach((el, i) => {
      const x = off[i] * 0.5, y = -h * 0.17;
      go(el, plan.leaves[i], 0.56, [{ transform: "none", opacity: 1 }, { transform: "scale(1.1, 0.86)", offset: 0.2 }, { transform: `translate(${x}px, ${y}px) scale(0.8)`, offset: 0.72, opacity: 1 }, { transform: `translate(${x * 1.25}px, ${y * 0.86}px) scale(0.5)`, opacity: 0 }], "ease-out");
      const from = Math.sign(x || 1) * -w * 0.55;
      go(inside[i], plan.inside[i], 0.62, [{ transform: `translate(${from}px, 0px)`, opacity: 1 }, { transform: `translate(${from / 2}px, -${h * 0.09}px) scale(0.94, 1.08)`, offset: 0.5, easing: "ease-in", opacity: 1 }, { transform: "translate(0px, 0px) scale(1.1, 0.88)", offset: 0.86, opacity: 1 }, { transform: "none", opacity: 1 }], "ease-out", "both");
      inside[i].style.opacity = "0";
    });
    const swings = !!$(".door");
    // A crack for everyone to hop through, and then all the way.
    for (const el of $$<SVGElement>(".door")) {
      go(el, plan.leaves[0], 0.5, [{ transform: "scaleX(1)" }, { transform: "scaleX(0.82)" }], SMOOTH);
      go(el, opens, 1.3, [{ transform: "scaleX(0.82)" }, { transform: "scaleX(0.04)" }], SMOOTH, "forwards");
      go(el, opens + 1.2, 0.2, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards");
      // Each knock shakes it, by `translate`, which leaves how far it has swung alone.
      for (const at of KNOCKS) go(el, at, 0.28, [{ translate: "0px" }, { translate: "7px" }, { translate: "-5px" }, { translate: "3px" }, { translate: "0px" }], "linear", "none");
    }
    $$(".knock").forEach((el, i) => {
      go(el, KNOCKS[i], 0.28, [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(0.9)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], OUT);
      go(el, plan.leaves[0], 0.25, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");
    });
    for (const el of $$<SVGElement>(".leaves:not(.door)")) {
      const row = +el.dataset.row!, side = el.dataset.side === "1" ? 1 : -1, at = opens + (2 - row) * 0.33;
      // They shake where everyone goes in, and then go by on both sides, the closest first.
      go(el, plan.leaves[0] + 0.3 + row * 0.07, 1.5, shakes(11, `rotate(${side * 1.3}deg)`, `rotate(${side * -0.9}deg)`), "linear");
      go(el, at, 1.15, [{ transform: "none" }, { transform: `translate(${side * w * 0.55}px, ${h * 0.06}px) rotate(${side * 16}deg) scale(1.8)` }], "cubic-bezier(0.4, 0, 0.8, 0.6)", "forwards");
      go(el, at + 1.05, 0.12, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards");
    }
    go($(".deep"), swings ? opens : opens + 0.55, 0.35, [{ opacity: 1 }, { opacity: 0 }]);
    const to = (part: Part, closer?: number) => { const { x, y, z } = lookAt(part, w, h, closer); return { transform: `translate(${x}px, ${y}px) scale(${z})` }; };
    const { stops } = plan;
    go(view, opens + 0.55, 1.4, [to(stops[0], 1.25), to(stops[0])], OUT);
    stops.slice(1).forEach((stop, i) => go(view, stops[i].until, stop.at - stops[i].until, [to(stops[i]), to(stop)], SMOOTH, "forwards"));
    const last = stops.at(-1)!;
    go(view, last.until, plan.back - last.until, [to(last), { transform: "translate(0px, 0px) scale(1)" }], SMOOTH, "forwards");
    const pops = (lean: number): Keyframe[] => [{ transform: `scale(0.3) rotate(${-lean * 5}deg)`, opacity: 0 }, { transform: `scale(1.08) rotate(${lean}deg)`, opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }];
    go(billing, title[0], 0.65, pops(1.5), OUT);
    go(billing, title[1], 0.52, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.7}px) scale(1.25) rotate(-5deg)`, opacity: 1 }], "ease-in", "forwards");
    go(billing, cheers - 0.4, 0.6, pops(-1.5), OUT, "forwards");
    go(billing, shrinks - 0.3, 0.35, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.7}px)`, opacity: 1 }], "ease-in", "forwards");
  } else {
    const drapes = $$<SVGElement>(".drape > svg"), dark = $(".dark"), spots = $$<SVGElement>(".spots path");
    go(dark, 0.3, 0.6, [{ opacity: 0 }, { opacity: 0.62 }]);
    go($(".spots"), 0.7, 0.3, [{ opacity: 0 }, { opacity: 1 }]);
    spots.forEach((el, i) => { const k = i ? -1 : 1; go(el, 0.7, 2.1, [{ transform: "none" }, { transform: `translateX(${190 * k}px)`, offset: 0.35 }, { transform: `translateX(${30 * k}px)`, offset: 0.68 }, { transform: `translateX(${155 * k}px)` }], "ease-in-out"); });
    go(billing, title[0], 0.9, [{ transform: `translateY(${-h * 0.6}px)`, opacity: 1 }, { transform: "translateY(16px)", opacity: 1, offset: 0.62 }, { transform: "translateY(-8px)", opacity: 1, offset: 0.82 }, { transform: "none", opacity: 1 }], "ease-in");
    go(billing, title[1], 0.5, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-h * 0.6}px)`, opacity: 1 }], "ease-in", "forwards");
    // The drumroll.
    for (const el of drapes) go(el, opens - 0.8, 0.76, shakes(17, "translateX(1.2%)", "translateX(0%)"), "linear");
    before.forEach((el, i) => go(el, opens - 0.9 + i * 0.04, 0.86, shakes(15, "translate(1.6px, -2px) rotate(1.6deg)", "translate(-1.6px, 0px) rotate(-1.6deg)"), "linear"));
    for (const el of drapes) go(el, opens, 1.2, [{ transform: "scaleX(1)" }, { transform: "scaleX(0.09)" }], SMOOTH, "forwards");
    go(dark, opens, 0.9, [{ opacity: 0.62 }, { opacity: 0 }], "ease", "forwards");
    go($(".spots"), opens + 0.25, 0.9, [{ opacity: 1 }, { opacity: 0 }], "ease", "forwards");
    go(view, opens, 1.9, [{ transform: `translate(${-w * 0.06}px, ${-h * 0.12}px) scale(1.12)` }, { transform: "translate(0px, 0px) scale(1)" }], OUT);
    go($(".cover"), shrinks - 0.3, 0.5, [{ transform: "none", opacity: 1 }, { transform: "translateY(-4%)", opacity: 0 }], "ease-in", "forwards");
    // They're in front of the curtain until it's gone. Then it's the ones in the scene, where they are on Now.
    before.forEach((el, i) => (go(el, shrinks, 0.001, [{ opacity: 1 }, { opacity: 0 }], "linear", "forwards"), go(inside[i], shrinks, 0.001, [{ opacity: 0 }, { opacity: 1 }], "linear")));
  }
  (way === "in" ? inside : before).forEach((el, i) => {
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
  let frame = 0;
  const next = () => {
    const now = Number(all.currentTime ?? 0) / 1000;
    if (lit !== undefined) lightCamp(root, lightOf(now - lit - COMES_UP, Math.max(0, (now - lit) / COMES_UP)));
    for (const [id, at] of plan.up) {
      const since = now - at - COMES_UP, on = showsOff(id) && since > 0 && since < LASTS[id];
      if (!on && !doing.has(id)) continue;
      for (const el of things.get(id)!) poseThing(el, id, on ? since : null);
      if (on) doing.add(id);
      else doing.delete(id);
    }
    frame = requestAnimationFrame(next);
  };
  next();
  return () => {
    cancelAnimationFrame(frame);
    all.onfinish = null;
    for (const a of running) a.cancel();
  };
}
