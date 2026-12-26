import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Back, Field, Page, People, Send, Sure, title } from "../ui.tsx";
import type { Night } from "../../../shared/types.ts";
import { addDays, comingDays, dayText, listText, timeText } from "../../../shared/rules.ts";

export function Nights() {
  const { s } = useApp();
  if (!s.now && !s.night) {
    return (
      <Page>
        <Back title="Pick nights" />
        <main>
          <p>Pick something to watch or play first.</p>
          <A href={s.shelf.length ? "/vote" : "/add?to=shelf"} className="btn main">{s.shelf.length ? "Vote on what's next" : "Add an idea"}</A>
        </main>
      </Page>
    );
  }
  const set = s.night && !s.night.begun ? s.night : null;
  return (
    <Page>
      <Back title={set && !s.nights.length ? "It's set" : !s.now || s.now.watched ? "Pick the next night" : `When do we start ${s.now.name}?`} />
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
    <section className="note stack">
      <div className="tight">
        {s.nights.length > 0 && <span>Set for now</span>}
        <h2 className="big">{dayText(n.on, s.today)}</h2>
        <span>{timeText(n.at)}</span>
        <span>{what}</span>
        {n.what && <span>{n.what}</span>}
      </div>
      <A href="/" className="btn main">Back to Now</A>
      <Send text={`It's set: ${what}, ${when(n, s.today)}.`} path="/" />
      <Sure ask="Call it off" warn="Everyone gets a message that this night is off." yes="Call it off" no="Keep it" onYes={() => void act(`/nights/${n.id}/cancel`)} />
    </section>
  );
}

/** Tap every night you can make. The first one that works for all of you gets set. */
function Answer() {
  const { s, act, busy, name } = useApp();
  const done = s.answered.includes(s.me.id);
  const [yes, setYes] = useState<Record<string, boolean>>(() => Object.fromEntries(s.nights.map((n) => [n.id, n.answers[s.me.id] === true])));
  const [open, setOpen] = useState(!done);
  const waiting = s.people.filter((p) => p.joined && !s.answered.includes(p.id));
  const any = Object.values(yes).some(Boolean);
  const none = !waiting.length;
  return (
    <>
      <p role="status">
        {open ? "Tap every night you can make. The first one that works for all of you gets set." : none ? "Everyone has answered, and no night works for all of you. Suggest another one, or go with one anyway." : `You've answered. Waiting for ${listText(waiting.map((p) => name(p.id)))}.`}
      </p>
      <div>
        {s.nights.map((n) => (
          <div className="night" key={n.id}>
            <div className="split" style={{ alignItems: "center" }}>
              <div className="tight">
                <h2>{dayText(n.on, s.today)}</h2>
                <span className="g">{timeText(n.at)}</span>
              </div>
              {open && (
                <button className="btn" aria-pressed={!!yes[n.id]} onClick={() => setYes({ ...yes, [n.id]: !yes[n.id] })} aria-label={`I can make ${when(n, s.today)}`}>
                  {yes[n.id] ? "I can make it" : "Can you make it?"}
                </button>
              )}
            </div>
            <People word={(p) => (!p.joined ? "Not joined" : p.id === s.me.id && open ? (yes[n.id] ? "Can" : "Can't") : !(p.id in n.answers) ? "Not yet" : n.answers[p.id] ? "Can" : "Can't")} lit={(p) => (p.id === s.me.id && open ? !!yes[n.id] : n.answers[p.id] === true)} />
            {!open && (
              <div className="bar">
                <Sure ask="Go with this one" warn={`${when(n, s.today)} gets set, and everyone is told.`} yes="Set this night" no="Not yet" onYes={() => void act(`/nights/${n.id}/set`)} />
                <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/remove`)} aria-label={`Take off ${when(n, s.today)}`}>Take it off</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {open ? (
        <button className="btn main tall" disabled={busy} onClick={async () => (await act("/nights/answers", { answers: yes })) && setOpen(false)}>
          {any ? "Send my answers" : "None of these work for me"}
        </button>
      ) : (
        <>
          {!none && <Send text={`Which nights can you do for ${s.now!.name}?`} path="/nights" label="Remind the group chat" main />}
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>Change my answers</button>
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
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Suggest another night</button>;
  return (
    <form className="note stack" onSubmit={async (e) => (e.preventDefault(), (await act("/nights", { nights: [{ on, at }] })) && setOpen(false))}>
      <Pickers on={on} at={at} setOn={setOn} setAt={setAt} />
      <button className="btn main" disabled={busy}>Suggest it</button>
    </form>
  );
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
  const picked = [...days, ...(later && !days.includes(later) ? [later] : [])].sort();
  const send = (agreed: boolean) => void act("/nights", { nights: picked.map((on) => ({ on, at })), agreed });
  return (
    <form className="stack" style={{ gap: "1.25rem" }} onSubmit={(e) => (e.preventDefault(), send(false))}>
      {s.night && !s.night.begun && <h2 className="big">Suggest another night</h2>}
      <p>Tap every night you can make, and everyone else gets asked about those. If you've already agreed on one, tap just that one.</p>
      <div className="days" role="group" aria-label="Nights you can make">
        {comingDays(s.today, 1).filter((on) => on !== s.night?.on).map((on) => (
          <button key={on} type="button" className="btn" aria-pressed={days.includes(on)} onClick={() => setDays(days.includes(on) ? days.filter((d) => d !== on) : [...days, on])}>
            {dayText(on, s.today)}
          </button>
        ))}
      </div>
      <Field label="A later night" optional>{(id) => <input id={id} type="date" value={later} min={s.today} max={addDays(s.today, 180)} onChange={(e) => setLater(e.target.value)} />}</Field>
      <Field label="Time">{(id) => <input id={id} type="time" value={at} onChange={(e) => setAt(e.target.value)} required />}</Field>
      <div className="stack">
        <button className="btn main tall" disabled={busy || !picked.length}>{picked.length ? "Ask everyone" : "Tap a night first"}</button>
        {picked.length === 1 && <button type="button" className="btn" disabled={busy} onClick={() => send(true)}>We've agreed: set {dayText(picked[0], s.today)}</button>}
      </div>
    </form>
  );
}
