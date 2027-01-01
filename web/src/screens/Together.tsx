import { type ReactNode, useState } from "react";
import { useApp } from "../app.tsx";
import { useCountBuzz } from "../buzz.ts";
import { RollCredits, creditsPath } from "../credits.tsx";
import { OpenDemo } from "../demo.tsx";
import { Guests } from "../guests.tsx";
import { useAwake, useLive, useNow, useOffset } from "../live.ts";
import { A, DEMO, go } from "../route.tsx";
import { JustHappened } from "../kinds.tsx";
import { ADS, Count, Guess, Playing, Say, TimeForm, afterPath, talkPath, thing, useSealTyped } from "../saying.tsx";
import { HOW, Stage } from "../stage.tsx";
import { type Talk, useTalk } from "../talk.ts";
import { ICONS, Back, Name, Page, Sure, kindText, title } from "../ui.tsx";
import { askPath, canAsk, questionPath } from "../asking.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import type { Together as Going } from "../../../shared/types.ts";
import { listText } from "../../../shared/rules.ts";
import { apartText } from "../../../shared/talk.ts";
import { clockText, positionAt, homesWith, waitingFor } from "../../../shared/together.ts";
import { TalkWait } from "../waiting.tsx";

/** What Now says about it. */
export function togetherText(t: Going, name: (id: string | null) => string): { head: string; text: string } {
  if (t.startsAt !== null) return { head: "You're watching together", text: "Open this to pause everyone" };
  if (t.position) return { head: t.by ? `${name(t.by)} paused at ${clockText(t.position)}` : `Starting from ${clockText(t.position)}`, text: "Open this to start again together" };
  return { head: `Start ${t.title.name} together`, text: t.ownCountdown ? "Count down together and press play" : "Everyone gets the same countdown to press play" };
}

/** Pressing play at the same time in different homes, and talking while it's on. */
export function Together() {
  const { s } = useApp();
  const live = useLive();
  const offset = useOffset();
  const t = s.together;
  if (!t) {
    return (
      <Page>
        <Back title="Nothing to start right now" />
        <main>
          <p>{s.group.ownCountdown ? "On the day you watch something together, everyone gets ready here, counts down and presses play." : "On the day you watch something together, everyone gets the same countdown here and presses play at the same time."}</p>
          <A href="/" className="btn main">{s.visit ? "See the details" : "Back to Now"}</A>
          {!DEMO && !s.visit && <OpenDemo label="Try with pretend people" />}
        </main>
      </Page>
    );
  }
  return <Tonight key={`${t.title.id}:${t.episode}`} t={t} offset={offset} live={live} />;
}

function Tonight({ t, offset, live }: { t: Going; offset: number | null; live: boolean }) {
  const kept = useTalk(t.title.id, t.episode);
  const talk = kept === "gone" ? null : kept;
  if (offset === null || !talk) return <TalkWait id={t.title.id} episode={t.episode} back="/" />;
  // Somebody who's still watching can pause after this home is through with it, and there's nothing here for them to press play on.
  const over = talk.done && (t.position > 0 || t.startsAt !== null);
  if (over) return <Plain t={t} live={live}><Finished t={t} /></Plain>;
  return t.startsAt === null ? <Plain t={t} live={live}><Stopped t={t} talk={talk} /></Plain> : <Started t={t} talk={talk} offset={offset} startsAt={t.startsAt} live={live} />;
}
/** Everything but the screen while it's on, which has a layout of its own. */
const Plain = ({ t, live, children }: { t: Going; live: boolean; children: ReactNode }) => (
  <Page of={t.title}>
    <Back title="Start together" />
    <main>
      <div className="tight">
        <Name most={2.2}>{t.title.name}</Name>
        {(t.episode || kindText(t.title)) && <span className="b">{t.episode ? `Episode ${t.episode}` : kindText(t.title)}</span>}
      </div>
      {children}
      {!live && <p className="wait unheard" role="status">Can't connect. What's on this screen may be out of date.</p>}
    </main>
  </Page>
);

/** Everyone's screen goes to the next episode, which anyone can do. */
function Onward({ t }: { t: Going }) {
  const { s, act } = useApp();
  const next = t.episode && t.episode < (t.title.episodes ?? 999) ? t.episode + 1 : null;
  if (!next || s.visit) return null;
  return <Sure ask={`Go on to episode ${next}`} warn={`Everyone's screen moves to the start of episode ${next}. ${t.ownCountdown ? "Count down when everyone is ready." : "The countdown starts when everyone is ready."}`} yes={`Go to episode ${next}`} no={`Stay on episode ${t.episode}`} onYes={() => void act("/together/episode", { episode: next })} />;
}

/** Once this home is through with it, whatever the others are doing. */
const Finished = ({ t }: { t: Going }) => (
  <>
    <p>You've finished this one.</p>
    <A href={afterPath(t.title, t.episode)} className="btn main">Talk about {thing(t.title, t.episode)}</A>
    <A href={creditsPath(t.title, t.episode)} className="btn">Roll credits</A>
    <A href={talkPath(t.title, t.episode)} className="btn">What everyone said</A>
    <Onward t={t} />
  </>
);

/** Before it starts, and whenever someone has paused. */
function Stopped({ t, talk }: { t: Going; talk: Talk }) {
  const { s, act, busy, name, crowd } = useApp();
  useAwake(true);
  const at = clockText(t.position);
  const there = homesWith(crowd, t.ready);
  const here = homesWith(crowd, t.here);
  const waiting = waitingFor(crowd, t.out, t.ready);
  const mine = there.some((p) => p.id === s.me.id);
  const cant = t.out.includes(s.me.id) && !mine;
  const who = (id: string) => (id === s.me.id ? "you" : name(id));
  const spot = { episode: t.episode, position: t.position };
  const what = thing(t.title, t.episode);
  // Partway through, a home that hasn't said it's there yet hasn't heard what's been said so far, so it can't answer.
  const joins = !talk.done && !cant && (!t.position || !!talk.place);
  const last = t.episode && !t.position ? s.talked.find((x) => x.title === t.title.id && x.episode === t.episode! - 1) : undefined;
  return (
    <>
      {/* The others have gone on, and ads may have this home a few minutes from the end of the one before. */}
      {last && !last.done && !cant && <Prompt href={`${talkPath(t.title, last.episode)}?back=/together`} left={<Mark d={ICONS.talk} />} head={`Still watching episode ${last.episode}?`} text="Go back to what everyone says during it" />}
      <div className="stack">
        {t.position > 0 && (
          <div className="tight">
            <span className="b">{t.by ? `${name(t.by)} paused at` : "Starting from"}</span>
            <span className="clock">{at}</span>
          </div>
        )}
        {!t.position && t.by && <span className="b">{name(t.by)} {t.ownCountdown ? "paused at the start." : "stopped the countdown."}</span>}
        {cant && <p>You can't make it today. When you watch {what} later, what everyone said will be here. If you can after all, tap I'm ready.</p>}
        <p>{t.position ? `Go to ${at} on your TV and leave it paused.` : `Open ${what} on your TV and pause it right at the start.`} Pick up your remote, then tap I'm ready.</p>
      </div>
      <Stage
        talk={talk}
        at={talk.place?.position ?? 0}
        mood={(p) => (there.includes(p) ? "in" : t.out.includes(p.id) ? "out" : "wait")}
        word={(p) => (there.includes(p) ? "Ready" : t.out.includes(p.id) ? "Can't" : here.includes(p) ? "Here" : "Not here")}
        // Once it has started, what's thrown belongs to a minute of it, as what's said does.
        throws={!joins ? undefined : t.position ? "talk" : "room"}
      >
        {joins && <p className="hush">{HOW}</p>}
      </Stage>
      {joins && <Say talk={talk} />}
      <div className="stack">
        <button className={`btn tall${mine ? "" : " main"}`} aria-pressed={mine} disabled={busy} onClick={() => void act("/together/ready", { ready: !mine, ...spot })}>
          {mine ? "You're ready" : "I'm ready"}
        </button>
        <p role="status">
          {mine && waiting.length ? `Waiting for ${listText(waiting.map((p) => who(p.id)))}. ` : ""}
          {!t.ownCountdown ? "The countdown starts when everyone is ready." : waiting.length ? "Count down when everyone is ready." : "Everyone is ready. Count down out loud, and one of you taps We pressed play."}
        </p>
        {mine && (
          <button className={`btn${t.ownCountdown && !waiting.length ? " tall main" : ""}`} disabled={busy} onClick={() => void act("/together/start")}>
            {t.ownCountdown
              ? `We pressed play${waiting.length ? ` without ${listText(waiting.map((p) => who(p.id)))}` : ""}`
              : waiting.length ? `Start without ${listText(waiting.map((p) => who(p.id)))}` : "Start now"}
          </button>
        )}
      </div>
      {!t.position && !talk.done && !cant && <Guess t={t.title} episode={t.episode} talk={talk} />}
      {!t.position && !s.visit && <BeforeIt t={t} />}
      <div className="lines">
        {last?.done && <A href={afterPath(t.title, last.episode)} className="link">Talk about episode {last.episode}</A>}
        <Spot t={t} asking={t.by === s.me.id && t.position > 0} />
        {/* Which episode it is is up to the group. */}
        {t.episode && t.episode > t.title.watched + 1 && !t.position && !s.visit ? (
          <button className="link" disabled={busy} onClick={() => void act("/together/episode", { episode: t.episode! - 1 })}>Go back to episode {t.episode - 1}</button>
        ) : null}
        <Over t={t} talk={talk} />
      </div>
      <Tonights t={t} />
    </>
  );
}

/** What there is to guess on before this one starts, which is when it locks. For the group only. */
function BeforeIt({ t }: { t: Going }) {
  const { s } = useApp();
  const n = t.title.kind === "show" ? (t.episode ?? 1) : t.title.watched + 1;
  const open = s.questions.filter((q) => q.title === t.title.id && !q.locked && q.locks <= n);
  return (
    <section className="prompts">
      {open.map((q) => <Prompt key={q.id} href={questionPath(q, "/together")} left={<Mark d={q.prize ? ICONS.star : ICONS.ask} />} head={q.words} text={q.mine ? "You've guessed. You can still change it." : ["You haven't guessed", ...(q.prize ? ["The closest guess wins a prize"] : [])]} />)}
      {canAsk(s, t.title) && <A href={askPath(t.title, { back: "/together" })} className="link">Ask everyone a question</A>}
    </section>
  );
}

/** Who else is here for the night. For the group only. */
function Tonights({ t }: { t: Going }) {
  const { s } = useApp();
  const n = s.coming.find((x) => x.id === t.night);
  if (s.visit) return null;
  return <Guests night={t.night} on={n?.on ?? s.today} at={n?.at ?? s.nightTime} guests={t.guests} url={n?.guestUrl ?? null} what={title(t.title)} begun />;
}

/** Whoever paused is asked what their TV says, since they tapped a moment after. Anyone can change it. */
function Spot({ t, asking }: { t: Going; asking: boolean }) {
  const { act, busy } = useApp();
  const [open, setOpen] = useState(asking);
  if (!open) return <button className="link" onClick={() => setOpen(true)}>{t.position ? "My TV shows a different time" : "Start partway through"}</button>;
  return (
    <div className="note">
      <TimeForm
        label="What does your TV say?"
        hint={asking ? `Everyone will go to that instead of ${clockText(t.position)}. Tap No change if yours says the same.` : "Everyone will go to that."}
        button="Use this time"
        disabled={busy}
        onTime={async (position) => (await act("/together/time", { position })) && setOpen(false)}
      >
        <button type="button" className="btn" onClick={() => setOpen(false)}>No change</button>
      </TimeForm>
    </div>
  );
}

/** For ending it, without waiting for somebody to say how far the group got. */
function Over({ t, talk }: { t: Going; talk: Talk }) {
  if (talk.done) return <A href={afterPath(t.title, t.episode)} className="link">Talk about {thing(t.title, t.episode)}</A>;
  if (!talk.place || (!talk.place.position && talk.place.startsAt === null)) return null;
  return <RollCredits t={t.title} episode={t.episode} />;
}

/** The countdown, when the app does it, then everyone talking while it's on. */
function Started({ t, talk, offset, startsAt, live }: { t: Going; talk: Talk; offset: number; startsAt: number; live: boolean }) {
  const { s, act, busy } = useApp();
  const now = useNow(offset, startsAt);
  useAwake(true);
  const left = Math.ceil((startsAt - now) / 1000);
  useCountBuzz(t.ownCountdown ? null : left);
  const what = thing(t.title, t.episode);
  useSealTyped(t.title, t.episode, talk, t.position === 0);
  if (left > 0 && !t.ownCountdown) {
    return (
      <Plain t={t} live={live}>
        <Count left={left} />
        <button className="btn tall" disabled={busy} onClick={() => void act("/together/pause")}>Stop the countdown</button>
      </Plain>
    );
  }
  if (!talk.place) {
    return (
      <Plain t={t} live={live}>
        {t.out.includes(s.me.id) ? <Cant what={what} /> : <Late t={t} talk={talk} at={positionAt(t, now)} />}
        <Onward t={t} />
      </Plain>
    );
  }
  const held = talk.place.startsAt === null;
  return (
    <Playing
      t={t.title}
      episode={t.episode}
      talk={talk}
      offset={offset}
      back="/"
      cue={!t.ownCountdown}
      {...ADS}
      mood={(p) => (p.id === s.me.id || p.id in talk.tvs ? "in" : t.out.includes(p.id) ? "out" : "wait")}
      word={(p, at, now) => {
        if (p.id === s.me.id) return held ? "Ad break" : "";
        const tv = talk.tvs[p.id];
        return !tv ? (t.out.includes(p.id) ? "Can't" : "Not started") : tv.startsAt === null ? "Ad break" : held ? "" : apartText(positionAt(tv, now) - at);
      }}
      more={
        <>
          <Onward t={t} />
          <Tonights t={t} />
          {(s.pushKey || s.pushApp) && !s.me.pushOn && <p>Keep this open to see when someone pauses, or <A href="/settings/notifications">turn on notifications</A>.</p>}
        </>
      }
    >
      <button className="btn" disabled={busy} aria-label="Pause everyone. Pause your TV first, then tap this so the others know to." onClick={() => void act("/together/pause")}>Pause everyone</button>
      <Over t={t} talk={talk} />
      <JustHappened t={t.title} episode={t.episode} />
    </Playing>
  );
}

/** A home that wasn't ready when the others started. Its TV could be anywhere, so it's asked before it hears anything. */
function Late({ t, talk, at }: { t: Going; talk: Talk; at: number }) {
  return (
    <div className="stack">
      <h3>Everyone started without you</h3>
      <p>Say where your TV is. What the others say will show up when yours gets to the same minute.</p>
      <p>Everyone else is at <b>{clockText(at)}</b>.</p>
      <button className="btn main tall" onClick={() => void talk.send("place", { same: true })}>Mine says that too</button>
      <div className="note"><TimeForm label="Mine says something else" button="Use this time" onTime={(position) => void talk.send("place", { position })} /></div>
      {t.position === 0 && <p>If you're about to start, type 0:00 as you press play.</p>}
    </div>
  );
}
function Cant({ what }: { what: string }) {
  const { s, act, busy } = useApp();
  const night = s.coming.find((n) => n.id === s.together?.night);
  return (
    <div className="stack">
      <h3>You can't make it today</h3>
      <p>When you watch {what} later, what everyone said will be here, at the minute they said it.</p>
      {night?.answers[s.me.id] === false && <button className="btn" disabled={busy} onClick={() => void act(`/nights/${night.id}/rsvp`, { can: true })}>I can make it after all</button>}
    </div>
  );
}
