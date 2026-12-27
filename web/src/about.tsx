import { useState } from "react";
import { api, messageOf } from "./api.ts";
import type { About } from "../../shared/types.ts";

// What a show, a season, a game or a movie is about. A season's can give away what came before it, so it's only there for whoever taps.

export function SeasonAbout({ season, text }: { season: number; text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <>
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? `Hide season ${season}` : `About season ${season}`}</button>
      {open && <p>{text}</p>}
    </>
  );
}

/** On an idea's card: what it is, then its season. */
export function TitleAbout({ t, from = `/titles/${t.id}` }: { t: { id: string; name: string; season: number | null }; from?: string }) {
  const [open, setOpen] = useState(false);
  const [about, setAbout] = useState<About | null>(null);
  const [error, setError] = useState("");
  const toggle = () => {
    setOpen(!open);
    if (open || about) return;
    setError("");
    api<About>("GET", `${from}/about`).then(setAbout, (e) => setError(messageOf(e)));
  };
  return (
    <>
      <button className="link" aria-expanded={open} aria-label={open ? `Hide what ${t.name} is about` : `What's ${t.name} about?`} onClick={toggle}>{open ? "Hide" : "What's it about?"}</button>
      {open && (
        <div className="stack" aria-live="polite">
          {error && <p className="bad">{error}</p>}
          {!about && !error && <p className="g wait">Loading</p>}
          {about?.show && <p>{about.show}</p>}
          {about && t.season !== null && <SeasonAbout season={t.season} text={about.season} />}
          {about && !about.show && !about.season && <p>Nobody has written what it's about yet.</p>}
        </div>
      )}
    </>
  );
}
