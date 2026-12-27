import { type CSSProperties, useEffect, useState } from "react";
import { api } from "./api.ts";
import { Box, Corn } from "./popcorn.tsx";
import { calm } from "./reveal.tsx";
import type { Person, State } from "../../shared/types.ts";

// The moment between signing in and the app: your own box lands, popcorn flies, and it fades into whatever comes next. It's drawn
// beside the page (main.tsx), not in the form, so it's still there while the page behind it changes.

/** How long it's shown before moving on, and how long it takes to fade, as in styles.css. */
const HOLD = 1500, FADE = 350;

interface Moment {
  me?: Person;
  then: () => unknown;
}
let show: (m: Moment) => void = () => {};

/** Says they're in, then does `then`, which is what shows the app. */
export async function welcome(then: () => unknown) {
  // Only for their name and box. Being signed in doesn't wait on it working.
  const me = await api<State>("GET", "/state").then((s) => s.me && s.people.find((p) => p.id === s.me.id), () => undefined);
  // Puts the keyboard away, so all of it can be seen.
  (document.activeElement as HTMLElement | null)?.blur();
  show({ me, then });
}

export function Welcome() {
  const [moment, setMoment] = useState<Moment | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    show = (m) => (setLeaving(false), setSkipped(false), setMoment(m));
  }, []);
  useEffect(() => {
    if (!moment) return;
    let gone = false;
    const hold = setTimeout(async () => {
      await moment.then();
      if (!gone) setLeaving(true);
    }, skipped ? 0 : HOLD);
    return () => {
      gone = true;
      clearTimeout(hold);
    };
    // A tap once it's leaving changes nothing: `then` has had its turn.
  }, [moment, skipped]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setMoment(null), FADE);
    return () => clearTimeout(t);
  }, [leaving]);
  // The same pieces every time it's drawn.
  const [spray] = useState(() =>
    Array.from({ length: 14 }, (_, i) => ({
      "--x": `${(i - 6.5) * 1.5 + (Math.random() - 0.5)}rem`,
      "--y": `${-6 - Math.random() * 8}rem`,
      "--r": `${(Math.random() - 0.5) * 540}deg`,
      "--t": `${0.8 + Math.random() * 0.4}s`,
      animationDelay: `${0.35 + Math.random() * 0.15}s`,
    }) as CSSProperties),
  );
  if (!moment) return null;
  const { me } = moment;
  return (
    <div className={leaving ? "welcome leaving" : "welcome"} onClick={() => !leaving && setSkipped(true)}>
      <div>
        {me && <Box of={me} size="100%" />}
        {!calm() && spray.map((style, i) => <span key={i} className="spray" style={style}><Corn popped v={i} flavor={me?.outfit.flavor} size="100%" outlined /></span>)}
      </div>
      <p role="status">
        <b>You're in</b>
        {me && <span>{me.name}</span>}
      </p>
    </div>
  );
}
