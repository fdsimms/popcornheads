import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Art, Back, Page, colorOf, title } from "../ui.tsx";

/** The last thing finished that you haven't rated: rate it, see everyone's, then on to the next one's first night. */
export function Finale({ of }: { of?: string }) {
  const { s, act, busy, name } = useApp();
  // The same one all the way through: rating it takes it off the list of what there is to rate.
  const [first] = useState(s.toRate?.id);
  const id = of ?? first;
  const last = s.history.find((p) => p.title.id === id) ?? s.history.find((p) => p.finishedOn && !p.quit && !p.missed.includes(s.me.id));
  if (!last) {
    return (
      <Page>
        <Back title="Nothing to rate yet" />
        <main><p>When you finish a show or a game, you rate it here.</p></main>
      </Page>
    );
  }
  const t = last.title;
  const mine = last.ratings[s.me.id];
  const people = s.people.filter((p) => !last.missed.includes(p.id) || p.id in last.ratings);
  const others = last.rated - (mine ? 1 : 0);
  const picking = s.round && s.round.state !== "picked";
  const next = s.now && s.nights.length ? { href: "/nights", text: `Pick nights for ${s.now.name}` } : picking ? { href: "/vote", text: "Vote on what's next" } : { href: "/", text: "Back to Now" };
  return (
    <Page className="finale">
      <Art t={t} size="hero" />
      <main style={{ gap: "1rem" }}>
        <div className="tight">
          <h1>{t.kind === "show" || t.kind === "game" ? `You finished ${t.name}` : `How was ${t.name}?`}</h1>
          {t.season && <span>Season {t.season}</span>}
          <span role="status">{mine ? (last.rated < people.length ? `${last.rated} of ${people.length} have rated it` : "Everyone has rated it") : others ? `${others} of ${people.length} have rated it. You'll see theirs once you've given yours.` : "You'll see everyone else's rating once you've given yours."}</span>
        </div>
        <div className="scores" role="img" aria-label={mine ? people.map((p) => `${name(p.id)}: ${last.ratings[p.id] ?? "not yet"}`).join(", ") : "Ratings are hidden until you give yours"}>
          {people.map((p) => {
            const n = last.ratings[p.id];
            return (
              <div key={p.id}>
                <span className="n">{n ?? ""}</span>
                <i style={{ height: n ? `${n * 1.7}rem` : 6, background: n ? colorOf(p) : "var(--line)" }} />
                <span className="b">{name(p.id)}</span>
              </div>
            );
          })}
        </div>
        <div className="field" role="group" aria-label={`Your rating for ${title(t)}`}>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className="btn tall" style={{ flex: 1, padding: 0, fontSize: "1.25rem" }} aria-pressed={mine === n} disabled={busy} onClick={() => void act(`/titles/${t.id}/rate`, { stars: n })}>{n}</button>
            ))}
          </div>
          <div className="split g"><span>Didn't like it</span><span>Loved it</span></div>
        </div>
        <A href={next.href} className={`btn tall${mine ? " main" : ""}`}>{mine ? next.text : "Rate it later"}</A>
      </main>
    </Page>
  );
}
