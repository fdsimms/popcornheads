import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Choice, Page, Sure, title } from "../ui.tsx";
import { Card, Idea } from "../card.tsx";
import { useMissing } from "../have.tsx";
import type { Release, Title } from "../../../shared/types.ts";
import { dayText } from "../../../shared/rules.ts";

export function Head({ on }: { on: "/shelf" | "/new" }) {
  return (
    <header className="top">
      <h1>Shelf</h1>
      <div className="tabs">
        <A href="/shelf" aria-current={on === "/shelf" ? "page" : undefined}>Ideas</A>
        <A href="/new" aria-current={on === "/new" ? "page" : undefined}>New seasons</A>
      </div>
    </header>
  );
}

export function Shelf() {
  const { s, act } = useApp();
  const idea = (t: Title) => <Idea key={t.id} t={t} start={!s.now && !t.notOut && <Sure ask="Start it without a vote" warn={`${t.name} goes on Now, and nobody votes.`} yes="Start it" no="Not now" onYes={() => void act(`/titles/${t.id}/start`)} />} />;
  const out = s.shelf.filter((t) => !t.notOut);
  // Soonest first, and the ones with no date last.
  const coming = s.shelf.filter((t) => t.notOut).sort((a, b) => (a.notOut!.on ?? "9").localeCompare(b.notOut!.on ?? "9"));
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/shelf" />
      <main>
        <A href="/add?to=shelf" className="btn main add">
          Add an idea
        </A>
        {out.length > 0 && <div className="shelf">{out.map(idea)}</div>}
        {!s.shelf.length && <p>Nothing on the shelf yet. Add something you'd like to watch or play with everyone.</p>}
        {coming.length > 0 && (
          <section className="stack">
            <h2 className="big">Not out yet</h2>
            <div className="shelf">{coming.map(idea)}</div>
          </section>
        )}
      </main>
    </Page>
  );
}

export function NewSeasons() {
  const { s } = useApp();
  const here = s.releases.filter((r) => !r.maybe && ["out", "airing", "early"].includes(r.state));
  const coming = s.releases.filter((r) => !r.maybe && !here.includes(r));
  const maybe = s.releases.filter((r) => r.maybe);
  const part = (name: string, list: Release[]) =>
    list.length > 0 && (
      <section className="stack">
        <h2 className="big">{name}</h2>
        <div className="news">{list.map((r) => <One key={r.id} r={r} />)}</div>
      </section>
    );
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/new" />
      <main style={{ gap: "2.25rem" }}>
        <p>New seasons and sequels of what you've finished.</p>
        {!s.releases.length && !!s.history.length && <p>Nothing new has been announced yet. We check every morning.</p>}
        {part("Out now", here)}
        {part("On the way", coming)}
        {part("Is this a sequel?", maybe)}
        <Credits />
      </main>
    </Page>
  );
}

export function Credits() {
  return (
    <p className="g">
      Shows come from <a href="https://www.tvmaze.com">TVmaze</a> and games from <a href="https://www.wikidata.org">Wikidata</a>. Volunteers update both, so some dates may be missing or out of date. Game covers and times to beat come from <a href="https://www.igdb.com">IGDB</a>. Movie posters and lengths come from <a href="https://www.themoviedb.org">TMDB</a>. This product uses the TMDB API but is not endorsed or certified by TMDB.
    </p>
  );
}

function facts(r: Release, today: string): string[] {
  const day = (d: string) => dayText(d, today);
  const end = r.endOn && `${r.endGuessed ? "Probably all" : "All"} out by ${day(r.endOn)}`;
  if (r.kind === "game") {
    if (r.state === "out") return [r.endOn ? `Came out ${day(r.endOn)}` : "It's out"];
    if (r.state === "early") return ["Playable now, but not finished", ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : ["No date yet for the finished version"])];
    if (r.state === "dated") return r.startOn !== r.endOn ? [`Playable early ${day(r.startOn!)}`, ...(r.endOn ? [`Finished version ${day(r.endOn)}`] : [])] : [`Comes out ${day(r.startOn!)}`];
    return ["Announced", "No release date yet"];
  }
  if (r.state === "out") return [r.episodes ? `All ${r.episodes} episodes are out` : "It's all out"];
  if (r.state === "airing") return [`Started ${day(r.startOn!)}`, end || "More episodes to come"];
  if (r.state === "dated") return r.startOn === r.endOn ? [`All out ${day(r.startOn!)}`] : [`Starts ${day(r.startOn!)}`, ...(end ? [end] : [])];
  return ["Announced", "No date yet"];
}

function One({ r }: { r: Release }) {
  const { s, act, busy } = useApp();
  const missing = useMissing()(r);
  const out = r.state === "out";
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
          {!out && !r.onShelf && (
            <Choice small label="Put it on the shelf when" value={r.when} options={r.kind === "game" ? [["start", "You can play it early"], ["all", "It's finished"]] : [["start", "It starts"], ["all", "It's all out"]]} onPick={(when) => post("when", { when })()} />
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
