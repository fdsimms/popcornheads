import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { CREAM, DARK, mix } from "./draw.ts";
import { COPTER, ROPE, RUNG, TEARS, fin, fists } from "./exileArt.ts";
import { Outline } from "./outline.tsx";
import { Ride, beginsWith } from "./ride.ts";
import { BASE } from "./route.tsx";
import { useStage } from "./toss.tsx";
import { behindIn } from "./camp.ts";
import { Dawning } from "./dawn.tsx";
import { boxColor } from "../../shared/boxes.ts";
import type { Light } from "../../shared/daylight.ts";
import { type Has, type Leg, WAYS_OUT, dueNext } from "../../shared/exile.ts";
import { raisedBy } from "../../shared/outfit.ts";
import { type BackgroundId, TALL, WIDE } from "../../shared/scenery.ts";
import type { Exile, Person } from "../../shared/types.ts";
import { hasScroll } from "../../shared/weekly.ts";

// Whoever was voted off with the scroll, on Now: when their ride there or back is played on this phone, and what of it React draws. What moves it is ride.ts,
// the rules for it are shared/exile.ts, and who it is comes from the server.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** How long Now has to have been open before a ride begins, in milliseconds, so it isn't half over by the time somebody looks. */
const SETTLES = 1000;

// ===== What this phone has shown =====

/** Who it last showed on the island, and what was on then. Kept, so a ride is played once, whenever it is they open this. */
interface Shown { title: string; of: Exile | null }
const keyOf = (me: string) => `popcornheads-island${BASE}-${me}`;
function kept(me: string): Shown | null {
  try {
    return JSON.parse(localStorage.getItem(keyOf(me)) ?? "null") as Shown | null;
  } catch {
    return null;
  }
}
function keep(me: string, shown: Shown) {
  try {
    localStorage.setItem(keyOf(me), JSON.stringify(shown));
  } catch {}
}

/** Somebody who isn't in their place, or is on their way out of it or back. `since` is by the clock of everything on the page (shared/toss.ts). */
export interface Riding extends Exile, Has { leg: Leg; since: number }
/** Whoever that is, and how to say what they have now or that they've arrived. */
export interface Rides { now: Riding | null; went: (has: Has, done: boolean) => void }

/** For Now with its scenery, the only place where anybody goes anywhere. */
export function useRide(): Rides {
  const { s, say } = useApp(), stage = useStage(), me = s.me.id, t = s.now && hasScroll(s.now) ? s.now.id : null, name = (id: string) => s.people.find((p) => p.id === id)?.name;
  const [shown, setShown] = useState(() => kept(me)), [riding, setRiding] = useState<(Riding & { title: string }) | null>(null);
  const there = (x: Exile | null) => (x && name(x.who) !== undefined ? x : null);
  const was = shown?.title === t ? there(shown.of) : null, now = riding?.title === t ? there(riding) as Riding | null : null;
  const due = t && !now ? dueNext(was, there(s.exile)) : null, opened = useRef(performance.now());
  const latest = useRef(due);
  latest.current = due;
  // It's kept from when it starts, so leaving in the middle of one doesn't play it all again.
  const show = useCallback((of: Exile | null) => {
    const next = { title: t!, of };
    keep(me, next);
    setShown(next);
  }, [me, t]);
  const waits = due && `${t} ${due.leg} ${due.of.vote} ${due.of.who}`;
  useEffect(() => {
    if (!waits) return;
    const go = () => {
      const { leg, of } = latest.current!, after = leg === "leaves" ? of : null;
      if (!less.matches) setRiding({ ...of, ...beginsWith(leg), leg, since: stage.toss.clock, title: t! });
      show(after);
    };
    if (less.matches) return go();
    const timer = setInterval(() => {
      const row = document.querySelector(".scenery:not(.editing) .seats")?.getBoundingClientRect(), floor = stage.floor();
      // Only while they can see it: not in another tab, further down the page, under something else, or while a remote has stopped everything. On a phone
      // that's lying on its side there's more of it than fits, and then most of the window is enough.
      if (!row || document.visibilityState !== "visible" || Math.min(row.bottom, floor) - Math.max(row.top, 0) < Math.min(row.height - 1, floor * 0.75) || stage.toss.paused || performance.now() - opened.current < SETTLES || document.querySelector('[aria-modal="true"]')) return;
      // Whoever is in the lean-to comes back first.
      if (stage.hut && !stage.hut.clear()) return;
      clearInterval(timer);
      go();
    }, 200);
    return () => clearInterval(timer);
  }, [waits, t, stage, show]);
  const went = useCallback((has: Has, done: boolean) => {
    // Right away, because where they're drawn changes with it in the same frame.
    flushSync(() => setRiding((r) => (r && !done ? { ...r, ...has } : null)));
    if (done && now?.leg === "leaves") say(`${now.who === me ? "You're" : `${name(now.who)} is`} on the island until the next night starts.`);
  }, [now?.leg, now?.who, me, say]);
  return { now: now ?? (was ? { ...was, ...beginsWith("away"), leg: "away", since: 0 } : null), went };
}

/** What they look like on their way there: their eyes fill up, they need a hand for the flare gun, and both for the ladder. Everything else stays theirs, so their answer still shows. */
export const ridden = (p: Person, { sad, gun, held }: Has): Person & { rides?: true } =>
  sad || held ? { ...p, rides: true, left: held ? undefined : p.left, outfit: { ...p.outfit, ...(sad && { eyes: "teary", mouth: "frown" }), hand: held ? "none" : gun ? "flare-gun" : p.outfit.hand } } : p;

// ===== What there is to see =====

/** Somebody's place in the front row, and what goes to the island from there, or to the lean-to (hut.tsx). Their tears go over any glasses. */
export function Spot({ p, rides, children }: { p: Person; rides?: Rides; children: ReactNode }) {
  const now = rides?.now, mine = now?.who === p.id ? now : null;
  return (
    <div className="rides" data-person={p.id}>
      {children}
      {mine && (mine.sad || mine.held) && (
        <svg className="overhead" viewBox="-2 -8 124 156" aria-hidden="true">
          {mine.sad && <Art svg={TEARS} at={`translate(0 ${-raisedBy(p.outfit)})`} />}
          {mine.held && <g className="fists"><Outline><Art svg={fists(boxColor(p.box))} /></Outline></g>}
        </svg>
      )}
    </div>
  );
}

/** The helicopter with its ladder, and what moves it, whoever it's for, and the sea. It goes before the front row. */
export function Chopper({ rides: { now, went }, background, light }: { rides: Rides; background: BackgroundId; light: Light }) {
  const stage = useStage(), ref = useRef<SVGSVGElement>(null), ride = useRef<Ride | null>(null), way = WAYS_OUT[background], latest = useRef({ went, way });
  latest.current = { went, way };
  const { who, leg, vote, since } = now ?? {};
  useLayoutEffect(() => {
    const svg = ref.current, el = svg?.closest(".scenery")?.querySelector<HTMLElement>(`.rides[data-person="${who}"]`);
    if (!svg || !el || !leg || !latest.current.way) return;
    const mine = (ride.current = new Ride(stage, svg, el, { key: `front/${who}`, leg, since: since!, way: latest.current.way }, (has, done) => latest.current.went(has, done)));
    return () => {
      mine.end();
      ride.current = null;
    };
  }, [stage, who, leg, vote, since]);
  // Another background or light in the middle of one doesn't begin it again.
  useLayoutEffect(() => {
    if (way) ride.current?.into(way);
  }, [way, light]);
  return now && (
    <svg ref={ref} className="ride" aria-hidden="true">
      <g className="ladder" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke={CREAM} /><path stroke={mix(ROPE, DARK, 0.62)} /><path stroke={ROPE} /><path stroke={mix(RUNG, DARK, 0.62)} /><path stroke={RUNG} /></g>
      <g className="copter"><Outline wide={4}><Art svg={COPTER} /></Outline></g>
    </svg>
  );
}

const PICTURE = `0 ${-TALL} ${WIDE} ${TALL}`;
/**
 * What's in front of whoever is out there, so it goes after the front row: the shark, while it's on this side of the island, and the trees on the right that
 * they fly out from behind, where they aren't cut off at the edge of a clearing instead. Those are the same as in the background, in the same places.
 */
export function Passing({ rides: { now }, background, light }: { rides: Rides; background: BackgroundId; light: Light }) {
  const way = WAYS_OUT[background], over = !!behindIn(background, light).over;
  return way && (
    <>
      <svg className="passing" viewBox={PICTURE} preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g transform={`translate(${way.x} ${way.y})`}><Art svg={fin("front")} /></g></svg>
      {over && now && now.leg !== "away" && (
        <>
          <svg className="passing" viewBox={PICTURE} preserveAspectRatio="xMidYMax meet" aria-hidden="true"><Dawning light={light}>{(it) => <Art svg={behindIn(background, it).over!} />}</Dawning></svg>
          <svg className="passing" viewBox={PICTURE} preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><g transform={`translate(${WIDE} 0) scale(-1 1)`}><Dawning light={light}>{(it) => <Art svg={behindIn(background, it).near} />}</Dawning></g></svg>
        </>
      )}
    </>
  );
}

/** What the card about the show says about it. */
export function VotedOff() {
  const { s, name } = useApp(), x = s.exile;
  if (!x) return null;
  return <div className="tight"><span className="b">{name(x.by)} voted {x.who === s.me.id ? "you" : name(x.who)} off the island</span><span>Back when the next night starts</span></div>;
}
