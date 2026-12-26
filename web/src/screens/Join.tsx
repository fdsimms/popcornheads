import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../api.ts";
import { A, go, inside } from "../route.tsx";
import { BigBox, Box, Tub } from "../popcorn.tsx";
import { Back, Field, Name, Page } from "../ui.tsx";
import { PickBox, PickWith } from "../you.tsx";
import { type Checked, EmailCode } from "../email.tsx";
import type { JoinView, SignedIn, State } from "../../../shared/types.ts";
import { BOXES, freeBox } from "../../../shared/boxes.ts";

// Getting in: with an email and the code sent to it, whether that's to sign in, to join from an invite, or to start a group.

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

type Who = Extract<SignedIn, { which: unknown }>["which"];

/** Email, then code. The same for signing in and for joining: whether they're in the group already decides what comes next. */
function Door({ invite, hint, onIn, onJoin }: { invite?: string; hint: string; onIn: () => unknown; onJoin?: (c: Checked) => void }) {
  // Only when one email is in more than one group.
  const [which, setWhich] = useState<{ checked: Checked; people: Who } | null>(null);
  const [error, setError] = useState("");
  const enter = async (checked: Checked, person?: string) => {
    const r = await api<SignedIn>("POST", "/sign-in", { ...checked, invite, person });
    if ("ok" in r) await onIn();
    else if ("join" in r) onJoin?.(checked);
    else setWhich({ checked, people: r.which });
  };
  if (!which) return <EmailCode ask={{ invite }} hint={hint} remember onCode={enter} />;
  return (
    <div className="stack">
      <h2>Which one are you?</h2>
      {which.people.map((p) => (
        <button key={p.id} className="btn tall" style={{ justifyContent: "flex-start", gap: "1rem" }} onClick={() => enter(which.checked, p.id).catch((e) => setError(messageOf(e)))}>
          <Box box={p.box} size="2.2rem" />
          <span className="lines" style={{ textAlign: "left", overflowWrap: "anywhere" }}>
            <span>{p.name}</span>
            <span style={{ fontWeight: 400 }}>{p.group}</span>
          </span>
        </button>
      ))}
      {error && <p className="bad" role="alert">{error}</p>}
    </div>
  );
}

export function Join({ code }: { code: string }) {
  const at = `/join/${encodeURIComponent(code)}`;
  const [view, setView] = useState<JoinView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Their email, once it's been checked and turns out not to be in the group yet.
  const [checked, setChecked] = useState<Checked | null>(null);
  const [name, setName] = useState("");
  const [beside, setBeside] = useState<string | null>();
  const [box, setBox] = useState<number | null>(null);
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
  const join = async (e: FormEvent) => {
    e.preventDefault();
    // Not guessed: it decides whose turn it is and who can watch what, and it's easy to miss that it's wrong.
    if (beside === undefined) return setError("Say who you watch with first.");
    setBusy(true);
    setError("");
    try {
      await api("POST", at, { ...checked, name, with: beside, box });
      go("/", true);
    } catch (x) {
      setError(messageOf(x));
      await load().catch(() => {});
    }
    setBusy(false);
  };
  const wrong = error && <p className="bad" role="alert">{error}</p>;
  if (!view) return error ? <Carton name="Popcornheads">{wrong}<A href="/" className="btn">Sign in with your email</A></Carton> : <Page><main><p className="wait">Loading</p></main></Page>;
  if (!checked) {
    const full = view.people.length >= BOXES.length;
    return (
      <Carton name={view.group}>
        <h2>{full ? "This group is full" : "Join or sign in"}</h2>
        {full && <p>{BOXES.length} people is the most. If you're one of them, sign in.</p>}
        <Door invite={code} hint={full ? "Use the email you joined with." : "If you've already joined, this signs you in."} onIn={() => go("/", true)} onJoin={(c) => (setChecked(c), scrollTo(0, 0))} />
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
          <button type="button" className="link" style={{ alignSelf: "center" }} onClick={() => (setChecked(null), setError(""), scrollTo(0, 0))}>Use a different email</button>
        </div>
      </form>
    </Carton>
  );
}

/** A link that signs you in, from a message by email or from someone in the group. It waits for a tap, since some email apps open links by themselves to check them. */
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
        <p>Sign in on this device. You'll stay signed in.</p>
        <button className="btn main tall" disabled={busy} onClick={enter}>
          Sign in
        </button>
        {error && (
          <>
            <p className="bad" role="alert">{error}</p>
            <A href="/" className="btn">Sign in with your email</A>
          </>
        )}
      </Carton>
    </div>
  );
}

/** Someone the server doesn't know: signed out, or on a new device. The Home Screen app on an iPhone starts out here even when Safari is signed in. */
export function Out({ onIn }: { onIn: () => unknown }) {
  return (
    <Carton name="Popcornheads">
      <h2>Sign in</h2>
      <Door hint="Use the email you joined with." onIn={onIn} />
      <div className="stack">
        <p>New here? Open the invite link your group sent you.</p>
        <A href="/start" className="btn">
          Start a new group
        </A>
      </div>
    </Carton>
  );
}

export function Start() {
  const [needsCode, setNeedsCode] = useState(false);
  const [setup, setSetup] = useState("");
  const [name, setName] = useState("");
  const [box, setBox] = useState(0);
  useEffect(() => {
    api<{ needsCode: boolean }>("GET", "/start").then((r) => setNeedsCode(r.needsCode), () => {});
  }, []);
  // Whoever starts it is usually in the time zone the nights are in, and Settings can change it.
  const start = async (c: Checked) => (await api("POST", "/groups", { ...c, setup, name, box, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }), go("/", true));
  return (
    <Page>
      <Back title="Start a group" />
      <main>
        <p>Add yourself first. Then you'll get a link to send so everyone else can join.</p>
        <EmailCode
          ask={{ setup }}
          hint="You'll sign in with it on your other devices."
          onCode={start}
          first={
            <>
              <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" maxLength={30} autoComplete="given-name" required />}</Field>
              <PickBox value={box} taken={[]} onPick={setBox} />
              {needsCode && <Field label="Setup code" hint="The one you set on the server.">{(id) => <input id={id} type="password" value={setup} onChange={(e) => setSetup(e.target.value)} required autoComplete="off" />}</Field>}
            </>
          }
        />
      </main>
    </Page>
  );
}
