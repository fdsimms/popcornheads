import { useEffect, useState } from "react";
import { api, messageOf } from "./api.ts";
import type { About } from "../../shared/types.ts";
import { Waiting } from "./waiting.tsx";

// What a show, a season, a game or a movie is about. A season's can give away what came before it, so it's only there for whoever taps.

export function SeasonAbout({ season, text }: { season: number; text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <>
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? `Hide season ${season} description` : `About season ${season}`}</button>
      {open && <p>{text}</p>}
    </>
  );
}

type Told = { id: string; name: string; season: number | null };
/** What it is, then its season. */
function Words({ t, about, error }: { t: Told; about: About | null; error: string }) {
  return (
    <div className="stack" aria-live="polite">
      {error && <p className="bad">{error}</p>}
      {!about && !error && <Waiting />}
      {about?.show && <p>{about.show}</p>}
      {about && t.season !== null && <SeasonAbout season={t.season} text={about.season} />}
      {about && !about.show && !about.season && <p>There's no description yet.</p>}
    </div>
  );
}
/** On its own page, where it's there without asking. */
export function WhatAbout({ t }: { t: Told }) {
  const [about, setAbout] = useState<About | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    api<About>("GET", `/titles/${t.id}/about`).then((x) => current && setAbout(x), (e) => current && setError(messageOf(e)));
    return () => {
      current = false;
    };
  }, [t.id]);
  return <Words t={t} about={about} error={error} />;
}
