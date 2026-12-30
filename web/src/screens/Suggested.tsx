import { type ReactNode, useEffect, useState } from "react";
import { SeasonAbout } from "../about.tsx";
import { api, messageOf } from "../api.ts";
import { useApp } from "../app.tsx";
import { useMissing } from "../have.tsx";
import { Closes, titlePath } from "../opening.tsx";
import { A, go } from "../route.tsx";
import { Back, Facts, ICONS, Icon, Name, Page, Poster } from "../ui.tsx";
import { KIND, LikeActions, ReleaseActions, facts, likedText, newPath } from "./Suggestions.tsx";
import type { MoreAbout, Release, Suggestion } from "../../../shared/types.ts";
import { runtimeText } from "../../../shared/rules.ts";
import { Waiting } from "../waiting.tsx";

/**
 * `/new/:id`: one thing that's suggested, opened from its card, with what it takes to decide on it (the owner's choice, 28 December 2026, over
 * a link that opens in place on the card and over always saying it on the card, which stays short).
 */
export function Suggested({ id }: { id: string }) {
  const { s } = useApp();
  const release = s.releases.find((r) => r.id === id), like = s.suggestions.find((x) => x.id === id);
  if (!release && !like) {
    return (
      <Page>
        <Back title="This isn't here anymore" to="/new" />
        <main><p>Somebody may have added it or turned it down.</p></main>
      </Page>
    );
  }
  return release ? <NewOne r={release} /> : <LikeOne x={like!} />;
}

/** Asked for when the page opens. */
function useMoreAbout(path: string) {
  const [about, setAbout] = useState<MoreAbout | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    api<MoreAbout>("GET", path).then((x) => current && setAbout(x), (e) => current && setError(messageOf(e)));
    return () => {
      current = false;
    };
  }, [path]);
  return { about, error };
}

const episodeLength = (about: MoreAbout | null) => about?.minutes && `About ${runtimeText(about.minutes / 60)}`;
const Part = ({ head, children }: { head: string; children: ReactNode }) => <section className="stack"><h2>{head}</h2>{children}</section>;

function Shown({ t, sub, more, season, children, actions }: {
  t: Release | Suggestion; sub: string; more: ReturnType<typeof useMoreAbout>; season: number | null; /** The parts after what it's about. */ children: ReactNode; actions: ReactNode;
}) {
  const { about, error } = more;
  return (
    <Page of={t} lay="show">
      <Poster t={t} beside>
        <Closes t={t} to="/new" className="btn round leaves" aria-label="Back"><Icon d={ICONS.back} /></Closes>
      </Poster>
      <main className="titled">
        <header className="tight">
          <Name as="h1" most={3} first>{t.name}</Name>
          {sub && <span className="b">{sub}</span>}
        </header>
        <Part head="Description">
          <div className="stack" aria-live="polite">
            {error && <p className="bad">{error}</p>}
            {!about && !error && <Waiting />}
            {about?.show && <p>{about.show}</p>}
            {about && season !== null && <SeasonAbout season={season} text={about.season} />}
            {about && !about.show && !about.season && <p>There's no description yet.</p>}
          </div>
          {about?.trailer && <a className="btn" href={about.trailer} target="_blank" rel="noreferrer">Watch the trailer on YouTube</a>}
        </Part>
        {about && about.cast.length > 0 && <Part head="Cast"><div className="lines">{about.cast.map((n) => <span key={n}>{n}</span>)}</div></Part>}
        {children}
        <div className="stack">{actions}</div>
      </main>
    </Page>
  );
}

/** The way to what everyone thought of the one it came from. */
function Thought({ after, from }: { after: string | null; from: string }) {
  const { s } = useApp();
  if (!after || !s.history.some((p) => p.title.id === after)) return null;
  return <A href={titlePath({ id: after }, from)} className="link">What everyone thought</A>;
}

function NewOne({ r }: { r: Release }) {
  const { s } = useApp();
  const missing = useMissing()(r);
  const more = useMoreAbout(`/releases/${r.id}/about`);
  const liked = likedText(r), dates = facts(r, s.today), game = r.kind === "game";
  return (
    <Shown t={r} sub={r.season ? `Season ${r.season}` : KIND[r.kind]} more={more} season={r.season} actions={<ReleaseActions r={r} after={() => go("/new")} />}>
      {(liked || (r.after && s.history.some((p) => p.title.id === r.after))) && (
        <Part head={game ? "The last game" : "Last season"}>
          {liked && <p>{liked}</p>}
          <Thought after={r.after} from={newPath(r.id)} />
        </Part>
      )}
      <Part head="Details">
        <Facts
          rows={[
            ["", <div>{dates.map((d) => <div key={d}>{d}</div>)}</div>],
            [game ? "Came out" : "First aired", !game && more.about?.year],
            ["Each one", episodeLength(more.about)],
            ["Kind", more.about && more.about.genres.length > 0 && <div>{more.about.genres.map((g) => <div key={g}>{g}</div>)}</div>],
            ["On", r.whereOn],
            ["", missing && <span className="b">{missing}</span>],
          ]}
        />
      </Part>
    </Shown>
  );
}

function LikeOne({ x }: { x: Suggestion }) {
  const more = useMoreAbout(`/suggestions/${x.id}/about`);
  const { about } = more;
  return (
    <Shown t={x} sub={KIND[x.kind]} more={more} season={x.kind === "show" ? 1 : null} actions={<LikeActions x={x} after={() => go("/new")} />}>
      <Part head="Why you're seeing this">
        <p>Because you finished {x.because}</p>
        <Thought after={x.after} from={newPath(x.id)} />
      </Part>
      <Part head="Details">
        <Facts
          rows={[
            ["Seasons", about?.seasons],
            ["Each one", episodeLength(about)],
            [x.kind === "show" ? "First aired" : "Came out", about?.year],
            ["Kind", about && about.genres.length > 0 && <div>{about.genres.map((g) => <div key={g}>{g}</div>)}</div>],
            ["Length", x.hours !== null && runtimeText(x.hours)],
            ["To beat", x.nights !== null && `About ${x.nights} ${x.nights === 1 ? "session" : "sessions"}`],
            ["On", x.whereOn],
          ]}
        />
      </Part>
    </Shown>
  );
}
