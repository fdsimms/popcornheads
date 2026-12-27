import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Choice, Page, Sure, title } from "../ui.tsx";
import { Idea } from "../card.tsx";

export function Head({ on }: { on: "/shelf" | "/new" }) {
  return (
    <header className="top">
      <h1>Shelf</h1>
      <div className="tabs">
        <A href="/shelf" aria-current={on === "/shelf" ? "page" : undefined}>Ideas</A>
        <A href="/new" aria-current={on === "/new" ? "page" : undefined}>Suggestions</A>
      </div>
    </header>
  );
}

export function Shelf() {
  const { s, act } = useApp();
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/shelf" />
      <main>
        <A href="/add?to=shelf" className="btn main add">
          Add an idea
        </A>
        {s.shelf.length ? (
          <div className="shelf">
            {s.shelf.map((t) => (
              <Idea key={t.id} t={t} start={!s.now && <Sure ask="Start it without a vote" warn={`${t.name} goes on Now, and nobody votes.`} yes="Start it" no="Not now" onYes={() => void act(`/titles/${t.id}/start`)} />} />
            ))}
          </div>
        ) : (
          <p>Nothing on the shelf yet. Add something you'd like to watch or play with everyone.</p>
        )}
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
