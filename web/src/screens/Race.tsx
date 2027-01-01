import { type MutableRefObject, type PointerEvent as Press, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api } from "../api.ts";
import { useApp } from "../app.tsx";
import { useAwake, useOffset, useStream } from "../live.ts";
import { calm } from "../reveal.tsx";
import { COAST } from "../beach.ts";
import { type Boat, type Faces, type Pictures, Scene, along, artFor, facesOf, footOf } from "../sea.tsx";
import { A, go } from "../route.tsx";
import { ICONS, Icon, useBack } from "../ui.tsx";
import { boxColor } from "../../../shared/boxes.ts";
import { COUNT, CRABS, type Heard, type Race as Going, TIES, isOver, nth } from "../../../shared/race.ts";
import type { Light } from "../../../shared/daylight.ts";
import { listText } from "../../../shared/rules.ts";
import { type InIt, Run } from "../../../shared/run.ts";
import { Waiting as Loading } from "../waiting.tsx";

// Racing out to sea to a supply drop (shared/race.ts), over the whole page. What's here is waiting for others, paddling, and who got there first. How it looks is sea.tsx.

/** What each crab is called, and its color, in the order of `CRABS`. */
const CRAB_IS = [["The orange crab", "#F0713A"], ["The purple crab", "#A277D0"], ["The yellow crab", "#EBC98A"]] as const;
/** How long somebody holds their face after running into something, in seconds. */
const SORE = 0.7;
/** When everyone who isn't on the beach is shown the way from there to their raft, in seconds before the start. */
const LEAVES = -3.4, ARRIVES = -0.8;
/** How long it says that the paddle is fixed, in seconds. */
const FIXED = 0.7;

/** How long after a race there's still something to see: what flew out of the crate, and everyone slowing down. In milliseconds. */
const SETTLES = 8000;

export function Race() {
  const { s } = useApp(), can = !!s.scenery?.offered.includes("canoe");
  // It goes with the show and the episode the canoe is from.
  useEffect(() => { if (!can) go("/", true); }, [can]);
  return can ? <AtBeach /> : null;
}

function AtBeach() {
  // The light there is when they get here, for as long as they stay, or the sea would be drawn again in the middle of a race.
  const [light] = useState(useApp().s.light);
  const offset = useOffset(), [race, setRace] = useState<Going | null>(null);
  const run = useRef<Run | null>(null);
  const on = useStream("/race/live", useCallback((data: unknown) => {
    const heard = data as Heard;
    if ("race" in heard) setRace(heard.race);
    else run.current?.hear(heard.by, heard.spot);
  }, []));
  // Nobody has to look at how a race went for longer than this.
  const over = !!race?.got, [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    if (!over) return;
    const t = setTimeout(() => setDone(true), 60_000);
    return () => clearTimeout(t);
  }, [over]);
  useAwake(!done);
  useBack(COAST[light].sky);
  return (
    <div className={light === "night" ? "racing at-night" : "racing"} style={{ background: COAST[light].sky }}>
      {race && offset !== null ? <Racing race={race} offset={offset} run={run} on={on} light={light} /> : <><Leave /><Loading /></>}
    </div>
  );
}
const Leave = () => <A href="/" className="exit" aria-label="Back to Now"><Icon d={ICONS.back} size={22} /></A>;

/** Tells the server about it, and again a second later if that didn't work and the race is still on. */
function tellGot(id: string, crab: number | null, still: () => boolean) {
  const send = () => void api("POST", "/race/got", crab === null ? { id } : { id, crab }).catch((e) => { if (!(e instanceof ApiError && e.status === 409) && still()) setTimeout(send, 1000); });
  send();
}

function Racing({ race, offset, run, on, light }: { race: Going; offset: number; run: MutableRefObject<Run | null>; on: boolean; light: Light }) {
  const { me, person } = useApp();
  // Who got there first is news about the same race, and so is a better idea of the server's clock.
  const crew = race.crew.join(), it = useMemo(() => new Run(race, me.id), [race.id, race.startsAt, crew, me.id]);
  const latest = useRef({ race, offset, person });
  latest.current = { ...latest.current, race, person };
  // The clock never jumps during a race.
  useEffect(() => { if (race.startsAt === null || isOver(race, Date.now() + offset)) latest.current.offset = offset; }, [race, offset]);
  const canvas = useRef<HTMLCanvasElement>(null), course = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null);
  const [shows, setShows] = useState({ count: "", place: 0, apart: 0 }), [ended, setEnded] = useState<number | null>(null);
  const started = race.startsAt !== null, racing = started && !race.got && ended === null;

  useEffect(() => {
    run.current = it;
    setEnded(null);
    return () => { run.current = null; };
  }, [it, run]);

  useEffect(() => {
    const el = canvas.current!, c = el.getContext("2d")!, faces = new Map<string, Faces | "coming">();
    let art: Pictures | null = null, scene: Scene | null = null, frame = 0, last = 0, busyTo = Infinity, over = false, was = "", opened = false, broke = false, fixed = -9;
    const eye = { x: 0, y: 0, foot: 0, for: null as Run | null }, bumps = new Map<string, number>(), strokes = new Map<string, number>();
    void artFor(innerWidth, innerHeight, light).then((made) => { if (!over) scene = new Scene((art = made), calm()); });
    const faceOf = (id: string): Faces | null => {
      const got = faces.get(id), of = latest.current.person(id);
      if (!got && of) {
        faces.set(id, "coming");
        void facesOf(of, innerWidth, innerHeight).then((made) => faces.set(id, made));
      }
      return got && got !== "coming" ? got : null;
    };
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = run.current, at = performance.now();
      // With nobody racing it's only the sea that moves, and half as many frames are enough for that.
      if (!now || (at - last < 30 && (latest.current.race.startsAt === null || at > busyTo))) return;
      last = at;
      const { race, offset, person } = latest.current, clock = Date.now() + offset, s = race.startsAt === null ? -99 : (clock - race.startsAt) / 1000;
      if (race.startsAt === null || !(race.got || isOver(race, clock))) busyTo = Infinity;
      else if (busyTo === Infinity) busyTo = at + SETTLES;
      const { spot, got } = now.go(s);
      const still = () => { const { race: r, offset } = latest.current; return r.id === race.id && !r.got && !isOver(r, Date.now() + offset); };
      if (spot && still()) void api("POST", "/race/move", { id: race.id, spot }).catch(() => {});
      if (got !== null && still()) tellGot(race.id, got === "me" ? null : got, still);
      if (race.startsAt !== null && !race.got && isOver(race, clock)) setEnded((old) => old ?? 0);

      const all = now.order(), mine = all.findIndex((b) => b.by === me.id);
      const apart = now.mine?.apart ?? 0;
      if (broke && !apart) fixed = s;
      broke = apart > 0;
      const count = race.startsAt === null || race.got ? "" : Math.abs(s - fixed) < FIXED ? "Fixed!" : s < -3 ? "Get ready" : s < 0 ? `${Math.ceil(-s)}` : s < 0.9 ? "Go!" : "";
      const place = race.startsAt !== null && s > 0 && !race.got && mine >= 0 ? mine + 1 : 0, key = `${count} ${place} ${apart}`;
      if (key !== was) { was = key; setShows({ count, place, apart }); }
      for (const b of all) course.current?.querySelector<HTMLElement>(`[data-of="${keyOf(b)}"]`)?.style.setProperty("--at", `${along(b.y)}`);

      // Its size on the page is its size in pixels.
      const sharp = Math.min(2, devicePixelRatio), wide = el.clientWidth, high = el.clientHeight;
      if (el.width !== Math.round(wide * sharp) || el.height !== Math.round(high * sharp)) [el.width, el.height] = [Math.round(wide * sharp), Math.round(high * sharp)];
      if (!scene || !art) return;
      // Behind me, or whoever is ahead when I'm only watching. Everyone waits with the canoe on the beach, and then goes out to where they start.
      // Somebody who comes in the middle of it hasn't heard where anybody is yet.
      const lead = all[Math.max(0, mine)];
      const out = clamp01((s - LEAVES) / (ARRIVES - LEAVES)), there = calm() ? +(out > 0) : out * out * (3 - 2 * out);
      if (lead && eye.for !== now) Object.assign(eye, { x: lead.x * 0.7 * there, y: lead.y * there, for: now }), (opened = false);
      // What's said at the bottom is never over the canoes.
      const foot = footOf(wide, high, card.current?.offsetTop ?? high);
      eye.foot += (foot - eye.foot) * (eye.foot ? 0.08 : 1);
      if (lead) {
        eye.x = there < 1 ? lead.x * 0.7 * there : eye.x + (lead.x * 0.7 - eye.x) * 0.09;
        eye.y = there < 1 ? lead.y * there : mine >= 0 ? lead.y : eye.y + (lead.y - eye.y) * 0.06;
      }
      const boats: Boat[] = all.map((b) => {
        const k = keyOf(b), won = !!race.got && race.got.by === b.by && race.got.crab === b.crab, sore = s - b.bumped < SORE && s > 0;
        if (sore && bumps.get(k) !== b.bumped) scene!.spill(b.x, b.y, 5);
        bumps.set(k, b.bumped);
        if (s > 0 && b.side && strokes.get(k) !== b.paddled) scene!.splash(b.x + b.side * 10, b.y + 2, 4);
        strokes.set(k, b.paddled);
        return {
          kind: b.kind, loose: b.loose, apart: b.apart, key: k, name: b.by && b.by !== me.id ? (person(b.by)?.name ?? null) : null, color: b.by ? boxColor(person(b.by)?.box ?? 0) : CRAB_IS[b.crab!][1],
          x: b.x, y: b.y, turn: b.turn, speed: b.speed, side: b.side, lag: s - b.paddled, doing: won ? "laugh" : sore ? "ouch" : "goes", faces: b.by ? faceOf(b.by) : art!.crabs[b.crab!],
        };
      });
      if (race.got && !opened) { opened = true; scene.burst(now.sea); }
      c.setTransform(sharp, 0, 0, sharp, 0, 0);
      // It hangs in the sky until somebody starts the race, and is in the water when it does.
      const t = performance.now() / 1000, up = race.startsAt === null ? 1 : 1 - Math.min(1, Math.max(0, 1 + s / (COUNT / 1000))) ** 2;
      scene.draw(c, wide, high, { s: t, raced: race.startsAt === null ? t - 1e4 : s, sea: now.sea, up, boats, at: eye, foot: eye.foot, open: !!race.got });
    };
    draw();
    return () => { over = true; cancelAnimationFrame(frame); };
  }, [me.id, run]);

  // The keyboard goes where the buttons do.
  const press = useCallback((side: -1 | 1) => void run.current?.press(side), [run]);
  useEffect(() => {
    if (!racing) return;
    const key = (e: KeyboardEvent) => {
      const side = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }[e.key] as -1 | 1 | undefined;
      if (!side || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      press(side);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [racing, press]);

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="ahead">
        <Leave />
        {started && <Course race={race} dots={course} />}
        {racing && shows.place > 0 && <span className="h nth">{nth(shows.place)}</span>}
      </div>
      <p className={`h three${shows.count === "Get ready" || shows.count === "Fixed!" ? " ready" : ""}`} key={shows.count} aria-live="assertive">{shows.count}</p>
      {racing && it.mine && <div className={`oars${shows.apart ? " ties" : ""}`}>{([[-1, "Left"], [1, "Right"]] as const).map(([side, label]) => <Oar key={label} label={shows.apart ? "Tap" : label} says={shows.apart ? "Tie your paddle back on" : `Paddle on the ${label.toLowerCase()}`} press={() => press(side)} />)}</div>}
      {racing && shows.apart > 0 && <Broken left={shows.apart} />}
      {!on && <p className="note offline">Connecting…</p>}
      {racing ? !it.mine && <section className="note at-foot" ref={card}><p className="b">They're already racing.</p><p>You can be in the next one.</p></section> : <section className="note at-foot" ref={card}>{race.startsAt === null ? <Waiting race={race} /> : <Ended race={race} run={it} />}</section>}
    </>
  );
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const keyOf = (b: Pick<InIt, "by" | "crab">) => b.by ?? `crab${b.crab}`;

/** How far along everyone is, with the drop at the end. */
function Course({ race, dots }: { race: Going; dots: RefObject<HTMLDivElement> }) {
  const { person, me } = useApp();
  // Mine goes last, so it's on top.
  const all = [...(race.crabs ? CRABS.map((_, i) => [`crab${i}`, CRAB_IS[i][1]]) : []), ...race.crew.filter((id) => id !== me.id).map((id) => [id, boxColor(person(id)?.box ?? 0)]), ...(race.crew.includes(me.id) ? [[me.id, boxColor(me.box)]] : [])];
  return (
    <div className="course" ref={dots} aria-hidden="true">
      <div>{all.map(([id, color]) => <i key={id} data-of={id} className={id === me.id ? "mine" : undefined} style={{ background: color }} />)}</div>
      <Icon d={ICONS.drop} size={24} />
    </div>
  );
}

/** The canoe's paddle is in pieces, and this is how to fix it: each tap is one more turn of rope. It's over where they'd be going, because they can't until it's fixed. */
const Broken = ({ left }: { left: number }) => (
  <div className="note broken" role="status">
    <p className="h">Your paddle came apart</p>
    <span className="turns" aria-hidden="true">{Array.from({ length: TIES }, (_, i) => <i key={i} className={i < TIES - left ? "done" : undefined} />)}</span>
    <p className="b touch">Tap {TIES} times to tie it back on.</p>
    <p className="b keys">Press an arrow key {TIES} times to tie it back on.</p>
  </div>
);

/** Half of the page, to tap with a thumb. */
function Oar({ label, says, press }: { label: string; says: string; press: () => void }) {
  const down = (e: Press) => {
    if (e.button) return;
    // Two fingers at once are two taps, and holding one down never selects or zooms anything.
    e.preventDefault();
    press();
  };
  // A click without a finger or a mouse comes from a keyboard or a screen reader.
  return <button type="button" onPointerDown={down} onClick={(e) => e.detail === 0 && press()} aria-label={says}><span className="b">{label}</span></button>;
}

const send = async (say: (text: string) => void, path: string, body?: unknown) => { try { await api("POST", path, body); } catch (e) { if (e instanceof ApiError) say(e.message); } };

/** Before the start. */
function Waiting({ race }: { race: Going }) {
  const { me, name, say } = useApp(), others = race.crew.filter((id) => id !== me.id), names = listText(others.map(name));
  if (!race.crew.includes(me.id)) {
    return (
      <>
        <h1>{names} {others.length === 1 ? "is" : "are"} going again</h1>
        <button className="btn main tall" onClick={() => void send(say, "/race/again")}>Join the race</button>
        <A href="/" className="link">Back to Now</A>
      </>
    );
  }
  return (
    <>
      <h1>Race to the supply drop</h1>
      <div className="lines">
        <span className="b">{others.length ? `${names} ${others.length === 1 ? "is" : "are"} racing you.` : "Nobody else is here yet, so you'd race crabs."}</span>
        {race.canoe === me.id ? (
          <>
            <span className="b">You have the canoe this time.</span>
            <span>It's faster, but starts farther away.</span>
          </>
        ) : (
          <>
            <span className="b">{race.canoe ? name(race.canoe) : CRAB_IS[0][0]} has the canoe this time.</span>
            <span>Your raft is slower, but starts closer.</span>
          </>
        )}
        <span className="touch">Tap left and right to paddle steadily.</span>
        <span className="keys">Paddle steadily with the left and right arrow keys.</span>
        <span>Go straight at white waves, or around them.</span>
        {race.canoe === me.id && (
          <>
            <span className="touch">When its paddle comes apart, tap {TIES} times to fix it.</span>
            <span className="keys">When its paddle comes apart, press an arrow key {TIES} times to fix it.</span>
          </>
        )}
      </div>
      <button className="btn main tall" onClick={() => void send(say, "/race/start")}>Start the race</button>
    </>
  );
}

function Ended({ race, run }: { race: Going; run: Run }) {
  const { me, name, say } = useApp(), { got } = race;
  // Where I was when somebody got there. Everyone goes on drifting after that.
  const [mine] = useState(() => run.order().filter((b) => b.by !== got?.by || b.crab !== got?.crab).findIndex((b) => b.by === me.id) + 2);
  const won = got?.by === me.id;
  return (
    <>
      <h1>{!got ? "Nobody got there in time" : `${got.by ? name(got.by) : CRAB_IS[got.crab!][0]} got there first`}</h1>
      {got && (
        <div className="lines">
          <span>It took {got.took.toFixed(1)} seconds.</span>
          {!won && run.mine && <span className="b">You were {nth(mine)}.</span>}
        </div>
      )}
      <button className="btn main tall" onClick={() => void send(say, "/race/again")}>{run.mine ? "Race again" : "Join the next race"}</button>
      <A href="/" className="link">Back to Now</A>
    </>
  );
}
