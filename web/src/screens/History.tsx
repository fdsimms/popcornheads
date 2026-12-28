import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { PastCard } from "../past.tsx";
import { Page, kindText } from "../ui.tsx";
import type { Past } from "../../../shared/types.ts";
import { listText } from "../../../shared/rules.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (on: string) => `${MONTHS[Number(on.slice(5, 7)) - 1]} ${on.slice(0, 4)}`;
const average = (p: Past) => {
  const n = Object.values(p.ratings);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
};

/** Kept while something is opened from here, so coming back is to the same order. */
let byRating = false;

export function History() {
  const { s, name } = useApp();
  const names = (ids: string[]) => listText(ids.map((id) => (id === s.me.id ? "you" : name(id))));
  const [top, setTop] = useState(byRating);
  const sort = (rated: boolean) => setTop((byRating = rated));
  const list = top ? [...s.history].sort((a, b) => average(b) - average(a)) : s.history;
  return (
    <Page tab="/history" lay="cards">
      <header className="top">
        <h1>History</h1>
        {s.history.length > 1 && (
          <div className="row fit">
            <button className="btn small" aria-pressed={!top} onClick={() => sort(false)}>Newest</button>
            <button className="btn small" aria-pressed={top} onClick={() => sort(true)}>Highest rated</button>
          </div>
        )}
      </header>
      <main style={{ gap: "2.25rem" }}>
        <div className="past">
          {list.map((p) => {
            const mine = p.ratings[s.me.id];
            return (
              <PastCard key={p.title.id} p={p} rated={!!mine}>
                <span className="b">{kindText(p.title)}</span>
                {p.finishedOn && <span>{month(p.finishedOn)}</span>}
                {p.missed.length > 0 && <span>Without {names(p.missed)}</span>}
                {p.quit && <span>Stopped partway</span>}
                {!mine && <span className="link">Rate it{p.rated > 0 && ` to see ${p.rated === 1 ? "1 rating" : `${p.rated} ratings`}`}</span>}
              </PastCard>
            );
          })}
        </div>
        {!s.history.length && <p>Nothing here yet. Add shows and games you've finished to hear about new seasons and sequels.</p>}
        <div className="stack">
          <A href="/paste" className={`btn${s.history.length ? "" : " main"}`}>Paste a list of shows and games</A>
          <A href="/add?to=past" className="btn">Add one at a time</A>
        </div>
      </main>
    </Page>
  );
}
