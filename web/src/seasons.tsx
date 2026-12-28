import { seasonText } from "./found.tsx";
import type { FoundShow } from "../../shared/types.ts";

// Which seasons of a show they've finished, for adding to History. They share the show's card there, with a button for each.

/** The ones that can be picked. With nothing to go by, ten, and more as the last of them is tapped. */
const choices = (info: FoundShow | null, picked: number[]) =>
  info?.seasons.length
    ? info.seasons.filter((x) => x.out || picked.includes(x.number))
    : Array.from({ length: Math.min(60, Math.max(10, ...picked.map((n) => n + 1))) }, (_, i) => ({ number: i + 1, episodes: null, out: true }));

export const everySeason = (info: FoundShow) => info.seasons.filter((x) => x.out).map((x) => x.number);

/** What the server needs for each one. */
export const picks = (info: FoundShow | null, picked: number[]) => picked.map((season) => ({ season, episodes: info?.seasons.find((x) => x.number === season)?.episodes ?? null }));

export function SeasonPicker({ name, info, picked, onPick }: { name: string; info: FoundShow | null; picked: number[]; onPick: (seasons: number[]) => void }) {
  const known = !!info?.seasons.length;
  const all = known ? everySeason(info!) : [];
  const every = all.length > 0 && all.every((n) => picked.includes(n));
  return (
    <div className="tight">
      <div className="season-picks" role="group" aria-label={`Seasons of ${name} you finished`}>
        {choices(info, picked).map((x) => (
          <button key={x.number} type="button" aria-pressed={picked.includes(x.number)} aria-label={known ? seasonText(x) : `Season ${x.number}`}
            onClick={() => onPick(picked.includes(x.number) ? picked.filter((n) => n !== x.number) : [...picked, x.number].sort((a, b) => a - b))}>
            {x.number}
          </button>
        ))}
      </div>
      {all.length > 1 && <button type="button" className="link" onClick={() => onPick(every ? [] : all)} aria-label={every ? `Clear every season of ${name}` : `Pick every season of ${name}`}>{every ? "Clear all" : "Pick all"}</button>}
    </div>
  );
}
