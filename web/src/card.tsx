import { type ReactNode, useState } from "react";
import { TitleAbout } from "./about.tsx";
import { useApp } from "./app.tsx";
import { Fix, useMissing, useNamed } from "./have.tsx";
import { Box, Sticker } from "./popcorn.tsx";
import { Facts, Name, Poster, Thumb, inLook, kindText, lengthText, lookOf } from "./ui.tsx";
import type { Release, Suggestion, Title } from "../../shared/types.ts";
import { copiesText, dayText, nightFor } from "../../shared/rules.ts";

// A show or a game in its own colors: on the shelf and among the suggestions.

/** `children` go under the picture and the words, across the whole card. */
export function Card({ t, first, on, wide, children, under }: { t: Pick<Title | Release | Suggestion, "name" | "art" | "wide" | "colors">; first?: ReactNode; on?: ReactNode; wide?: boolean; children: ReactNode; under?: ReactNode }) {
  return (
    <article className="card look" style={inLook(lookOf(t))}>
      {on}
      {wide && <Poster t={t} />}
      <div className="front">
        {!wide && <Thumb t={t} />}
        <div className="body">
          <Name>{t.name}</Name>
          <div className="lines">
            {first}
            {children}
          </div>
        </div>
      </div>
      {under && <div className="acts">{under}</div>}
    </article>
  );
}

/** An idea, with whoever added it sitting on top. What can be done with it opens underneath. */
export function Idea({ t, start }: { t: Title; start?: ReactNode }) {
  const { s, act, busy, person, name } = useApp();
  const missing = useMissing()(t);
  const people = useNamed();
  const copies = t.kind === "game" ? copiesText(t.copies, people) : [];
  const [open, setOpen] = useState(false);
  const adder = person(t.addedBy);
  const night = nightFor([s.night, s.after], t.id);
  // Asked straight away until you've said, since the others are waiting to hear whether you can play it.
  const ask = t.kind === "game" && !(s.me.id in t.copies);
  return (
    <Card
      t={t}
      first={kindText(t) && <span className="b">{kindText(t)}</span>}
      on={t.fromApp ? <Sticker>{t.kind === "game" ? "New sequel" : "New season"}</Sticker> : adder && <span className="sitting"><Box of={adder} size="3rem" /></span>}
      under={(t.hasAbout || ask || open) && (
        <>
          {t.hasAbout && <TitleAbout t={t} />}
          {(ask || open) && <Fix t={t} always={open} />}
          {open && !night && start}
          {open && !night && <button className="link" disabled={busy} onClick={() => void act(`/titles/${t.id}/out`, { out: !!t.notOut })}>{t.notOut ? "It's out" : "It isn't out yet"}</button>}
          {open && !night && (t.addedBy === s.me.id || t.addedBy === null) && <button className="link" disabled={busy} onClick={() => void act(`/titles/${t.id}/remove`)}>Remove it</button>}
        </>
      )}
    >
      <Facts
        rows={[
          ["Out", t.notOut && <span className="b">{t.notOut.on ? dayText(t.notOut.on, s.today) : "No date yet"}</span>],
          ["Length", lengthText(t)],
          ["On", t.whereOn],
          ["Copies", copies.length > 0 && copies.map((x) => <div key={x}>{x}</div>)],
          ["Set for", night && <span className="b">{dayText(night.on, s.today)}</span>],
          ["From", !t.fromApp && (t.addedBy === s.me.id ? "You" : t.addedBy && name(t.addedBy))],
          ["", missing && <span className="b">{missing}</span>],
        ]}
      />
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={`${open ? "Close" : start ? "Start or change" : "Change"} ${t.name}`}>{open ? "Close" : start ? "Start or change it" : "Change it"}</button>
    </Card>
  );
}
