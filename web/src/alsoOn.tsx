import { useApp } from "./app.tsx";
import { titlePath } from "./opening.tsx";
import { A } from "./route.tsx";
import { ICONS, Icon, Thumb } from "./ui.tsx";
import { backText } from "../../shared/rules.ts";
import type { Title } from "../../shared/types.ts";

/** How far one has got. */
const farText = (t: Title) =>
  t.kind === "game" ? (t.watched === 1 ? "1 session so far" : `${t.watched} sessions so far`)
  : t.kind !== "show" ? null
  : t.episodes ? `${t.watched} of ${t.episodes} watched` : `${t.watched} watched`;

/**
 * What else is on, under the one pinned to the top, which keeps the picture and the scenery (the owner's choice, 28 December 2026, over a
 * tab for each and over equal cards side by side). Shows and games have sections of their own, and so does what's on hiatus, whose cards
 * have no button (the owner's choices, 29 December 2026, over one list and over hiatus cards like the others).
 */
export function AlsoOn() {
  const { s, act, busy } = useApp();
  if (!s.now && !s.aside.length) return null;
  const on = s.aside.filter((t) => !t.hiatus), away = s.aside.filter((t) => t.hiatus);
  // With nothing pinned, there's nothing for these to be besides.
  const sections = [
    { head: s.now ? "Also watching" : "Watching", list: on.filter((t) => t.kind !== "game") },
    { head: s.now ? "Also playing" : "Playing", list: on.filter((t) => t.kind === "game") },
  ];
  return (
    <section className="stack">
      {sections.map(({ head, list }) => list.length > 0 && (
        <div key={head} className="stack">
          <h2>{head}</h2>
          {list.map((t) => (
            <div key={t.id} className="also">
              <Thumb t={t} size="s" />
              <A href={titlePath(t)} className="tight">
                <h3>{t.name}</h3>
                {farText(t) && <span>{farText(t)}</span>}
                {t.back && <span className="g">{backText(t.back, s.today)}</span>}
              </A>
              <button className="btn" disabled={busy} onClick={() => void act(`/titles/${t.id}/start`)} aria-label={`Pin ${t.name} to top`}>Pin to top</button>
            </div>
          ))}
        </div>
      ))}
      {away.length > 0 && (
        <div className="stack">
          <h2>On hiatus</h2>
          {away.map((t) => (
            <A key={t.id} href={titlePath(t)} className="also away">
              <Thumb t={t} size="s" />
              <span className="tight">
                <span className="h">{t.name}</span>
                {t.back && <span className="b">{backText(t.back, s.today)}</span>}
                {farText(t) && <span>{farText(t)}</span>}
              </span>
              <Icon d={ICONS.next} size={20} />
            </A>
          ))}
        </div>
      )}
      {s.now && <A href="/add?to=now" className="btn">Add another show or game</A>}
    </section>
  );
}
