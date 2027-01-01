import { useComings } from "../comings.ts";
import { useApp } from "../app.tsx";
import { Choice, Page, title } from "../ui.tsx";
import { Card } from "../card.tsx";
import { useMissing } from "../have.tsx";
import { Credits, Head } from "./Shelf.tsx";
import type { Release, State, Suggestion } from "../../../shared/types.ts";
import { dayText, runtimeText } from "../../../shared/rules.ts";

/** What's still to decide on. One that's on the shelf is with the ideas, even before it's out (the owner's choice, 28 December 2026, over keeping it here
 * with "It's on the shelf"). Taken off the shelf, it's back. */
const undecided = (s: State) => s.releases.filter((r) => !r.onShelf);

export function Suggestions() {
  const { s } = useApp();
  const list = undecided(s);
  const here = list.filter((r) => !r.maybe && ["out", "airing", "early"].includes(r.state));
  const coming = list.filter((r) => !r.maybe && !here.includes(r));
  const fresh = [...here, ...coming, ...list.filter((r) => r.maybe)];
  const comings = useComings();
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/new" />
      <main ref={comings} style={{ gap: "2.25rem" }}>
        {!fresh.length && !s.suggestions.length && <p>{s.history.length ? "Nothing to suggest yet. We check every morning." : "Nothing to suggest yet. Finish something together and check back the next morning."}</p>}
        {fresh.length > 0 && (
          <section className="stack">
            <h2 className="big">New from your history</h2>
            <div ref={comings} className="news">{fresh.map((r) => <One key={r.id} r={r} />)}</div>
          </section>
        )}
        {s.suggestions.length > 0 && (
          <section className="stack">
            <h2 className="big">You might like</h2>
            <div ref={comings} className="news">{s.suggestions.map((x) => <Like key={x.id} x={x} />)}</div>
          </section>
        )}
        <Credits />
      </main>
    </Page>
  );
}

export const KIND = { show: "Show", game: "Game", movie: "Movie", other: "" };
export const newPath = (id: string) => `/new/${id}`;

/** What can be done with one that's like something they finished, on its card and on its page. `after` is for leaving the page once it's gone. */
export function LikeActions({ x, after }: { x: Suggestion; after?: () => void }) {
  const { act, busy } = useApp();
  const post = (what: string) => async () => {
    if (await act(`/suggestions/${x.id}/${what}`)) after?.();
  };
  return (
    <>
      <button className="btn main" disabled={busy} onClick={post("shelve")}>Add to the shelf</button>
      <button className="link" disabled={busy} onClick={post("hide")} aria-label={`Not interested in ${x.name}`}>Not interested</button>
    </>
  );
}

function Like({ x }: { x: Suggestion }) {
  return (
    <Card
      t={x} opens={{ ...x, season: null }} to={newPath(x.id)}
      first={<span className="b">{KIND[x.kind]}</span>}
      under={<LikeActions x={x} />}
    >
      {x.nights && <span>{`About ${x.nights} ${x.nights === 1 ? "session" : "sessions"}`}</span>}
      {x.hours && <span>{runtimeText(x.hours)}</span>}
      {x.whereOn && <span>On {x.whereOn}</span>}
      <span>Because you finished {x.because}</span>
    </Card>
  );
}

export function facts(r: Release, today: string): string[] {
  const day = (d: string) => dayText(d, today);
  const end = r.endOn && `Last episode ${r.endGuessed ? "around " : ""}${day(r.endOn)}`;
  if (r.kind === "game") {
    if (r.state === "out") return [r.endOn ? `Came out ${day(r.endOn)}` : "Out now"];
    if (r.state === "early") return ["Playable now, but not finished", ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : ["No date for the finished version"])];
    if (r.state === "dated") return r.startOn !== r.endOn ? [`Playable early ${day(r.startOn!)}`, ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : [])] : [`Comes out ${day(r.startOn!)}`];
    return ["Announced", "No release date"];
  }
  if (r.state === "out") return [r.episodes && r.episodes > 1 ? `All ${r.episodes} episodes are out` : "Every episode is out"];
  if (r.state === "airing") return [`Started ${day(r.startOn!)}`, end || "More episodes to come"];
  if (r.state === "dated") return r.startOn === r.endOn ? [`Every episode comes out ${day(r.startOn!)}`] : [`Starts ${day(r.startOn!)}`, ...(end ? [end] : [])];
  return ["Announced", "No date"];
}

/** What everyone gave the last one, which is only said once you've rated it. */
export const likedText = (r: Release) => r.liked && (r.liked[0] === r.liked[1] ? `Everyone who rated the last one gave it a ${r.liked[0]}` : `The group gave the last one from ${r.liked[0]} to ${r.liked[1]}`);

export function ReleaseActions({ r, after }: { r: Release; after?: () => void }) {
  const { act, busy } = useApp();
  const out = r.state === "out", started = out || r.state === "early" || r.state === "airing", done = r.kind === "game" ? "played" : "watched";
  const post = (what: string, body?: unknown) => async () => {
    const next = await act(`/releases/${r.id}/${what}`, body);
    if (next && !undecided(next).some((x) => x.id === r.id)) after?.();
  };
  return r.maybe ? (
    <>
      <p>It's in the same series as a game you've played, but we can't tell whether it's a sequel.</p>
      <div className="row">
        <button className="btn" disabled={busy} onClick={post("keep")}>Follow</button>
        <button className="btn" disabled={busy} onClick={post("hide")}>Not interested</button>
      </div>
    </>
  ) : (
    <>
      {r.onShelf ? <p className="b">On the shelf</p> : started && <button className="btn main" disabled={busy} onClick={post("shelve")}>Add to the shelf</button>}
      {!r.onShelf && started && <button className="link" disabled={busy} onClick={post("watched")} aria-label={`Already ${done} ${title(r)}`}>Already {done} this</button>}
      {!out && !r.onShelf && (
        <Choice small label="Add to the shelf when" value={r.when} options={r.kind === "game" ? [["start", "Early access starts"], ["all", "The full game is out"]] : [["start", "The season starts"], ["all", "Every episode is out"]]} onPick={(when) => void post("when", { when })()} />
      )}
      {!r.onShelf && <button className="link" disabled={busy} onClick={post("hide")} aria-label={`Not interested in ${title(r)}`}>Not interested</button>}
    </>
  );
}

function One({ r }: { r: Release }) {
  const { s } = useApp();
  const missing = useMissing()(r);
  const liked = likedText(r);
  return (
    <Card
      t={r} opens={r} to={newPath(r.id)}
      wide={r.state === "out" && !!r.wide}
      first={r.season ? <span className="b">Season {r.season}</span> : undefined}
      under={<ReleaseActions r={r} />}
    >
      {facts(r, s.today).map((f) => <span key={f}>{f}</span>)}
      {liked && <span>{liked}</span>}
      {missing && <span className="b">{missing}</span>}
    </Card>
  );
}
