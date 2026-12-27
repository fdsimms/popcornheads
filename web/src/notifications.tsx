import { useEffect, useState } from "react";
import { messageOf } from "./api.ts";
import { useApp } from "./app.tsx";
import { app } from "./phone.ts";
import { canPush, needsHomeScreen, pushOnHere, turnOffPush, turnOnPush } from "./push.ts";
import { Rows } from "./settingsParts.tsx";

// In Settings: how you hear about votes, picks and nights, on this device and by email.

/** Whether this device has them on, for Settings' row and the page behind it. `on` is null until that's known. */
export function useNotifications() {
  const { s, say } = useApp();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const can = !!s.pushKey && canPush();
  useEffect(() => {
    // `ready` never settles where there's no worker, so only ask where there can be one.
    if (can) void pushOnHere().then(setOn, () => setOn(false));
  }, [can]);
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
  const now = !s.pushKey ? (s.me.emails ? "By email" : "Off") : can ? (on === null ? "" : on ? "On for this device" : "Off on this device") : "Not on this device";
  // Without a key the server has none to send, and without an email there's nowhere else for them to go.
  return { any: !!s.pushKey || !!s.me.email, can, on, busy, now, flip: () => void flip() };
}

/** `/settings/notifications` */
export function Notifications() {
  const { s, act, busy } = useApp();
  const here = useNotifications();
  const { email, emails } = s.me;
  return (
    <section className="stack">
      <p>Get notified about votes, picks, proposed nights and new seasons, with a reminder at 10 AM on the day of a night.</p>
      <Rows>
        {s.pushKey && (
          <div>
            <span className="lines">
              <span className="b">On this device</span>
              <span className="g">{here.can ? (here.on === null ? "\u00a0" : here.on ? "On" : "Off") : app ? "This app can't show notifications yet. For those, keep the one on your Home Screen that you added from Safari." : needsHomeScreen() ? "On an iPhone, add this app to your Home Screen first: tap Share, then Add to Home Screen. Open it from there, sign in with your email, and come back to this page." : "This browser can't show notifications."}</span>
            </span>
            {here.can && here.on !== null && <button type="button" className={`btn small${here.on ? "" : " main"}`} disabled={here.busy} onClick={here.flip}>{here.on ? "Turn off" : "Turn on"}</button>}
          </div>
        )}
        {email && (
          <div>
            <span className="lines">
              <span className="b">By email</span>
              <span className="g">{emails ? "When none of your devices has notifications on" : "Off"}</span>
            </span>
            <button type="button" className="btn small" disabled={busy} onClick={() => void act("/me", { emails: !emails })}>{emails ? "Turn off" : "Turn on"}</button>
          </div>
        )}
      </Rows>
    </section>
  );
}
