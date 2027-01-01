import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Box, NOBODY } from "./popcorn.tsx";
import { calm } from "./reveal.tsx";
import { A, go } from "./route.tsx";
import { afterPath, movesAll, talkPath, thing } from "./saying.tsx";
import { Tail } from "./speech.tsx";
import { type Talk, useTalk } from "./talk.ts";
import { Title as ShowTitle, Sticker } from "./titles.tsx";
import { Back, Choice, Field, Name, Page, Sure, lookOf } from "./ui.tsx";
import { TalkWait } from "./waiting.tsx";
import { boxColor } from "../../shared/boxes.ts";
import { hexToLch } from "../../shared/color.ts";
import type { Title, Wanted } from "../../shared/types.ts";
import { cast, credits, roomEach, seats } from "../../shared/credits.ts";
import { showFor } from "../../shared/outfit.ts";
import { householdsOf } from "../../shared/rules.ts";
import { clockText } from "../../shared/together.ts";
import { MOST_WANTED_WORDS, PLACES, type WornAt, wantText } from "../../shared/wanted.ts";

// The end of an episode: somebody says they're done, the credits roll, and then everyone's asked what they'd like added from it.

export const creditsPath = (t: { id: string }, episode: number | null) => `/credits/${t.id}${episode ? `/${episode}` : ""}`;

/** How an episode ends. One tap speaks for a home, and it shows them everything, so it asks first: their TV may not be at the end yet. */
export function RollCredits({ t, episode }: { t: Title; episode: number | null }) {
  const { act } = useApp();
  const roll = async () => (await act("/talk/seen", { title: t.id, episode })) && go(creditsPath(t, episode));
  return <Sure main ask="Roll credits" warn={`Wait until your TV gets to the end. Your whole home will see everything anyone has said and guessed about ${thing(t, episode)}.`} yes="Roll credits" no="Keep watching" onYes={() => void roll()} />;
}

/** `/credits/:title/:episode` */
export function Credits({ id, episode }: { id: string; episode?: string }) {
  const n = episode === undefined ? null : Number(episode) || null;
  const talk = useTalk(id, n);
  const [over, setOver] = useState(false);
  if (talk === "gone") return <Page><Back title="Nothing to show here" /><main><p>These credits aren't here anymore.</p></main></Page>;
  if (!talk) return <TalkWait id={id} episode={n} back="/" />;
  if (!talk.done) {
    return (
      <Page of={talk.title}>
        <Back title={`Finish ${thing(talk.title, n)} first`} />
        <main>
          <p>The credits roll once you've seen it.</p>
          <A href={talkPath(talk.title, n)} className="btn main">Go to {thing(talk.title, n)}</A>
        </main>
      </Page>
    );
  }
  return over ? <After talk={talk} /> : <Rolling talk={talk} done={() => setOver(true)} />;
}

/** How fast the words go by, in rem a second, so bigger ones take longer. Then how long "The end" is there, in milliseconds. */
const PACE = 7.3, HOLD = 2400;
const HOP = [{ transform: "none" }, { transform: "scale(1.08, 0.88)", offset: 0.15 }, { transform: "translateY(-26%) scale(0.96, 1.06) rotate(-4deg)", offset: 0.42 }, { transform: "scale(1.07, 0.9)", offset: 0.7 }, { transform: "none" }];
/**
 * Rolls the words up from under the screen until "The end" is in the middle of it. Whoever's name is going by the middle hops, and everybody does at
 * the end (`data-who`, and `data-of` on each box). With less motion turned on it's a page to read, and Skip is how to go on.
 */
function useRoll(done: () => void) {
  const [ended, setEnded] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (calm()) return;
    const page = all.current!, roll = page.querySelector<HTMLElement>(".roll")!, pace = (PACE * parseFloat(getComputedStyle(document.documentElement).fontSize)) / 1000;
    // How far it has gone when something is in the middle. It's worked out here because Safari may not say what's on the screen while it's moving.
    const far = (el: HTMLElement) => page.clientHeight / 2 + el.offsetTop + el.offsetHeight / 2;
    const end = far(roll.querySelector<HTMLElement>(".end")!);
    const rolling = roll.animate([{ transform: "none" }, { transform: `translateY(${-end}px)` }], { duration: end / pace, fill: "forwards" });
    // The hold is a timer, never the animation's `endDelay`: WebKit stops checking on an animation once it has stopped moving, so it never says it's over.
    let hold: number | undefined;
    rolling.onfinish = () => {
      setEnded(true);
      hold = window.setTimeout(done, HOLD);
    };
    const hops = [...roll.querySelectorAll<HTMLElement>("[data-who]")].flatMap((el) =>
      el.dataset.who!.split(" ").flatMap((id, i) => page.querySelector(`[data-of="${id}"] > .box`)?.animate(HOP, { duration: 620, iterations: 2, easing: "ease-out", delay: far(el) / pace + i * 60 }) ?? []),
    );
    return () => {
      clearTimeout(hold);
      [rolling, ...hops].forEach((x) => x.cancel());
    };
    // Once: what's asked for again while it rolls doesn't start it over.
  }, []);
  return { all, ended };
}

function Rolling({ talk, done }: { talk: Talk; done: () => void }) {
  const { me, name, person } = useApp();
  const { title: t, episode } = talk;
  const who = useMemo(() => cast(talk.lines, me.id).flatMap((id) => person(id) ?? []), [talk.lines, me.id, person]);
  const awards = useMemo(() => credits(talk.lines, clockText), [talk.lines]);
  const { all, ended } = useRoll(done), show = showFor(t), places = seats(who.length);
  // What isn't about a person is in the lighter of these, because the line around it closes up dark letters. It's never the color of the page's title, which
  // can be as yellow as somebody's box.
  const { ink, soft } = lookOf(t), light = hexToLch(soft).l > hexToLch(ink).l ? soft : ink;
  const named = (id: string, size: string) => {
    const p = person(id);
    return <span key={id} className="who" data-who={id}><Sticker color={p ? boxColor(p.box) : light} size={size}>{name(id)}</Sticker></span>;
  };
  return (
    <Page of={t} bare>
      <div className="credits" ref={all}>
        <div className="sides" aria-hidden="true">
          {who.map((p, i) => (
            <span key={p.id} data-of={p.id} className={places[i].right ? "side-right" : "side-left"} style={{ top: `${places[i].top}%`, animationDelay: `${places[i].after}s` }}><Box of={p} size={`min(4.4rem * var(--k), 18vw, ${roomEach(who.length) / 1.4}dvh)`} /></span>
          ))}
        </div>
        <div className="roll">
          <div className="opening">
            {show ? <h1><ShowTitle show={show} card /></h1> : <Name as="h1" most={3.8} first>{t.name}</Name>}
            {episode && <h2>Episode {episode}</h2>}
          </div>
          {awards.map((a) => (
            <p key={a.head}>
              <span className="b">{a.head}</span>
              {a.who.flatMap((id, i) => [...(i && i === a.who.length - 1 ? [<span key="and" className="b and">and</span>] : []), named(id, "3.4rem * var(--k)")])}
              {a.who.length ? <span>{a.detail}</span> : <Sticker color={light} size="3.2rem * var(--k)">{a.detail}</Sticker>}
            </p>
          ))}
          <p>
            <span className="b">Starring</span>
            {who.map((p) => named(p.id, "2.8rem * var(--k)"))}
          </p>
          <h2 className="end" data-who={who.map((p) => p.id).join(" ")}><Sticker color={light} size="5rem * var(--k)" lines={["The", "end"]}>The end</Sticker></h2>
        </div>
        {!ended && <button type="button" className="btn small skip" onClick={done}>Skip</button>}
      </div>
    </Page>
  );
}

/**
 * The way on to the next one, on a night with more than one. It comes before talking about the one that's over (the owner's choice, 1 January 2027, over after it, and over no way on from here).
 * Which episode they're on is up to the group, so a guest only goes along once somebody else has gone on.
 */
function useNext(t: Title, episode: number | null) {
  const { s, crowd, act } = useApp();
  const on = s.together, next = episode && episode + 1;
  if (!on || !next || on.title.id !== t.id || !on.last || next > on.last) return null;
  if (on.episode === next) return <A href="/together" className="btn main tall">{on.startsAt === null ? `Start episode ${next} together` : `Go to episode ${next}`}</A>;
  if (on.episode !== episode || s.visit) return null;
  const ask = `Start episode ${next} together`, start = async () => (await act("/together/episode", { episode: next })) && go("/together");
  // Another home may still be watching this one.
  return householdsOf(crowd.filter((p) => !on.out.includes(p.id))).length > 1
    ? <Sure main="tall" ask={ask} warn={movesAll(next, on.ownCountdown)} yes={`Go to episode\u00a0${next}`} no="Stay here" onYes={() => void start()} />
    : <button className="btn main tall" onClick={() => void start()}>{ask}</button>;
}

/** What's next once they've rolled: another episode, talking about this one, and what they'd like added, while the show is the one that's on. There's nothing to add to anything else. */
function After({ talk }: { talk: Talk }) {
  const { s, person } = useApp();
  const { title: t, episode } = talk;
  const asking = !!episode && !!s.wants.drawer && s.wants.show === t.id && !s.visit;
  const ideas = s.wants.list.filter((x) => x.title === t.id && x.episode === episode);
  const next = useNext(t, episode);
  return (
    <Page of={t}>
      <Back title="The end" />
      <main>
        {next}
        <A href={afterPath(t, episode)} className={`btn${next ? "" : " main tall"}`}>Talk about {thing(t, episode)}</A>
        {asking && (
          <section className="stack">
            <h2>What cosmetics would you like to see added from episode {episode}?</h2>
            {ideas.map((x) => <Bubble key={x.id} x={x} by={person(x.by) ?? NOBODY} />)}
            <Suggest t={t} episode={episode} />
          </section>
        )}
        <A href={talkPath(t, episode)} className="btn">What everyone said</A>
        <A href="/" className="link">Back to Now</A>
      </main>
    </Page>
  );
}

/** A suggestion, said by whoever made it. Tapping it says you want it too, and your box joins the others in it. */
function Bubble({ x, by }: { x: Wanted; by: Parameters<typeof Box>[0]["of"] }) {
  const { me, act, busy, name, person } = useApp();
  const mine = x.by === me.id, wanted = x.too.includes(me.id);
  const others = x.too.flatMap((id) => person(id) ?? []);
  return (
    <div className="idea">
      <Box of={by} size="min(3.5rem, 17vw)" />
      <button type="button" className="bubble" aria-pressed={mine ? undefined : wanted} disabled={busy || mine} onClick={() => void act(`/wanted/${x.id}/too`, { want: !wanted })}>
        <Tail />
        <span>
          <span className="off">{name(x.by)} suggested </span>
          {x.words}
        </span>
        {others.length > 0 && (
          <span className="wanting" role="img" aria-label={wantText(x.too.map(name))}>
            {others.map((p) => <Box key={p.id} of={p} size="1.7rem" />)}
          </span>
        )}
      </button>
    </div>
  );
}

function Suggest({ t, episode }: { t: Title; episode: number }) {
  const { act, busy, say } = useApp();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState("");
  const [place, setPlace] = useState<WornAt | null>(null);
  if (!open) return <button type="button" className="btn" onClick={() => setOpen(true)}>Suggest something</button>;
  const save = async () => {
    if (!(await act("/wanted", { words, place, title: t.id, episode }))) return;
    say("Suggested.");
    setOpen(false);
    setWords("");
    setPlace(null);
  };
  return (
    <div className="note stack">
      <Field label="What would you like to see?">{(id) => <textarea id={id} rows={2} maxLength={MOST_WANTED_WORDS} value={words} onChange={(e) => setWords(e.target.value)} placeholder="e.g. The captain's hat" />}</Field>
      <Choice small label="Where does this go?" value={place} options={PLACES.map(([id, label]) => [id, label])} onPick={setPlace} />
      <button type="button" className="btn main" disabled={busy || !words.trim() || !place} onClick={() => void save()}>Suggest</button>
      <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}
