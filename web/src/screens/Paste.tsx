import { useEffect, useRef, useState } from "react";
import { useApp } from "../app.tsx";
import { ApiError, api, messageOf } from "../api.ts";
import { go } from "../route.tsx";
import { FoundRow, byName, lastFinished, seasonText, toAdd } from "../found.tsx";
import { Art, Back, Choice, Field, Page } from "../ui.tsx";
import type { Found, FoundShow } from "../../../shared/types.ts";
import { type Line, MOST_LINES, bestMatch, readList, sameName } from "../../../shared/paste.ts";

// Adding years of what they've already finished at once: paste the names, and each is looked up in turn. One that could be
// more than one thing waits for an answer, and nothing is left out without saying so.

type Kind = "show" | "game";
interface Row {
  id: number;
  line: Line;
  /** "waiting" to be looked up, "failed" when that didn't work, "check" when they have to say which it is, "ready" to add. */
  state: "waiting" | "failed" | "check" | "ready";
  found: Found[];
  pick: Found | null;
  info: FoundShow | null;
  season: number | null;
}
interface Kept {
  kind: Kind;
  text: string;
  rows: Row[] | null;
}

// Kept on this device until it's added, since a phone can close the app partway through a long list.
const KEY = "popcornheads-list";
const kept = (): Kept => {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    if (k && typeof k.text === "string") return k;
  } catch {
    // Not readable: start over.
  }
  return { kind: "show", text: "", rows: null };
};
const keep = (k: Kept | null) => {
  try {
    if (k) localStorage.setItem(KEY, JSON.stringify(k));
    else localStorage.removeItem(KEY);
  } catch {
    // No room, or not allowed. It still works while the app is open.
  }
};

export function Paste() {
  const [first] = useState(kept);
  const [kind, setKind] = useState<Kind>(first.kind);
  const [text, setText] = useState(first.text);
  const [rows, setRows] = useState<Row[] | null>(first.rows);
  useEffect(() => keep(text || rows ? { kind, text, rows } : null), [kind, text, rows]);
  if (rows) return <Review kind={kind} rows={rows} setRows={setRows} over={() => (setRows(null), setText(""))} back={() => setRows(null)} />;
  const lines = readList(text);
  const many = lines.length > MOST_LINES;
  return (
    <Page>
      <Back title="Paste a list" to="/history" />
      <main>
        <p>Add what you've already finished, all at once. We look each one up, and tell you when there's a new season or a sequel.</p>
        <Choice label="What's in the list?" value={kind} options={[["show", "Shows"], ["game", "Games"]]} onPick={setKind} />
        <Field label="Your list" hint={`One on each line.${kind === "show" ? " Add the last season you finished if it isn't the latest." : ""}`}>
          {(id) => <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder={kind === "show" ? "e.g.\nSeverance season 2\nThe Bear\nFargo s1-4" : "e.g.\nOvercooked 2\nIt Takes Two\nPortal 2"} autoCapitalize="words" autoCorrect="off" spellCheck={false} />}
        </Field>
        {many && <p className="bad">That's {lines.length}, and {MOST_LINES} is the most at once. Take some out, and paste them after.</p>}
        <button className="btn main tall" disabled={!lines.length || many} onClick={() => setRows(lines.map((line, id) => ({ id, line, state: "waiting", found: [], pick: null, info: null, season: null })))}>
          {lines.length ? `Look up ${lines.length === 1 ? "1" : `all ${lines.length}`}` : "Look them up"}
        </button>
      </main>
    </Page>
  );
}

const NOTHING: FoundShow = { seasons: [], wide: null };
/** The season a line named, or the latest one they could have finished. */
const seasonOf = (line: Line, info: FoundShow) => (line.season && (!info.seasons.length || info.seasons.some((x) => x.number === line.season)) ? line.season : (lastFinished(info)?.number ?? line.season ?? 1));

async function choose(line: Line, f: Found): Promise<Partial<Row>> {
  if (f.kind !== "show") return { state: "ready", pick: f, info: null, season: null };
  const info = f.sourceId ? await api<FoundShow>("GET", `/seasons/${f.sourceId}`) : NOTHING;
  return { state: "ready", pick: f, info, season: seasonOf(line, info) };
}
async function look(kind: Kind, line: Line): Promise<Partial<Row>> {
  const found = line.name.length < 2 ? [] : await api<Found[]>("GET", `/find?kind=${kind}&q=${encodeURIComponent(line.name)}`);
  const { best, sure } = bestMatch(line, found);
  return best && sure ? { found, ...(await choose(line, best)) } : { state: "check", found };
}

function Review({ kind, rows, setRows, over, back }: { kind: Kind; rows: Row[]; setRows: (fn: (r: Row[] | null) => Row[] | null) => void; over: () => void; back: () => void }) {
  const { s, act, busy, say } = useApp();
  const [stopped, setStopped] = useState("");
  const [picking, setPicking] = useState<number | null>(null);
  const put = (id: number, more: Partial<Row>) => setRows((all) => all && all.map((r) => (r.id === id ? { ...r, ...more } : r)));
  const drop = (id: number) => setRows((all) => all && all.filter((r) => r.id !== id));
  const waiting = rows.filter((r) => r.state === "waiting");
  const nextId = waiting[0]?.id;

  // One at a time, in order: the places they're looked up ask for no more than that.
  const now = useRef(rows);
  now.current = rows;
  useEffect(() => {
    if (nextId === undefined || stopped) return;
    let current = true;
    const row = now.current.find((r) => r.id === nextId)!;
    look(kind, row.line).then(
      (more) => current && put(nextId, more),
      (e) => {
        if (!current) return;
        // With no connection, or too many in an hour, the rest would only fail the same way.
        if (e instanceof ApiError && (e.status === 0 || e.status === 429 || e.status === 401)) setStopped(e.message);
        else put(nextId, { state: "failed" });
      },
    );
    return () => {
      current = false;
    };
  }, [nextId, stopped, kind]);

  const failed = rows.filter((r) => r.state === "failed");
  const check = rows.filter((r) => r.state === "check");
  const ready = rows.filter((r) => r.state === "ready");
  const pick = async (r: Row, f: Found) => {
    setPicking(r.id);
    try {
      put(r.id, await choose(r.line, f));
    } catch (e) {
      say(messageOf(e));
    }
    setPicking(null);
  };
  const add = async () => {
    const before = s.history.length;
    const next = await act("/past", {
      titles: ready.map((r) => toAdd(r.pick!, r.info, r.pick!.kind === "show" ? { season: r.season ?? 1, episodes: r.info?.seasons.find((x) => x.number === r.season)?.episodes ?? null } : {})),
    });
    if (!next) return;
    const added = next.history.length - before;
    const already = ready.length - added;
    say([added ? `Added ${added} to History.` : "", already ? `${added ? already : already === 1 ? "That" : `All ${already}`} ${already === 1 ? "was" : "were"} already there.` : ""].filter(Boolean).join(" "));
    const left = rows.filter((r) => r.state !== "ready");
    if (left.length) return setRows(() => left);
    keep(null);
    over();
    go("/history");
  };
  const done = rows.length - waiting.length;
  return (
    <Page>
      <header className="top">
        <div className="bar"><button className="link" onClick={back}>Change the list</button></div>
        <h1>{waiting.length ? "Looking them up" : ready.length || check.length || failed.length ? "Check your list" : "Nothing left to add"}</h1>
      </header>
      <main style={{ gap: "1.75rem" }}>
        {waiting.length > 0 && (
          <div className="tight">
            <div className="meter" role="progressbar" aria-label="Looking up your list" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={done}><i style={{ width: `${(done / rows.length) * 100}%` }} /></div>
            <span className="g">{done} of {rows.length} looked up</span>
          </div>
        )}
        {stopped && (
          <div className="note stack">
            <span>{stopped}</span>
            <button className="btn main" onClick={() => setStopped("")}>Carry on</button>
          </div>
        )}
        {check.length > 0 && (
          <section className="stack" style={{ gap: "1.25rem" }}>
            <h2 className="big">Which one is it?</h2>
            {check.map((r) => (
              <Which key={r.id} r={r} loading={picking === r.id} pick={(f) => void pick(r, f)} name={() => void pick(r, byName(kind, r.line.name))} drop={() => drop(r.id)} />
            ))}
          </section>
        )}
        {failed.length > 0 && (
          <section className="stack">
            <h2 className="big">Couldn't look these up</h2>
            <div>{failed.map((r) => (
              <div key={r.id} className="bar" style={{ borderTop: "1px solid var(--line)" }}>
                <span className="b">{r.line.name}</span>
                <button className="link" onClick={() => drop(r.id)} aria-label={`Leave out ${r.line.name}`}>Leave it out</button>
              </div>
            ))}</div>
            <button className="btn" onClick={() => setRows((all) => all && all.map((r) => (r.state === "failed" ? { ...r, state: "waiting" } : r)))}>Try {failed.length === 1 ? "it" : "them"} again</button>
          </section>
        )}
        {ready.length > 0 && (
          <section className="stack">
            <h2 className="big">Ready to add</h2>
            {kind === "show" && <p className="g">Pick the last season you finished. We'll watch for the one after it.</p>}
            <div>{ready.map((r) => <Ready key={r.id} r={r} put={(more) => put(r.id, more)} drop={() => drop(r.id)} />)}</div>
          </section>
        )}
        {ready.length > 0 ? (
          <div className="under">
            <button className="btn main tall" disabled={busy || waiting.length > 0 && !stopped} onClick={add}>
              {waiting.length && !stopped ? `Looking up ${waiting.length} more` : `Add ${ready.length} to History`}
            </button>
          </div>
        ) : !rows.length && <button className="btn main tall" onClick={over}>Paste another list</button>}
      </main>
    </Page>
  );
}

/** The ones with that name, or the closest few when there are none. The rest are a tap away. */
function Which({ r, loading, pick, name, drop }: { r: Row; loading: boolean; pick: (f: Found) => void; name: () => void; drop: () => void }) {
  const same = sameName(r.line, r.found);
  const first = same.length ? same : r.found.slice(0, 2);
  const [more, setMore] = useState(false);
  const rest = r.found.filter((f) => !first.includes(f));
  return (
    <div className="stack" style={{ gap: "0.25rem" }}>
      <h3>{r.found.length ? r.line.name : `Couldn't find ${r.line.name}`}</h3>
      {loading ? <p className="g wait">Loading its seasons</p> : [...first, ...(more ? rest : [])].map((f) => <FoundRow key={f.sourceId} f={f} onPick={() => pick(f)} />)}
      <div className="bar rule" style={{ paddingTop: "0.25rem", gap: "0 1rem" }}>
        {rest.length > 0 && !more ? <button className="link" onClick={() => setMore(true)} aria-label={`None of these are ${r.line.name}`}>None of these</button> : <button className="link" onClick={name} aria-label={`Add ${r.line.name} by name`}>Add it by name</button>}
        <button className="link" onClick={drop} aria-label={`Leave out ${r.line.name}`}>Leave it out</button>
      </div>
    </div>
  );
}

function Ready({ r, put, drop }: { r: Row; put: (more: Partial<Row>) => void; drop: () => void }) {
  const f = r.pick!;
  const list = r.info?.seasons ?? [];
  return (
    <div className="idea">
      <Art t={{ ...f, wide: null }} size="thumb s" />
      <div className="lines" style={{ gap: "0.25rem" }}>
        <h3 style={{ margin: 0 }}>{f.name}</h3>
        {f.about && <span>{f.about}</span>}
        {f.kind === "show" && (
          <select value={r.season ?? 1} onChange={(e) => put({ season: Number(e.target.value) })} aria-label={`The last season of ${f.name} you finished`}>
            {list.length ? list.filter((x) => x.out || x.number === r.season).map((x) => <option key={x.number} value={x.number}>{seasonText(x)}</option>) : Array.from({ length: Math.max(30, r.season ?? 1) }, (_, i) => <option key={i} value={i + 1}>Season {i + 1}</option>)}
          </select>
        )}
        <div className="bar" style={{ gap: "0 1rem" }}>
          {r.found.length > 0 && <button className="link" onClick={() => put({ state: "check", pick: null })} aria-label={`${f.name} isn't the right one`}>Not the right one</button>}
          <button className="link" onClick={drop} aria-label={`Leave out ${f.name}`}>Leave it out</button>
        </div>
      </div>
    </div>
  );
}
