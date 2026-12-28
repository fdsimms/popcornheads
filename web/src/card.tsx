import type { ReactNode } from "react";
import { useApp } from "./app.tsx";
import { Fix, useMissing, useNamed } from "./have.tsx";
import { Cobweb, Curtain, Sitter } from "./lively.tsx";
import { Opens } from "./opening.tsx";
import { Sticker } from "./popcorn.tsx";
import { Facts, Name, Poster, Thumb, inLook, kindText, lengthText, lookOf } from "./ui.tsx";
import type { Release, Suggestion, Title } from "../../shared/types.ts";
import { VOTE_SAYS, copiesText, dayText, dustyWeeks, nightFor } from "../../shared/rules.ts";

// A show or a game in its own colors: on the shelf and among the suggestions.

/** `children` go under the picture and the words, across the whole card. A tap anywhere on it opens the page for `opens`, if it has one, or `to`. */
export function Card({ t, opens, to, first, on, over, wide, children, under }: { opens?: Pick<Title, "id" | "kind" | "name" | "season">; to?: string; t: Pick<Title | Release | Suggestion, "name" | "art" | "wide" | "colors">; first?: ReactNode; on?: ReactNode; /** Over its picture. */ over?: ReactNode; wide?: boolean; children: ReactNode; under?: ReactNode }) {
  return (
    <article className="card look" data-title={opens?.id} style={inLook(lookOf(t))}>
      {opens && <Opens t={opens} to={to} />}
      {on}
      {wide && <Poster t={t} />}
      <div className="front">
        {!wide && <Thumb t={t} />}
        {over}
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

/** An idea, with whoever added it sitting on top, and your own vote while one is open. What can be done with it is on its page (screens/Title.tsx). */
export function Idea({ t }: { t: Title }) {
  const { s, person, name } = useApp();
  const missing = useMissing()(t);
  const people = useNamed();
  const copies = t.kind === "game" ? copiesText(t.copies, people) : [];
  const adder = person(t.addedBy);
  const night = nightFor([s.night, s.after], t.id);
  // Asked straight away until you've said, since the others are waiting to hear whether you can play it.
  const ask = t.kind === "game" && !(s.me.id in t.copies);
  const waiting = dustyWeeks(t, s.today);
  const voting = s.round?.state === "voting" && s.round.options.some((o) => o.id === t.id) ? s.round : null;
  return (
    <Card
      t={t} opens={t}
      over={t.notOut && !t.art && <Curtain on={t.notOut.on} today={s.today} name={t.name} />}
      first={kindText(t) && <span className="b">{kindText(t)}</span>}
      on={<>
        {waiting !== null && <Cobweb />}
        {t.fromApp ? <Sticker>{t.kind === "game" ? "New sequel" : "New season"}</Sticker> : adder && <Sitter who={adder} says={adder.id === s.me.id ? "Your idea" : `${adder.name}'s idea`} label={`Throw popcorn from ${adder.id === s.me.id ? "your" : `${adder.name}'s`} popcornhead`} />}
      </>}
      under={ask && <Fix t={t} />}
    >
      <Facts
        rows={[
          ["Out", t.notOut && <span className="b">{t.notOut.on ? dayText(t.notOut.on, s.today) : "No date yet"}</span>],
          ["Length", lengthText(t)],
          ["On", t.whereOn],
          ["Copies", copies.length > 0 && copies.map((x) => <div key={x}>{x}</div>)],
          ["Waiting", waiting !== null && `${waiting} weeks`],
          ["Set for", night && <span className="b">{dayText(night.on, s.today)}</span>],
          ["Your vote", voting && <span className="b">{voting.mine[t.id] ? VOTE_SAYS[voting.mine[t.id]!] : "No answer"}</span>],
          // Only when there's nobody to sit on top and say it.
          ["From", !t.fromApp && !adder && t.addedBy && name(t.addedBy)],
          ["", missing && <span className="b">{missing}</span>],
        ]}
      />
    </Card>
  );
}
