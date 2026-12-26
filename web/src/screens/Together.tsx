import { useState } from "react";
import { useApp } from "../app.tsx";
import { useAwake, useLive, useNow, useOffset } from "../live.ts";
import { A } from "../route.tsx";
import { Back, Field, Name, Page, People, Sure, kindText } from "../ui.tsx";
import type { Together as Going } from "../../../shared/types.ts";
import { listText } from "../../../shared/rules.ts";
import { clockText, positionAt, readTime, homesWith, typing, waitingFor } from "../../../shared/together.ts";

/** What Now says about it. */
export function togetherText(t: Going, name: (id: string | null) => string): { head: string; text: string } {
  if (t.startsAt !== null) return { head: "You're watching together", text: "Open this to pause everyone" };
  if (t.position) return { head: t.by ? `${name(t.by)} paused at ${clockText(t.position)}` : `Starting from ${clockText(t.position)}`, text: "Open this to start again together" };
  return { head: `Start ${t.title.name} together`, text: "Everyone gets the same countdown to press play" };
}

/** Pressing play at the same time in different homes. */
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
          <p>On the day of a night, everyone can get the same countdown here and press play at the same time.</p>
          <A href="/" className="btn main">Back to Now</A>
        </main>
      </Page>
    );
  }
  return (
    <Page of={t.title}>
      <Back title="Start together" />
      <main>
        <div className="tight">
          <Name most={2.2}>{t.title.name}</Name>
          {(t.episode || kindText(t.title)) && <span className="b">{t.episode ? `Episode ${t.episode}` : kindText(t.title)}</span>}
        </div>
        {offset === null ? <p className="wait">Loading</p> : t.startsAt === null ? <Stopped key={t.episode} t={t} /> : <Started t={t} offset={offset} startsAt={t.startsAt} />}
        {!live && offset !== null && <p className="wait" role="status">Connecting. What's on this screen may be out of date.</p>}
      </main>
    </Page>
  );
}

/** Before it starts, and whenever someone has paused. */
function Stopped({ t }: { t: Going }) {
  const { s, act, busy, name } = useApp();
  useAwake(true);
  const at = clockText(t.position);
  const there = homesWith(s.people, t.ready);
  const here = homesWith(s.people, t.here);
  const waiting = waitingFor(s.people, t.out, t.ready);
  const mine = there.some((p) => p.id === s.me.id);
  const who = (id: string) => (id === s.me.id ? "you" : name(id));
  const spot = { episode: t.episode, position: t.position };
  const what = t.episode ? `episode ${t.episode}` : t.title.name;
  return (
    <>
      <div className="stack">
        {t.position > 0 && (
          <div className="tight">
            <span className="b">{t.by ? `${name(t.by)} paused at` : "Starting from"}</span>
            <span className="clock">{at}</span>
          </div>
        )}
        {!t.position && t.by && <span className="b">{name(t.by)} stopped the countdown.</span>}
        <p>{t.position ? `Go to ${at} on your TV and leave it paused.` : `Open ${what} on your TV and pause it right at the start.`} Pick up your remote, then tap I'm ready.</p>
      </div>
      <People
        mood={(p) => (there.includes(p) ? "in" : t.out.includes(p.id) ? "out" : "wait")}
        word={(p) => (there.includes(p) ? "Ready" : t.out.includes(p.id) ? "Can't" : here.includes(p) ? "Here" : "Not here yet")}
      />
      <div className="stack">
        <button className={`btn tall${mine ? "" : " main"}`} aria-pressed={mine} disabled={busy} onClick={() => void act("/together/ready", { ready: !mine, ...spot })}>
          {mine ? "You're ready" : "I'm ready"}
        </button>
        <p role="status">{mine && waiting.length ? `Waiting for ${listText(waiting.map((p) => who(p.id)))}. ` : ""}The countdown starts when everyone is ready.</p>
        {mine && (
          <button className="btn" disabled={busy} onClick={() => void act("/together/start")}>
            {waiting.length ? `Start without ${listText(waiting.map((p) => who(p.id)))}` : "Start now"}
          </button>
        )}
      </div>
      <Spot t={t} asking={t.by === s.me.id && t.position > 0} />
      {t.episode && t.episode > t.title.watched + 1 && !t.position ? (
        <button className="link" disabled={busy} onClick={() => void act("/together/episode", { episode: t.episode! - 1 })}>Go back to episode {t.episode - 1}</button>
      ) : null}
    </>
  );
}

/** Whoever paused is asked what their TV says, since they tapped a moment after. Anyone can change it. */
function Spot({ t, asking }: { t: Going; asking: boolean }) {
  const { act, busy } = useApp();
  const [open, setOpen] = useState(asking);
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  if (!open) return <button className="link" onClick={() => setOpen(true)}>{t.position ? "My TV shows a different time" : "Start partway through"}</button>;
  const save = async () => {
    const position = readTime(text);
    setWrong(position === null);
    if (position !== null && (await act("/together/time", { position }))) setOpen(false);
  };
  return (
    <form className="note stack" onSubmit={(e) => (e.preventDefault(), void save())}>
      <Field label="What does your TV say?" hint={asking ? `Everyone will go to that instead of ${clockText(t.position)}. Leave it if it's the same.` : "Everyone will go to that."}>
        {(id) => <input id={id} inputMode="numeric" autoComplete="off" placeholder="e.g. 12:41" value={text} onChange={(e) => (setText(typing(e.target.value)), setWrong(false))} />}
      </Field>
      {wrong && <span className="bad" role="alert">Type the time your TV shows, e.g. 12:41.</span>}
      <div className="row">
        <button className="btn main" disabled={busy || !text}>Use this time</button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>Leave it</button>
      </div>
    </form>
  );
}

/** The countdown, then where everyone's TV should be. */
function Started({ t, offset, startsAt }: { t: Going; offset: number; startsAt: number }) {
  const { s, act, busy } = useApp();
  const now = useNow(offset, startsAt);
  // Without notifications, seeing it here is the only way to know that someone paused.
  useAwake(!s.me.pushOn || now < startsAt);
  const left = Math.ceil((startsAt - now) / 1000);
  const next = t.episode && t.episode < (t.title.episodes ?? 999) ? t.episode + 1 : null;
  if (left > 0) {
    return (
      <>
        <div className="count">
          <span className="b">Press play on your TV at 0</span>
          <span key={left} className="clock big pop" role="timer">{left}</span>
        </div>
        <button className="btn tall" disabled={busy} onClick={() => void act("/together/pause")}>Stop the countdown</button>
      </>
    );
  }
  return (
    <>
      <div className="count">
        <span className="b" role="status">{left > -3 ? "Press play on your TV now" : "Your TV should say"}</span>
        <span className="clock" role="timer">{left > -3 ? "Play!" : clockText(positionAt(t, now))}</span>
      </div>
      <p>If yours is more than a second or two off, jump to this time.</p>
      <div className="stack">
        <button className="btn main tall" disabled={busy} onClick={() => void act("/together/pause")}>Pause everyone</button>
        <p>Pause your TV first, then tap this so the others know to.</p>
      </div>
      {s.me.pushOn ? <p>You'll get a notification if someone else pauses.</p> : (
        <div className="tight">
          <p>Keep this open to see when someone else pauses, or turn on notifications.</p>
          <A href="/settings" className="link">Open Settings</A>
        </div>
      )}
      {next && <Sure ask={`Go on to episode ${next}`} warn={`Everyone's screen moves to the start of episode ${next}. The countdown starts when everyone is ready.`} yes={`Go to episode ${next}`} no="Not yet" onYes={() => void act("/together/episode", { episode: next })} />}
    </>
  );
}
