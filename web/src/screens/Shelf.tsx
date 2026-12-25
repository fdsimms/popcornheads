import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Art, Choice, Page, Sure, kindText, lengthText, title, useByText } from "../ui.tsx";
import { Fix, Where, useMissing } from "../have.tsx";
import type { Release } from "../../../shared/types.ts";
import { dayText } from "../../../shared/rules.ts";

export function Head({ on }: { on: "/shelf" | "/new" | "/spare" }) {
  return (
    <header className="top">
      <h1>Shelf</h1>
      <div className="tabs">
        <A href="/shelf" aria-current={on === "/shelf" ? "page" : undefined}>Ideas</A>
        <A href="/new" aria-current={on === "/new" ? "page" : undefined}>New seasons</A>
        <A href="/spare" aria-current={on === "/spare" ? "page" : undefined}>One-offs</A>
      </div>
    </header>
  );
}

export function Shelf() {
  const { s, act, busy } = useApp();
  const by = useByText();
  return (
    <Page tab="/shelf">
      <Head on="/shelf" />
      <main>
        <A href="/add?to=shelf" className="btn main">
          Add a show or game
        </A>
        {s.shelf.length ? (
          <div>
            {s.shelf.map((t) => (
              <div className="idea" key={t.id}>
                <Art t={t} size="thumb" />
                <div className="lines">
                  <h2>{t.name}</h2>
                  <span>{kindText(t)}</span>
                  {lengthText(t) && <span>{lengthText(t)}</span>}
                  <Where t={t} />
                  <span>{by(t)}</span>
                  <Fix t={t} always />
                  {!s.now && <Sure ask="Start this one" warn={`${t.name} goes on Now without a vote.`} yes="Start it" no="Not now" onYes={() => void act(`/titles/${t.id}/start`)} />}
                </div>
                {(t.addedBy === s.me.id || t.addedBy === null) && (
                  <button className="link" disabled={busy} onClick={() => void act(`/titles/${t.id}/remove`)} aria-label={`Remove ${title(t)}`}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="g">Nothing on the shelf yet. Add something you'd like to watch or play with everyone.</p>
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
      <section className="stack" style={{ gap: "1.25rem" }}>
        <h2 className="big">{name}</h2>
        <div className="shows">{list.map((r) => <One key={r.id} r={r} />)}</div>
      </section>
    );
  return (
    <Page tab="/shelf">
      <Head on="/new" />
      <main style={{ gap: "2.25rem" }}>
        <p className="g">New seasons and sequels of what you've finished.</p>
        {!s.releases.length && (
          <div className="stack">
            <p>{s.history.length ? "Nothing new has been announced yet. We look every morning." : "Add shows and games you've finished, and new seasons and sequels show up here."}</p>
            <A href="/paste" className="btn main">Paste a list</A>
            <A href="/add?to=past" className="btn">Add one at a time</A>
          </div>
        )}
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
      Shows come from <a href="https://www.tvmaze.com">TVmaze</a> and games from <a href="https://www.wikidata.org">Wikidata</a>. Volunteers keep both up to date, so a date can be missing or late.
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
  const wide = out && r.wide;
  const liked = r.liked && (r.liked[0] === r.liked[1] ? `Everyone who rated the last one gave it a ${r.liked[0]}` : `You gave the last one from ${r.liked[0]} to ${r.liked[1]}`);
  const post = (what: string, body?: unknown) => () => void act(`/releases/${r.id}/${what}`, body);
  return (
    <article className="stack">
      {wide && <Art t={r} size="hero" />}
      <div style={{ display: "flex", gap: "0.875rem" }}>
        {!wide && <Art t={r} size="thumb s" />}
        <div className="lines">
          <h3>{title(r)}</h3>
          {facts(r, s.today).map((f) => <span key={f}>{f}</span>)}
          {liked && <span>{liked}</span>}
          {missing && <span className="b">{missing}</span>}
        </div>
      </div>
      {r.maybe ? (
        <>
          <p className="g">It's in the same series as a game you've played, but we can't tell whether it's a sequel.</p>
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
          {!r.onShelf && <button className="link" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={post("hide")} aria-label={`Not interested in ${title(r)}`}>Not interested</button>}
        </>
      )}
    </article>
  );
}
