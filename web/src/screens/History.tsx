import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Card } from "../card.tsx";
import { Box } from "../popcorn.tsx";
import { Page, Rate, Sure, kindText, moodOf, title } from "../ui.tsx";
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
    <Page tab="/history" lay="cards">
      <header className="top">
        <h1>History</h1>
        {s.history.length > 1 && (
          <div className="row fit">
            <button className="btn small" aria-pressed={!top} onClick={() => setTop(false)}>Newest</button>
            <button className="btn small" aria-pressed={top} onClick={() => setTop(true)}>Highest rated</button>
          </div>
        )}
      </header>
      <main style={{ gap: "2.25rem" }}>
        <div className="past">
          {list.map((p) => {
            const mine = p.ratings[s.me.id];
            const hidden = !mine && p.rated > 0;
            const said = s.talked.some((x) => x.title === p.title.id);
            const editing = open === p.title.id;
            return (
              <Card
                key={p.title.id}
                t={p.title}
                under={
                  <>
                    {mine && (
                      <div className="marks">
                        {s.people.filter((x) => !p.missed.includes(x.id) || x.id in p.ratings).map((x) => {
                          const n = p.ratings[x.id];
                          return (
                            <div key={x.id} className={n ? "" : "none"} role="img" aria-label={`${name(x.id)}: ${n ?? "not yet"}`}>
                              <Box of={x} mood={n ? moodOf(n) : "wait"} size="2.75rem" />
                              <span className="h">{n ?? ""}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {editing && <Edit p={p} close={() => setOpen(null)} />}
                    <div className="does">
                      <button className="link" aria-expanded={editing} onClick={() => setOpen(editing ? null : p.title.id)} aria-label={`${editing ? "Close" : mine ? "Change" : "Rate"} ${title(p.title)}`}>
                        {editing ? "Close" : mine ? "Change my rating" : "Rate it"}
                      </button>
                      {s.questions.some((x) => x.title === p.title.id) && <A href={`/questions/${p.title.id}`} className="link" aria-label={`Questions and guesses about ${title(p.title)}`}>Questions and guesses</A>}
                      {said && <A href={`/talk/${p.title.id}`} className="link" aria-label={`What everyone said during ${title(p.title)}`}>What everyone said</A>}
                    </div>
                  </>
                }
              >
                <span className="b">{kindText(p.title)}</span>
                {p.finishedOn && <span>{month(p.finishedOn)}</span>}
                {p.missed.length > 0 && <span>Without {names(p.missed)}</span>}
                {p.quit && <span>Stopped partway</span>}
                {hidden && <span>Rate it to see {p.rated === 1 ? "1 rating" : `${p.rated} ratings`}</span>}
              </Card>
            );
          })}
        </div>
        {!s.history.length && <p>Nothing here yet. Add what you've already finished, and we'll tell you when there's a new season or a sequel.</p>}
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
  const asked = s.questions.filter((q) => q.title === p.title.id);
  const lost = [title(p.title), "everyone's ratings of it", ...(s.talked.some((x) => x.title === p.title.id) ? ["what everyone said during it"] : []), ...(asked.length ? ["everyone's guesses about it"] : [])];
  return (
    <div className="note stack">
      <Rate label={`Your rating for ${title(p.title)}`} value={p.ratings[s.me.id]} disabled={busy} onPick={async (stars) => (await act(`/titles/${p.title.id}/rate`, { stars })) && close()} />
      <Sure ask="Remove it from History" warn={`This deletes ${listText(lost)}.${asked.some((q) => q.prize) ? " Prizes people have won stay theirs." : ""} It can't be undone.`} yes="Remove it" no="Keep it" onYes={() => void act(`/past/${p.title.id}/remove`)} />
    </div>
  );
}
