import { useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { api, messageOf } from "../api.ts";
import { go } from "../route.tsx";
import { Art, Back, Choice, Field, Page, Stepper } from "../ui.tsx";
import type { Found, FoundShow, Kind } from "../../../shared/types.ts";

// Adding something: to the shelf, straight to Now, or to History as something already finished.

type To = "shelf" | "now" | "past";
const HEAD: Record<To, string> = { shelf: "Add a show or game", now: "What are you on?", past: "Add something you've finished" };
const BACK: Record<To, string> = { shelf: "/shelf", now: "/", past: "/history" };
const BUTTON: Record<To, string> = { shelf: "Put it on the shelf", now: "Put it on Now", past: "Add it to History" };

export function Add({ to: raw }: { to: string | null }) {
  const to: To = raw === "now" || raw === "past" ? raw : "shelf";
  const { say } = useApp();
  const [kind, setKind] = useState<Kind>("show");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState<Found | null>(null);

  useEffect(() => {
    setFound(null);
    setError("");
    if (q.trim().length < 2) return;
    let current = true;
    const t = setTimeout(() => {
      api<Found[]>("GET", `/find?kind=${kind}&q=${encodeURIComponent(q.trim())}`).then(
        (r) => current && setFound(r),
        (e) => current && (setError(messageOf(e)), setFound([])),
      );
    }, 450);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [q, kind]);

  const done = (name: string) => {
    if (to !== "past") return go(BACK[to]);
    // Usually there are several to add, so it's ready for the next one.
    say(`Added ${name}. Add another, or go back.`);
    setChosen(null);
    setQ("");
  };
  if (chosen) return <Page><Confirm to={to} f={chosen} back={() => setChosen(null)} done={done} /></Page>;
  const typed = q.trim();
  return (
    <Page>
      <Back title={HEAD[to]} to={BACK[to]} />
      <main>
        <Choice label="Show or game?" value={kind} options={[["show", "Show"], ["game", "Game"]]} onPick={setKind} />
        <Field label={kind === "game" ? "Name of the game" : "Name of the show"}>
          {(id) => <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === "game" ? "e.g. Overcooked" : "e.g. Severance"} autoComplete="off" autoFocus maxLength={80} />}
        </Field>
        <div aria-live="polite">
          {typed.length >= 2 && !found && <p className="g wait">Looking for {typed}</p>}
          {error && <p className="bad">{error}</p>}
          {found?.map((f) => (
            <button key={f.sourceId} className="found" onClick={() => setChosen(f)}>
              <Art t={{ ...f, wide: null }} size="thumb s" />
              <span className="lines">
                <span className="h" style={{ color: "var(--ink)", fontSize: "1.25rem" }}>{f.name}</span>
                {f.about && <span>{f.about}</span>}
              </span>
            </button>
          ))}
          {found && (
            <div className="stack rule">
              <p className="g">{found.length ? "Not one of these?" : error ? "" : `Couldn't find a ${kind} called ${typed}.`}</p>
              <button className="btn" onClick={() => setChosen({ source: "tvmaze", sourceId: "", kind, name: typed, about: "", art: null, whereOn: "" })}>
                Add "{typed}" by name
              </button>
              <p className="g">We can't look for new {kind === "game" ? "sequels" : "seasons"} of something added by name.</p>
            </div>
          )}
        </div>
      </main>
    </Page>
  );
}

function Confirm({ to, f, back, done }: { to: To; f: Found; back: () => void; done: (name: string) => void }) {
  const { act, busy } = useApp();
  const show = f.kind === "show";
  const known = f.sourceId !== "";
  const [info, setInfo] = useState<FoundShow | null>(show && known ? null : { seasons: [], wide: null });
  const [season, setSeason] = useState(1);
  const [episodes, setEpisodes] = useState<number | null>(null);
  const [watched, setWatched] = useState(0);
  const [nights, setNights] = useState("");
  const [whereOn, setWhereOn] = useState(f.whereOn);
  useEffect(() => {
    if (!show || !known) return;
    let current = true;
    api<FoundShow>("GET", `/seasons/${f.sourceId}`).then(
      (r) => {
        if (!current) return;
        setInfo(r);
        const out = r.seasons.filter((x) => x.out);
        // Finished something: most likely up to its latest season. Starting something: most likely from the first.
        const s = (to === "past" ? out.at(-1) : r.seasons[0]) ?? r.seasons[0];
        if (s) (setSeason(s.number), setEpisodes(s.episodes));
      },
      // Fine without: the season can still be typed.
      () => current && setInfo({ seasons: [], wide: null }),
    );
    return () => {
      current = false;
    };
  }, [f, show, known, to]);
  const choose = (n: number) => (setSeason(n), setWatched(0), setEpisodes(info?.seasons.find((x) => x.number === n)?.episodes ?? null));
  const send = async () => {
    const body = { to, kind: f.kind, name: f.name, whereOn, art: f.art, wide: info?.wide, ...(known ? { source: f.source, sourceId: f.sourceId } : {}), ...(show ? { season, episodes, watched } : { nights: Number(nights) || null }) };
    if (await act("/titles", body)) done(show ? `${f.name}, season ${season}` : f.name);
  };
  const list = info?.seasons ?? [];
  return (
    <>
      <header className="top">
        <div className="bar">
          <button className="link" onClick={back}>Back</button>
        </div>
      </header>
      <main>
        <div style={{ display: "flex", gap: "0.875rem" }}>
          <Art t={{ ...f, wide: null }} size="thumb" />
          <div className="lines">
            <h1 style={{ fontSize: "1.75rem", color: "var(--ink)" }}>{f.name}</h1>
            {f.about && <span>{f.about}</span>}
          </div>
        </div>
        {!info ? (
          <p className="g wait">Loading its seasons</p>
        ) : (
          <>
            {show && (list.length ? (
              <Field label={to === "past" ? "The last season you finished" : "Which season?"} hint={to === "past" ? "We'll watch for the one after it." : undefined}>
                {(id) => (
                  <select id={id} value={season} onChange={(e) => choose(Number(e.target.value))}>
                    {list.map((x) => <option key={x.number} value={x.number}>{`Season ${x.number}${x.episodes ? `, ${x.episodes} episodes` : ""}${x.out ? "" : ", not out yet"}`}</option>)}
                  </select>
                )}
              </Field>
            ) : (
              <>
                <Stepper label="Season" value={season} min={1} max={60} onChange={setSeason} />
                <Field label="How many episodes?" optional>{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={200} value={episodes ?? ""} onChange={(e) => setEpisodes(Number(e.target.value) || null)} placeholder="e.g. 8" />}</Field>
              </>
            ))}
            {show && to === "now" && <Stepper label="Episodes watched so far" value={watched} min={0} max={Math.max(0, (episodes ?? 200) - 1)} onChange={setWatched} />}
            {!show && to !== "past" && <Field label="About how many nights will it take?" optional>{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={100} value={nights} onChange={(e) => setNights(e.target.value)} placeholder="e.g. 5" />}</Field>}
            {to !== "past" && <Field label={show ? "Where is it?" : "What do you play it on?"} optional>{(id) => <input id={id} value={whereOn} onChange={(e) => setWhereOn(e.target.value)} placeholder={show ? "e.g. Hulu" : "e.g. Steam"} maxLength={40} />}</Field>}
            <button className="btn main tall" disabled={busy} onClick={send}>{BUTTON[to]}</button>
          </>
        )}
      </main>
    </>
  );
}
