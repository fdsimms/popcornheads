import { useState } from "react";
import { useApp } from "../app.tsx";
import { BusyOthers, Clashes, ConnectCalendar } from "../conflicts.tsx";
import { Guests, untold } from "../guests.tsx";
import { A } from "../route.tsx";
import { Back, Field, Page, People, Send, Stepper, Sure, Ticket, title } from "../ui.tsx";
import { moodFor } from "./Now.tsx";
import type { Night } from "../../../shared/types.ts";
import { addDays, comingDays, dayText, listText, timeText } from "../../../shared/rules.ts";
import { instantOf } from "../../../shared/time.ts";

export function Nights() {
  const { s } = useApp();
  if (!s.now && !s.night) {
    return (
      <Page>
        <Back title="Pick nights" />
        <main>
          <p>Pick something to watch or play first.</p>
          <A href={s.shelf.some((t) => !t.notOut) ? "/vote" : "/add?to=shelf"} className="btn main">{s.shelf.some((t) => !t.notOut) ? "Vote on what's next" : "Add an idea"}</A>
        </main>
      </Page>
    );
  }
  const set = s.night && !s.night.begun ? s.night : null;
  return (
    <Page lay={s.nights.length ? "cards" : "side"}>
      <Back title={set && !s.nights.length ? "You're all set" : !s.now || s.now.watched ? "Pick the next night" : `When do we start ${s.now.name}?`} />
      <main>
        {set && <Set n={set} />}
        {s.nights.length ? <Answer key={s.nights.map((n) => n.id).join()} /> : s.now && (!set || set.instead || Object.values(set.answers).includes(false)) && <Suggest key="first" />}
      </main>
    </Page>
  );
}

const when = (n: { on: string; at: string }, today: string) => `${dayText(n.on, today)} at ${timeText(n.at)}`;

function Set({ n }: { n: Night }) {
  const { s, act } = useApp();
  const what = title(n.instead ?? s.now!);
  return (
    <Ticket
      stub={
        <div className="tight">
          {s.nights.length > 0 && <span className="b">Currently set</span>}
          <h2 className="huge">{dayText(n.on, s.today)}</h2>
          <span className="h" style={{ fontSize: "1.45rem" }}>{timeText(n.at)}</span>
          <span className="b">{what}</span>
          {n.what && <span>{n.what}</span>}
          <Clashes on={n.on} at={n.at} />
          <BusyOthers ids={n.busy} />
        </div>
      }
    >
      <People mood={(p) => moodFor(n.answers[p.id])} word={(p) => (n.answers[p.id] === undefined ? "No answer" : n.answers[p.id] ? "In" : "Can't")} />
      {!n.instead && <Episodes value={n.perNight} onChange={(episodes) => void act(`/nights/${n.id}/episodes`, { episodes })} />}
      <A href="/" className="btn main">Back to Now</A>
      <Send text={`It's set: ${what}, ${when(n, s.today)}.`} path="/" />
      <Guests night={n.id} on={n.on} at={n.at} guests={n.guests} url={n.guestUrl} what={what} begun={false} />
      <Sure ask="Call off this night" warn={`Everyone gets a message that this night is off.${untold([n], s.today)}`} yes="Call off" no="Keep" onYes={() => void act(`/nights/${n.id}/cancel`)} />
    </Ticket>
  );
}

/** Tap every night you can make. The first one that works for all of you gets set. */
function Answer() {
  const { s, act, busy, name } = useApp();
  const done = s.answered.includes(s.me.id);
  const [yes, setYes] = useState<Record<string, boolean>>(() => Object.fromEntries(s.nights.map((n) => [n.id, n.answers[s.me.id] === true])));
  const [open, setOpen] = useState(!done);
  const waiting = s.people.filter((p) => !s.answered.includes(p.id));
  const any = Object.values(yes).some(Boolean);
  const none = !waiting.length;
  return (
    <>
      <p role="status">
        {open ? "Tap every night you can make. The first one that works for all of you gets set." : none ? "Everyone has answered, and no night works for all of you. Suggest another one, or go with one anyway." : `You've answered. Waiting for ${listText(waiting.map((p) => name(p.id)))}.`}
      </p>
      <div className="nights">{s.nights.map((n) => {
        const can = (p: { id: string }) => (p.id === s.me.id && open ? !!yes[n.id] : n.answers[p.id]);
        return (
          <Ticket
            key={n.id}
            stub={
              <div className="split" style={{ alignItems: "center" }}>
                <div className="tight" style={{ gap: 0 }}>
                  <h2>{dayText(n.on, s.today)}</h2>
                  <span>{timeText(n.at)}</span>
                  {n.what && <span>{n.what}</span>}
                  <Clashes on={n.on} at={n.at} />
                  <BusyOthers ids={n.busy} />
                </div>
                {open && (
                  <button className="btn can" aria-pressed={!!yes[n.id]} onClick={() => setYes({ ...yes, [n.id]: !yes[n.id] })} aria-label={`I can make ${when(n, s.today)}`}>
                    {yes[n.id] ? "I can make it" : "Can you make it?"}
                  </button>
                )}
              </div>
            }
          >
            {!open && <Episodes value={n.perNight} onChange={(episodes) => void act(`/nights/${n.id}/episodes`, { episodes })} />}
            <People mood={(p) => moodFor(can(p))} said={(p) => (can(p) === undefined ? "No answer:" : can(p) ? "Can make it:" : "Can't make it:")} />
            {!open && (
              <div className="bar">
                <Sure ask="Go with this one" warn={`${when(n, s.today)} gets set, and everyone is told.${untold([s.night, s.after].filter((x) => !!x && (!x.instead || x.on === n.on)) as Night[], s.today)}`} yes="Set this night" no="Not yet" onYes={() => void act(`/nights/${n.id}/set`)} />
                <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/remove`)} aria-label={`Remove ${when(n, s.today)}`}>Remove</button>
              </div>
            )}
          </Ticket>
        );
      })}</div>
      {open ? (
        <button className="btn main tall" disabled={busy} onClick={async () => (await act("/nights/answers", { answers: yes })) && setOpen(false)}>
          {any ? "Send my answers" : "None of these work for me"}
        </button>
      ) : (
        <>
          {!none && <Send text={`Which nights can you do for ${s.now!.name}?`} path="/nights" label="Remind the group chat" main />}
          <button className="link" onClick={() => setOpen(true)}>Change my answers</button>
        </>
      )}
      <Another />
    </>
  );
}

function Another() {
  const { s, act, busy } = useApp();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(addDays(s.today, 7));
  const [at, setAt] = useState(s.nightTime);
  const [episodes, setEpisodes] = useState(s.now?.perNight ?? 1);
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Suggest another night</button>;
  return (
    <form className="note stack" onSubmit={async (e) => (e.preventDefault(), (await act("/nights", { nights: [{ on, at, episodes }] })) && setOpen(false))}>
      <Pickers on={on} at={at} setOn={setOn} setAt={setAt} />
      <Clashes on={on} at={at} />
      <Episodes value={episodes} onChange={setEpisodes} />
      <button className="btn main" disabled={busy}>Suggest</button>
    </form>
  );
}

/** How many episodes a night is for. Only a show has them. */
function Episodes({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { s } = useApp();
  if (s.now?.kind !== "show") return null;
  return <Stepper label="Episodes that night" value={value} min={1} max={10} onChange={onChange} />;
}

function Pickers({ on, at, setOn, setAt }: { on: string; at: string; setOn: (v: string) => void; setAt: (v: string) => void }) {
  const { s } = useApp();
  return (
    <div className="row">
      <label className="field" style={{ flex: "1 1 9rem" }}>
        <span className="b">Another night</span>
        <input type="date" value={on} min={s.today} max={addDays(s.today, 180)} onChange={(e) => setOn(e.target.value)} required />
      </label>
      <label className="field" style={{ flex: "1 1 7rem" }}>
        <span className="b">Time</span>
        <input type="time" value={at} onChange={(e) => setAt(e.target.value)} required />
      </label>
    </div>
  );
}

/** Nothing asked yet. Tap the nights you can make and ask everyone, or set the one you've already agreed on. */
function Suggest() {
  const { s, act, busy } = useApp();
  const [days, setDays] = useState<string[]>([]);
  const [later, setLater] = useState("");
  const [at, setAt] = useState(s.nightTime);
  const [episodes, setEpisodes] = useState(s.now?.perNight ?? 1);
  // A day whose time has passed isn't offered, and stops counting if the time is changed after it's tapped.
  const offered = comingDays(s.today, 0).filter((on) => on !== s.night?.on && (!at || instantOf(on, at, s.group.tz) > new Date()));
  const tapped = days.filter((d) => offered.includes(d));
  const picked = [...tapped, ...(later && !tapped.includes(later) ? [later] : [])].sort();
  const send = (agreed: boolean) => void act("/nights", { nights: picked.map((on) => ({ on, at, episodes })), agreed });
  return (
    <form className="stack" style={{ gap: "1.5rem" }} onSubmit={(e) => (e.preventDefault(), send(false))}>
      {s.night && !s.night.begun && <h2 className="big">Suggest another night</h2>}
      <p>Tap every night you can make, and everyone else gets asked about those. If you've already agreed on one, tap just that one.</p>
      <div className="days" role="group" aria-label="Nights you can make">
        {offered.map((on) => (
          <button key={on} type="button" className="btn" aria-pressed={days.includes(on)} onClick={() => setDays(days.includes(on) ? days.filter((d) => d !== on) : [...days, on])}>
            {dayText(on, s.today)}
            <Clashes on={on} at={at} />
          </button>
        ))}
      </div>
      <ConnectCalendar />
      <Field label="A later night" optional>{(id) => <input id={id} type="date" value={later} min={s.today} max={addDays(s.today, 180)} onChange={(e) => setLater(e.target.value)} />}</Field>
      {later && <Clashes on={later} at={at} />}
      <Field label="Time">{(id) => <input id={id} type="time" value={at} onChange={(e) => setAt(e.target.value)} required />}</Field>
      <Episodes value={episodes} onChange={setEpisodes} />
      <div className="stack">
        <button className="btn main tall" disabled={busy || !picked.length}>{picked.length ? "Ask everyone" : "Tap a night first"}</button>
        {picked.length === 1 && <button type="button" className="btn" disabled={busy} onClick={() => send(true)}>We've agreed: set {dayText(picked[0], s.today)}</button>}
      </div>
    </form>
  );
}
