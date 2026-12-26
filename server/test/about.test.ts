import { describe, expect, it } from "vitest";
import { blurb, premise } from "../src/sources.ts";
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
