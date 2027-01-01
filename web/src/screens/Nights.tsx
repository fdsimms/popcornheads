import { useComings } from "../comings.ts";
import { useState } from "react";
import { Answering } from "../answer.tsx";
import { useApp } from "../app.tsx";
import { BusyOthers, Clashes, ConnectCalendar } from "../conflicts.tsx";
import { Guests, untold } from "../guests.tsx";
import { A } from "../route.tsx";
import { Back, Field, Page, People, Send, Stepper, Sure, Thumb, Ticket, title } from "../ui.tsx";
import { moodFor } from "./Now.tsx";
import type { Night, Title } from "../../../shared/types.ts";
import { addDays, comingDays, dayText, listText, onList, takesAway, timeText } from "../../../shared/rules.ts";
import { instantOf } from "../../../shared/time.ts";

export function Nights() {
  const { s } = useApp();
  const [more, setMore] = useState(false);
  /** What the dates being picked are for, once one has been tapped. Somebody else can set a date meanwhile, and that would take the page away or start it over. */
  const [kept, setKept] = useState<string | null>(null);
  const on = onList(s);
  /** The one they came here for, from its page. */
  const asked = new URLSearchParams(location.search).get("for");
  const named = [...on, ...s.aside].find((t) => t.id === asked);
  const targets = named && !on.includes(named) ? [...on, named] : on;
  const sets = s.coming.filter((n) => !n.begun);
  if (!targets.length && !s.coming.length) {
    return (
      <Page>
        <Back title="Pick dates" />
        <main>
          <p>Pick something to watch or play first.</p>
          <A href={s.shelf.some((t) => !t.notOut) ? "/vote" : "/add?to=shelf"} className="btn main">{s.shelf.some((t) => !t.notOut) ? "Vote on what's next" : "Add an idea"}</A>
        </main>
      </Page>
    );
  }
  /** What has no night yet, or has one that somebody can't make. */
  const free = targets.filter((t) => !s.nights.some((n) => n.of.id === t.id) && !sets.some((n) => n.of.id === t.id && !n.instead && !Object.values(n.answers).includes(false)));
  const begun = targets.find((t) => t.id === kept), start = begun ?? named ?? free[0] ?? targets[0];
  const main = useComings();
  const suggesting = !!start && !!(begun || named || free.length || more);
  const only = targets.length === 1 ? targets[0] : null;
  const heading = sets.length && !s.nights.length && !free.length ? "You're all set" : !only ? "Pick dates" : only.watched ? "Pick the next date" : `When do we start ${only.name}?`;
  return (
    <Page lay={s.nights.length ? "cards" : "side"}>
      <Back title={heading} />
      <main ref={main}>
        {sets.map((n) => <Set key={n.id} n={n} />)}
        {s.nights.length > 0 && <Answer />}
        {start && (suggesting ? <Suggest key={start.id} targets={targets} first={start.id} onPick={() => setKept(start.id)} onSent={() => (setKept(null), setMore(false))} /> : !s.nights.length && <button className="btn" onClick={() => setMore(true)}>Pick other dates</button>)}
        {sets.length > 0 && <A href="/" className={`btn${s.nights.length || suggesting ? "" : " main"}`}>Back to Now</A>}
      </main>
    </Page>
  );
}

const when = (n: { on: string; at: string }, today: string) => `${dayText(n.on, today)} at ${timeText(n.at)}`;
/** The dates that are off once `next` is set for `of`, and what they're called there: one for something else says what it's for. */
const offFor = (coming: Night[], of: string, next: { on: string; at: string }) => coming.filter((x) => !x.begun && takesAway({ on: next.on, at: next.at, of }, { ...x, of: x.of.id, instead: !!x.instead }));
const offText = (off: Night[], of: string, today: string) => listText(off.map((x) => `${x.of.id === of && !x.instead ? "" : `${(x.instead ?? x.of).name}, `}${when(x, today)}`));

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
      <Sure ask="Call off this date" warn={`Everyone gets a message that this date is off.${untold([n], s.today)}`} yes="Call off" no="Keep" onYes={() => void act(`/nights/${n.id}/cancel`)} />
    </Ticket>
  );
}

/** What happens when a date gets set, for before somebody does it. */
const setting = (n: { on: string; at: string }, off: Night[], of: string, today: string) =>
  `${when(n, today)} gets set, and everyone is told.${off.length ? ` It takes the place of ${offText(off, of, today)}.` : ""}${untold(off, today)}`;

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
        {unsaid ? "Say whether you can make each date. The first one that works for all of you gets set." : !waiting.length ? "Everyone has answered, and no date works for all of you. Suggest another one, or go with one anyway." : `You've answered. Waiting for ${listText(waiting.map((p) => name(p.id)))}.`}
      </p>
      {of.map((t) => (
        <section key={t.id} className="stack">
          <h2>{title(t)}</h2>
          <div ref={comings} className="nights">{s.nights.filter((n) => n.of.id === t.id).map((n) => {
            const mine = n.answers[s.me.id];
            const say = (can: boolean) => void act(`/nights/${n.id}/answer`, { can });
            const off = offFor(s.coming, t.id, n);
            return (
              <Ticket
                key={n.id}
                stub={
                  <div className="tight" style={{ gap: 0 }}>
                    <h2>{dayText(n.on, s.today)}</h2>
                    <span>{timeText(n.at)}</span>
                    {n.what && <span>{n.what}</span>}
                    {off.length > 0 && <span>Takes the place of {offText(off, t.id, s.today)}</span>}
                    <Clashes on={n.on} at={n.at} />
                    <BusyOthers ids={n.busy} />
                  </div>
                }
              >
                <People mood={(p) => moodFor(n.answers[p.id])} word={(p) => (n.answers[p.id] === undefined ? "No answer" : n.answers[p.id] ? "In" : "Can't")} />
                <Answering mine={mine} busy={busy} yes="I can make it" no="I can't" when={when(n, s.today)} say={say} />
                {mine !== undefined && <Episodes t={t} value={n.perNight} onChange={(episodes) => void act(`/nights/${n.id}/episodes`, { episodes })} />}
                <div className="bar">
                  <Sure ask="Go with this one" warn={setting(n, off, t.id, s.today)} yes="Set this date" no="Keep asking" onYes={() => void act(`/nights/${n.id}/set`)} />
                  <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/remove`)} aria-label={`Remove ${when(n, s.today)}`}>Remove</button>
                </div>
              </Ticket>
            );
          })}</div>
          {!unsaid && waiting.length > 0 && <Send text={`Which dates can you do for ${t.name}?`} path="/nights" label="Remind the group chat" main />}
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
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Suggest another date</button>;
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
  return <Stepper label="Episodes that day" value={value} min={1} max={10} onChange={onChange} />;
}

function Pickers({ on, at, setOn, setAt }: { on: string; at: string; setOn: (v: string) => void; setAt: (v: string) => void }) {
  const { s } = useApp();
  return (
    <div className="row">
      <label className="field" style={{ flex: "1 1 9rem" }}>
        <span className="b">Another date</span>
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
function Suggest({ targets, first, onPick, onSent }: { targets: Title[]; first: string; onPick: () => void; onSent: () => void }) {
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
  // Usually that's one date, whichever of these it is. Something else at the same time is only off for one of them.
  const offs = picked.map((on) => ({ on, off: offFor(s.coming, t.id, { on, at }) })), same = offs.every((x) => offText(x.off, t.id, s.today) === offText(offs[0].off, t.id, s.today));
  const takes = (picked.length > 1 && same ? [{ ...offs[0], on: null }] : offs).filter((x) => x.off.length);
  const send = async (agreed: boolean) => {
    if (!(await act("/nights", { nights: picked.map((on) => ({ on, at, episodes })), agreed, title: t.id }))) return;
    setDays([]);
    setLater("");
    onSent();
  };
  return (
    <form className="stack" style={{ gap: "1.5rem" }} onClick={onPick} onChange={onPick} onSubmit={(e) => (e.preventDefault(), void send(false))}>
      {set && <h2 className="big">Suggest another date</h2>}
      {targets.length > 1 && (
        <fieldset className="stack choices">
          <legend className="h">What are these dates for?</legend>
          {targets.map((x) => (
            <button key={x.id} type="button" className="choice" aria-pressed={x.id === t.id} onClick={() => (setPicking(x.id), setEpisodes(null))}>
              <Thumb t={x} size="s" />
              <span className="b">{title(x)}</span>
            </button>
          ))}
        </fieldset>
      )}
      <p>Tap every date you can make, and everyone else gets asked about those. If you've already agreed on one, tap just that one.</p>
      <div className="days" role="group" aria-label="Dates you can make">
        {offered.map((on) => (
          <button key={on} type="button" className="btn" aria-pressed={days.includes(on)} onClick={() => setDays(days.includes(on) ? days.filter((d) => d !== on) : [...days, on])}>
            {dayText(on, s.today)}
            <Clashes on={on} at={at} />
          </button>
        ))}
      </div>
      <ConnectCalendar />
      <Field label="A later date" optional>{(id) => <input id={id} type="date" value={later} min={s.today} max={addDays(s.today, 180)} onChange={(e) => setLater(e.target.value)} />}</Field>
      {later && <Clashes on={later} at={at} />}
      <Field label="Time">{(id) => <input id={id} type="time" value={at} onChange={(e) => setAt(e.target.value)} required />}</Field>
      <Episodes t={t} value={episodes} onChange={setEpisodes} />
      <div className="stack">
        {takes.map(({ on, off }) => <p key={on}>{on ? `If ${dayText(on, s.today)} gets set, it takes` : "Whichever one gets set takes"} the place of {offText(off, t.id, s.today)}.{untold(off, s.today)}</p>)}
        <button className="btn main tall" disabled={busy || !picked.length}>{picked.length ? "Ask everyone" : "Tap a date first"}</button>
        {picked.length === 1 && <button type="button" className="btn" disabled={busy} onClick={() => void send(true)}>We've agreed: set {dayText(picked[0], s.today)}</button>}
      </div>
    </form>
  );
}
