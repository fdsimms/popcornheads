import { describe, expect, it } from "vitest";
import { blurb, liveSources, premise } from "../src/sources.ts";
import { suggest } from "../src/suggest.ts";
import { liveTmdb } from "../src/tmdb.ts";
import { SHOWS, setup } from "./helpers.ts";

describe("what a show is about", () => {
  it("is the first paragraph, as plain words", () => {
    expect(blurb("<p>They&#39;re <i>back</i> &amp; busy.</p><p>Who's in the cast.</p>")).toBe("They're back & busy.");
    expect(blurb(null)).toBe("");
  });

  it("is read for a show that was looked up, with the season that's on the shelf", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { kind: "show", name: SHOWS.pitt.name, season: 1, source: "tvmaze", sourceId: String(SHOWS.pitt.id) });
    const t = s.shelf.find((x) => x.name === SHOWS.pitt.name)!;
    expect(t.hasAbout).toBe(true);
    expect((await a.Ben.call("GET", `/api/titles/${t.id}/about`)).body).toEqual({ show: "Friends meet in a bar & talk.", season: "They're back." });
  });

  it("takes what it is and what happens from an article, not how it went down", () => {
    const intro = "Lantern II is a 2025 game by Samuel L. Jackson. It was announced in 2022. The game follows Mira, a lamplighter. It received critical acclaim, though the story's ending drew complaints.";
    expect(premise(intro)).toBe("Lantern II is a 2025 game by Samuel L. Jackson. The game follows Mira, a lamplighter.");
  });

  it("is read for a movie that was looked up, and nobody is told of sequels to it", async () => {
    const a = await setup();
    a.sources.abouts.set("Q1", "A 2019 mystery film.");
    const s = await a.Ana.post("/api/titles", { kind: "movie", name: "Knives Out", source: "wikidata", sourceId: "Q1" });
    expect(s.shelf[0].hasAbout).toBe(true);
    expect((await a.Ben.call("GET", `/api/titles/${s.shelf[0].id}/about`)).body).toEqual({ show: "A 2019 mystery film.", season: "" });
    expect((await a.Ben.call("GET", "/api/about/Q1")).body).toEqual({ show: "A 2019 mystery film.", season: "" });
  });

  it("isn't offered for something typed in", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1 });
    expect(s.shelf[0].hasAbout).toBe(false);
    expect((await a.Ana.call("GET", `/api/titles/${s.shelf[0].id}/about`)).status).toBe(404);
  });
});

describe("more about something suggested", () => {
  /** TVmaze and TMDB, with a show of two seasons that only has a trailer for the whole of it and for season 2. */
  const sites = (seasons: number) => {
    const asked: string[] = [];
    const video = (key: string, type = "Trailer") => ({ results: [{ site: "YouTube", key, type, official: true }] });
    const fake = (async (url: string) => {
      asked.push(String(url));
      const json = (x: unknown) => new Response(JSON.stringify(x));
      if (url.includes("tvmaze.com/shows/1?")) {
        return json({
          id: 1, name: "One", summary: "<p>A family.</p>", genres: ["Drama"], premiered: "1999-01-10", externals: { imdb: "tt0000001" },
          _embedded: { seasons: Array.from({ length: seasons }, (_, i) => ({ number: i + 1, premiereDate: "1999-01-10", summary: `<p>Season ${i + 1}.</p>` })), cast: [{ person: { name: "Ann Actor" }, character: { name: "Secret Twin" } }, { person: { name: "Ann Actor" } }] },
        });
      }
      if (url.includes("/find/tt0000001")) return json({ tv_results: [{ id: 5 }] });
      if (url.includes("/tv/5/season/2/videos")) return json(video("seasontwo_2"));
      if (url.includes("/tv/5/videos")) return json(video("wholeshow_1"));
      return json({ results: [] });
    }) as typeof fetch;
    return { sources: liveSources("test", fake, { tmdb: liveTmdb("k", fake) }), asked };
  };

  it("has the actors but not who they play, and that season's trailer", async () => {
    expect(await sites(2).sources.more("show", "1", 2)).toEqual({
      show: "A family.", season: "Season 2.", genres: ["Drama"], year: "1999", seasons: 2, minutes: null, cast: ["Ann Actor"], trailer: "https://www.youtube.com/watch?v=seasontwo_2",
    });
  });

  it("takes no trailer from a later season, unless there's only the one", async () => {
    expect((await sites(2).sources.more("show", "1", 1)).trailer).toBeNull();
    expect((await sites(1).sources.more("show", "1", 1)).trailer).toBe("https://www.youtube.com/watch?v=wholeshow_1");
  });

  it("is read for a suggestion", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", { kind: "show", name: SHOWS.pitt.name, season: 1, source: "tvmaze", sourceId: String(SHOWS.pitt.id), to: "past" });
    a.sources.likes.set(String(SHOWS.pitt.id), ["a"]);
    a.sources.similar.set("a", { sourceId: String(SHOWS.severance.id), name: "Severance", art: null, wide: null, whereOn: "", hours: null });
    const { group_id } = a.db.prepare("SELECT group_id FROM people LIMIT 1").get() as { group_id: string };
    await suggest(a.db, a.sources, group_id, a.now);
    const [x] = (await a.Ana.state()).suggestions;
    expect(x.after).toBeTruthy();
    const got = await a.Ben.call("GET", `/api/suggestions/${x.id}/about`);
    expect(got.body).toMatchObject({ show: a.sources.shows.get(String(SHOWS.severance.id))!.about });
  });
});
