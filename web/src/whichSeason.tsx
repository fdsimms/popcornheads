import { SeasonAbout } from "./about.tsx";
import { useApp } from "./app.tsx";
import { seasonText } from "./found.tsx";
import { Field, Stepper } from "./ui.tsx";
import type { FoundSeason, ShowMore, Title } from "../../shared/types.ts";

// Nobody is sure which season they're on until it's playing (the owner's choice, 28 December 2026: help finding it while adding and a way to
// change it afterwards, over an "I'm not sure" that leaves a show with no season).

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

/** On the show's own page. One that was added by name has no list of seasons, so it's counted to. */
export function SeasonSetting({ t, more, idea }: { t: Title & { hasAbout: boolean }; more: ShowMore | null; idea: boolean }) {
  const { act, busy } = useApp();
  const set = (season: number) => void act(`/titles/${t.id}/which`, { season });
  if (t.season === null) return null;
  if (!t.hasAbout) return <Stepper label="Season" value={t.season} min={1} max={60} onChange={set} />;
  if (!more) return null;
  // An idea can be for a season that's still to come.
  const others = more.seasons.filter((x) => x.out || idea);
  const all = [{ number: t.season, episodes: t.episodes, out: true, id: null }, ...others].sort((a, b) => a.number - b.number);
  return (
    <Field label="Season">
      {(id) => (
        <select id={id} value={t.season!} disabled={busy} onChange={(e) => set(Number(e.target.value))}>
          {all.map((x) => <option key={x.number} value={x.number} disabled={!!x.id}>{seasonText(x)}{x.id ? ", already added" : ""}</option>)}
        </select>
      )}
    </Field>
  );
}
