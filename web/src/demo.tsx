import { useState } from "react";
import { api, messageOf } from "./api.ts";
import { useAppIfIn } from "./app.tsx";
import { A, DEMO } from "./route.tsx";
import { Test } from "./testing.tsx";

// Getting in and out of the demo (server/src/demo.ts): the same app, with pretend people. It has addresses of its own, and going in or out
// loads the page again, so nothing on screen is left over from one in the other.

/** Starts a new one, and opens it on what there is to try. */
export function OpenDemo({ label, main }: { label: string; main?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      await api("POST", DEMO ? "" : "/demo");
      location.assign("/demo/try");
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  return (
    <>
      <button className={`btn${main ? " main" : ""}`} disabled={busy} onClick={start}>{label}</button>
      {error && <p className="bad" role="alert">{error}</p>}
    </>
  );
}

/** Along the top of every page in it, so it's never taken for the real group. */
export function DemoBar() {
  const app = useAppIfIn();
  return (
    <nav className="trying" aria-label="Demo">
      <span className="b">Demo</span>
      {app && <A href="/try">What to try</A>}
      {app && <Test />}
      <a href="/">Leave</a>
    </nav>
  );
}
