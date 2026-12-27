import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { PrizeAlone, called, prizeFor } from "./asking.tsx";
import type { Scene } from "./draw.ts";
import { POD } from "./loveisblind.ts";
import { Box, Corn } from "./popcorn.tsx";
import { SCENES, curtain, stageFor } from "./scenes.ts";
import { Title as ShowTitle, board } from "./titles.tsx";
import { ICONS, Icon, Name, lookOf, useBack } from "./ui.tsx";
import { showFor } from "../../shared/outfit.ts";
import { rightOf } from "../../shared/questions.ts";
import { NONE, revealOf, wonText } from "../../shared/reveal.ts";
import type { Person, Question, Title } from "../../shared/types.ts";

// Seeing who was right (the owner asked for something exciting, inspired by the show, 27 December 2026). It's played after somebody asks to be told
// what happened, and never before, over the whole screen: everyone's box is on that show's set (scenes.ts), and each answer takes off whoever had it
// wrong. What happens when is shared/reveal.ts.

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** There's something to show: somebody guessed, and moving things are fine by whoever is looking. */
export const canReveal = (q: Question) => q.answer !== null && Object.keys(q.guesses ?? {}).length > 0 && !calm();

/** What comes down on the winners: how far across, how long after the first, how long it takes, and how big it is. */
const RAIN = Array.from({ length: 34 }, (_, i) => [(i * 37 + 5) % 100, ((i * 53) % 34) / 12, 2.4 + ((i * 29) % 10) / 7, 1.5 + ((i * 17) % 8) / 9] as const);
/** Popcorn going everywhere out of a winner's box. */
const BURST = [[-86, -96, -200], [-52, -150, 120], [-20, -176, -90], [16, -180, 160], [50, -146, -140], [84, -100, 220], [-110, -52, 90], [108, -56, -120]];

/** How many stand side by side, and in how many rows: on a phone, and with room for more. */
const rows = (n: number) => {
  const across = n < 4 ? n : n < 5 ? 2 : n < 7 ? 3 : 4, wide = Math.min(n, 8);
  return { "--gap": across < 3 ? "1.9rem" : "0.9rem", "--across": across, "--rows": Math.ceil(n / across), "--across-wide": wide, "--rows-wide": Math.ceil(n / wide) };
};
const Tick = ({ yes }: { yes: boolean }) => <Icon d={yes ? ICONS.check : ICONS.no} size={18} />;

export function Reveal({ q, t, onDone }: { q: Question; t: Title; onDone: () => void }) {
  const { s, me, name } = useApp();
  // Worked out once, so nobody else's change moves people about while it's playing. When what happened changes, all of it starts again (screens/Question.tsx).
  const [{ people, guesses, happened, moments }] = useState(() => {
    const guesses = q.guesses ?? {}, happened = q.answer!, people = s.people.filter((p) => guesses[p.id]);
    return { people, guesses, happened, moments: revealOf({ choices: q.choices.length, one: q.one, happened, guesses: people.map((p) => [p.id, guesses[p.id]]), prize: q.prize }) };
  });
  const [i, setI] = useState(0);
  const now = moments[i], end = now.is === "end";
  useEffect(() => {
    if (end) return;
    const timer = setTimeout(() => setI(i + 1), now.lasts * 1000);
    return () => clearTimeout(timer);
  }, [i, now, end]);

  const show = showFor(t), look = lookOf(t);
  const scene = useMemo(() => (show ? SCENES[show] : stageFor(look)), [show, t.id]);
  useBack(scene.ground);
  const prize = q.prize ? prizeFor(t) : null, won = people.filter((p) => !now.out.includes(p.id)), others = won.filter((p) => p.id !== me.id), iWon = others.length < won.length;
  const words = (n: number) => (n === NONE ? "None of these" : q.choices[n]);
  /** Whether they said this one would happen. */
  const said = (p: Person, n: number) => (n === NONE ? !guesses[p.id].length : guesses[p.id].includes(n));
  const big = wonText({ me: iWon, others: others.map((p) => p.name), all: won.length === s.people.length, prize: q.prize });
  const mine = guesses[me.id], N = q.choices.length;
  const small = iWon ? (prize && `You get the ${called(prize)}`)
    : !won.length ? (q.one ? "Nobody guessed right" : `Nobody got all ${N} right`)
    : mine && (q.one ? `You guessed ${mine.length ? q.choices[mine[0]] : "none of these"}` : `You got ${rightOf(mine, happened, N)} of ${N} right`);
  const told = now.is === "told";

  return (
    <div className={`reveal${now.close && !told ? " close" : ""}${end ? " end" : ""}`} role="dialog" aria-modal="true" aria-label={q.words} style={{ "--page": scene.ground, "--ink": scene.ink, "--main": scene.board, "--on-main": scene.letters, "--light": scene.up?.light, ...rows(people.length) } as CSSProperties}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><clipPath id="pod"><path d={POD} /></clipPath></defs></svg>
      {!show && t.art && <img className="shot" src={t.art} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      <svg className="around" viewBox="0 0 600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><Art svg={scene.back} /></svg>
      {scene.up && now.out.length > 0 && <div key={now.out.length} className="glow" />}
      <div className="dim" />
      {end && won.length > 0 && <svg className="rays" viewBox="-100 -100 200 200" aria-hidden="true"><path d={RAYS} /></svg>}
      {!show && [-1, 1].map((side) => <svg key={side} className={`curtain${side < 0 ? "" : " right"}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><Art svg={curtain(look)} /></svg>)}
      <h2 className="asked">{q.words}</h2>

      <div className="told">
        {now.is === "start" ? (
          <div key="start" className="arrives">
            {show ? <div className="band" style={board(show)}><ShowTitle show={show} card /></div> : <div className="placard"><Name as="span" most={2.6}>{t.name}</Name></div>}
          </div>
        ) : now.is === "prize" ? (
          <div key="prize" className="placard gives">
            <span className="b">{prize ? `Who wins the ${called(prize)}?` : "Who wins its prize?"}</span>
            {prize ? <PrizeAlone prize={prize} /> : <Icon d={ICONS.star} size={72} />}
          </div>
        ) : end ? (
          <div key="end" className={`placard final${won.length ? "" : " nobody"}`}>
            <Name as="span" most={3.2}>{big}</Name>
            {small && <span className="b">{small}</span>}
          </div>
        ) : (
          // One that only goes by doesn't move, and one that's up drops in.
          <div key={q.one ? "wheel" : now.answer} className={`placard${told ? (now.yes ? " yes" : " no") : now.is === "spin" ? " wheel" : ""}`}>
            <Name as="span" most={2.3}>{words(now.answer!)}</Name>
            <span className="b">{!told ? (q.one ? "\u00a0" : "Did it happen?") : q.one ? "That's what happened" : now.yes ? "It happened" : "It didn't happen"}</span>
            {told && <i className="stamp"><Icon d={now.yes ? ICONS.check : ICONS.no} size={34} /></i>}
          </div>
        )}
      </div>

      <div className="stand">
        {people.map((p, k) => {
          const out = now.out.includes(p.id), wins = end && !out, up = now.answer !== null && !out && !end;
          const on = up && said(p, now.answer!);
          const of = wins && prize ? { box: p.box, outfit: { ...p.outfit, [prize.part]: prize.id } } : p;
          return (
            <div key={p.id} className={`spot${out ? " out" : ""}${wins ? " wins" : ""}${on && (now.is === "spin" || (q.one && now.is === "ask")) ? " picked" : ""}`} style={{ "--k": k, zIndex: people.length - k } as CSSProperties}>
              {scene.up && (out || wins) && <Up art={wins ? scene.up.won : scene.up.out} k={k} to={people.length > 1 ? (2 * k) / (people.length - 1) - 1 : 0} won={wins} />}
              <div className="set">
                <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={scene.behind} /></svg>
                <span className="theirs"><Box key={out ? "out" : wins ? "wins" : "on"} of={of} mood={out ? "out" : wins ? "in" : "wait"} size="100%" pop={out || wins} lively={wins} /></span>
                {scene.before && <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={scene.before} /></svg>}
                {wins && BURST.map(([x, y, r], j) => <span key={j} className="burst" style={{ "--x": `${x}px`, "--y": `${y}px`, "--r": `${r}deg`, animationDuration: `${1.3 + (j % 3) * 0.2}s` } as CSSProperties}><Corn popped v={j} flavor={p.outfit.flavor} size="100%" outlined /></span>)}
                {/* What they said about the one that's up. With only one to pick, that's told by who's left. */}
                {up && !q.one && <i key={now.answer} className={`says${on ? " yes" : ""}`}><Tick yes={on} /></i>}
              </div>
              <span className="b">{name(p.id)}</span>
            </div>
          );
        })}
      </div>

      {end && won.length > 0 && (
        <div className="rain" aria-hidden="true">
          {RAIN.map(([x, wait, time, size], j) => {
            const bit = j % 3 === 0 && scene.falls.length ? scene.falls[(j / 3) % scene.falls.length] : null;
            return <span key={j} style={{ left: `${x}%`, animationDelay: `${wait}s`, animationDuration: `${time}s` }}>{bit ? <svg viewBox="-13 -13 26 26" className="corn" style={{ width: `${size}rem` }}><Art svg={bit} /></svg> : <Corn popped v={j} size={`${size}rem`} />}</span>;
          })}
        </div>
      )}
      {/* Nobody's left, and something has to go by. */}
      {end && !won.length && <div className="lone" aria-hidden="true"><Corn popped v={1} size="2.6rem" /></div>}

      <span className="off" role="status">{end ? `${big} ${small || ""}` : ""}</span>
      {/* The same button all the way through, so it's still where the keyboard was. */}
      <div className="leave"><button type="button" autoFocus className={end ? "btn main tall" : "link"} onClick={() => (end ? onDone() : setI(moments.length - 1))}>{end ? "See everyone's guesses" : "Skip to who won"}</button></div>
    </div>
  );
}
/** What somebody sends up, from where they are to above the sign. `to` is how far to the side they are, from -1 to 1, and so is what they send. */
function Up({ art, k, to, won }: { art: string; k: number; to: number; won: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const { top, height } = ref.current!.getBoundingClientRect();
    // Whoever wins gets bigger, and so does how far theirs goes.
    ref.current!.style.setProperty("--rise", `${Math.round((innerHeight * [0.15, 0.12, 0.17, 0.13][k % 4] - top - height / 2) / (won ? 1.3 : 1))}px`);
  }, [k, won]);
  return <svg ref={ref} className="up" viewBox="-20 -20 40 52" style={{ "--to": to } as CSSProperties} aria-hidden="true"><Art svg={art} /></svg>;
}
/** Light going out from behind the winners, in twelve pieces. */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const at = (a: number) => `${(Math.cos(a) * 100).toFixed(1)} ${(Math.sin(a) * 100).toFixed(1)}`, a = (Math.PI * i) / 6;
  return `M0 0L${at(a)}L${at(a + Math.PI / 12)}Z`;
}).join("");
