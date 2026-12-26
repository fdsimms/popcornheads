import { useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { api, messageOf } from "../api.ts";
import { canPush, needsHomeScreen, pushOnHere, turnOffPush, turnOnPush } from "../push.ts";
import { useHome } from "../have.tsx";
import { A } from "../route.tsx";
import { Box } from "../popcorn.tsx";
import { Back, Field, Page, Send, Sure } from "../ui.tsx";
import { PickBox, PickWith } from "../you.tsx";
import { listText } from "../../../shared/rules.ts";
import type { Person } from "../../../shared/types.ts";
import { Credits } from "./Shelf.tsx";

const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Europe/London", "Europe/Paris"];

export function Settings() {
  const { s, act, busy, say, me, name: named } = useApp();
  const others = s.people.filter((p) => p.id !== me.id);
  const has = s.group.services[me.household];
  const home = useHome();
  const [name, setName] = useState(me.name);
  const [box, setBox] = useState(me.box);
  // Only sent once it's been changed, so saving a new name never undoes someone joining them in the meantime.
  const [beside, setBeside] = useState<string | null>();
  const [email, setEmail] = useState(s.me.email);
  const [group, setGroup] = useState(s.group.name);
  const [tz, setTz] = useState(s.group.tz);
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
  const watchers = (p: Person) => listText(s.people.filter((x) => x.id !== p.id && x.household === p.household).map((x) => (x.id === me.id ? "you" : named(x.id))));
  const whose = s.people.find((p) => p.id === who)!;
  return (
    <Page tab="/settings" lay="cards">
      <Back title="Settings" />
      <main className="parts">
        <form className="stack" style={{ gap: "1.5rem" }} onSubmit={save("/me", { name, box, with: beside, email })}>
          <h2 className="big">You</h2>
          <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required autoComplete="off" />}</Field>
          <PickBox value={box} taken={others} onPick={setBox} />
          <PickWith value={beside === undefined ? (others.find((p) => p.household === me.household)?.id ?? null) : beside} others={others} onPick={setBeside} />
          <Field label="Email" optional hint="Used when notifications are off, and to get you back in on a new device.">{(id) => <input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. you@example.com" />}</Field>
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        <Notifications />
        <section className="stack">
          <h2 className="big">Calendar</h2>
          <p>Add the calendar once, and every night you set shows up in it.</p>
          <a className="btn" href={s.group.calendarUrl.replace(/^https?:/, "webcal:")}>Add it to my calendar</a>
          <Send text="" path={s.group.calendarUrl} label="Copy the calendar link" />
        </section>
        <section className="stack">
          <h2 className="big">Streaming services</h2>
          <p>{has ? `${home[0].toUpperCase()}${home.slice(1)} ${has.length ? `have ${listText(has)}` : "don't have any"}.` : `Say which ones ${home} have, and an idea that's on something else will say so.`}</p>
          <A href="/services" className="btn">{has ? "Change it" : "Say what you have"}</A>
        </section>
        <section className="stack" style={{ gap: "1.25rem" }}>
          <h2 className="big">Everyone</h2>
          {s.people.map((p) => (
            <div key={p.id} className="item">
              <Box box={p.box} size="3.25rem" />
              <div className="lines">
                <span className="b">{p.id === s.me.id ? `${p.name} (you)` : p.name}</span>
                {watchers(p) && <span>Watches with {watchers(p)}</span>}
                {p.id !== s.me.id && <Sure ask={`Remove ${p.name}`} warn={`${p.name} is signed out, and their votes, answers and ratings are deleted. What they added stays. If they shouldn't come back, replace the invite link too.`} yes={`Remove ${p.name}`} no="Keep them" onYes={async () => (await act(`/people/${p.id}/remove`)) && say(`${p.name} isn't in the group anymore.`)} />}
              </div>
            </div>
          ))}
        </section>
        <section className="stack">
          <h2 className="big">Invite someone</h2>
          <p>Anyone who has this link can add themselves to the group.</p>
          <Send text={`Join ${s.group.name}:`} path={s.group.inviteUrl} label="Send the invite link" />
          <Sure ask="Replace it with a new one" warn="The old link stops working. Everyone who has joined stays in." yes="Replace it" no="Keep it" onYes={async () => (await act("/group/invite")) && say("The old invite link no longer works.")} />
        </section>
        <form className="stack" style={{ gap: "1.25rem" }} onSubmit={save("/group", { name: group, tz })}>
          <h2 className="big">The group</h2>
          <Field label="What it's called">{(id) => <input id={id} value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} required />}</Field>
          <Field label="Time zone" hint="The one your nights are in.">{(id) => <select id={id} value={tz} onChange={(e) => setTz(e.target.value)}>{[...new Set([s.group.tz, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}</select>}</Field>
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        <section className="stack">
          <h2 className="big">Another device</h2>
          <p>Makes a link that lets a new phone or computer in. It works once, for two days.</p>
          <Field label="Who is it for?">{(id) => <select id={id} value={who} onChange={(e) => (setWho(e.target.value), setLink(""))}>{s.people.map((p) => <option key={p.id} value={p.id}>{p.id === s.me.id ? "You" : p.name}</option>)}</select>}</Field>
          {link ? <Send text={who === s.me.id ? "" : `${whose.name}, this link lets another of your devices in:`} path={link} label="Copy the link" main /> : <button className="btn" onClick={makeLink}>Make a link for another device</button>}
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
      else say("Notifications are blocked for this app. Turn them on in this device's settings, then try again.");
    } catch (e) {
      say(messageOf(e));
    }
    setBusy(false);
  };
  return (
    <section className="stack">
      <h2 className="big">Notifications</h2>
      <p>When there's a vote, a pick, a night to answer about or a new season, and at 10 AM on the day of a night.</p>
      {canPush() ? (
        <button className={`btn${on ? "" : " main"}`} disabled={busy || on === null} onClick={flip}>{on ? "Turn off on this device" : "Turn on on this device"}</button>
      ) : (
        <p>{needsHomeScreen() ? "On an iPhone, add this app to your Home Screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page. If it asks for a link, make one below, under Another device, and paste it there." : "This browser can't show notifications. You'll get emails if you add your address above."}</p>
      )}
    </section>
  );
}
