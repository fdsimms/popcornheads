import { Art } from "./ui.tsx";
import type { Found, FoundShow, Kind } from "../../shared/types.ts";

// What a search finds, for the screens that add things.

/** Something added by the name they typed, which can't be looked up. */
export const byName = (kind: Kind, name: string, more: Partial<Found> = {}): Found => ({ source: "tvmaze", sourceId: "", kind, name, about: "", year: null, weight: 0, art: null, whereOn: "", ...more });

export function FoundRow({ f, onPick }: { f: Found; onPick: () => void }) {
  return (
    <button className="found" onClick={onPick}>
      <Art t={{ ...f, wide: null }} size="thumb s" />
      <span className="lines">
        <span className="h" style={{ color: "var(--ink)", fontSize: "1.25rem" }}>{f.name}</span>
        {f.about && <span>{f.about}</span>}
      </span>
    </button>
  );
}

/** Most likely they finished the latest season that's all out. Failing that, one that has started. */
export const lastFinished = (info: FoundShow) => info.seasons.filter((x) => x.over).at(-1) ?? info.seasons.filter((x) => x.out).at(-1) ?? info.seasons[0];
export const seasonText = (x: FoundShow["seasons"][number]) => `Season ${x.number}${x.episodes ? `, ${x.episodes} episodes` : ""}${x.out ? "" : ", not out yet"}`;

/** What the server needs to add it. */
export const toAdd = (f: Found, info: FoundShow | null, more: { season?: number; episodes?: number | null; nights?: number | null; whereOn?: string }) => ({
  kind: f.kind, name: f.name, whereOn: f.whereOn, art: f.art, wide: info?.wide, ...(f.sourceId ? { source: f.source, sourceId: f.sourceId } : {}), ...more,
});
