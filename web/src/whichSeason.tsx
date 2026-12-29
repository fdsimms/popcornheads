import { SeasonAbout } from "./about.tsx";
import type { FoundSeason } from "../../shared/types.ts";

// Nobody is sure which season they're on until it's playing (the owner's choice, 28 December 2026: help finding it while adding and a way to
// change it afterwards (`SeasonRow`, titleRows.tsx), over an "I'm not sure" that leaves a show with no season).

/** While adding: every season with what might jog a memory. What each is about waits for a tap. */
export function FindSeason({ seasons, pick }: { seasons: FoundSeason[]; pick: (season: number) => void }) {
  return (
    <>
      <h2>Which one is it?</h2>
      {seasons.some((x) => x.about) && <p className="g">A description can give away the seasons before it.</p>}
      <p className="g">You can change it later on the show's page.</p>
      {seasons.map((x) => (
        <div key={x.number} className="tight">
          <div className="season-row">
            <span className="tight">
              <span className="b">Season {x.number}</span>
              {x.episodes && <span>{x.episodes === 1 ? "1 episode" : `${x.episodes} episodes`}</span>}
              <span>{x.out ? x.year : x.year ? `Out in ${x.year}` : "Not out yet"}</span>
            </span>
            <button className="btn" onClick={() => pick(x.number)} aria-label={`Pick season ${x.number}`}>Pick</button>
          </div>
          <SeasonAbout season={x.number} text={x.about} />
        </div>
      ))}
    </>
  );
}
