import { type CSSProperties, useState } from "react";
import { useApp } from "./app.tsx";
import { A } from "./route.tsx";
import { talkPath } from "./saying.tsx";
import { Speech } from "./speech.tsx";
import { favoriteText } from "./thoughts.tsx";
import { Boxes } from "./asking.tsx";
import type { Loud, Past } from "../../shared/types.ts";
import { dayText } from "../../shared/rules.ts";
import { clockText } from "../../shared/together.ts";

/**
 * How much was said and thrown during each episode, on the page of something they watched here (the owner's choice, 28 December 2026: what everyone
 * thought first and this under it, over a ticket for each night and over this first). Bars without a number, since pieces of popcorn are what someone
 * thinks of something and never a count. The server only sends the episodes you've seen (`loudIn`, server/src/titles.ts).
 */
export function LoudEpisodes({ p, loud, nameOf, back }: { p: Past; loud: Loud[]; nameOf: (n: number) => string; back: string }) {
  const { s, name, person, me } = useApp();
  const most = Math.max(...loud.map((x) => x.much));
  const [picked, setPicked] = useState<number | null>(null);
  const on = loud.find((x) => x.episode === picked) ?? loud.find((x) => x.much === most);
  // With only a couple there's nothing to compare, and all of them can be read from the link under this.
  if (!on || loud.length < 3) return null;
  const t = p.title, by = person(on.said?.by ?? null);
  const talk = s.talked.find((x) => x.title === t.id && x.episode === on.episode);
  const fans = s.people.filter((x) => p.hearts?.[x.id]?.includes(on.episode));
  return (
    <section className="stack">
      <h2>How loud you all got</h2>
      <span>Tap an episode</span>
      <div className="louds" role="group" aria-label="Episodes">
        {loud.map((x) => (
          <button key={x.episode} type="button" aria-label={`Episode ${x.episode}`} aria-pressed={x === on} onClick={() => setPicked(x.episode)}>
            <i style={{ "--much": Math.max(0.06, x.much / most) } as CSSProperties} />
            <span className="h">{x.episode}</span>
          </button>
        ))}
      </div>
      <div className="note stack loudest" aria-live="polite">
        <div className="tight">
          <h3>{nameOf(on.episode)}</h3>
          {talk && <span>{dayText(talk.on, s.today)}</span>}
          <span>Loudest at {clockText(on.at)}</span>
        </div>
        {on.said && by && <Speech who={by} size="3rem"><span className="b">{name(by.id)}</span><span>{on.said.words}</span></Speech>}
        {fans.length > 0 && <div className="fans"><Boxes of={fans} /><span className="b">{favoriteText(fans.map((x) => x.id), me.id, name)}</span></div>}
        <A href={`${talkPath(t, on.episode)}?${new URLSearchParams({ back })}`} className="btn main">Read the chat</A>
      </div>
    </section>
  );
}
