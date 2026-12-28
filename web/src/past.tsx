import type { ReactNode } from "react";
import { useApp } from "./app.tsx";
import { Opens } from "./opening.tsx";
import { Box, Corn } from "./popcorn.tsx";
import { Backdrop } from "./scenery.tsx";
import { StillScene } from "./still.tsx";
import { Name, Poster, inLook, lookOf, moodOf } from "./ui.tsx";
import type { Past, Person } from "../../shared/types.ts";

/**
 * A card in History: its picture across the top, everyone's boxes standing in front of the bottom of it with what they gave it popped
 * underneath, then what it is (the owner's choice, 27 December 2026, over popcorn towers and a ticket stub with the average).
 * When it was left with scenery, that whole scene is there in place of the picture, with the boxes standing in it (the owner's choice,
 * 27 December 2026, over a link to it alone).
 * `rated` is false until you've rated it, and then nobody's box is here. A tap anywhere on it opens its page (screens/Title.tsx), which has everything there is to do with it.
 */
export function PastCard({ p, rated, children }: { p: Past; rated: boolean; children: ReactNode }) {
  const { s } = useApp();
  const there = s.people.filter((x) => !p.missed.includes(x.id) || x.id in p.ratings);
  const { scene } = p;
  return (
    <article className="card look past-card" data-title={p.title.id} style={inLook(lookOf(p.title))}>
      <Opens t={p.title} />
      {scene ? (
        <Poster t={p.title} back={<Backdrop of={scene.background} light={scene.light} />}>
          <StillScene background={scene.background} light={scene.light} things={scene.things} boxes={rated ? there.map((x) => ({ id: x.id, box: <Ranked p={p} x={x} />, none: !p.ratings[x.id] })) : []} />
        </Poster>
      ) : <Poster t={p.title} />}
      {rated && <Ranks p={p} there={there} under={!!scene} />}
      <div className="what">
        <Name>{p.title.name}</Name>
        <div className="lines">{children}</div>
      </div>
    </article>
  );
}

const Ranked = ({ p, x }: { p: Past; x: Person }) => <Box of={x} mood={p.ratings[x.id] ? moodOf(p.ratings[x.id]) : "wait"} size="100%" />;
/** What somebody gave something, as popcorn. */
export const Stars = ({ n, who }: { n: number; who: Person }) => <span className="kernels" role="img" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((k) => <Corn key={k} popped={k <= n} v={k} flavor={who.outfit.flavor} />)}</span>;
/** Everyone who was there in front of the bottom of its picture, each over what they gave it. `under` is only the words, for when they're up in a scene. */
export function Ranks({ p, there, under, change }: { p: Past; there: Person[]; under?: boolean; change?: () => void }) {
  const { name, me } = useApp();
  return (
    <div className={`ranks${there.length > 3 ? " many" : ""}${under ? " under" : ""}`}>
      {there.map((x) => {
        const n = p.ratings[x.id];
        // A picture can't have a button in it, so yours is read piece by piece when it has one.
        const mine = !!change && x.id === me.id;
        return (
          <div key={x.id} className={n ? "" : "none"} role={mine ? undefined : "img"} aria-label={mine ? undefined : `${name(x.id)}: ${n ?? "not rated"}`}>
            {!under && <Ranked p={p} x={x} />}
            <span className="b">{name(x.id)}</span>
            {n ? <Stars n={n} who={x} /> : <span className="kernels">Not rated</span>}
            {mine && <button type="button" className="link change" aria-label="Change my rating" onClick={change}>Change</button>}
          </div>
        );
      })}
    </div>
  );
}
