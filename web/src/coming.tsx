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
        const say = (can: boolean) => () => void act(`/nights/${n.id}/rsvp`, { can });
        return (
          <div key={n.id} className="also">
            <Thumb t={what} size="s" />
            <A href={titlePath(what)} className="tight">
              <h3>{dayText(n.on, s.today)}</h3>
              <span>{timeText(n.at)}</span>
              <span className="b">{title(what)}</span>
              <span>{out.length ? `${listText(out.map((p) => name(p.id)))} can't make it` : waiting.length ? `No answer from ${listText(waiting.map((p) => name(p.id)))}` : "Everyone is in"}</span>
            </A>
            <div className="row">
              <button className="btn" aria-pressed={mine === true} disabled={busy} onClick={say(true)}>I can make it</button>
              <button className="btn" aria-pressed={mine === false} disabled={busy} onClick={say(false)}>I can't</button>
            </div>
          </div>
        );
      })}
      <A href="/nights" className="btn">Pick nights</A>
    </section>
  );
}
