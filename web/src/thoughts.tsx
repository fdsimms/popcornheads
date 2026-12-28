import { type FormEvent, type ReactNode, useState } from "react";
import { useApp } from "./app.tsx";
import { Boxes } from "./asking.tsx";
import { heartD } from "./draw.ts";
import { Ranks, Stars } from "./past.tsx";
import { Speech } from "./speech.tsx";
import { Field, Rate, moodOf, title } from "./ui.tsx";
import type { Past, Person } from "../../shared/types.ts";
import { MOST_LINE, listText } from "../../shared/rules.ts";

// What everyone thought of something that's finished, on its page (screens/Title.tsx): what they gave it, a line each, and their favorite episodes.
// All of it waits until you've rated it (`pastView`, server/src/views.ts).

/** One line to write or change. `extra` goes over it. */
export function Line({ label, value, example, save, close, extra, focus }: { label: string; value: string; example: string; save: (words: string) => Promise<unknown>; close: () => void; extra?: ReactNode; focus?: boolean }) {
  const { busy } = useApp();
  const [words, setWords] = useState(value);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (words.trim() === value || (await save(words))) close();
  };
  return (
    <form className="note stack" onSubmit={send}>
      {extra}
      <Field label={label} optional>{(id) => <textarea id={id} autoFocus={focus} rows={3} value={words} onChange={(e) => setWords(e.target.value)} placeholder={example} maxLength={MOST_LINE} />}</Field>
      <div className="row">
        <button className="btn main" disabled={busy}>Save</button>
        <button type="button" className="btn" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

/** Somewhere to write your line, before you have: it looks like the box that a tap on it opens. */
export const SayBox = ({ onClick }: { onClick: () => void }) => <button type="button" className="say-box" onClick={onClick}>Say something about it</button>;

/** What's open to change: your line, from the box you write it in, or your rating, from under your popcorn. */
export type Writing = "line" | "rating" | null;

/** Everyone who was there for it, or has rated it since. */
const thereFor = (p: Past, people: Person[]) => people.filter((x) => !p.missed.includes(x.id) || x.id in p.ratings);
/** Until somebody has said something there's only what they gave it, so they stand in front of the picture as they do on its card. */
export function Standing({ p, change }: { p: Past; change: () => void }) {
  const { s, me } = useApp();
  return me.id in p.ratings && !Object.keys(p.lines ?? {}).length ? <Ranks p={p} there={thereFor(p, s.people)} change={change} /> : null;
}

export function Thoughts({ p, writing, write }: { p: Past; writing: Writing; write: (w: Writing) => void }) {
  const { s, act, busy, name, me } = useApp();
  const t = p.title, lines = p.lines ?? {}, mine = p.ratings[me.id];
  const rate = (stars: number) => act(`/titles/${t.id}/rate`, { stars });
  if (!mine) {
    return (
      <section className="stack">
        <h2>What did you think?</h2>
        <Rate label={`Your rating for ${title(t)}`} value={undefined} disabled={busy} onPick={(n) => void rate(n)} />
        {p.rated > 0 && <span>Rate it to see {p.rated === 1 ? "1 rating" : `${p.rated} ratings`}</span>}
      </section>
    );
  }
  const there = thereFor(p, s.people), all = [...there].sort((a, b) => +(b.id === me.id) - +(a.id === me.id));
  const waiting = there.filter((x) => !(x.id in p.ratings)).map((x) => name(x.id));
  const said = Object.keys(lines).length > 0;
  const form = writing && (
    <Line
      label="Say something about it" value={lines[me.id] ?? ""} example="e.g. I'd watch it again tomorrow" close={() => write(null)} focus={writing === "line"}
      save={(line) => act(`/titles/${t.id}/line`, { line })}
      extra={<Rate label={`Your rating for ${title(t)}`} value={mine} disabled={busy} onPick={(n) => void rate(n)} />}
    />
  );
  return (
    <section className="stack">
      {said && <h2>What everyone thought</h2>}
      {said && all.map((x) => {
        const n = p.ratings[x.id];
        return (
          <Speech key={x.id} who={x} mood={n ? moodOf(n) : "wait"} dim={!n}>
            <span className="said-by">
              <span className="b">{name(x.id)}</span>
              {n ? <Stars n={n} who={x} /> : <span>Not rated</span>}
            </span>
            {lines[x.id] && <span>{lines[x.id]}</span>}
          </Speech>
        );
      })}
      {form || (
        <div className="tight">
          {lines[me.id] ? <button className="link" onClick={() => write("line")}>Change what you said</button> : <SayBox onClick={() => write("line")} />}
          {!lines[me.id] && waiting.length > 0 && <span className="say-note">{listText(waiting)} can see it after rating it</span>}
          {/* With nothing said yet, this is under your popcorn instead (`Standing`). */}
          {!lines[me.id] && said && <button className="link" onClick={() => write("rating")}>Change my rating</button>}
        </div>
      )}
    </section>
  );
}

/** "Your and Gus's favorite". */
export function favoriteText(ids: string[], me: string, name: (id: string) => string) {
  const others = listText(ids.filter((id) => id !== me).map(name));
  return `${ids.includes(me) ? (others ? "Your and " : "Your") : ""}${others && `${others}'s`} favorite`;
}

/** Everyone's favorite episodes, and a heart for each of yours. `nameOf` is what an episode is called to somebody who may not have seen it. */
export function Favorites({ p, nameOf }: { p: Past; nameOf: (n: number) => string }) {
  const { s, act, busy, me } = useApp();
  const t = p.title, hearts = p.hearts ?? {}, mine = hearts[me.id] ?? [];
  const last = p.quit ? t.watched : (t.episodes ?? 0);
  const picked = [...new Set(Object.values(hearts).flat())];
  // A long season is only the ones with a heart, until you ask for all of it.
  const long = last > 12;
  const [open, setOpen] = useState(!picked.length && !long);
  if (t.kind !== "show" || last < 2 || !(me.id in p.ratings)) return null;
  const all = open || !long;
  const list = Array.from({ length: last }, (_, i) => i + 1).filter((n) => all || picked.includes(n));
  const row = (n: number) => {
    const on = mine.includes(n);
    return (
      <li key={n}>
        <button type="button" aria-pressed={on} disabled={busy} onClick={() => void act(`/titles/${t.id}/heart`, { episode: n, on: !on })}>
          <b className="h">{n}</b>
          <span className="b">{nameOf(n)}</span>
          <Boxes of={s.people.filter((x) => x.id !== me.id && hearts[x.id]?.includes(n))} />
          <svg className="heart" viewBox="0 0 24 24" aria-hidden="true"><path d={heartD(12, 12.6, 8.6)} /></svg>
        </button>
      </li>
    );
  };
  return (
    <section className="stack">
      <h2>Favorite episodes</h2>
      {list.length > 0 && <ol className="eps">{list.map(row)}</ol>}
      {long && (!open ? <button className={mine.length ? "link" : "btn"} onClick={() => setOpen(true)}>{mine.length ? "Change my favorites" : "Pick your favorites"}</button> : picked.length > 0 && <button className="link" onClick={() => setOpen(false)}>Done</button>)}
    </section>
  );
}
