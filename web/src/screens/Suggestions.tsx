import { useApp } from "../app.tsx";
import { Choice, Page, title } from "../ui.tsx";
import { TitleAbout } from "../about.tsx";
import { Card } from "../card.tsx";
import { useMissing } from "../have.tsx";
import { Credits, Head } from "./Shelf.tsx";
import type { Release, Suggestion } from "../../../shared/types.ts";
import { dayText, runtimeText } from "../../../shared/rules.ts";

export function Suggestions() {
  const { s } = useApp();
  const here = s.releases.filter((r) => !r.maybe && ["out", "airing", "early"].includes(r.state));
  const coming = s.releases.filter((r) => !r.maybe && !here.includes(r));
  const fresh = [...here, ...coming, ...s.releases.filter((r) => r.maybe)];
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/new" />
      <main style={{ gap: "2.25rem" }}>
        {!fresh.length && !s.suggestions.length && <p>{s.history.length ? "Nothing to suggest yet. We check every morning." : "Nothing to suggest yet. Finish something together and check back the next morning."}</p>}
        {fresh.length > 0 && (
          <section className="stack">
            <h2 className="big">New from your history</h2>
            <div className="news">{fresh.map((r) => <One key={r.id} r={r} />)}</div>
          </section>
        )}
        {s.suggestions.length > 0 && (
          <section className="stack">
            <h2 className="big">You might like</h2>
            <div className="news">{s.suggestions.map((x) => <Like key={x.id} x={x} />)}</div>
          </section>
        )}
        <Credits />
      </main>
    </Page>
  );
}

const KIND = { show: "Show", game: "Game", movie: "Movie", other: "" };

function Like({ x }: { x: Suggestion }) {
  const { act, busy } = useApp();
  const post = (what: string) => () => void act(`/suggestions/${x.id}/${what}`);
  return (
    <Card
      t={x}
      first={<span className="b">{KIND[x.kind]}</span>}
      under={(
        <>
          <button className="btn main" disabled={busy} onClick={post("shelve")}>Put it on the shelf</button>
          <TitleAbout t={{ id: x.id, name: x.name, season: null }} from={`/suggestions/${x.id}`} />
          <button className="link" disabled={busy} onClick={post("hide")} aria-label={`Not interested in ${x.name}`}>Not interested</button>
        </>
      )}
    >
      {x.nights && <span>{`About ${x.nights} ${x.nights === 1 ? "night" : "nights"}`}</span>}
      {x.hours && <span>{runtimeText(x.hours)}</span>}
      {x.whereOn && <span>On {x.whereOn}</span>}
      <span>Because you finished {x.because}</span>
    </Card>
  );
}

function facts(r: Release, today: string): string[] {
  const day = (d: string) => dayText(d, today);
  const end = r.endOn && `Last episode ${r.endGuessed ? "around " : ""}${day(r.endOn)}`;
  if (r.kind === "game") {
    if (r.state === "out") return [r.endOn ? `Came out ${day(r.endOn)}` : "It's out"];
    if (r.state === "early") return ["Playable now, but not finished", ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : ["No date yet for the finished version"])];
    if (r.state === "dated") return r.startOn !== r.endOn ? [`Playable early ${day(r.startOn!)}`, ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : [])] : [`Comes out ${day(r.startOn!)}`];
    return ["Announced", "No release date yet"];
  }
  if (r.state === "out") return [r.episodes ? `All ${r.episodes} episodes are out` : "Every episode is out"];
  if (r.state === "airing") return [`Started ${day(r.startOn!)}`, end || "More episodes to come"];
  if (r.state === "dated") return r.startOn === r.endOn ? [`Every episode comes out ${day(r.startOn!)}`] : [`Starts ${day(r.startOn!)}`, ...(end ? [end] : [])];
  return ["Announced", "No date yet"];
}

function One({ r }: { r: Release }) {
  const { s, act, busy } = useApp();
  const missing = useMissing()(r);
  const out = r.state === "out", done = r.kind === "game" ? "played" : "watched";
  const liked = r.liked && (r.liked[0] === r.liked[1] ? `Everyone who rated the last one gave it a ${r.liked[0]}` : `You gave the last one from ${r.liked[0]} to ${r.liked[1]}`);
  const post = (what: string, body?: unknown) => () => void act(`/releases/${r.id}/${what}`, body);
  return (
    <Card
      t={r}
      wide={out && !!r.wide}
      first={r.season ? <span className="b">Season {r.season}</span> : undefined}
      under={r.maybe ? (
        <>
          <p>It's in the same series as a game you've played, but we can't tell whether it's a sequel.</p>
          <div className="row">
            <button className="btn" disabled={busy} onClick={post("keep")}>Follow it</button>
            <button className="btn" disabled={busy} onClick={post("hide")}>Not interested</button>
          </div>
        </>
      ) : (
        <>
          {r.onShelf ? <p className="b">It's on the shelf</p> : (out || r.state === "early" || r.state === "airing") && <button className="btn main" disabled={busy} onClick={post("shelve")}>Put it on the shelf</button>}
          {!r.onShelf && (out || r.state === "early" || r.state === "airing") && <button className="link" disabled={busy} onClick={post("watched")} aria-label={`Already ${done} ${title(r)}`}>Already {done} this</button>}
          {!out && !r.onShelf && (
            <Choice small label="Put it on the shelf when" value={r.when} options={r.kind === "game" ? [["start", "You can play it early"], ["all", "It's finished"]] : [["start", "It starts"], ["all", "Every episode is out"]]} onPick={(when) => post("when", { when })()} />
          )}
          {!r.onShelf && <button className="link" disabled={busy} onClick={post("hide")} aria-label={`Not interested in ${title(r)}`}>Not interested</button>}
        </>
      )}
    >
      {facts(r, s.today).map((f) => <span key={f}>{f}</span>)}
      {liked && <span>{liked}</span>}
      {missing && <span className="b">{missing}</span>}
    </Card>
  );
}
