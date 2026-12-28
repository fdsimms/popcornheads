import { describe, expect, it } from "vitest";
import { bestMatch, nameKey, readList } from "../../shared/paste.ts";
import type { Found } from "../../shared/types.ts";
import { SHOWS, setup } from "./helpers.ts";

const read = (text: string) => readList(text).map((l) => [l.name, l.seasons.at(-1) ?? null, ...(l.year ? [l.year] : [])]);

describe("reading a pasted list", () => {
  it("takes one thing from each line and leaves out bullets, ratings and notes", () => {
    expect(read("Severance\n- Silo\n* The Pitt\n\u2022 Andor\n1. Slow Horses\n2) 24\n[x] Fargo\n\u2705 Moss\n\n   \n---")).toEqual([
      ["Severance", null], ["Silo", null], ["The Pitt", null], ["Andor", null], ["Slow Horses", null], ["24", null], ["Fargo", null], ["Moss", null],
    ]);
    expect(read("Silo - so good\nThe Bear 4/5\nDark (finished 2021)")).toEqual([["Silo", null], ["The Bear", null], ["Dark (finished 2021)", null]]);
  });
  it("finds the last season, however it's written", () => {
    expect(read("Severance season 2\nThe Wire seasons 1-5\nSlow Horses S3\nFargo s1-s4\nThe Bear (Season 03)\nLost, seasons 1, 2 and 3\nSilo - season 2 - great\nThe Americans 1-6\nDark S01 to S03\nTaskmaster series 9")).toEqual([
      ["Severance", 2], ["The Wire", 5], ["Slow Horses", 3], ["Fargo", 4], ["The Bear", 3], ["Lost", 3], ["Silo", 2], ["The Americans", 6], ["Dark", 3], ["Taskmaster", 9],
    ]);
    expect(read("The Sopranos (all seasons)\nVeep complete series")).toEqual([["The Sopranos", null], ["Veep", null]]);
  });
  it("finds every season it names", () => {
    const seasons = (text: string) => readList(text).map((l) => (l.all ? "all" : l.seasons));
    expect(seasons("Fargo s1-4\nLost, seasons 1, 2 and 5\nDark S01 to S03\nVeep seasons 1-3, 6\nThe Wire (all seasons)\nSilo season 2")).toEqual([[1, 2, 3, 4], [1, 2, 5], [1, 2, 3], [1, 2, 3, 6], "all", [2]]);
  });
  it("leaves numbers that belong to the name alone", () => {
    expect(read("Ocean's 8\n3 Body Problem\n1923\nBlake's 7\nBrooklyn Nine-Nine\nStation Eleven\nOvercooked 2\nX-Men '97\n9-1-1")).toEqual([
      ["Ocean's 8", null], ["3 Body Problem", null], ["1923", null], ["Blake's 7", null], ["Brooklyn Nine-Nine", null], ["Station Eleven", null], ["Overcooked 2", null], ["X-Men '97", null], ["9-1-1", null],
    ]);
  });
  it("keeps the year, splits a single line at its commas, and drops repeats", () => {
    expect(read("The Office (2005)")).toEqual([["The Office", null, "2005"]]);
    expect(read("Silo, Andor, Severance")).toEqual([["Silo", null], ["Andor", null], ["Severance", null]]);
    expect(read("The Bear\nthe bear\nBear\nThe Bear s2")).toEqual([["The Bear", null], ["The Bear", 2]]);
  });
  it("is quick with a line made to be slow", () => {
    const start = Date.now();
    readList(`${"- ".repeat(5000)}\nx ${"season 1 and ".repeat(2000)}\nx${" -".repeat(4000)}x\n${"1. ".repeat(4000)}`);
    expect(Date.now() - start).toBeLessThan(500);
  });
});

describe("matching a line to a search", () => {
  const f = (name: string, year: string, weight = 0): Found => ({ source: "tvmaze", sourceId: name + year, kind: "show", name, about: "", year, weight, art: null, whereOn: "" });
  const match = (line: string, ...found: Found[]) => {
    const r = bestMatch(readList(line)[0], found);
    return [r.best && `${r.best.name} ${r.best.year}`, r.sure];
  };
  it("is sure of the only one with that name, or the one everybody means", () => {
    expect(nameKey("The Sh\u014dgun & Co.")).toBe(nameKey("shogun and co"));
    expect(match("silo", f("Silo", "2023"), f("Silos", "2010"))).toEqual(["Silo 2023", true]);
    expect(match("Dark", f("Dark", "2017", 99), f("The Dark", "2026", 95))).toEqual(["Dark 2017", true]);
    expect(match("office", f("The Office", "2005", 99))).toEqual(["The Office 2005", true]);
    expect(match("fargo", f("Fargo", "2003", 5), f("Fargo", "2014", 96))).toEqual(["Fargo 2014", true]);
  });
  it("isn't sure when two could be it, or the name is only close", () => {
    expect(match("The Office", f("The Office", "2005", 99), f("The Office", "2001", 90))).toEqual(["The Office 2005", false]);
    expect(match("The Office (2001)", f("The Office", "2005", 99), f("The Office", "2001", 90))).toEqual(["The Office 2001", true]);
    expect(match("Severence", f("Severance", "2022", 99))).toEqual(["Severance 2022", false]);
    expect(match("Moss")).toEqual([null, false]);
  });
});

describe("adding the list", () => {
  const one = (name: string, more = {}) => ({ kind: "show", name, season: 1, episodes: 8, ...more });
  it("puts it all in History in order, passes over repeats, and looks up what's next", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", { ...one("Quarry"), to: "past" });
    const s = await a.Ana.post("/api/past", { titles: [one("Moss"), one("Quarry"), one("Severance", { season: 2, source: "tvmaze", sourceId: String(SHOWS.severance.id) }), { kind: "game", name: "Lantern" }] });
    expect(s.history.map((p) => p.title.name)).toEqual(["Moss", "Severance", "Lantern", "Quarry"]);
    // Nobody is asked to rate years of things at once.
    expect(s.toRate).toBeNull();
    await new Promise((done) => setTimeout(done, 20));
    expect((await a.Ana.state()).releases.map((r) => [r.name, r.season])).toEqual([["Severance", 3]]);
    expect(a.told("Ben")).toEqual([]);
  });
  it("gives each season of a show a card of its own, the latest on top", async () => {
    const a = await setup();
    const moss = { kind: "show", name: "Moss", seasons: [{ season: 1, episodes: 8 }, { season: 3, episodes: 6 }] };
    const s = await a.Ana.post("/api/past", { titles: [moss, { kind: "show", name: "Quarry", season: 1 }] });
    expect(s.history.map((p) => [p.title.name, p.title.season])).toEqual([["Moss", 3], ["Moss", 1], ["Quarry", 1]]);
    // The most at once counts shows, not seasons.
    const many = Array.from({ length: 100 }, (_, i) => ({ kind: "show", name: `Show ${i}`, seasons: [{ season: 1 }, { season: 2 }] }));
    expect((await a.Ana.post("/api/past", { titles: many })).history.length).toBe(203);
  });
  it("adds none of it when something in it is wrong", async () => {
    const a = await setup();
    expect(await a.Ana.no("/api/past", { titles: [one("Moss"), { kind: "movie", name: "Heat" }] })).toBe("Pick a show or a game.");
    expect(await a.Ana.no("/api/past", { titles: [] })).toContain("nothing to add");
    expect(await a.Ana.no("/api/past", { titles: Array.from({ length: 101 }, (_, i) => one(`Show ${i}`)) })).toContain("more than 100");
    expect((await a.Ana.state()).history).toEqual([]);
  });
});
