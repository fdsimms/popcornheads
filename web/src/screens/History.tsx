import { useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { PastCard } from "../past.tsx";
import { Page, kindText } from "../ui.tsx";
import type { Past } from "../../../shared/types.ts";
import { byShow, listText } from "../../../shared/rules.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (on: string) => `${MONTHS[Number(on.slice(5, 7)) - 1]} ${on.slice(0, 4)}`;
const average = (p: Past) => {
  const n = Object.values(p.ratings);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
};

/** Kept while something is opened from here, so coming back is to the same order, with each show's card on the season it was on. */
let byRating = false;
const picked = new Map<string, string>();

export function History() {
  const { s } = useApp();
  const [top, setTop] = useState(byRating);
  const sort = (rated: boolean) => {
    // Where a show is goes by its newest season, or its best one, so that's the one its card is on again.
    if (rated !== top) picked.clear();
    setTop((byRating = rated));
  };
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
          {byShow(list).map((all) => <Finished key={`${top} ${all[0].title.show ?? all[0].title.id}`} all={all} />)}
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

/**
 * The card for something they've finished. A show has one however many seasons of it are here, with a button for each that changes what's on it (the
 * owner's choice, 28 December 2026, over one that unfolds into a list of them and over a slim row). `all` is those seasons, the one it starts on first.
 */
function Finished({ all }: { all: Past[] }) {
  const { s, name } = useApp();
  const names = (ids: string[]) => listText(ids.map((id) => (id === s.me.id ? "you" : name(id))));
  const show = all[0].title.show ?? "";
  const [id, setId] = useState(picked.get(show));
  // The one it was on may have been removed since.
  const p = all.find((x) => x.title.id === id) ?? all[0], mine = p.ratings[s.me.id];
  const pick = (to: string) => {
    picked.set(show, to);
    setId(to);
  };
  return (
    <PastCard p={p} rated={!!mine}>
      {all.length > 1 ? <WhichSeason all={all} on={p} pick={pick} /> : <span className="b">{kindText(p.title)}</span>}
      {p.finishedOn && <span>{month(p.finishedOn)}</span>}
      {p.missed.length > 0 && <span>Without {names(p.missed)}</span>}
      {p.quit && <span>Stopped partway</span>}
      {!mine && <span className="link">Rate it{p.rated > 0 && ` to see ${p.rated === 1 ? "1 rating" : `${p.rated} ratings`}`}</span>}
    </PastCard>
  );
}

/** A button for each season, in one row that scrolls when there are more than fit. */
function WhichSeason({ all, on, pick }: { all: Past[]; on: Past; pick: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  /** How far down the window the row was when a button in it was tapped. */
  const was = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = row.current!, it = el.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    const still = was.current === null || matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: it.offsetLeft - (el.clientWidth - it.offsetWidth) / 2, behavior: still ? "auto" : "smooth" });
    // One that's rated has everyone's popcornheads over the row and one that isn't doesn't, so the page moves instead of the buttons.
    if (was.current !== null) scrollBy({ top: el.getBoundingClientRect().top - was.current, behavior: "instant" });
    was.current = null;
  }, [on.title.id]);
  return (
    <div className="which-season" role="group" aria-label="Season" ref={row}>
      {[...all].sort((a, b) => (a.title.season ?? 0) - (b.title.season ?? 0)).map((x) => (
        <button
          key={x.title.id} className="btn small" aria-pressed={x === on} aria-label={`${kindText(x.title)}${x.quit ? ", stopped partway" : ""}`}
          onClick={() => {
            if (x === on) return;
            was.current = row.current!.getBoundingClientRect().top;
            pick(x.title.id);
          }}
        >
          {x === on ? kindText(x.title) : (x.title.season ?? kindText(x.title))}
        </button>
      ))}
    </div>
  );
}
