import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Page, Sure } from "../ui.tsx";
import { Idea } from "../card.tsx";
import type { Title } from "../../../shared/types.ts";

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

/**
 * Who everything looked up comes from. Wikipedia's license asks for its name, a link to the license, and to say the words were changed. TMDB asks for its
 * sentence as it is and one of its own logos (web/public/tmdb.svg), never redrawn or recolored: https://www.themoviedb.org/about/logos-attribution.
 */
export function Credits() {
  return (
    <div className="stack g">
      <p>
        Shows come from <a href="https://www.tvmaze.com">TVmaze</a> and games from <a href="https://www.wikidata.org">Wikidata</a>. Volunteers update both, so some dates may be missing or out of date. Game covers and times to beat come from <a href="https://www.igdb.com">IGDB</a>.
      </p>
      <p>
        Descriptions of games and movies are shortened from <a href="https://en.wikipedia.org">Wikipedia</a>, under the <a href="https://creativecommons.org/licenses/by-sa/4.0/" style={{ whiteSpace: "nowrap" }}>CC BY-SA 4.0</a> license.
      </p>
      <p>
        <img className="tmdb" src="/tmdb.svg" alt="TMDB" />
        Movie posters and lengths come from <a href="https://www.themoviedb.org">TMDB</a>. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </div>
  );
}
