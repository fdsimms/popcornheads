import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { mailButton } from "../../shared/mail.ts";
import { api, messageOf } from "./api.ts";
import { app, appOpensApps } from "./phone.ts";
import { Corn } from "./popcorn.tsx";
import { Field } from "./ui.tsx";

/** An email, and the code that was sent to it. The server wants both again with whatever they're for. */
export interface Checked {
  email: string;
  emailCode: string;
}

/** How long a code is being checked before the answer shows. The server is quick enough that going straight on looks like nothing checked it. */
const CHECKING = 1100;

/** An iPad says it's a Mac, and only its touch screen gives it away. */
const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Opens the email the code went to, when the address says where that is. An older iPhone app can't, so it has no button. */
function OpenMail({ to }: { to: string }) {
  const button = app && !appOpensApps ? null : mailButton(to, iphone());
  if (!button) return null;
  // A website opens beside this page, never in place of it, or the box for the code is gone.
  return (
    <a className="btn" href={button.href} {...(button.href.startsWith("https:") && { target: "_blank", rel: "noreferrer" })}>
      {button.label}
    </a>
  );
}

/** The address a code is on its way to, for this page, until the code runs out. */
const waiting = {
  key: "code sent",
  get(): string {
    try {
      const { to, page, at } = JSON.parse(localStorage.getItem(this.key)!);
      return page === location.pathname && Date.now() - at < 15 * 60_000 ? to : "";
    } catch {
      return "";
    }
  },
  set(to: string, page = location.pathname) {
    try {
      if (to) localStorage.setItem(this.key, JSON.stringify({ to, page, at: Date.now() }));
      else localStorage.removeItem(this.key);
    } catch {
      // Storage is full or off. They can ask for another code.
    }
  },
};

/** Sends a code to an email that's known already, so an `EmailCode` with `remember` on `page` starts by asking for it. */
export async function codeFor(email: string, page: string) {
  await api("POST", "/code", { email });
  waiting.set(email, page);
}

/**
 * Asks for an email, sends it a code, and asks for that: for signing in, joining, starting a group and changing an address. `ask`
 * goes with the request for a code, and says why this address may have one. `onCode` does what it's for, and what it throws is shown.
 * With `remember`, going to read the email doesn't lose the place, even when the phone closes this page meanwhile.
 */
export function EmailCode({ ask = {}, label = "Your email", hint, first, remember, onCode }: { ask?: Record<string, unknown>; label?: string; hint?: string; first?: ReactNode; remember?: boolean; onCode: (c: Checked) => Promise<unknown> }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState(() => (remember ? waiting.get() : ""));
  const [code, setCode] = useState("");
  const [again, setAgain] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (sentTo) box.current?.focus();
  }, [sentTo]);
  const doing = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    setAgain(false);
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  const moveTo = (to: string) => {
    if (remember) waiting.set(to);
    setCode("");
    setSentTo(to);
  };
  const send = (to: string) => doing(async () => (await api("POST", "/code", { ...ask, email: to }), setAgain(to === sentTo), moveTo(to)));
  const check = (emailCode: string) =>
    doing(async () => {
      setChecking(true);
      try {
        await new Promise((done) => setTimeout(done, CHECKING));
        await onCode({ email: sentTo, emailCode });
        if (remember) waiting.set("");
      } finally {
        setChecking(false);
      }
    });
  const wrong = error && <p className="bad" role="alert">{error}</p>;
  if (!sentTo) {
    return (
      <form className="stack" style={{ gap: "1.75rem" }} onSubmit={(e: FormEvent) => (e.preventDefault(), void send(email.trim()))}>
        {first}
        <Field label={label} hint={hint}>{(id) => <input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. you@example.com" maxLength={200} autoComplete="email" autoCapitalize="none" required />}</Field>
        <div className="stack">
          {wrong}
          <button className="btn main tall" disabled={busy}>Email me a code</button>
        </div>
      </form>
    );
  }
  return (
    <form className="stack" onSubmit={(e) => (e.preventDefault(), void check(code))}>
      <p style={{ overflowWrap: "anywhere" }}>We emailed a code to <b>{sentTo}</b>.</p>
      <OpenMail to={sentTo} />
      <Field label="Code" hint="6 digits. If it isn't there in a minute, check your spam folder.">
        {(id) => (
          <input
            id={id}
            ref={box}
            className="code"
            value={code}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(digits);
              setError("");
              // The last digit is enough. Nobody has to find the button too.
              if (digits.length === 6 && digits !== code && !busy) void check(digits);
            }}
            inputMode="numeric"
            readOnly={checking}
            autoComplete="one-time-code"
            required
          />
        )}
      </Field>
      {wrong}
      {again && <p role="status">We sent a new code. The old one doesn't work anymore.</p>}
      <button className={`btn main tall${checking ? " checking" : ""}`} disabled={busy || code.length !== 6}>
        {checking ? (
          <>
            <span role="status">Checking code</span>
            {[0, 1, 2].map((i) => <Corn key={i} popped v={i} size="1.25rem" outlined />)}
          </>
        ) : (
          "Continue"
        )}
      </button>
      <div>
        <button type="button" className="link" disabled={busy} onClick={() => void send(sentTo)}>Send a new code</button>
        <button type="button" className="link" style={{ display: "block" }} disabled={busy} onClick={() => (moveTo(""), setError(""), setAgain(false))}>Use a different email</button>
      </div>
    </form>
  );
}
