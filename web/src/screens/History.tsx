import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Bars, Page, Sure, kindText, title } from "../ui.tsx";
import type { Past } from "../../../shared/types.ts";
import { listText } from "../../../shared/rules.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (on: string) => `${MONTHS[Number(on.slice(5, 7)) - 1]} ${on.slice(0, 4)}`;
const average = (p: Past) => {
  const n = Object.values(p.ratings);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
};

export function History() {
  const { s, name } = useApp();
  const names = (ids: string[]) => listText(ids.map((id) => (id === s.me.id ? "you" : name(id))));
  const [top, setTop] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const list = top ? [...s.history].sort((a, b) => average(b) - average(a)) : s.history;
  return (
    <Page tab="/history">
      <header className="top">
        <h1>History</h1>
        {s.history.length > 1 && (
          <div className="row">
            <button className="btn small" aria-pressed={!top} onClick={() => setTop(false)}>Newest</button>
            <button className="btn small" aria-pressed={top} onClick={() => setTop(true)}>Highest rated</button>
          </div>
        )}
        {s.history.length > 0 && <div className="key" aria-hidden="true">{s.people.map((p) => <span key={p.id}>{name(p.id)}</span>)}</div>}
      </header>
      <main style={{ paddingTop: "0.25rem" }}>
        <div>
          {list.map((p) => {
            const mine = p.ratings[s.me.id];
            const hidden = !mine && p.rated > 0;
            return (
              <div key={p.title.id}>
                <div className="past">
                  <div className="lines">
                    <h2>{p.title.name}</h2>
                    <span>{kindText(p.title)}</span>
                    {p.finishedOn && <span>{month(p.finishedOn)}</span>}
                    {p.missed.length > 0 && <span>Without {names(p.missed)}</span>}
                    {p.quit && <span>Stopped partway</span>}
                    {hidden && <span>{p.rated === 1 ? "1 rating" : `${p.rated} ratings`}, shown once you rate it</span>}
                    <button className="link" style={{ padding: 0, minHeight: "2.25rem", color: "var(--ink)" }} aria-expanded={open === p.title.id} onClick={() => setOpen(open === p.title.id ? null : p.title.id)} aria-label={`${mine ? "Change" : "Rate"} ${title(p.title)}`}>
                      {open === p.title.id ? "Close" : mine ? "Change" : "Rate it"}
                    </button>
                  </div>
                  <Bars ratings={p.ratings} unit={0.75} />
                </div>
                {open === p.title.id && <Edit p={p} close={() => setOpen(null)} />}
              </div>
            );
          })}
        </div>
        {!s.history.length && <p className="g">Nothing here yet. Add what you've already finished, and we'll tell you when there's a new season or a sequel.</p>}
        <div className="stack">
          <A href="/paste" className={`btn${s.history.length ? "" : " main"}`}>Paste a list of what you've finished</A>
          <A href="/add?to=past" className="btn">Add one at a time</A>
        </div>
      </main>
    </Page>
  );
}

function Edit({ p, close }: { p: Past; close: () => void }) {
  const { s, act, busy } = useApp();
  return (
    <div className="stack" style={{ padding: "0.875rem 0" }}>
      <div role="group" aria-label={`Your rating for ${title(p.title)}`} style={{ display: "flex", gap: "0.5rem" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className="btn" style={{ flex: 1, padding: 0 }} aria-pressed={p.ratings[s.me.id] === n} disabled={busy} onClick={async () => (await act(`/titles/${p.title.id}/rate`, { stars: n })) && close()}>{n}</button>
        ))}
      </div>
      <Sure ask="Remove it from History" warn={`This deletes ${title(p.title)} and everyone's ratings of it. It can't be undone.`} yes="Remove it" no="Keep it" onYes={() => void act(`/past/${p.title.id}/remove`)} />
    </div>
  );
}
