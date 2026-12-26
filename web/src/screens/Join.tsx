import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../api.ts";
import { A, go, inside } from "../route.tsx";
import { BigBox, Box, Tub } from "../popcorn.tsx";
import { Back, Field, Name, Page } from "../ui.tsx";
import { PickBox, PickWith } from "../you.tsx";
import type { JoinView, State } from "../../../shared/types.ts";
import { BOXES, freeBox } from "../../../shared/boxes.ts";
import { linkIn } from "../../../shared/links.ts";

// Getting in: from the group's invite, from a link of your own, or by starting a group.

/** The page is a box of popcorn, or has one beside the form when there's room. One name on the front: a group is often called the same as the app, so it's never both. */
function Carton({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Page lay="out">
      <main className="carton">
        <div className="tub">
          <BigBox />
          <Tub />
          <div className="panel front">
            <Name as="h1" most={2.6}>{name}</Name>
            <p>Decide together what to watch or play next, and when.</p>
          </div>
        </div>
        <div className="panel dark">{children}</div>
      </main>
    </Page>
  );
}

export function Join({ code }: { code: string }) {
  const at = `/join/${encodeURIComponent(code)}`;
  const [view, setView] = useState<JoinView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [beside, setBeside] = useState<string | null>();
  const [box, setBox] = useState<number | null>(null);
  // Already in the group: which one they are, once they've said, and whether a link is on its way.
  const [back, setBack] = useState(false);
  const [mine, setMine] = useState<JoinView["people"][number] | null>(null);
  const [sent, setSent] = useState(false);
  const load = useCallback(async () => {
    const v = await api<JoinView>("GET", at);
    setView(v);
    const taken = v.people.map((p) => p.box);
    // Somebody may have just taken the one that was picked.
    setBox((b) => (b === null || taken.includes(b) ? freeBox(taken) : b));
  }, [at]);
  useEffect(() => {
    load().catch((e) => setError(messageOf(e)));
    // Someone who's in already and taps the invite again.
    api<State>("GET", "/state").then((s) => s.group.inviteUrl.endsWith(`/${code}`) && go("/", true), () => {});
  }, [load, code]);
  const doing = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
      await load().catch(() => {});
    }
    setBusy(false);
  };
  const join = (e: FormEvent) => {
    e.preventDefault();
    // Not guessed: it decides whose turn it is and who can watch what, and it's easy to miss that it's wrong.
    if (beside === undefined) return setError("Say who you watch with first.");
    void doing(async () => (await api("POST", at, { name, with: beside, box }), go("/", true)));
  };
  const wrong = error && <p className="bad" role="alert">{error}</p>;
  if (!view) return error ? <Carton name="Popcornheads">{wrong}<A href="/" className="btn">Paste a link</A></Carton> : <Page><main><p className="wait">Loading</p></main></Page>;
  if (mine) {
    return (
      <Carton name={view.group}>
        <h2>Let this device in too</h2>
        {sent ? (
          <p role="status">We emailed a link to {mine.name}. Open it on this device.</p>
        ) : mine.hasEmail ? (
          <>
            <p>We'll email you a link. Open it on this device.</p>
            <button className="btn main tall" disabled={busy} onClick={() => doing(async () => (await api("POST", `${at}/email`, { person: mine.id }), setSent(true)))}>Email a link to {mine.name}</button>
          </>
        ) : (
          <p>You haven't added your email, so you need a link. On a device where you're already in, open Settings and tap Make a link for another device. Anyone else in the group can make one for you too.</p>
        )}
        {wrong}
        <div>
          <A href="/" className="link">Paste a link</A>
          <button className="link" style={{ display: "block" }} onClick={() => (setMine(null), setError(""))}>I'm someone else</button>
        </div>
      </Carton>
    );
  }
  const full = view.people.length >= BOXES.length;
  if (back || full) {
    return (
      <Carton name={view.group}>
        <h2>{back ? "Which one are you?" : "This group is full"}</h2>
        {!back && <p>{BOXES.length} people is the most. If you're one of them, tap your name.</p>}
        <div className="stack">
          {view.people.map((p) => (
            <button key={p.id} className="btn tall" style={{ justifyContent: "flex-start", gap: "1rem" }} onClick={() => (setMine(p), setSent(false), setError(""))}>
              <Box box={p.box} size="2.2rem" />
              <span style={{ minWidth: 0, overflowWrap: "break-word", textAlign: "left" }}>{p.name}</span>
            </button>
          ))}
        </div>
        {back && <button className="link" onClick={() => setBack(false)}>I haven't joined yet</button>}
      </Carton>
    );
  }
  return (
    <Carton name={view.group}>
      <h2>Add yourself</h2>
      <form className="stack" style={{ gap: "1.75rem" }} onSubmit={join}>
        <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" maxLength={30} autoComplete="given-name" required />}</Field>
        <PickBox value={box} taken={view.people} onPick={setBox} />
        <PickWith value={beside} others={view.people} onPick={setBeside} />
        <div className="stack">
          {wrong}
          <button className="btn main tall" disabled={busy}>Join</button>
          <button type="button" className="link" style={{ alignSelf: "center" }} onClick={() => (setBack(true), setError(""), scrollTo(0, 0))}>I've already joined</button>
        </div>
      </form>
    </Carton>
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
    <div className="wait" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Carton name="Popcornheads">
        <p>This link lets this device in, so you won't have to do it again.</p>
        <button className="btn main tall" disabled={busy} onClick={enter}>
          Let me in
        </button>
        {error && <p className="bad" role="alert">{error}</p>}
      </Carton>
    </div>
  );
}

/** Someone the server doesn't know. The Home Screen app on an iPhone can start out here even when Safari is signed in, and a link
 * tapped anywhere opens in Safari, so a link has to work pasted too. */
export function Out() {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const open = (e: FormEvent) => {
    e.preventDefault();
    const page = linkIn(link);
    if (page) go(page);
    else setError("That isn't a link to get in. Copy the whole link, then paste it here.");
  };
  return (
    <Carton name="Popcornheads">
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
    </Carton>
  );
}

export function Start() {
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [box, setBox] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ needsCode: boolean }>("GET", "/start").then((r) => setNeedsCode(r.needsCode), () => {});
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // Whoever starts it is usually in the time zone the nights are in, and Settings can change it.
      await api("POST", "/groups", { code, name, box, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
      go("/", true);
    } catch (x) {
      setError(messageOf(x));
      setBusy(false);
    }
  };
  return (
    <Page>
      <Back title="Start a group" />
      <main>
        <p>Just add yourself. You'll get a link to send, and everyone else adds themselves.</p>
        <form onSubmit={submit} className="stack" style={{ gap: "1.75rem" }}>
          <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" maxLength={30} autoComplete="given-name" required />}</Field>
          <PickBox value={box} taken={[]} onPick={setBox} />
          {needsCode && <Field label="Setup code" hint="The one you set on the server.">{(id) => <input id={id} type="password" value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" />}</Field>}
          {error && <p className="bad" role="alert">{error}</p>}
          <button className="btn main tall" disabled={busy}>Start the group</button>
        </form>
      </main>
    </Page>
  );
}
