import { useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { api, messageOf } from "../api.ts";
import { app } from "../phone.ts";
import { canPush, needsHomeScreen, pushOnHere, turnOffPush, turnOnPush } from "../push.ts";
import { type Checked, EmailCode } from "../email.tsx";
import { OpenDemo } from "../demo.tsx";
import { Groups, useGroups } from "../groups.tsx";
import { useHome } from "../have.tsx";
import { A } from "../route.tsx";
import { Box } from "../popcorn.tsx";
import { Back, Field, Page, Send, Sure } from "../ui.tsx";
import { PickWith } from "../you.tsx";
import { NIGHT_LENGTHS, hoursText, listText } from "../../../shared/rules.ts";
import type { Person } from "../../../shared/types.ts";
import { Credits } from "./Shelf.tsx";

const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Europe/London", "Europe/Paris"];

export function Settings() {
  const { s, act, busy, say, me, name: named } = useApp();
  const others = s.people.filter((p) => p.id !== me.id);
  const has = s.group.services[me.household];
  const home = useHome();
  const groups = useGroups();
  const playsOn = s.group.playsOn[me.household];
  const Home = home[0].toUpperCase() + home.slice(1);
  const [name, setName] = useState(me.name);
  // Only sent once it's been changed, so saving a new name never undoes someone joining them in the meantime.
  const [beside, setBeside] = useState<string | null>();
  const [group, setGroup] = useState(s.group.name);
  const [tz, setTz] = useState(s.group.tz);
  const [night, setNight] = useState(s.group.nightMinutes);
  const [own, setOwn] = useState(s.group.ownCountdown);
  const save = (path: string, body: unknown) => async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(path, body)) say("Saved.");
  };
  const watchers = (p: Person) => listText(s.people.filter((x) => x.id !== p.id && x.household === p.household).map((x) => (x.id === me.id ? "you" : named(x.id))));
  return (
    <Page tab="/settings" lay="cards">
      <Back title="Settings" />
      <main className="parts">
        {!s.me.email && <Email />}
        <form className="stack" style={{ gap: "1.5rem" }} onSubmit={save("/me", { name, with: beside })}>
          <h2 className="big">You</h2>
          <div className="item yours">
            <Box of={me} size="6rem" lively idles />
            <A href="/box" className="btn">Change your box</A>
          </div>
          {s.wants.drawer && s.wants.list.length + s.wants.later.length > 0 && <A href="/box?wanted" className="link">See what people would like to wear</A>}
          <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required autoComplete="off" />}</Field>
          <PickWith value={beside === undefined ? (others.find((p) => p.household === me.household)?.id ?? null) : beside} others={others} onPick={setBeside} />
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        {s.me.email && <Email />}
        <Notifications />
        <section className="stack">
          <h2 className="big">Calendar</h2>
          <p>Add the calendar once, and every night you set shows up on it.</p>
          <a className="btn" href={s.group.calendarUrl.replace(/^https?:/, "webcal:")}>Add it to my calendar</a>
          <Send text="" path={s.group.calendarUrl} label="Copy the calendar link" />
        </section>
        <section className="stack">
          <h2 className="big">Streaming services</h2>
          <p>{has ? `${Home} ${has.length ? `have ${listText(has)}` : "don't have any"}.` : "Add yours, and ideas will show who can't watch them."}</p>
          <A href="/services" className="btn">{has ? "Change it" : "Add services"}</A>
        </section>
        <section className="stack">
          <h2 className="big">Game devices</h2>
          <p>{playsOn?.length ? `${Home} play on ${listText(playsOn)}.` : "Add yours, and you can pick from them when you add a game."}</p>
          <A href="/devices" className="btn">{playsOn?.length ? "Change them" : "Add devices"}</A>
        </section>
        <section className="stack" style={{ gap: "1.25rem" }}>
          <h2 className="big">Everyone</h2>
          {s.people.map((p) => (
            <div key={p.id} className="item">
              <Box of={p} size="3.25rem" />
              <div className="lines">
                <span className="b">{p.id === s.me.id ? `${p.name} (you)` : p.name}</span>
                {watchers(p) && <span>Watches on the same TV as {watchers(p)}</span>}
                {!p.hasEmail && p.id !== s.me.id && <LinkFor p={p} />}
                {p.id !== s.me.id && <Sure ask={`Remove ${p.name}`} warn={`${p.name} is signed out, and their votes, answers, ratings and what they said during shows are deleted. What they added stays. To stop them rejoining, replace the invite link too.`} yes={`Remove ${p.name}`} no="Keep them" onYes={async () => (await act(`/people/${p.id}/remove`)) && say(`${p.name} isn't in the group anymore.`)} />}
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
        <section className="stack">
          <h2 className="big">Try it out</h2>
          <p>See what happens on a night, with pretend people and a made-up show. Nobody in your group sees what you do there.</p>
          <OpenDemo label="Open the demo" />
        </section>
        <form className="stack" style={{ gap: "1.25rem" }} onSubmit={save("/group", { name: group, tz, nightMinutes: night, ownCountdown: own })}>
          <h2 className="big">The group</h2>
          <Field label="What it's called">{(id) => <input id={id} value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} required />}</Field>
          <Field label="Time zone" hint="Night times are in this time zone.">{(id) => <select id={id} value={tz} onChange={(e) => setTz(e.target.value)}>{[...new Set([s.group.tz, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}</select>}</Field>
          <Field label="How long is a usual night?" hint="It says how many nights a game takes, and how long a night is on your calendar.">{(id) => <select id={id} value={night} onChange={(e) => setNight(Number(e.target.value))}>{NIGHT_LENGTHS.map((m) => <option key={m} value={m}>{hoursText(m / 60)}</option>)}</select>}</Field>
          <Field label="Who counts down before pressing play?" hint="For starting a show or movie together.">{(id) => <select id={id} value={own ? "us" : "app"} onChange={(e) => setOwn(e.target.value === "us")}><option value="app">The app</option><option value="us">One of us, out loud</option></select>}</Field>
          <button className="btn main" disabled={busy}>Save</button>
        </form>
        <Groups groups={groups} />
        {installed() && (
          <section className="stack">
            <h2 className="big">Reload the app</h2>
            <p>If something looks wrong or out of date, this loads the newest version.</p>
            <button className="btn" onClick={() => location.reload()}>Reload</button>
          </section>
        )}
        <section className="stack">
          <Sure ask="Sign out on this device" warn={(groups.length ? "You'll be signed out of all your groups here. " : "") + (s.me.email ? `You can sign back in with ${s.me.email}.` : "You haven't added your email, so you'll need a link from someone in the group to get back in.")} yes="Sign out" no="Stay in" onYes={async () => {
            await turnOffPushQuietly();
            await api("POST", "/sign-out").then(() => location.assign("/"), (e) => say(messageOf(e)));
          }} />
          <Credits />
        </section>
      </main>
    </Page>
  );
}

/** Opened from the Home Screen or in the iPhone app, where there's no reload button and coming back to it doesn't load the page again. */
const installed = () => !!app || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

const turnOffPushQuietly = async () => {
  if (await pushOnHere().catch(() => false)) await turnOffPush().catch(() => {});
};

/** What you sign in with, and whether messages go there too. */
function Email() {
  const { s, act, busy, say } = useApp();
  const { email, emails } = s.me;
  const [changing, setChanging] = useState(false);
  const save = async (c: Checked) => {
    if (!(await act("/me/email", c))) return;
    setChanging(false);
    say(email ? "Saved." : "Saved. You can sign in with it on any device.");
  };
  return (
    <section className="stack" style={{ gap: "1.25rem" }}>
      <h2 className="big">{email ? "Your email" : "Add your email"}</h2>
      {email ? (
        <div className="tight">
          <span className="b" style={{ overflowWrap: "anywhere" }}>{email}</span>
          <span>To sign in on another phone or computer, open {location.host} and enter this email.</span>
        </div>
      ) : (
        <p>Then you can sign in with it on any phone or computer.</p>
      )}
      {changing || !email ? <EmailCode ask={{ change: true }} label={email ? "Your new email" : undefined} onCode={save} /> : <button className="btn" onClick={() => setChanging(true)}>Change your email</button>}
      {changing && <button className="link" onClick={() => setChanging(false)}>Cancel</button>}
      {email && !changing && (
        <>
          <p>{emails ? "When none of your devices has notifications on, we email you about votes, picks, nights and new seasons." : "You don't get emails about votes, picks, nights or new seasons."}</p>
          <button className="btn" disabled={busy} onClick={() => void act("/me", { emails: !emails })}>{emails ? "Stop these emails" : "Get these emails"}</button>
        </>
      )}
    </section>
  );
}

/** For someone who joined before signing in took an email, and hasn't added theirs. */
function LinkFor({ p }: { p: Person }) {
  const { say } = useApp();
  const [link, setLink] = useState("");
  const make = () => api<{ url: string }>("POST", "/link", { person: p.id }).then((r) => setLink(r.url), (e) => say(messageOf(e)));
  if (!link) return <button className="link" onClick={make}>Make {p.name} a sign-in link</button>;
  return (
    <div className="note stack">
      <span>{p.name} hasn't added an email yet, so this link signs them in. It works once, for two days.</span>
      <Send text={`${p.name}, use this link to sign in:`} path={link} label="Send the link" main />
    </div>
  );
}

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
      <p>Get notified about votes, picks, proposed nights and new seasons, with a reminder at 10 AM on the day of a night.</p>
      {canPush() ? (
        <button className={`btn${on ? "" : " main"}`} disabled={busy || on === null} onClick={flip}>{on ? "Turn off for this device" : "Turn on for this device"}</button>
      ) : (
        <p>{app ? "This app can't show notifications yet. For those, keep the one on your Home Screen that you added from Safari." : needsHomeScreen() ? "On an iPhone, add this app to your Home Screen first: tap Share, then Add to Home Screen. Open it from there, sign in with your email, and come back to this page." : "This browser can't show notifications."}</p>
      )}
    </section>
  );
}
