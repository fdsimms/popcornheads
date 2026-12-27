import type { ReactNode } from "react";
import { useApp } from "./app.tsx";
import { Box, Corn } from "./popcorn.tsx";
import { Backdrop } from "./scenery.tsx";
import { StillScene } from "./still.tsx";
import { Name, Poster, inLook, lookOf, moodOf } from "./ui.tsx";
import { placeOf } from "../../shared/scenery.ts";
import type { Past, Person } from "../../shared/types.ts";

/**
 * A card in History: its picture across the top, everyone's boxes standing in front of the bottom of it with what they gave it popped
 * underneath, then what it is (the owner's choice, 27 December 2026, over popcorn towers and a ticket stub with the average).
 * When it was left with scenery, that whole scene is there in place of the picture, with the boxes standing in it (the owner's choice,
 * 27 December 2026, over a link to it alone).
 * `rated` is false until you've rated it, and then nobody's box is here.
 */
export function PastCard({ p, rated, under, children }: { p: Past; rated: boolean; under: ReactNode; children: ReactNode }) {
  const { s, name } = useApp();
  const there = s.people.filter((x) => !p.missed.includes(x.id) || x.id in p.ratings);
  const place = p.scene && placeOf(p.title);
  const box = (x: Person) => <Box of={x} mood={p.ratings[x.id] ? moodOf(p.ratings[x.id]) : "wait"} size="100%" />;
  return (
    <article className="card look past-card" style={inLook(lookOf(p.title))}>
      {place ? (
        <Poster t={p.title} back={<Backdrop of={place} />}>
          <StillScene things={p.scene!.things} boxes={rated ? there.map((x) => ({ id: x.id, box: box(x), none: !p.ratings[x.id] })) : []} />
        </Poster>
      ) : <Poster t={p.title} />}
      {rated && (
        <div className={`ranks${there.length > 3 ? " many" : ""}${place ? " under" : ""}`}>
          {there.map((x) => {
            const n = p.ratings[x.id];
            return (
              <div key={x.id} className={n ? "" : "none"} role="img" aria-label={`${name(x.id)}: ${n ?? "not rated"}`}>
                {!place && box(x)}
                <span className="b">{name(x.id)}</span>
                <span className="kernels">{n ? [1, 2, 3, 4, 5].map((k) => <Corn key={k} popped={k <= n} v={k} flavor={x.outfit.flavor} />) : "Not rated"}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="what">
        <Name>{p.title.name}</Name>
        <div className="lines">{children}</div>
      </div>
      <div className="acts">{under}</div>
    </article>
  );
}
