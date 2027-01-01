import { type ReactNode, useState } from "react";
import { api, messageOf } from "../api.ts";
import { useApp } from "../app.tsx";
import { MyCalendar } from "../conflicts.tsx";
import { OpenDemo } from "../demo.tsx";
import { type Checked, EmailCode } from "../email.tsx";
import { Groups, useGroups } from "../groups.tsx";
import { OnHomeScreen } from "../homeScreen.tsx";
import { Notifications } from "../notifications.tsx";
import { Box } from "../popcorn.tsx";
import { forgetPush, pushAddress } from "../push.ts";
import { Behind, Rows, useTapped } from "../settingsParts.tsx";
import { Field, ICONS, Icon, Send, Sure } from "../ui.tsx";
import { PickWith } from "../you.tsx";
import { NIGHT_LENGTHS, hoursText, listText } from "../../../shared/rules.ts";
import type { Person } from "../../../shared/types.ts";
import { Devices } from "./Devices.tsx";
import { Services } from "./Services.tsx";
import { Credits } from "./Shelf.tsx";

const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Europe/London", "Europe/Paris"];

/** The pages behind the rows in Settings, by the end of their address. What's picked from a few things is saved as it's tapped, and a form has a Save button. */
export const SETTINGS: Record<string, () => ReactNode> = {
  name: () => <Behind title="Name and email"><You /></Behind>,
  notifications: () => <Behind title="Notifications"><Notifications /></Behind>,
  calendar: () => <Behind title="Calendar"><NightsOnIt /><MyCalendar /></Behind>,
  icon: () => <Behind title="Your icon"><OnHomeScreen /></Behind>,
  tv: () => <Behind title="Your TV"><Beside /></Behind>,
  services: () => <Behind title="Streaming services"><Services /></Behind>,
  devices: () => <Behind title="Game devices"><Devices /></Behind>,
  people: () => <Behind title="People"><Everyone /><Invite /></Behind>,
  group: () => <Behind title="Group name"><GroupName /></Behind>,
  nights: () => <Behind title="Dates"><Nights /></Behind>,
  groups: () => <Behind title="Your groups"><Groups /></Behind>,
  demo: () => (
    <Behind title="Try the demo">
      <section className="stack">
        <p>See what happens on the day, with pretend people and a made-up show. Nobody in your group sees what you do there.</p>
        <OpenDemo label="Open the demo" main />
      </section>
    </Behind>
  ),
  credits: () => <Behind title="Where the info comes from"><Credits /></Behind>,
  out: () => <Behind title="Sign out"><SignOut /></Behind>,
};

function useSave() {
  const { act, say } = useApp();
  return (path: string, body: unknown) => async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(path, body)) say("Saved.");
  };
}

// ===== You =====

function You() {
  const { s, me, busy } = useApp();
  const [name, setName] = useState(me.name);
  const save = useSave();
  return (
    <>
      {!s.me.email && <Email />}
      <form className="stack" onSubmit={save("/me", { name })}>
        <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required autoComplete="off" />}</Field>
        <button className="btn main" disabled={busy}>Save</button>
      </form>
      {s.me.email && <Email />}
    </>
  );
}

/** What you sign in with. */
function Email() {
  const { s, act, say } = useApp();
  const { email } = s.me;
  const [changing, setChanging] = useState(false);
  const save = async (c: Checked) => {
    if (!(await act("/me/email", c))) return;
    setChanging(false);
    say(email ? "Saved." : "Saved. You can sign in with it on any device.");
  };
  return (
    <section className="stack">
      <h2>{email ? "Your email" : "Add your email"}</h2>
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
    </section>
  );
}

/** The group's nights on your own calendar. What's on yours is MyCalendar, under it. */
function NightsOnIt() {
  const { s, act, say } = useApp();
  return (
    <section className="stack">
      <h2>Our dates on your calendar</h2>
      <p>Add the calendar once, and every date you set shows up on it.</p>
      <a className="btn" href={s.group.calendarUrl.replace(/^https?:/, "webcal:")}>Add to my calendar</a>
      <Send text="" path={s.group.calendarUrl} label="Copy the calendar link" />
      <Sure ask="Replace the calendar link" warn="The old link stops working for everyone, so each of you has to add the calendar again. Do this when somebody who left the group shouldn't see your dates." yes="Replace" no="Keep this one" onYes={async () => (await act("/group/calendar")) && say("The old calendar link no longer works.")} />
    </section>
  );
}

// ===== Your TV =====

function Beside() {
  const { s, me, name } = useApp();
  const others = s.people.filter((p) => p.id !== me.id);
  const [on, tap] = useTapped<string | null>(others.find((p) => p.household === me.household)?.id ?? null, "/me", (id) => ({ with: id }));
  const [asked, setAsked] = useState<string | null>(null);
  const homeOf = (id: string) => s.people.find((p) => p.id === id)!.household;
  /** Whoever is by themselves and joins others who have said what they have goes by their answers, and their own are gone for good, even for somebody who goes back (`leave`, server/src/members.ts). */
  const loses = (id: string) => {
    if (others.some((p) => p.household === me.household)) return [];
    return ([["streaming services", s.group.services], ["game devices", s.group.playsOn]] as const).filter(([, all]) => all[me.household]?.length && all[homeOf(id)]).map(([what]) => what);
  };
  const pick = (id: string | null) => {
    if (id && id !== on && loses(id).length) return setAsked(id);
    setAsked(null);
    tap(id);
  };
  // Any of this can change on another phone while it's being asked.
  const lost = asked && s.people.some((p) => p.id === asked) ? loses(asked) : [];
  const theirs = lost.length ? listText(s.people.filter((p) => p.household === homeOf(asked!)).map((p) => name(p.id))) : "";
  return (
    <section className="stack">
      <PickWith value={on} others={others} onPick={pick} hint="You share your streaming services and game devices with them." />
      {theirs && (
        <div className="note stack" role="status">
          <span>Your {listText([...lost])} will be the ones {theirs} picked. Yours are deleted.</span>
          <div className="row">
            <button className="btn main" onClick={() => (setAsked(null), tap(asked))}>Watch with {theirs}</button>
            <button className="btn" onClick={() => setAsked(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ===== The group =====

function Everyone() {
  const { s, me } = useApp();
  return (
    <section>
      <Rows>{[me, ...s.people.filter((p) => p.id !== me.id)].map((p) => <Somebody key={p.id} p={p} />)}</Rows>
    </section>
  );
}
/** What can be done about somebody shows once they're tapped, so nobody is removed by a slip. */
function Somebody({ p }: { p: Person }) {
  const { s, act, me, say, name } = useApp();
  const [open, setOpen] = useState(false);
  const mine = p.id === me.id;
  const beside = listText(s.people.filter((x) => x.id !== p.id && x.household === p.household).map((x) => (x.id === me.id ? "you" : name(x.id))));
  const who = (
    <>
      <Box of={p} size="3.25rem" />
      <span className="lines">
        <span className="b">{mine ? `${p.name} (you)` : p.name}</span>
        {beside && <span className="g">Watches with {beside}</span>}
        {!p.hasEmail && <span className="g">No email</span>}
      </span>
    </>
  );
  if (mine) return <div>{who}</div>;
  return (
    <>
      <div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {who}
          <Icon d={ICONS.down} size={20} />
        </button>
      </div>
      {open && (
        <div className="opened">
          {!p.hasEmail && <LinkFor p={p} />}
          <Sure ask={`Remove ${p.name}`} warn={`${p.name} is signed out, and their votes, answers, ratings and what they said during shows are deleted. What they added stays. To stop them rejoining, replace the invite link too. To stop them seeing your dates, replace the calendar link.`} yes={`Remove ${p.name}`} no="Keep them" onYes={async () => (await act(`/people/${p.id}/remove`)) && say(`${p.name} isn't in the group anymore.`)} />
        </div>
      )}
    </>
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

function Invite() {
  const { s, act, say } = useApp();
  return (
    <section className="stack">
      <h2>Invite someone</h2>
      <p>Anyone who has this link can add themselves to the group.</p>
      <Send text={`Join ${s.group.name}:`} path={s.group.inviteUrl} label="Send the invite link" />
      <Sure ask="Replace the link" warn="The old link stops working. Everyone who has joined stays in." yes="Replace" no="Keep this one" onYes={async () => (await act("/group/invite")) && say("The old invite link no longer works.")} />
    </section>
  );
}

function GroupName() {
  const { s, busy } = useApp();
  const [name, setName] = useState(s.group.name);
  const save = useSave();
  return (
    <form className="stack" style={{ gap: "1.25rem" }} onSubmit={save("/group", { name })}>
      <Field label="Name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />}</Field>
      <button className="btn main" disabled={busy}>Save</button>
    </form>
  );
}

function Nights() {
  const { s, busy } = useApp();
  const [tz, setTz] = useState(s.group.tz);
  const [night, setNight] = useState(s.group.nightMinutes);
  const [own, setOwn] = useState(s.group.ownCountdown);
  const save = useSave();
  return (
    <form className="stack" style={{ gap: "1.25rem" }} onSubmit={save("/group", { tz, nightMinutes: night, ownCountdown: own })}>
      <Field label="Time zone" hint="Times are in this time zone.">{(id) => <select id={id} value={tz} onChange={(e) => setTz(e.target.value)}>{[...new Set([s.group.tz, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}</select>}</Field>
      <Field label="How long is a usual session?" hint="It says how many sessions a game takes, and how long each one is on your calendar.">{(id) => <select id={id} value={night} onChange={(e) => setNight(Number(e.target.value))}>{NIGHT_LENGTHS.map((m) => <option key={m} value={m}>{hoursText(m / 60)}</option>)}</select>}</Field>
      <Field label="Who counts down before pressing play?" hint="For starting a show or movie together.">{(id) => <select id={id} value={own ? "us" : "app"} onChange={(e) => setOwn(e.target.value === "us")}><option value="app">The app</option><option value="us">One of us, out loud</option></select>}</Field>
      <button className="btn main" disabled={busy}>Save</button>
    </form>
  );
}

// ===== The app =====

function SignOut() {
  const { s, say } = useApp();
  const groups = useGroups();
  const [busy, setBusy] = useState(false);
  const out = async () => {
    setBusy(true);
    await api("POST", "/sign-out", await pushAddress()).then(async () => (await forgetPush(), location.assign("/")), (e) => (say(messageOf(e)), setBusy(false)));
  };
  return (
    <section className="stack">
      {groups?.some((g) => !g.email) && <p>You'll be signed out of all your groups on this device.</p>}
      <p>{s.me.email ? `You can sign back in with ${s.me.email}.` : "You haven't added your email, so you'll need a link from someone in the group to get back in."}</p>
      <button className="btn main" disabled={busy} onClick={() => void out()}>Sign out on this device</button>
    </section>
  );
}
