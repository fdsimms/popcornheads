import { useComings } from "../comings.ts";
import { Picture } from "../pics.tsx";
import { picName } from "../../../shared/pics.ts";
import { inWords } from "../answers.tsx";
import { LinkCard, Linked } from "../linked.tsx";
import { besideLink } from "../../../shared/links.ts";
import { type PointerEvent, useRef, useState } from "react";
import { useApp } from "../app.tsx";
import { useCountBuzz } from "../buzz.ts";
import { useAwake, useNow, useOffset } from "../live.ts";
import { A } from "../route.tsx";
import { Box, NOBODY } from "../popcorn.tsx";
import { RollCredits, creditsPath } from "../credits.tsx";
import { JustHappened } from "../kinds.tsx";
import { ADS, Count, Playing, TimeForm, afterPath, talkPath, thing } from "../saying.tsx";
import { Chips, type On, reactionsText } from "../reactions.tsx";
import { type Talk as Kept, useTalk } from "../talk.ts";
import { TalkWait } from "../waiting.tsx";
import { Back, ICONS, Icon, Name, Page, Sure, kindText } from "../ui.tsx";
import type { Title } from "../../../shared/types.ts";
import { dayText } from "../../../shared/rules.ts";
import { AFTER, BEFORE, type Line, best, loudest, measure, moments, threwText, toRead } from "../../../shared/talk.ts";
import { clockText, positionAt } from "../../../shared/together.ts";

// What was said during something, afterward: read back by whoever has seen it, or heard minute by minute by someone who missed the night.

export function Talk({ id, episode, from }: { id: string; episode?: string; from: string | null }) {
  const { s } = useApp();
  const all = s.talked.filter((x) => x.title === id);
  // A movie has only the one, so there's nothing to choose between.
  const q = from ? `?${new URLSearchParams({ back: from })}` : "";
  if (episode === undefined && all.length !== 1) return <Episodes id={id} from={from} q={q} />;
  const n = episode === undefined ? all[0].episode : Number(episode) || null;
  return <One key={n} id={id} episode={n} back={from ?? (all.length > 1 ? `/talk/${id}` : homeOf(s.history.some((p) => p.title.id === id)))} />;
}
const homeOf = (past: boolean) => (past ? "/history" : "/");

/** Every episode with something to read back. */
function Episodes({ id, from, q }: { id: string; from: string | null; q: string }) {
  const { s } = useApp();
  const t = [s.visit?.title, s.now, ...s.history.map((p) => p.title), ...s.shelf, ...s.aside].find((x) => x?.id === id);
  const all = s.talked.filter((x) => x.title === id);
  if (!t || !all.length) return <Gone />;
  return (
    <Page of={t}>
      <Back title="What everyone said" to={from ?? homeOf(!s.visit && t.id !== s.now?.id)} />
      <main>
        <About t={t} />
        <div className="prompts">
          {all.map((x) => (
            <A key={x.episode} href={`${talkPath(t, x.episode)}?${new URLSearchParams({ back: `/talk/${id}${q}` })}`} className="prompt">
              <span className="tight">
                <span className="b">Episode {x.episode}</span>
                <span>{dayText(x.on, s.today)}</span>
                {!x.done && <span>You haven't seen this one</span>}
              </span>
              <Icon d={ICONS.next} size={20} />
            </A>
          ))}
        </div>
      </main>
    </Page>
  );
}
const About = ({ t, episode }: { t: Title; episode?: number | null }) => (
  <div className="tight">
    <Name most={2.2}>{t.name}</Name>
    {(episode || kindText(t)) && <span className="b">{episode ? `Episode ${episode}` : kindText(t)}</span>}
  </div>
);
function Gone() {
  const { s } = useApp();
  return (
    <Page>
      <Back title="Nothing to read here" />
      <main>
        <p>What everyone says while you watch something together is kept with it. This one isn't here anymore.</p>
        <A href="/" className="btn main">{s.visit ? "See the details" : "Back to Now"}</A>
      </main>
    </Page>
  );
}

function One({ id, episode, back }: { id: string; episode: number | null; back: string }) {
  const { s } = useApp();
  const talk = useTalk(id, episode);
  const offset = useOffset();
  /** Their TV was going with everyone's while this was open, so stopping it for ads doesn't change the page. */
  const along = useRef(false);
  if (talk === "gone") return <Gone />;
  if (!talk) return <TalkWait id={id} episode={episode} back={back} />;
  if (talk.done) return <ReadBack talk={talk} back={back} />;
  // On the night itself, it's the screen everyone else has.
  if (s.together?.title.id === id && s.together.episode === episode && !talk.place?.alone) return <Tonight t={talk.title} back={back} />;
  const p = talk.place;
  // The others have gone on to the next one, and this home is still on the last minutes of it.
  if (p && !p.alone && p.startsAt !== null) along.current = true;
  if (p && !talk.lost && offset !== null && (p.alone ? p.startsAt !== null || p.position : along.current)) return <Apart talk={talk} offset={offset} startsAt={p.startsAt} alone={p.alone} back={back} />;
  return <NotYet talk={talk} back={back} />;
}
const Tonight = ({ t, back }: { t: Title; back: string }) => (
  <Page of={t}>
    <Back title="On today" to={back} />
    <main>
      <p>You can start {t.name} together with everyone.</p>
      <A href="/together" className="btn main">Start together</A>
    </main>
  </Page>
);

/** They haven't seen it, so all there is to say is how it works. */
function NotYet({ talk, back }: { talk: Kept; back: string }) {
  const { me, act, busy: acting } = useApp();
  const [starting, setStarting] = useState(false), busy = acting || starting;
  const { title: t, episode, place } = talk;
  const what = thing(t, episode);
  // A second tap would start the countdown over. Once it has gone through, this page makes way for the one with the countdown.
  const start = (body: Record<string, unknown> = {}) => {
    setStarting(true);
    void talk.send("alone", body).then((went) => went || setStarting(false));
  };
  const partway = !!place && place.position > 0;
  return (
    <Page of={t}>
      <Back title={partway ? `Finish ${what} first` : `Watch ${what} first`} to={back} />
      <main>
        <Box of={me} mood="wait" size="7rem" clear />
        <About t={t} episode={episode} />
        <p>What everyone said will show up here at the minute they said it.</p>
        {partway ? (
          <div className="stack">
            <button className="btn main tall" disabled={busy} onClick={() => start({ position: place.position })}>Go on from {clockText(place.position)}</button>
            <div className="note"><TimeForm label="My TV is somewhere else" button="Go on from there" onTime={(position) => start({ position })} /></div>
          </div>
        ) : (
          <div className="stack">
            <p>Open {what} on your TV and pause it right at the start. You'll get a countdown to press play.</p>
            <button className="btn main tall" disabled={busy} onClick={() => start()}>I'm watching now</button>
          </div>
        )}
        <Seen talk={talk} act={act} ask="I've already seen this" />
      </main>
    </Page>
  );
}
const Seen = ({ talk, act, ask }: { talk: Kept; act: ReturnType<typeof useApp>["act"]; ask: string }) => (
  <Sure
    ask={ask}
    warn={`This shows everything everyone said and guessed about ${thing(talk.title, talk.episode)}, all at once.`}
    yes="Show me everything"
    no="Keep it hidden"
    onYes={() => void act("/talk/seen", { title: talk.title.id, episode: talk.episode })}
  />
);

/** Watching it after missing the night, or to the end once the others have finished, with everyone's words as they come. */
function Apart({ talk, offset, startsAt, alone, back }: { talk: Kept; offset: number; startsAt: number | null; alone: boolean; back: string }) {
  const now = useNow(offset, startsAt);
  useAwake(true);
  const left = startsAt === null ? 0 : Math.ceil((startsAt - now) / 1000);
  useCountBuzz(startsAt === null ? null : left);
  const { title: t, episode } = talk;
  if (left > 0) {
    return (
      <Page of={t}>
        <Back title={`Watch ${thing(t, episode)}`} to={back} />
        <main>
          <About t={t} episode={episode} />
          <Count left={left} />
          <button className="btn tall" onClick={() => void talk.send("place", { going: false })}>Stop the countdown</button>
        </main>
      </Page>
    );
  }
  return (
    <Playing t={t} episode={episode} talk={talk} offset={offset} back={back} cue={alone} {...(alone ? { held: "Paused. Press play on your TV, then tap Play here.", stop: "Pause", resume: "Play" } : ADS)} mood={() => "in"} word={() => ""} more={null}>
      <RollCredits t={t} episode={episode} />
      <JustHappened t={t} episode={episode} />
    </Playing>
  );
}

function ReadBack({ talk, back }: { talk: Kept; back: string }) {
  const { s } = useApp();
  const { title: t, episode } = talk, lines = toRead(talk.lines);
  const list = useRef<HTMLOListElement | null>(null);
  const comings = useComings(), section = useComings();
  const sorted = [...lines].sort((a, b) => a.at - b.at);
  const jump = (at: number) => {
    const i = sorted.findIndex((l) => l.at >= at);
    const li = list.current?.children[i < 0 ? sorted.length - 1 : i];
    li?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <Page of={t}>
      <header className="top">
        <div className="bar"><A href={back} className="link">Back</A><A href={creditsPath(t, episode)} className="link">Roll credits</A></div>
        <h1>What everyone said</h1>
        <About t={t} episode={episode} />
        <Chart lines={sorted} jump={jump} />
      </header>
      <main>
        <A href={afterPath(t, episode)} className="btn main">Talk about {thing(t, episode)}</A>
        <Guesses talk={talk} />
        <section className="stack" ref={section}>
          <h3>Everything</h3>
          {sorted.length ? <ol className="spoken" ref={(el) => ((list.current = el), comings(el))}>{sorted.map((l) => <Row key={l.id} l={l} to={sorted.find((x) => x.id === l.re)} on={talk.on.get(l.id)} mine={l.by === s.me.id} />)}</ol> : <p>Nobody said anything during this one.</p>}
        </section>
      </main>
    </Page>
  );
}

export function Guesses({ talk }: { talk: Pick<Kept, "guesses"> }) {
  const { name, person } = useApp();
  const guesses = Object.entries(talk.guesses).filter(([id]) => person(id));
  if (!guesses.length) return null;
  return (
    <section className="stack">
      <h3>What you all guessed</h3>
      <ul className="guesses">
        {guesses.map(([id, words]) => (
          <li key={id}>
            <Box of={person(id)!} size="2.4rem" />
            <span className="lines"><b>{name(id)}</b><span>{words}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `to` is what it's a reply to. */
function Row({ l, to, on, mine }: { l: Line; to?: Line; on?: On; mine: boolean }) {
  const { act, busy, me, name, person } = useApp();
  const [asking, setAsking] = useState(false);
  const marks = useComings();
  return (
    <li>
      <span className="when">{l.at === BEFORE ? "Before" : l.at === AFTER ? "After" : clockText(l.at)}</span>
      <Box of={person(l.by) ?? NOBODY} size="1.6rem" />
      <span className="lines">
        <b>{name(l.by)}</b>
        {to && <span className="g">To {name(to.by)}: {inWords(to)}</span>}
        <span>{l.pic ? <Picture pic={l.pic} id={l.id} by={name(l.by)} /> : l.words ? <Linked words={l.preview ? besideLink(l.words) : l.words} /> : threwText(l, me.id, name)}</span>
        {l.preview && <LinkCard of={l.preview} />}
        {l.edited && <span className="g">Edited</span>}
        {on && <span ref={marks} className="reacted" role="img" aria-label={`Reactions. ${reactionsText(on, name)}`}><Chips on={on} /></span>}
        {asking && (
          <span className="row fit" style={{ marginTop: "0.5rem" }}>
            <button className="btn small main" disabled={busy} onClick={() => void act("/talk/unsay", { id: l.id })}>Delete</button>
            <button className="btn small" onClick={() => setAsking(false)}>Keep</button>
          </span>
        )}
      </span>
      {mine && !asking && <button className="link" aria-label={`Delete ${l.pic ? `the ${picName(l.pic)}` : l.words || "the popcorn you threw"}`} onClick={() => setAsking(true)}>Delete</button>}
    </li>
  );
}

const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/**
 * How the popcorn flew, minute by minute, or how much was said when nobody threw any. The list under it has all of it in words, so this is
 * only for the eye and for jumping about.
 */
function Chart({ lines, jump }: { lines: Line[]; jump: (at: number) => void }) {
  const all = moments(lines);
  const by = measure(all);
  const top = best(all, by);
  const [over, setOver] = useState<number | null>(null);
  // With only a couple there's nothing to compare.
  if (all.filter((m) => m[by]).length < 3) return null;
  const most = all[top][by];
  const peak = loudest(lines, all, by)!;
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(all.length - 1, Math.floor(((e.clientX - r.left) / r.width) * all.length)));
  };
  const m = over === null ? null : all[over];
  return (
    <div className="chart" aria-hidden="true">
      <div className="lines">
        <b>{m ? `${clockText(m.from)} to ${clockText(m.to)}` : `${by === "pieces" ? "Most popcorn" : "Most said"} at ${clockText(peak.at)}`}</b>
        <span>{by === "pieces" ? times((m ?? all[top]).pieces, "piece thrown", "pieces thrown") : times((m ?? all[top]).words, "thing said", "things said")}</span>
      </div>
      <div className="bars" onPointerMove={(e) => setOver(at(e))} onPointerDown={(e) => setOver(at(e))} onPointerLeave={() => setOver(null)} onClick={() => jump(over === null ? peak.at : all[over].from)}>
        {all.map((x, i) => <span key={x.from} className={i === over ? "over" : i === top ? "top-one" : ""}><i style={{ height: `${(x[by] / most) * 100}%` }} /></span>)}
      </div>
      <div className="bar"><span>0:00</span><span>{clockText(all.at(-1)!.to)}</span></div>
      <span>Tap a bar to go to that part.</span>
    </div>
  );
}
