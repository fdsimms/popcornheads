import { Answering } from "./answer.tsx";
import { useApp } from "./app.tsx";
import { titlePath } from "./opening.tsx";
import { A } from "./route.tsx";
import { Thumb, title } from "./ui.tsx";
import { dayText, listText, onList, timeText } from "../../shared/rules.ts";
import type { Night, State } from "../../shared/types.ts";

/** The next night that hasn't started, whatever it's for. It has the ticket on Now, and the front row shows its answers. */
export const nextNight = (s: State): Night | null => s.coming.find((n) => !n.begun) ?? null;

/** The nights after the next one, each with what it's for, and the way to pick more. */
export function ComingUp() {
  const { s, act, busy, name } = useApp();
  const later = s.coming.filter((n) => !n.begun).slice(1);
  if (!later.length && !(nextNight(s) && onList(s).length)) return null;
  return (
    <section className="stack">
      {later.length > 0 && <h2>Coming up</h2>}
      {later.map((n) => {
        const what = n.instead ?? n.of, mine = n.answers[s.me.id];
        const out = s.people.filter((p) => n.answers[p.id] === false), waiting = s.people.filter((p) => !(p.id in n.answers));
        const say = (can: boolean) => void act(`/nights/${n.id}/rsvp`, { can });
        return (
          <div key={n.id} className="also">
            <Thumb t={what} size="s" />
            <A href={titlePath(what)} className="tight">
              <h3>{dayText(n.on, s.today)}</h3>
              <span>{timeText(n.at)}</span>
              <span className="b">{title(what)}</span>
              <span>{out.length ? `${listText(out.map((p) => name(p.id)))} can't make it` : waiting.length ? `No answer from ${listText(waiting.map((p) => name(p.id)))}` : "Everyone is in"}</span>
              {/* The line above says so when everyone is in, or when you're one who can't. */}
              {mine && (out.length > 0 || waiting.length > 0) && <span>You're in</span>}
            </A>
            <Answering mine={mine} busy={busy} yes="I can make it" no="I can't" when={`${dayText(n.on, s.today)} at ${timeText(n.at)}`} say={say} side />
          </div>
        );
      })}
      <A href="/nights" className="btn">Pick nights</A>
    </section>
  );
}
