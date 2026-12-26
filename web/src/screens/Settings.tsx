import { useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { api, messageOf } from "../api.ts";
import { canPush, needsHomeScreen, pushOnHere, turnOffPush, turnOnPush } from "../push.ts";
import { A } from "../route.tsx";
import { Back, Field, Page, Send, Sure } from "../ui.tsx";
import { DAY_NAMES, listText } from "../../../shared/rules.ts";
import { Credits } from "./Shelf.tsx";

export function Settings() {
  const { s, act, busy, say, me } = useApp();
  const has = s.group.services[me.household];
  const [name, setName] = useState(s.people.find((p) => p.id === s.me.id)!.name);
  const [email, setEmail] = useState(s.me.email);
  const [group, setGroup] = useState(s.group.name);
  const [day, setDay] = useState(s.group.usualDay);
  const [time, setTime] = useState(s.group.usualTime);
  const [who, setWho] = useState(s.me.id);
  const [link, setLink] = useState("");
  const save = (path: string, body: unknown) => async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(path, body)) say("Saved.");
  };
  const makeLink = async () => {
    try {
      setLink((await api<{ url: string }>("POST", "/link", { person: who })).url);
    } catch (e) {
      say(messageOf(e));
    }
  };
  const whose = s.people.find((p) => p.id === who)!;
  return (
    <Page>
      <Back title="Settings" />
      <main style={{ gap: "2rem" }}>
        <form className="stack" onSubmit={save("/me", { name, email })}>
          <h2 className="big">You</h2>
          <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required autoComplete="off" />}</Field>
          <Field label="Email" optional hint="Used when notifications are off, and to get you back in on a new device.">{(id) => <input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. you@example.com" />}</Field>
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        <Notifications />
        <section className="stack">
          <h2 className="big">Calendar</h2>
          <p className="g">Add the calendar once, and every night you set shows up in it.</p>
          <a className="btn" href={s.group.calendarUrl.replace(/^https?:/, "webcal:")}>Add it to my calendar</a>
          <Send text="" path={s.group.calendarUrl} label="Copy the calendar link" />
        </section>
        <form className="stack" onSubmit={save("/group", { name: group, usualDay: day, usualTime: time })}>
          <h2 className="big">Your group</h2>
          <Field label="Name">{(id) => <input id={id} value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} required />}</Field>
          <Field label="Usual night">{(id) => <select id={id} value={day} onChange={(e) => setDay(Number(e.target.value))}>{DAY_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>}</Field>
          <Field label="Usual time">{(id) => <input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} required />}</Field>
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        <section className="stack">
          <h2 className="big">What {s.group.households[me.household]} has</h2>
          <p className="g">{has ? (has.length ? `${listText(has)}.` : "Nothing yet.") : "Say which streaming services you have, and an idea that's on something else will say so."}</p>
          <A href="/services" className="btn">{has ? "Change it" : "Say what you have"}</A>
        </section>
        <section className="stack">
          <h2 className="big">Another device</h2>
          <p className="g">Makes a link that lets a new phone or computer in. It works once, for two days.</p>
          <Field label="Who is it for?">{(id) => <select id={id} value={who} onChange={(e) => (setWho(e.target.value), setLink(""))}>{s.people.map((p) => <option key={p.id} value={p.id}>{p.id === s.me.id ? "You" : p.name}</option>)}</select>}</Field>
          {link ? <Send text={who === s.me.id ? "" : `${whose.name}, here's your link to get into Popcornheads:`} path={link} label="Copy the link" main /> : <button className="btn" onClick={makeLink}>Make a link for another device</button>}
        </section>
        <section className="stack">
          <h2 className="big">Invite link</h2>
          <p className="g">Anyone who has it can join as someone who hasn't joined yet.</p>
          <Send text={`Join ${s.group.name}:`} path={s.group.inviteUrl} label="Send the invite link" />
          <Sure ask="Replace it with a new one" warn="The old link stops working. Everyone who has joined stays in." yes="Replace it" no="Keep it" onYes={async () => (await act("/group/invite")) && say("The old invite link no longer works.")} />
        </section>
        <section className="stack">
          <Sure ask="Sign out on this device" warn="To get back in, you'll need a link from another device or from someone in the group." yes="Sign out" no="Stay in" onYes={async () => {
            await turnOffPushQuietly();
            await api("POST", "/sign-out").then(() => location.assign("/"), (e) => say(messageOf(e)));
          }} />
          <Credits />
        </section>
      </main>
    </Page>
  );
}

const turnOffPushQuietly = async () => {
  if (await pushOnHere().catch(() => false)) await turnOffPush().catch(() => {});
};

function Notifications() {
  const { s, say } = useApp();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // `ready` never settles where there's no worker, so only ask where there can be one.
    if (canPush()) void pushOnHere().then(setOn, () => setOn(false));
  }, []);
  if (!s.pushKey) return null;
  const flip = async () => {
    setBusy(true);
    try {
      if (on) (await turnOffPush(), setOn(false));
      else if (await turnOnPush(s.pushKey!)) setOn(true);
      else say("Notifications are blocked for Popcornheads. Turn them on in this device's settings, then try again.");
    } catch (e) {
      say(messageOf(e));
    }
    setBusy(false);
  };
  return (
    <section className="stack">
      <h2 className="big">Notifications</h2>
      <p className="g">When there's a vote, a pick, a night to answer about or a new season, and at 10 AM on the day of a night.</p>
      {canPush() ? (
        <button className={`btn${on ? "" : " main"}`} disabled={busy || on === null} onClick={flip}>{on ? "Turn off on this device" : "Turn on on this device"}</button>
      ) : (
        <p>{needsHomeScreen() ? "On an iPhone, add Popcornheads to your Home Screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page. If it asks for a link, make one below, under Another device, and paste it there." : "This browser can't show notifications. You'll get emails if you add your address above."}</p>
      )}
    </section>
  );
}
