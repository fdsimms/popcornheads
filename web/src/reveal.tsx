import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { Cloud } from "./cloud.tsx";
import { PrizeAlone, called, prizeFor } from "./asking.tsx";
import type { Past, Scene } from "./draw.ts";
import { DOORWAY } from "./pods.ts";
import { Box, Corn, Sitting } from "./popcorn.tsx";
import { SCENES, curtain, stageFor } from "./scenes.ts";
import { Title as ShowTitle, board } from "./titles.tsx";
import { ICONS, Icon, Name, lookOf, useBack } from "./ui.tsx";
import { raisedBy, showFor } from "../../shared/outfit.ts";
import { allRight, answerText, isNames, isNumber, nobodyText, noneText, offBy, pickedText, scoreText, toldOf } from "../../shared/questions.ts";
import { NONE, fromTie, isFew, pastOf, revealOf, wonText } from "../../shared/reveal.ts";
import type { Person, Question, Title } from "../../shared/types.ts";
import { Arriving } from "./arriving.tsx";

// Seeing who was right (the owner asked for something exciting, inspired by the show, 27 December 2026). It's played after somebody asks to be told
// what happened, and never before, over the whole screen: everyone's box is on that show's set (scenes.ts), and each answer takes off whoever can't
// win anymore. When some of them tied for the prize it ends there, and everyone votes. Who that gave it to is played by itself (`late`). On a set with `doors`, there's a flashback of everyone instead, and nobody knows who's behind the doors until they open. What happens when is
// shared/reveal.ts.

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** There's something to show: somebody guessed, whoever won is still here, and moving things are fine by whoever is looking. */
export const canReveal = (q: Question) => q.answer !== null && Object.keys(q.guesses ?? {}).length > 0 && !(q.prize && !(q.tied ?? q.won)?.length) && !calm();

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

export function Reveal({ q, t, late, onDone }: { q: Question; t: Title; late: boolean; onDone: () => void }) {
  const { s, me, name } = useApp();
  const show = showFor(t), look = lookOf(t);
  const scene = useMemo(() => (show ? SCENES[show] : stageFor(look)), [show, t.id]), { doors, up: shots } = scene;
  useBack(scene.ground);
  // Worked out once, so nobody else's change moves people about while it's playing. When what happened changes, all of it starts again (screens/Question.tsx).
  const [{ people, guesses, of, choices, moments, voting, tied, right }] = useState(() => {
    const { of: all, choices } = toldOf(q), guesses = Object.fromEntries(all.guesses), people = s.people.filter((p) => guesses[p.id]);
    const of = { ...all, guesses: people.map((p): [string, number[]] => [p.id, guesses[p.id]]) };
    return { people, guesses, of, choices, moments: revealOf({ ...of, prize: q.prize, doors: !!doors, tied: q.tied, won: q.won }), voting: !q.won, tied: q.tied, right: allRight(of).length > 0 };
  });
  const [i, setI] = useState(() => (late ? fromTie(moments) : 0));
  const now = moments[i], end = now.is === "end";
  useEffect(() => {
    if (end) return;
    const timer = setTimeout(() => setI(i + 1), now.lasts * 1000);
    return () => clearTimeout(timer);
  }, [i, now, end]);

  const prize = q.prize ? prizeFor(t) : null, won = people.filter((p) => !now.out.includes(p.id)), others = won.filter((p) => p.id !== me.id), iWon = others.length < won.length;
  const { kind } = of, few = isFew(of), own = kind === "own";
  const words = (n: number) => (n === NONE ? (noneText(kind, true) ?? "None of these") : answerText(kind, choices, n));
  /** Whether they said this one would happen. */
  const said = (p: Person, n: number) => (n === NONE ? !guesses[p.id].length : guesses[p.id].includes(n));
  const big = voting ? (own ? "Whose was the closest?" : "It's a tie!") : wonText({ me: iWon, others: others.map((p) => p.name), all: won.length === s.people.length, prize: q.prize, near: !right });
  const mine = guesses[me.id];
  const mayVote = !!q.vote?.voters.includes(me.id) && !q.vote.mine;
  const small = voting ? `${mayVote ? "Vote" : "The others are voting"}${!q.prize ? "" : ` on who gets ${prize ? `the ${called(prize)}` : "the prize"}`}`
    : iWon && prize ? `You get the ${called(prize)}`
    : !won.length ? nobodyText(of)
    : tied ? (own ? (won.length > 1 ? "Everyone voted, and it was a tie" : "Everyone voted") : won.length > 1 ? "It was a tie, and so was the vote" : "It was a tie, so it went to a vote")
    : !right ? `${nobodyText(of)}${won.length > 1 ? "" : ", so the closest guess wins"}`
    : iWon || !mine || own ? null
    : few ? scoreText(of, mine, true) : `You guessed ${mine.length ? pickedText(kind, choices, mine, false)[0] : kind === "when" ? "that it never happens" : noneText(kind, false)?.toLowerCase()}`;
  const told = now.is === "told";
  /** How I'm doing, for when there's nobody to look at. Of a few that can be right, the ones I left out say nothing. With one, it waits until all of it has been told. */
  const doing = !doors || !told || !mine ? null
    : few ? (kind !== null && !said(me, now.answer!) ? null : `You were ${said(me, now.answer!) === now.yes ? "right" : "wrong"}`)
    : moments.filter((m) => m.is === "told").at(-1) !== now ? null
    : !offBy(of, mine) ? "You were right" : own ? null : scoreText(of, mine, true);
  // Behind doors there's only who a flashback is of, and then whoever won.
  const past = now.is === "past" ? people.find((p) => p.id === now.who)! : null, open = !!doors && (now.is === "doors" || now.is === "tie" || end);
  // Whoever tied and wasn't voted for is still there at the end, only not lit up.
  const stage = !doors ? people : past ? [past] : open ? (tied ? people.filter((p) => tied.includes(p.id)) : won) : [];
  const memory = past && doors!.past[pastOf(q.id, people.indexOf(past), doors!.past.length)];
  const parting = moments.findIndex((m) => m.is === "doors"), next = i < parting ? parting : moments.length - 1;
  // They're as small as they'd be at the far end of the carpet, and then walk up to where they'd be standing anyway.
  const stand = useRef<HTMLDivElement>(null), way = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    if (now.is !== "doors") return;
    const at = stand.current!.getBoundingClientRect(), door = way.current!.getBoundingClientRect(), size = Math.min(1, (door.width * 0.84) / at.width, (door.height * 0.9) / at.height);
    stand.current!.style.setProperty("--far", `${Math.round(door.bottom - at.bottom + 24 * size)}px`);
    stand.current!.style.setProperty("--small", size.toFixed(3));
  }, [now.is]);

  return (
    <div className={`reveal${doors ? " blind" : ""}${now.close && !told ? " close" : ""}${open ? " open" : ""}${past ? " memory" : ""}${end ? " end" : ""}`} role="dialog" aria-modal="true" aria-label={q.words} style={{ "--page": scene.ground, "--ink": past ? scene.letters : scene.ink, "--main": scene.board, "--on-main": scene.letters, "--light": shots?.light, ...rows(stage.length || 1) } as CSSProperties}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><clipPath id="doorway"><path d={DOORWAY} /></clipPath></defs></svg>
      {!show && t.art && <Arriving className="shot" src={t.art} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      <svg className="around" viewBox="0 0 600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><Art svg={scene.back} /></svg>
      {shots && now.out.length > 0 && <div key={now.out.length} className="glow" />}
      <div className="dim" />
      {end && !voting && won.length > 0 && <svg className="rays" viewBox="-100 -100 200 200" aria-hidden="true"><path d={RAYS} /></svg>}
      {!show && [-1, 1].map((side) => <svg key={side} className={`curtain${side < 0 ? "" : " right"}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><Art svg={curtain(look)} /></svg>)}
      {doors && (
        <>
          <svg className="around sides" viewBox="0 0 600 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <path ref={way} d={DOORWAY} fill="none" />
            <g clipPath="url(#doorway)">{["left", "right"].map((side, k) => <g key={side} className={side}><Art svg={doors.side} at={k ? "translate(600 0) scale(-1 1)" : undefined} /></g>)}<path className="leak" d="M300 256V500" /></g>
          </svg>
          <svg className="around room" viewBox="0 0 600 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><Art svg={doors.room} /></svg>
          <Cloud on={!!past} />
        </>
      )}
      <h2 className="asked">{q.words}</h2>

      <div className="told">
        {now.is === "start" ? (
          <div key="start" className="arrives">
            {show ? <div className="band" style={board(show)}><ShowTitle show={show} card /></div> : <div className="placard"><Name as="span" most={2.6}>{t.name}</Name></div>}
          </div>
        ) : past ? (
          <Caption key={past.id} who={name(past.id)} did={memory!.did} picked={pickedText(kind, choices, guesses[past.id], false)} />
        ) : now.is === "doors" ? null : now.is === "tie" ? (
          <div key="tie" className="placard">
            <Name as="span" most={2.6}>{own ? "Whose was the closest?" : "It's a tie!"}</Name>
            <span className="b">{own ? "Everyone has voted" : "So it went to a vote"}</span>
          </div>
        ) : now.is === "prize" ? (
          <div key="prize" className="placard gives">
            <span className="b">{!q.prize ? (isNumber(kind) || own ? "Who was the closest?" : "Who was right?") : prize ? `Who wins the ${called(prize)}?` : "Who wins the prize?"}</span>
            {q.prize && (prize ? <PrizeAlone prize={prize} /> : <Icon d={ICONS.star} size={72} />)}
          </div>
        ) : end ? (
          <div key="end" className={`placard final${voting || !won.length ? " nobody" : ""}`}>
            <Name as="span" most={3.2}>{big}</Name>
            {small && <span className="b">{small}</span>}
          </div>
        ) : (
          // One that only goes by doesn't move, and one that's up drops in.
          <div key={few ? now.answer : "wheel"} className={`placard${told ? (now.yes ? " yes" : " no") : now.is === "spin" ? " wheel" : ""}`}>
            <Name as="span" most={2.3}>{words(now.answer!)}</Name>
            <span className="b">{!told ? (own ? "Somebody guessed this" : !few || now.answer === NONE ? "\u00a0" : isNames(kind) ? "Was it them?" : "Did it happen?") : !few || now.answer === NONE ? "That's what happened" : isNames(kind) ? (now.yes ? "It was them" : "It wasn't them") : now.yes ? "It happened" : "It didn't happen"}</span>
            {/* With nobody to look at, how you're doing. */}
            {doing && <span>{doing}</span>}
            {told && <i className="stamp"><Icon d={now.yes ? ICONS.check : ICONS.no} size={34} /></i>}
          </div>
        )}
      </div>

      <div ref={stand} className={`stand${!doors ? "" : end || now.is === "tie" ? " near" : open ? " far" : ""}`}>
        {stage.map((p, k) => {
          if (memory) return <Memory key={p.id} of={p} was={memory} />;
          const out = now.out.includes(p.id), wins = end && !out && !voting, sure = wins || (open && !tied), up = now.answer !== null && !out && !end;
          const on = up && said(p, now.answer!);
          const holds = sure && prize ? { [prize.part]: prize.id } : scene.holds && { hand: scene.holds }, of = holds ? { box: p.box, outfit: { ...p.outfit, ...holds } } : p;
          // The usual flare gun only goes off for whoever is out.
          const fires = shots && (out ? shots.out : wins && prize && shots.won);
          return (
            <div key={p.id} className={`spot${out ? " out" : ""}${wins ? " wins" : ""}${on && (now.is === "spin" || (!few && now.is === "ask")) ? " picked" : ""}`} style={{ "--k": k, "--raised": raisedBy(of.outfit), zIndex: people.length - k } as CSSProperties}>
              <div className={fires ? "set fires" : "set"}>
                <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={scene.behind} /></svg>
                <span className="theirs"><Box key={out ? "out" : open && !tied ? "open" : wins ? "wins" : "on"} of={of} mood={out ? "out" : sure ? "in" : "wait"} size="100%" pop={(!open || !!tied) && (out || wins)} lively={wins} /></span>
                {scene.before && <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={scene.before} /></svg>}
                {fires && <><svg className="bang" viewBox="-20 -20 40 40" aria-hidden="true"><Art svg={shots!.bang} /></svg><Up art={fires} k={k} to={people.length > 1 ? (2 * k) / (people.length - 1) - 1 : 0} won={wins} /></>}
                {wins && BURST.map(([x, y, r], j) => <span key={j} className="burst" style={{ "--x": `${x}px`, "--y": `${y}px`, "--r": `${r}deg`, animationDuration: `${1.3 + (j % 3) * 0.2}s` } as CSSProperties}><Corn popped v={j} flavor={p.outfit.flavor} size="100%" outlined /></span>)}
                {/* What they said about the one that's up. With only one to pick, that's told by who's left. */}
                {up && few && (on || kind === null) && <i key={now.answer} className={`says${on ? " yes" : ""}`}><Tick yes={on} /></i>}
              </div>
              <span className="b">{name(p.id)}</span>
            </div>
          );
        })}
      </div>

      {end && !voting && won.length > 0 && (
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
      <div className="leave"><button type="button" autoFocus className={end ? "btn main tall" : "link"} onClick={() => (end ? onDone() : setI(next))}>{!end ? "Skip to who won" : voting && mayVote ? "Vote" : "See everyone's guesses"}</button></div>
    </div>
  );
}
/** Under a flashback: what they're up to, and what they guessed. */
function Caption({ who, did, picked }: { who: string; did: string; picked: string[] }) {
  // Three lines at most, or it covers the question on a small phone.
  const some = picked.length > 3 ? picked.slice(0, 2) : picked;
  return (
    <div className="placard caption">
      <Name as="span" most={1.9}>{`${who} ${did}`}</Name>
      {/* Apart from that, and with their name again, or the two read as one sentence. */}
      <div className="theyguessed">
        <span className="b">{who} guessed</span>
        {some.map((x) => <span key={x}>{x}</span>)}
        {some.length < picked.length && <span>and {picked.length - some.length} more</span>}
      </div>
    </div>
  );
}
/** Somebody in one. It's still their own box, with another face. */
function Memory({ of, was }: { of: Person; was: Past }) {
  return (
    <div className="spot">
      <div className={`set was-${was.id}`}>
        <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={was.behind} /></svg>
        <span className="theirs"><Sitting.Provider value><Box of={{ box: of.box, outfit: { ...of.outfit, ...was.wears } }} mood={was.mood} size="100%" /></Sitting.Provider></span>
        <svg className="layer" viewBox="-2 -8 124 156" aria-hidden="true"><Art svg={was.before} /></svg>
      </div>
    </div>
  );
}
/** What somebody fires, from what they're holding to above the sign. `to` is how far to the side they are, from -1 to 1, and so is what they send. */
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
