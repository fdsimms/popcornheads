import { useApp } from "./app.tsx";
import { titlePath } from "./opening.tsx";
import { A } from "./route.tsx";
import { monthText } from "../../shared/rules.ts";
import type { Title } from "../../shared/types.ts";

/** How far one that's waiting has got. */
const farText = (t: Title) =>
  t.kind === "game" ? (t.watched === 1 ? "1 night so far" : `${t.watched} nights so far`)
  : t.kind !== "show" ? null
  : t.episodes ? `${t.watched} of ${t.episodes} watched` : `${t.watched} watched`;

/**
 * What else is on, under the one up front, which keeps the picture and the scenery (the owner's choice, 28 December 2026, over a tab for
 * each and over equal cards side by side).
 */
export function AlsoOn() {
  const { s, act, busy } = useApp();
  if (!s.now && !s.aside.length) return null;
  return (
    <section className="stack">
      {s.aside.length > 0 && (
        <>
          <h2>Also on</h2>
          {s.aside.map((t) => (
            <div key={t.id} className="also">
              <A href={titlePath(t)} className="tight">
                <h3>{t.name}</h3>
                {farText(t) && <span>{farText(t)}</span>}
                {t.back && <span className="g">Back in {monthText(t.back)}</span>}
              </A>
              <button className="btn" disabled={busy} onClick={() => void act(`/titles/${t.id}/start`)} aria-label={s.now ? `Switch to ${t.name}` : `Put ${t.name} on Now`}>{s.now ? "Switch" : "Put it on Now"}</button>
            </div>
          ))}
        </>
      )}
      {s.now && <A href="/add?to=now" className="btn">Add another show or game</A>}
    </section>
  );
}
