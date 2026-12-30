import { useComings } from "../comings.ts";
import { useState } from "react";
import { useApp } from "../app.tsx";
import { BusyOthers, Clashes, ConnectCalendar } from "../conflicts.tsx";
import { Guests, untold } from "../guests.tsx";
import { A } from "../route.tsx";
import { Back, Field, Page, People, Send, Stepper, Sure, Thumb, Ticket, title } from "../ui.tsx";
import { moodFor } from "./Now.tsx";
import type { Night, Title } from "../../../shared/types.ts";
import { addDays, comingDays, dayText, listText, onList, timeText } from "../../../shared/rules.ts";
import { instantOf } from "../../../shared/time.ts";

export function Nights() {
  const { s } = useApp();
  const [more, setMore] = useState(false);
  const on = onList(s);
  /** The one they came here for, from its page. */
  const asked = new URLSearchParams(location.search).get("for");
  const named = [...on, ...s.aside].find((t) => t.id === asked);
  const targets = named && !on.includes(named) ? [...on, named] : on;
  const sets = s.coming.filter((n) => !n.begun);
  if (!targets.length && !s.coming.length) {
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
  /** What has no night yet, or has one that somebody can't make. */
  const free = targets.filter((t) => !s.nights.some((n) => n.of.id === t.id) && !sets.some((n) => n.of.id === t.id && !n.instead && !Object.values(n.answers).includes(false)));
  const start = named ?? free[0] ?? targets[0];
  const main = useComings();
  const suggesting = !!start && !!(named || free.length || more);
  const only = targets.length === 1 ? targets[0] : null;
  const heading = sets.length && !s.nights.length && !free.length ? "You're all set" : !only ? "Pick nights" : only.watched ? "Pick the next night" : `When do we start ${only.name}?`;
  return (
    <Page lay={s.nights.length ? "cards" : "side"}>
      <Back title={heading} />
      <main ref={main}>
        {sets.map((n) => <Set key={n.id} n={n} />)}
        {s.nights.length > 0 && <Answer />}
        {start && (suggesting ? <Suggest key={start.id} targets={targets} first={start.id} /> : !s.nights.length && <button className="btn" onClick={() => setMore(true)}>Pick other nights</button>)}
        {sets.length > 0 && <A href="/" className={`btn${s.nights.length || suggesting ? "" : " main"}`}>Back to Now</A>}
      </main>
    </Page>
  );
}

const when = (n: { on: string; at: string }, today: string) => `${dayText(n.on, today)} at ${timeText(n.at)}`;

function Set({ n }: { n: Night }) {
  const { s, act } = useApp();
  const what = title(n.instead ?? n.of);
  return (
    <Ticket
      stub={
        <div className="tight">
          {s.nights.some((x) => x.of.id === n.of.id) && <span className="b">Currently set</span>}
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
      {!n.instead && <Episodes t={n.of} value={n.perNight} onChange={(episodes) => void act(`/nights/${n.id}/episodes`, { episodes })} />}
      <Send text={`It's set: ${what}, ${when(n, s.today)}.`} path="/" />
      <Guests night={n.id} on={n.on} at={n.at} guests={n.guests} url={n.guestUrl} what={what} begun={false} />
      <Sure ask="Call off this night" warn={`Everyone gets a message that this night is off.${untold([n], s.today)}`} yes="Call off" no="Keep" onYes={() => void act(`/nights/${n.id}/cancel`)} />
    </Ticket>
  );
}

/** Whether you can make each night that's being asked about, one tap each. The first night of each thing that works for all of you gets set. */
function Answer() {
  const { s, act, busy, name } = useApp();
  const waiting = s.people.filter((p) => !s.answered.includes(p.id));
  const comings = useComings();
  const unsaid = s.nights.some((n) => n.answers[s.me.id] === undefined);
  const of = [...new Map(s.nights.map((n) => [n.of.id, n.of])).values()];
  return (
    <>
      <p role="status">
        {unsaid ? "Say whether you can make each night. The first one that works for all of you gets set." : !waiting.length ? "Everyone has answered, and no night works for all of you. Suggest another one, or go with one anyway." : `You've answered. Waiting for ${listText(waiting.map((p) => name(p.id)))}.`}
      </p>
      {of.map((t) => (
        <section key={t.id} className="stack">
          <h2>{title(t)}</h2>
          <div ref={comings} className="nights">{s.nights.filter((n) => n.of.id === t.id).map((n) => {
            const mine = n.answers[s.me.id];
            const say = (can: boolean) => () => void act(`/nights/${n.id}/answer`, { can });
            const goes = s.coming.filter((x) => (x.of.id === t.id && !x.instead) || (x.on === n.on && (x.instead || x.at === n.at)));
            return (
              <Ticket
                key={n.id}
                stub={
                  <div className="tight" style={{ gap: 0 }}>
                    <h2>{dayText(n.on, s.today)}</h2>
                    <span>{timeText(n.at)}</span>
                    {n.what && <span>{n.what}</span>}
                    <Clashes on={n.on} at={n.at} />
                    <BusyOthers ids={n.busy} />
                  </div>
                }
              >
                <div className="row">
                  <button className="btn" aria-pressed={mine === true} disabled={busy} onClick={say(true)} aria-label={`I can make ${when(n, s.today)}`}>I can make it</button>
                  <button className="btn" aria-pressed={mine === false} disabled={busy} onClick={say(false)} aria-label={`I can't make ${when(n, s.today)}`}>I can't</button>
                </div>
                <People mood={(p) => moodFor(n.answers[p.id])} said={(p) => (n.answers[p.id] === undefined ? "No answer:" : n.answers[p.id] ? "Can make it:" : "Can't make it:")} />
                {mine !== undefined && <Episodes t={t} value={n.perNight} onChange={(episodes) => void act(`/nights/${n.id}/episodes`, { episodes })} />}
                <div className="bar">
                  <Sure ask="Go with this one" warn={`${when(n, s.today)} gets set, and everyone is told.${untold(goes, s.today)}`} yes="Set this night" no="Not yet" onYes={() => void act(`/nights/${n.id}/set`)} />
                  <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/remove`)} aria-label={`Remove ${when(n, s.today)}`}>Remove</button>
                </div>
              </Ticket>
            );
          })}</div>
          {!unsaid && waiting.length > 0 && <Send text={`Which nights can you do for ${t.name}?`} path="/nights" label="Remind the group chat" main />}
          <Another t={t} />
        </section>
      ))}
    </>
  );
}

function Another({ t }: { t: Title }) {
  const { s, act, busy } = useApp();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(addDays(s.today, 7));
  const [at, setAt] = useState(s.nightTime);
  const [episodes, setEpisodes] = useState(t.perNight);
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Suggest another night</button>;
  return (
    <form className="note stack" onSubmit={async (e) => (e.preventDefault(), (await act("/nights", { nights: [{ on, at, episodes }], title: t.id })) && setOpen(false))}>
      <Pickers on={on} at={at} setOn={setOn} setAt={setAt} />
      <Clashes on={on} at={at} />
      <Episodes t={t} value={episodes} onChange={setEpisodes} />
      <button className="btn main" disabled={busy}>Suggest</button>
    </form>
  );
}

/** How many episodes a night is for. Only a show has them. */
function Episodes({ t, value, onChange }: { t: Title; value: number; onChange: (n: number) => void }) {
  if (t.kind !== "show") return null;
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

/** Say what the nights are for, then tap the ones you can make and ask everyone, or set the one you've already agreed on. */
function Suggest({ targets, first }: { targets: Title[]; first: string }) {
  const { s, act, busy } = useApp();
  const [picking, setPicking] = useState(first);
  const t = targets.find((x) => x.id === picking) ?? targets[0];
  const set = s.coming.find((n) => n.of.id === t.id && !n.instead && !n.begun);
  const [days, setDays] = useState<string[]>([]);
  const [later, setLater] = useState("");
  const [at, setAt] = useState(s.nightTime);
  const [chosen, setEpisodes] = useState<number | null>(null);
  const episodes = chosen ?? t.perNight;
  // A day whose time has passed isn't offered, and stops counting if the time is changed after it's tapped.
  const offered = comingDays(s.today, 0).filter((on) => on !== set?.on && (!at || instantOf(on, at, s.group.tz) > new Date()));
  const tapped = days.filter((d) => offered.includes(d));
  const picked = [...tapped, ...(later && !tapped.includes(later) ? [later] : [])].sort();
  const send = (agreed: boolean) => void act("/nights", { nights: picked.map((on) => ({ on, at, episodes })), agreed, title: t.id });
  return (
    <form className="stack" style={{ gap: "1.5rem" }} onSubmit={(e) => (e.preventDefault(), send(false))}>
      {set && <h2 className="big">Suggest another night</h2>}
      {targets.length > 1 && (
        <fieldset className="stack choices">
          <legend className="h">What are these nights for?</legend>
          {targets.map((x) => (
            <button key={x.id} type="button" className="choice" aria-pressed={x.id === t.id} onClick={() => (setPicking(x.id), setEpisodes(null))}>
              <Thumb t={x} size="s" />
              <span className="b">{title(x)}</span>
            </button>
          ))}
        </fieldset>
      )}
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
      <Episodes t={t} value={episodes} onChange={setEpisodes} />
      <div className="stack">
        <button className="btn main tall" disabled={busy || !picked.length}>{picked.length ? "Ask everyone" : "Tap a night first"}</button>
        {picked.length === 1 && <button type="button" className="btn" disabled={busy} onClick={() => send(true)}>We've agreed: set {dayText(picked[0], s.today)}</button>}
      </div>
    </form>
  );
}
