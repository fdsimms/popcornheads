import { useEffect, useState } from "react";
import { api, messageOf } from "./api.ts";
import type { About } from "../../shared/types.ts";

// What a show, a season, a game or a movie is about. A season's can give away what came before it, so it's only there for whoever taps.

/** Season 1's says what the show's already does, so it's only there when nothing is written about the show. */
export function SeasonAbout({ season, text, show }: { season: number; text: string; show: string }) {
  const [open, setOpen] = useState(false);
  if (!text || (season === 1 && show)) return null;
  return (
    <>
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? `Hide season ${season}` : `About season ${season}`}</button>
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
      {!about && !error && <p className="g wait">Loading</p>}
      {about?.show && <p>{about.show}</p>}
      {about && t.season !== null && <SeasonAbout season={t.season} text={about.season} show={about.show} />}
      {about && !about.show && !about.season && <p>Nobody has written what it's about yet.</p>}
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

/** Behind a tap, on a card and on the page for what's on. */
export function TitleAbout({ t, from = `/titles/${t.id}` }: { t: Told; from?: string }) {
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
      {open && <Words t={t} about={about} error={error} />}
    </>
  );
}
