import { Name, Thumb } from "./ui.tsx";
import type { Found, FoundShow, Kind } from "../../shared/types.ts";

// What a search finds, for the screens that add things.

/** Something added by the name they typed, which can't be looked up. */
export const byName = (kind: Kind, name: string, more: Partial<Found> = {}): Found => ({ source: "tvmaze", sourceId: "", kind, name, about: "", year: null, weight: 0, art: null, whereOn: "", ...more });

export function FoundRow({ f, onPick }: { f: Found; onPick: () => void }) {
  return (
    <button className="found" onClick={onPick}>
      <Thumb t={f} size="s" />
      <span className="lines" style={{ flex: 1 }}>
        <Name as="span" most={1.35}>{f.name}</Name>
        {f.about && <span>{f.about}</span>}
      </span>
    </button>
  );
}

/** Most likely they finished the latest season that's all out. Failing that, one that has started. */
export const lastFinished = (info: FoundShow) => info.seasons.filter((x) => x.over).at(-1) ?? info.seasons.filter((x) => x.out).at(-1) ?? info.seasons[0];
export const seasonText = (x: Pick<FoundShow["seasons"][number], "number" | "episodes" | "out">) => `Season ${x.number}${x.episodes ? `, ${x.episodes} ${x.episodes === 1 ? "episode" : "episodes"}` : ""}${x.out ? "" : ", not out"}`;

/** What happened, after adding to History. What was there already is passed over. */
export const addedText = (added: number, already: number, seasons: boolean) => {
  const count = (n: number) => (seasons ? `${n} ${n === 1 ? "season" : "seasons"}` : `${n}`);
  return [added ? `Added ${count(added)} to History.` : "", already ? `${added ? already : already === 1 ? "That" : `All ${already}`} ${already === 1 ? "was" : "were"} already there.` : ""].filter(Boolean).join(" ");
};

/** What the server needs to add it. */
export const toAdd = (f: Found, info: FoundShow | null, more: { season?: number; episodes?: number | null; seasons?: { season: number; episodes: number | null }[]; nights?: number | null; whereOn?: string }) => ({
  kind: f.kind, name: f.name, whereOn: f.whereOn, art: f.art, wide: info?.wide, ...(f.sourceId ? { source: f.source, sourceId: f.sourceId } : {}), ...more,
});
