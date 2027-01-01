import { useEffect, useState } from "react";
import { SeasonAbout } from "../about.tsx";
import { useApp } from "../app.tsx";
import { api, messageOf } from "../api.ts";
import { A, go, useStep } from "../route.tsx";
import { FoundRow, addedText, byName, lastFinished, seasonText, toAdd } from "../found.tsx";
import { SeasonPicker, picks } from "../seasons.tsx";
import { useMissing } from "../have.tsx";
import { FindSeason } from "../whichSeason.tsx";
import { WhereOnPick } from "../whereOn.tsx";
import { Back, Choice, Facts, Field, Name, Page, Stepper, Thumb } from "../ui.tsx";
import { MOST_LINE, gameNights, hoursText, playOptions } from "../../../shared/rules.ts";
import type { About, Found, FoundShow, Kind } from "../../../shared/types.ts";
import { Waiting } from "../waiting.tsx";

// Adding something: to the shelf, straight to Now, or to History as something already finished.

type To = "shelf" | "now" | "past";
const HEAD: Record<To, string> = { shelf: "Add an idea", now: "What's on now?", past: "Add something you've finished" };
const BACK: Record<To, string> = { shelf: "/shelf", now: "/", past: "/history" };
const BUTTON: Record<To, string> = { shelf: "Add to the shelf", now: "Add to Now", past: "Add to History" };
const NAME: Record<Kind, [label: string, example: string]> = { show: ["Name of the show", "e.g. Severance"], game: ["Name of the game", "e.g. Overcooked"], movie: ["Name of the movie", "e.g. Knives Out"], other: ["Name", "e.g. Trivia night"] };

export function Add({ to: raw, then, night }: { to: string | null; then: string | null; night: string | null }) {
  const to: To = raw === "now" || raw === "past" ? raw : "shelf";
  // An idea can be added while picking what to do on a night, and then it goes back there. It has to take one night.
  const tonight = to === "shelf" && then === "instead";
  const from = tonight ? `/instead${night ? `?night=${encodeURIComponent(night)}` : ""}` : BACK[to];
  const { s, say } = useApp();
  const [kind, setKind] = useState<Kind>(tonight ? "movie" : "show");
  // Something else is added by name: there's nowhere to look it up.
  const looks = kind !== "other";
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [error, setError] = useState("");
  const [chosen, setChosen, unchoose] = useStep<Found>();

  useEffect(() => {
    setFound(null);
    setError("");
    if (!looks || q.trim().length < 2) return;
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
  }, [q, kind, looks]);

  const done = (name: string) => {
    // In place of this step, so going back from there doesn't come to it again.
    if (to !== "past") return go(from, true);
    // Usually there are several to add, so it's ready for the next one.
    say(`${name} Add another, or go back.`);
    unchoose();
    setQ("");
  };
  if (chosen) return <Page><Confirm to={to} tonight={tonight} f={chosen} back={unchoose} done={done} /></Page>;
  const typed = q.trim();
  return (
    <Page>
      <Back title={HEAD[to]} to={from} />
      <main>
        {to === "now" && s.now && <p>{s.now.name} stays pinned to the top. What you add goes under {kind === "game" ? "Also playing" : "Also watching"}.</p>}
        {to === "shelf" ? <Choice label="What kind of thing?" value={kind} options={tonight ? [["movie", "Movie"], ["game", "Game"], ["other", "Something else"]] : [["show", "Show"], ["game", "Game"], ["movie", "Movie"], ["other", "Something else"]]} onPick={setKind} /> : <Choice label="Show or game?" value={kind} options={[["show", "Show"], ["game", "Game"]]} onPick={setKind} />}
        <Field label={NAME[kind][0]}>
          {(id) => <input id={id} type={looks ? "search" : "text"} value={q} onChange={(e) => setQ(e.target.value)} placeholder={NAME[kind][1]} autoComplete="off" autoFocus maxLength={80} />}
        </Field>
        {!looks && <button className="btn main tall" disabled={!typed} onClick={() => setChosen(byName(kind, typed))}>Next</button>}
        <div aria-live="polite" className="finds">
          {looks && typed.length >= 2 && !found && <p className="g wait">Looking for {typed}</p>}
          {error && <p className="bad">{error}</p>}
          {found?.map((f) => <FoundRow key={f.sourceId} f={f} onPick={() => setChosen(f)} />)}
          {found && (
            <div className="stack" style={{ marginTop: "0.5rem" }}>
              <p>{found.length ? "Not one of these?" : error ? "" : `Couldn't find a ${kind} called ${typed}.`}</p>
              <button className="btn" onClick={() => setChosen(byName(kind, typed))}>
                Add "{typed}" by name
              </button>
              {(kind === "show" || kind === "game") && <p>If you add it by name, we can't tell you about new {kind === "game" ? "sequels" : "seasons"}.</p>}
            </div>
          )}
        </div>
        {to === "past" && <A href="/paste" className="link">Paste a whole list instead</A>}
      </main>
    </Page>
  );
}

function Episodes({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  return <Field label="How many episodes?" optional>{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={200} value={value ?? ""} onChange={(e) => onChange(Number(e.target.value) || null)} placeholder="e.g. 8" />}</Field>;
}

/** How long a game takes, from its time to beat and how long this group's nights are. */
function Takes({ hours }: { hours: number }) {
  const { s } = useApp();
  const nights = gameNights(hours, s.group.nightMinutes);
  return (
    <Facts
      rows={[
        ["Length", <span className="b">About {nights} {nights === 1 ? "session" : "sessions"}</span>],
        ["To beat", `About ${hoursText(hours)}`],
        ["A session", hoursText(s.group.nightMinutes / 60)],
      ]}
    />
  );
}

/** What a game will be played on: one of the households' devices, or anything else, typed in. */
function PlayOn({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { s } = useApp();
  const options = playOptions(s.group.playsOn);
  const [other, setOther] = useState(false);
  return (
    <Field label="What do you play on?" optional>
      {(id) => (
        <>
          <select id={id} value={other ? "other" : value} onChange={(e) => (setOther(e.target.value === "other"), onChange(e.target.value === "other" ? "" : e.target.value))}>
            <option value="">Pick one</option>
            {options.map((x) => <option key={x}>{x}</option>)}
            <option value="other">Something else</option>
          </select>
          {other && <input value={value} onChange={(e) => onChange(e.target.value)} aria-label="What else do you play on?" placeholder="e.g. Steam Deck" maxLength={40} autoFocus />}
        </>
      )}
    </Field>
  );
}

function Confirm({ to, tonight, f, back, done }: { to: To; tonight: boolean; f: Found; back: () => void; done: (name: string) => void }) {
  const { s: state, act, busy } = useApp();
  const [whereOn, setWhereOn] = useState(f.whereOn);
  const missing = useMissing()({ kind: f.kind, whereOn });
  const show = f.kind === "show";
  const known = f.sourceId !== "";
  const [info, setInfo] = useState<FoundShow | null>(show && known ? null : { about: "", seasons: [], wide: null });
  const [season, setSeason] = useState(1);
  const [finding, find, found] = useStep<true>();
  // Something finished can be several seasons at once.
  const [seasons, setSeasons] = useState<number[]>(known ? [] : [1]);
  const [about, setAbout] = useState("");
  useEffect(() => {
    if (show || !known) return;
    let current = true;
    // Fine without: it's only there to read.
    api<About>("GET", `/about/${f.sourceId}`).then((r) => current && setAbout(r.show), () => {});
    return () => {
      current = false;
    };
  }, [f, show, known]);
  const [episodes, setEpisodes] = useState<number | null>(null);
  const [watched, setWatched] = useState(0);
  const [nights, setNights] = useState(tonight ? "1" : "");
  const [why, setWhy] = useState("");
  useEffect(() => {
    if (!show || !known) return;
    let current = true;
    api<FoundShow>("GET", `/seasons/${f.sourceId}`).then(
      (r) => {
        if (!current) return;
        setInfo(r);
        // Finished something: most likely up to its latest season. Starting something: most likely from the first.
        const s = to === "past" ? lastFinished(r) : r.seasons[0];
        if (s) (setSeason(s.number), setSeasons([s.number]), setEpisodes(s.episodes));
      },
      // Fine without: the season can still be typed.
      () => current && (setInfo({ about: "", seasons: [], wide: null }), setSeasons([1])),
    );
    return () => {
      current = false;
    };
  }, [f, show, known, to]);
  const choose = (n: number) => (setSeason(n), setWatched(0), setEpisodes(info?.seasons.find((x) => x.number === n)?.episodes ?? null));
  const several = show && to === "past";
  const send = async () => {
    if (several) {
      // With nothing looked up, how many episodes can only be said of one season.
      const chosen = info?.seasons.length || seasons.length > 1 ? picks(info, seasons) : [{ season: seasons[0], episodes }];
      const before = state.history.length;
      const next = await act("/past", { titles: [toAdd(f, info, { whereOn, seasons: chosen })] });
      if (!next) return;
      const added = next.history.length - before;
      return done(addedText(added, seasons.length - added, true));
    }
    const body = { to, ...toAdd(f, info, { whereOn, ...(show ? { season, episodes } : { nights: Number(nights) || null }) }), watched, ...(to === "shelf" ? { why } : {}) };
    if (await act("/titles", body)) done(to === "past" ? `Added ${f.name}.` : "");
  };
  const list = info?.seasons ?? [];
  // Something they're about to watch is out already, but an idea doesn't have to be.
  const findable = list.filter((x) => x.out || to === "shelf");
  // What happens going in is read about one season: the latest picked.
  const shown = several ? seasons.at(-1) : season;
  return (
    <>
      <header className="top">
        <div className="bar">
          <button className="link" onClick={finding ? found : back}>Back</button>
        </div>
      </header>
      {finding ? (
        <main>
          <FindSeason seasons={findable} pick={(n) => (choose(n), found())} />
        </main>
      ) : (
      <main>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
          <Thumb t={f} />
          <div className="lines" style={{ flex: 1, gap: "0.25rem" }}>
            <Name as="h1" most={2.2}>{f.name}</Name>
            {f.about && <span>{f.about}</span>}
          </div>
        </div>
        {!info ? (
          <Waiting>Loading seasons</Waiting>
        ) : (
          <>
            {(info.about || about) && <p className="g">{info.about || about}</p>}
            {several ? (
              <>
                <div className="field">
                  <span className="b">The seasons you finished</span>
                  <SeasonPicker name={f.name} info={info} picked={seasons} onPick={setSeasons} />
                  <span className="g">We'll tell you when the next one is out.</span>
                </div>
                {!list.length && seasons.length === 1 && <Episodes value={episodes} onChange={setEpisodes} />}
              </>
            ) : show && (list.length ? (
              <>
                <Field label="Which season?">
                  {(id) => (
                    <select id={id} value={season} onChange={(e) => choose(Number(e.target.value))}>
                      {list.map((x) => <option key={x.number} value={x.number}>{seasonText(x)}</option>)}
                    </select>
                  )}
                </Field>
                {findable.length > 1 && <button className="link" onClick={() => find(true)}>Not sure which?</button>}
              </>
            ) : (
              <>
                <Stepper label="Season" value={season} min={1} max={60} onChange={setSeason} />
                <Episodes value={episodes} onChange={setEpisodes} />
              </>
            ))}
            {show && shown != null && <SeasonAbout key={shown} season={shown} text={list.find((x) => x.number === shown)?.about ?? ""} />}
            {show && to === "now" && <Stepper label="Episodes watched so far" value={watched} min={0} max={Math.max(0, (episodes ?? 200) - 1)} onChange={setWatched} />}
            {f.kind === "game" && to !== "past" && !tonight && f.hours != null && <Takes hours={f.hours} />}
            {f.kind === "game" && to !== "past" && !tonight && f.hours == null && <Field label="About how many sessions will the game take?" hint={to === "shelf" ? "With 1, you can also play on a day someone else can't make." : undefined} optional>{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={100} value={nights} onChange={(e) => setNights(e.target.value)} placeholder="e.g. 5" />}</Field>}
            {to !== "past" && f.kind === "game" && <PlayOn value={whereOn} onChange={setWhereOn} />}
            {to !== "past" && (f.kind === "show" || f.kind === "movie") && <WhereOnPick value={whereOn} onChange={setWhereOn} />}
            {to !== "past" && f.kind === "other" && <Field label="Where" optional>{(id) => <input id={id} value={whereOn} onChange={(e) => setWhereOn(e.target.value)} placeholder="e.g. On our video call" maxLength={40} />}</Field>}
            {missing && to !== "past" && <p className="b" role="status">{missing}</p>}
            {to === "shelf" && <Field label="Why this one?" optional>{(id) => <input id={id} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. It's only six episodes" maxLength={MOST_LINE} />}</Field>}
            {several && !seasons.length && <p className="bad">Tap a season you finished.</p>}
            <button className="btn main tall" disabled={busy || several && !seasons.length} onClick={send}>{several && seasons.length > 1 ? `Add ${seasons.length} seasons to History` : BUTTON[to]}</button>
          </>
        )}
      </main>
      )}
    </>
  );
}
