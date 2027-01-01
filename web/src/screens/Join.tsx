import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../api.ts";
import { GroupButton } from "../groups.tsx";
import { A, go, inside } from "../route.tsx";
import { BigBox, Tub } from "../popcorn.tsx";
import { Throwing } from "../throwing.tsx";
import { Back, Field, Name, Page } from "../ui.tsx";
import { CartonWait } from "../waiting.tsx";
import { PickWith } from "../you.tsx";
import { welcome } from "../welcome.tsx";
import { type Checked, EmailCode } from "../email.tsx";
import type { JoinView, Membership, SignedIn, State } from "../../../shared/types.ts";
import { BOXES } from "../../../shared/boxes.ts";

/** Somebody who has to add themselves to this group, until their code runs out: an iPhone drops a page that's left for a moment, and the code can't be typed in again. */
const adding = {
  key: "adding myself",
  get(code: string): { checked: Checked; name: string } | null {
    try {
      const { at, of, ...rest } = JSON.parse(sessionStorage.getItem(this.key)!);
      return of === code && Date.now() - at < 15 * 60_000 ? rest : null;
    } catch {
      return null;
    }
  },
  set(code: string, checked: Checked | null, name = "") {
    try {
      const at = this.get(code) ? JSON.parse(sessionStorage.getItem(this.key)!).at : Date.now();
      if (checked) sessionStorage.setItem(this.key, JSON.stringify({ of: code, at, checked, name }));
      else sessionStorage.removeItem(this.key);
    } catch {
      // Storage is off. It's only lost if this page is.
    }
  },
};

// Getting in: with an email and the code sent to it, whether that's to sign in, to join from an invite, or to start a group.

/** The page is a box of popcorn, or has one beside the form when there's room. One name on the front: a group is often called the same as the app, so it's never both. */
export function Carton({ name, sub = "Decide together what to watch or play next, and when.", children }: { name: string; sub?: string; children: ReactNode }) {
  return (
    <Page lay="out">
      <main className="carton">
        <div className="tub">
          <BigBox />
          <Tub />
          <div className="panel front">
            <Name as="h1" most={2.6}>{name}</Name>
            <p>{sub}</p>
          </div>
        </div>
        <div className="panel dark">{children}</div>
      </main>
      <Throwing />
    </Page>
  );
}

/** Email, then code. The same for signing in and for joining: whether they're in the group already decides what comes next. */
function Door({ invite, as, hint, onIn, onJoin }: { invite?: string; /** Who they've said they are already, when that was picked before this. */ as?: string | null; hint: string; onIn: () => unknown; onJoin?: (c: Checked) => void }) {
  // Only when one email is in more than one group.
  const [which, setWhich] = useState<{ checked: Checked; groups: Membership[] } | null>(null);
  const [error, setError] = useState("");
  const enter = async (checked: Checked, person = as) => {
    const r = await api<SignedIn>("POST", "/sign-in", { ...checked, invite, person });
    if ("ok" in r) await welcome(onIn);
    else if ("join" in r) onJoin?.(checked);
    else setWhich({ checked, groups: r.which });
  };
  if (!which) return <EmailCode ask={{ invite }} hint={hint} remember onCode={enter} />;
  return (
    <div className="stack">
      <h2>Which group?</h2>
      <p>You can switch to the others in Settings.</p>
      {which.groups.map((g) => <GroupButton key={g.id} of={g} onClick={() => void enter(which.checked, g.id).catch((e) => setError(messageOf(e)))} />)}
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
  const [was] = useState(() => adding.get(code));
  const [checked, setChecked] = useState<Checked | null>(was?.checked ?? null);
  const [name, setName] = useState(was?.name ?? "");
  useEffect(() => adding.set(code, checked, name), [code, checked, name]);
  const [beside, setBeside] = useState<string | null>();
  const load = useCallback(async () => setView(await api<JoinView>("GET", at)), [at]);
  useEffect(() => {
    load().catch((e) => setError(messageOf(e)));
    // Someone who's in already and taps the invite again.
    api<State>("GET", "/state").then((s) => s.group.inviteUrl.endsWith(`/${code}`) && go("/", true), () => {});
  }, [load, code]);
  const join = async (e: FormEvent) => {
    e.preventDefault();
    // Not guessed: it decides whose turn it is and who can watch what, and it's easy to miss that it's wrong.
    if (beside === undefined) return setError("Say who watches on your TV first.");
    setBusy(true);
    setError("");
    try {
      await api("POST", at, { ...checked, name, with: beside });
      adding.set(code, null);
      go("/box?new", true);
    } catch (x) {
      setError(messageOf(x));
      await load().catch(() => {});
    }
    setBusy(false);
  };
  const wrong = error && <p className="bad" role="alert">{error}</p>;
  if (!view) return error ? <Carton name="Popcornheads">{wrong}<A href="/" className="btn">Sign in with your email</A></Carton> : <CartonWait />;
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

/** A link that signs you in, from a message by email or from someone in the group. It waits for a tap, since some email apps open links by themselves to check them. `as` is who it's for, in a message. */
export function In({ token, as, to }: { token: string; as: string | null; to: string | null }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Already in on this device, which is usual for a link in an email: straight to what it's about, in the group it's from. A guest isn't in the group, so
  // they still have to, and so does somebody who isn't signed in to that one here.
  useEffect(() => {
    const straight = async () => {
      const s = await api<State>("GET", "/state");
      if (s.visit) return;
      if (as && s.me.id !== as) await api("POST", "/switch", { person: as });
      go(inside(to), true);
    };
    straight().catch(() => {});
  }, [as, to]);
  const enter = async () => {
    setBusy(true);
    setError("");
    try {
      await api("POST", "/in", { token });
      await welcome(() => go(inside(to), true));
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
export function Out({ onIn, more, as }: { onIn: () => unknown; /** For someone who's in a group here already, and is getting into another. */ more?: boolean; as?: string | null }) {
  return (
    <Carton name="Popcornheads">
      <h2>{more ? "Sign in to another group" : "Sign in"}</h2>
      <Door hint={more ? "Use the email you joined that group with." : "Use the email you joined with."} as={as} onIn={onIn} />
      <div className="stack">
        <p>New here? Open the invite link your group sent you.</p>
        <A href="/start" className="btn">
          Start a new group
        </A>
        {more && <A href="/settings/groups" className="link" style={{ alignSelf: "center" }}>Cancel</A>}
      </div>
    </Carton>
  );
}
/** `/sign-in`, from Settings. `as` is who they are in the group they tapped there, and its code is on the way by now. */
export const SignIn = ({ as }: { as: string | null }) => <Out more as={as} onIn={() => go("/", true)} />;

export function Start() {
  const [needsCode, setNeedsCode] = useState(false);
  const [setup, setSetup] = useState("");
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  useEffect(() => {
    api<{ needsCode: boolean }>("GET", "/start").then((r) => setNeedsCode(r.needsCode), () => {});
  }, []);
  // Whoever starts it is usually in the time zone the nights are in, and Settings can change it.
  const start = async (c: Checked) => (await api("POST", "/groups", { ...c, setup, name, group, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }), welcome(() => go("/box?new", true)));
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
              <Field label="What the group is called" optional hint="You can change it later in Settings.">{(id) => <input id={id} value={group} onChange={(e) => setGroup(e.target.value)} placeholder="e.g. Movie night" maxLength={40} autoComplete="off" />}</Field>
              {needsCode && <Field label="Setup code" hint="The one you set on the server.">{(id) => <input id={id} type="password" value={setup} onChange={(e) => setSetup(e.target.value)} required autoComplete="off" />}</Field>}
            </>
          }
        />
      </main>
    </Page>
  );
}
