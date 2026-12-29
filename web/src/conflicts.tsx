import { useEffect, useState } from "react";
import { useApp } from "./app.tsx";
import { A, DEMO } from "./route.tsx";
import { app, askCalendar, phoneCalendar, titleOnPhone } from "./phone.ts";
import { Field, Sure } from "./ui.tsx";
import { type Busy, clashes } from "../../shared/busy.ts";
import { listText, timeText } from "../../shared/rules.ts";
import type { MyCalendar as MyCalendarState } from "../../shared/types.ts";

// Your own calendar next to the nights (shared/busy.ts): what you've got on then, who else is busy, and connecting one.

/** "Dinner at 7:00 PM". One that lasts the whole day has no time worth saying. */
function said(e: Busy, on: string) {
  const name = e.title || (e.key && titleOnPhone(e.key)) || "";
  const all = e.from <= `${on}T00:00` && e.to >= `${on}T23:59`;
  if (all) return name ? `${name} (all day)` : "Busy all day";
  return `${name || "Busy"} at ${timeText(e.from.slice(11))}`;
}

/** What you've got on during a night that starts then. */
export function Clashes({ on, at }: { on: string; at: string }) {
  const { s } = useApp();
  const found = clashes(s.calendar.events, on, at, s.group.nightMinutes);
  if (!found.length) return null;
  return <>{found.map((e, i) => <span key={i} className="clash">{said(e, on)}</span>)}</>;
}

/** Where picking a night says it can show what you've got on, while nothing's connected. */
export function ConnectCalendar() {
  const { s } = useApp();
  if (DEMO || s.calendar.link || s.calendar.phone) return null;
  return <A href="/settings/calendar" className="link">Connect your calendar to see what you've got on</A>;
}

/** Who else has something on then. */
export function BusyOthers({ ids }: { ids: string[] }) {
  const { name } = useApp();
  if (!ids.length) return null;
  return <span className="clash">{listText(ids.map((id) => name(id)))} {ids.length > 1 ? "are" : "is"} busy</span>;
}

/** How it is now, for Settings' row. */
export const calendarText = ({ link, phone }: MyCalendarState) => (link?.failed ? "Couldn't read your calendar link" : phone ? "Connected to your iPhone's calendars" : link ? "Connected with a calendar link" : "Your plans aren't connected");

/** `/settings/calendar`, "Your plans when you pick a night". */
export function MyCalendar() {
  const { s, act, busy, say } = useApp();
  const { link, phone } = s.calendar;
  const [url, setUrl] = useState("");
  const [asking, setAsking] = useState(false);
  if (DEMO) return null;
  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await act("/calendar/link", { url }))) return;
    setUrl("");
    say("Connected.");
  };
  const fromPhone = async () => {
    setAsking(true);
    const events = await askCalendar(true);
    if (events && (await act("/calendar/phone", { events }))) say("Connected.");
    else if (!events) say("Couldn't read your calendar. In your iPhone's Settings, let Popcornheads see your calendars, then try again.");
    setAsking(false);
  };
  return (
    <section className="stack">
      <h2>Your plans when you pick a night</h2>
      <p>Connect your calendar to see what you've already got on when you pick a night. Only you see what it is. Everyone else sees that you're busy on nights that are up for answers or set.</p>
      {phone && (
        <>
          <span className="b">Connected to your iPhone's calendars</span>
          <Sure ask="Disconnect your iPhone's calendars" warn="Your busy times from it are deleted." yes="Disconnect" no="Stay connected" onYes={() => void act("/calendar/off", { source: "phone" })} />
        </>
      )}
      {!phone && app && phoneCalendar && <button className="btn" disabled={asking} onClick={() => void fromPhone()}>Use this iPhone's calendars</button>}
      {!phone && app && !phoneCalendar && <p>To use this iPhone's calendars, update the Popcornheads app.</p>}
      {link ? (
        <>
          <span className="b">Connected with a calendar link</span>
          {link.failed && <p role="status">Couldn't read it the last time. If this stays, disconnect it and paste the link again.</p>}
          <Sure ask="Disconnect the link" warn="The link and what was read from it are deleted." yes="Disconnect" no="Stay connected" onYes={() => void act("/calendar/off", { source: "link" })} />
        </>
      ) : (
        <form className="stack" onSubmit={connect}>
          <Field label="Private calendar link" hint="It can read that whole calendar, and this app keeps it so it can check for changes.">{(id) => <input id={id} type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="e.g. https://calendar.google.com/calendar/ical/..." required autoComplete="off" />}</Field>
          <details>
            <summary>Where to find the link</summary>
            <p>Google Calendar, on a computer: Settings, pick your calendar, then copy "Secret address in iCal format".</p>
            <p>iCloud: in Calendar, share a calendar, turn on Public Calendar and copy the link. Anyone who has that link can see the calendar.</p>
            <p>Outlook: Settings, Calendar, Shared calendars, publish your calendar and copy the ICS link.</p>
          </details>
          <button className="btn main" disabled={busy}>Connect</button>
        </form>
      )}
    </section>
  );
}

/** Keeps the server's copy of the iPhone's calendars current, each time the app is opened. */
export function usePhoneCalendar(on: boolean, send: (events: unknown) => void) {
  useEffect(() => {
    if (!on || DEMO || !app || !phoneCalendar) return;
    const read = () => document.visibilityState === "visible" && void askCalendar(false).then((events) => events && send(events));
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [on]);
}
