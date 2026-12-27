import type { ReactNode } from "react";
import { useApp } from "./app.tsx";
import { Box, Corn } from "./popcorn.tsx";
import { Name, Poster, inLook, lookOf, moodOf } from "./ui.tsx";
import type { Past } from "../../shared/types.ts";

/**
 * A card in History: its picture across the top, everyone's boxes standing in front of the bottom of it with what they gave it popped
 * underneath, then what it is (the owner's choice, 27 December 2026, over popcorn towers and a ticket stub with the average).
 * `rated` is false until you've rated it, and then nobody's box is here.
 */
export function PastCard({ p, rated, under, children }: { p: Past; rated: boolean; under: ReactNode; children: ReactNode }) {
  const { s, name } = useApp();
  const there = s.people.filter((x) => !p.missed.includes(x.id) || x.id in p.ratings);
  return (
    <article className="card look past-card" style={inLook(lookOf(p.title))}>
      <Poster t={p.title} />
      {rated && (
        <div className={`ranks${there.length > 3 ? " many" : ""}`}>
          {there.map((x) => {
            const n = p.ratings[x.id];
            return (
              <div key={x.id} className={n ? "" : "none"} role="img" aria-label={`${name(x.id)}: ${n ?? "not yet"}`}>
                <Box of={x} mood={n ? moodOf(n) : "wait"} size="100%" />
                <span className="b">{name(x.id)}</span>
                <span className="kernels">{n ? [1, 2, 3, 4, 5].map((k) => <Corn key={k} popped={k <= n} v={k} flavor={x.outfit.flavor} />) : "Not yet"}</span>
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
