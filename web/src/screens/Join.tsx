import { useEffect, useState } from "react";
import { api, messageOf } from "../api.ts";
import { A, go, inside } from "../route.tsx";
import { Field, Page } from "../ui.tsx";
import type { JoinView } from "../../../shared/types.ts";
import { linkIn } from "../../../shared/links.ts";
import { DAY_NAMES } from "../../../shared/rules.ts";

// Getting in: from the group's invite, from a link of your own, or by starting a group.

export function Join({ code }: { code: string }) {
  const [view, setView] = useState<JoinView | null>(null);
  const [error, setError] = useState("");
  const [taken, setTaken] = useState<JoinView["people"][number] | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<JoinView>("GET", `/join/${encodeURIComponent(code)}`).then(setView, (e) => setError(messageOf(e)));
  }, [code]);
  const doing = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  const choose = (p: JoinView["people"][number]) => (p.taken ? (setTaken(p), setSent(false)) : doing(async () => (await api("POST", `/join/${encodeURIComponent(code)}`, { person: p.id }), go("/", true))));
  const homes = [...new Set(view?.people.map((p) => p.household))];
  return (
    <Page>
      <main>
        {view && (
          <div className="tight">
            <h1>{view.group}</h1>
            <p>Decide together what to watch or play next, and when.</p>
          </div>
        )}
        {view && !taken && (
          <>
            <h2>Which one are you?</h2>
            {homes.map((h) => (
              <div className="stack" key={h}>
                <span className="g">{h}</span>
                {view.people.filter((p) => p.household === h).map((p) => (
                  <button key={p.id} className="btn tall" disabled={busy} onClick={() => choose(p)}>
                    {p.name}
                  </button>
                ))}
              </div>
            ))}
          </>
        )}
        {taken && (
          <div className="stack">
            <h2>{taken.name} has already joined on another device</h2>
            {sent ? (
              <p role="status">We emailed a link to {taken.name}. Open it on this device.</p>
            ) : (
              <>
                <p>{taken.hasEmail ? "We can email a link that lets this device in too." : "To use this one too, open Settings there and tap Make a link for another device. Anyone else in the group can make one as well."}</p>
                {taken.hasEmail && (
                  <button className="btn main tall" disabled={busy} onClick={() => doing(async () => (await api("POST", `/join/${encodeURIComponent(code)}/email`, { person: taken.id }), setSent(true)))}>
                    Email a link to {taken.name}
                  </button>
                )}
              </>
            )}
            <A href="/" className="link">
              Paste a link
            </A>
            <button className="link" onClick={() => setTaken(null)}>
              I'm someone else
            </button>
          </div>
        )}
        {error && <p className="bad" role="alert">{error}</p>}
      </main>
    </Page>
  );
}

/** A link of your own. It waits for a tap, since some email apps open links by themselves to check them. */
export function In({ token, to }: { token: string; to: string | null }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Already in on this device, which is usual for a link in an email: straight to what it's about.
  useEffect(() => {
    api("GET", "/state").then(() => go(inside(to), true), () => {});
  }, [to]);
  const enter = async () => {
    setBusy(true);
    setError("");
    try {
      await api("POST", "/in", { token });
      go(inside(to), true);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };
  return (
    <Page>
      <main className="wait">
        <h1>Popcornheads</h1>
        <p>This link lets this device in, so you won't have to do it again.</p>
        <button className="btn main tall" disabled={busy} onClick={enter}>
          Open Popcornheads
        </button>
        {error && <p className="bad" role="alert">{error}</p>}
      </main>
    </Page>
  );
}

/** Someone the server doesn't know. The Home Screen app on an iPhone can start out here even when Safari is signed in, and a link
 * tapped anywhere opens in Safari, so a link has to work pasted too. */
export function Out() {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const page = linkIn(link);
    if (page) go(page);
    else setError("That isn't a link to get in. Copy the whole link, then paste it here.");
  };
  return (
    <Page>
      <main>
        <div className="tight">
          <h1>Popcornheads</h1>
          <p>Decide together what to watch or play next, and when.</p>
        </div>
        <p>To get in, open the invite link your group sent you, or paste it here.</p>
        <form className="stack" onSubmit={open}>
          <Field label="Your link">{(id) => <input id={id} value={link} onChange={(e) => (setLink(e.target.value), setError(""))} placeholder={`e.g. ${location.host}/join/...`} inputMode="url" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} required />}</Field>
          {error && <p className="bad" role="alert">{error}</p>}
          <button className="btn main tall">Open it</button>
        </form>
        <p>If you've joined before, open Settings where you're already in, tap Make a link for another device, and paste that link here.</p>
        <A href="/start" className="btn">
          Start a new group
        </A>
      </main>
    </Page>
  );
}

const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Europe/London", "Europe/Paris"];

export function Start() {
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("Popcornheads");
  const [homes, setHomes] = useState(["", ""]);
  const [people, setPeople] = useState([{ name: "", household: 0 }, { name: "", household: 0 }, { name: "", household: 1 }, { name: "", household: 1 }]);
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [tz, setTz] = useState(mine);
  const [day, setDay] = useState(4);
  const [time, setTime] = useState("20:30");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ needsCode: boolean }>("GET", "/start").then((r) => setNeedsCode(r.needsCode), () => {});
  }, []);
  const label = (h: number) => homes[h].trim() || `Household ${h + 1}`;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // Anyone left blank isn't in the group. You're always the first one.
      const real = people.filter((p, i) => i === 0 || p.name.trim());
      const used = homes.map((h, i) => ({ h, i })).filter(({ i }) => real.some((p) => p.household === i));
      await api("POST", "/groups", { code, name, tz, usualDay: day, usualTime: time, me: 0, households: used.map(({ h, i }) => h.trim() || label(i)), people: real.map((p) => ({ name: p.name, household: used.findIndex((u) => u.i === p.household) })) });
      go("/", true);
    } catch (x) {
      setError(messageOf(x));
      setBusy(false);
    }
  };
  return (
    <Page>
      <main>
        <h1>Start a group</h1>
        <form onSubmit={submit} className="stack" style={{ gap: "1.5rem" }}>
          <Field label="What do you call yourselves?">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Thursday crew" maxLength={40} required />}</Field>
          {homes.map((h, i) => (
            <fieldset key={i}>
              <legend className="h" style={{ fontSize: "1.35rem", marginBottom: "0.75rem" }}>{i === 0 ? "Your household" : "The other household"}</legend>
              <Field label="Where is it?">{(id) => <input id={id} value={h} onChange={(e) => setHomes(homes.map((x, n) => (n === i ? e.target.value : x)))} placeholder={i === 0 ? "e.g. Chicago" : "e.g. Portland"} maxLength={30} />}</Field>
              {people.map((p, n) => p.household === i && (
                <Field key={n} label={n === 0 ? "Your name" : people.slice(0, n).some((x) => x.household === i) ? "Another person" : "Someone there"} optional={n > 0 && people.slice(0, n).some((x) => x.household === i)}>
                  {(id) => <input id={id} value={p.name} onChange={(e) => setPeople(people.map((x, k) => (k === n ? { ...x, name: e.target.value } : x)))} maxLength={30} autoComplete="off" required={n === 0} />}
                </Field>
              ))}
              {people.length < 8 && <button type="button" className="link" onClick={() => setPeople([...people, { name: "", household: i }])}>Add another person here</button>}
            </fieldset>
          ))}
          <Field label="Your usual night">{(id) => <select id={id} value={day} onChange={(e) => setDay(Number(e.target.value))}>{DAY_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>}</Field>
          <Field label="What time?">{(id) => <input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} required />}</Field>
          <Field label="Time zone">{(id) => <select id={id} value={tz} onChange={(e) => setTz(e.target.value)}>{[...new Set([mine, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}</select>}</Field>
          {needsCode && <Field label="Setup code" hint="The one you set on the server.">{(id) => <input id={id} type="password" value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" />}</Field>}
          {error && <p className="bad" role="alert">{error}</p>}
          <button className="btn main tall" disabled={busy}>Start the group</button>
        </form>
      </main>
    </Page>
  );
}
