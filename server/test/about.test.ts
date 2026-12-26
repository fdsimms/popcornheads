import { describe, expect, it } from "vitest";
import { blurb } from "../src/sources.ts";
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

  it("isn't offered for something typed in", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1 });
    expect(s.shelf[0].hasAbout).toBe(false);
    expect((await a.Ana.call("GET", `/api/titles/${s.shelf[0].id}/about`)).status).toBe(404);
  });
});
