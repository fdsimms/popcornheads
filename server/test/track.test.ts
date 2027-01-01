import { describe, expect, it, vi } from "vitest";
import { GAMES, SHOWS, setup } from "./helpers.ts";
import { gameFacts, liveSources, showFacts } from "../src/sources.ts";

const seen = (key: string, season: number) => ({ kind: "show", name: SHOWS[key].name, season, source: "tvmaze", sourceId: String(SHOWS[key].id), to: "past" });
const played = (id: string) => ({ kind: "game", name: GAMES[id].labels.en.value, source: "wikidata", sourceId: id, to: "past" });
type App = Awaited<ReturnType<typeof setup>>;
const names = async (a: App) => (await a.Ana.state()).releases.map((r) => [r.name, r.season, r.state]);

describe("new seasons", () => {
  it("lists the one after the last they finished, and doesn't fill the shelf from years of history", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    for (const [k, n] of [["pitt", 1], ["pitt", 2], ["silo", 2], ["severance", 2], ["bear", 5], ["horses", 5]] as const) await a.Ana.post("/api/titles", seen(k, n));
    await a.lookUp();
    expect(await names(a)).toEqual([
      ["Silo", 3, "out"],
      ["Slow Horses", 6, "out"],
      ["The Pitt", 3, "dated"],
      ["Severance", 3, "undated"],
    ]);
    const s = await a.Ana.state();
    expect(s.shelf).toEqual([]);
    expect(s.checkedAt).toBe("2026-12-25T17:00:00.000Z");
    expect(a.told("Ana")).toEqual([]);
    // One tap puts it there.
    const silo = s.releases[0];
    expect((await a.Ana.post(`/api/releases/${silo.id}/shelve`)).shelf[0]).toMatchObject({ name: "Silo", season: 3, episodes: 10, addedBy: null });
  });

  it("is on the shelf as soon as somebody adds it themselves, only once, and is suggested again when it's taken off", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("severance", 2));
    await a.lookUp();
    expect((await a.Ana.state()).releases).toMatchObject([{ name: "Severance", season: 3, onShelf: false }]);
    const s = await a.Ben.post("/api/titles", { ...seen("severance", 3), to: "shelf" });
    expect(s.releases).toMatchObject([{ season: 3, onShelf: true }]);
    // From a page that was open since before.
    const again = await a.Ana.post(`/api/releases/${s.releases[0].id}/shelve`);
    expect(again.shelf).toMatchObject([{ season: 3, addedBy: a.ids.Ben, fromApp: false }]);
    const off = await a.Ben.post(`/api/titles/${again.shelf[0].id}/remove`);
    expect(off.releases).toMatchObject([{ season: 3, onShelf: false }]);
  });

  it("goes to History when they've already watched it", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("silo", 2));
    await a.lookUp();
    const { id } = (await a.Ana.state()).releases[0];
    const s = await a.Ben.post(`/api/releases/${id}/watched`);
    expect([s.shelf, s.toRate]).toEqual([[], null]);
    // Season 3 is off the list, and whatever comes after it is looked up right away.
    expect(s.releases.filter((r) => r.season === 3)).toEqual([]);
    expect(s.history.find((p) => p.title.season === 3)).toMatchObject({ finishedOn: null, quit: false, title: { name: "Silo", watched: 10 } });
    expect(await a.Ana.no(`/api/releases/${id}/watched`)).toBe("That isn't on the list anymore.");
  });
  it("can't have been watched before it starts", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("pitt", 2));
    await a.lookUp();
    const { id } = (await a.Ana.state()).releases[0];
    expect(await a.Ana.no(`/api/releases/${id}/watched`)).toBe("That isn't out yet.");
  });

  it("goes on the shelf by itself the day the last episode is out, and says so once", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("pitt", 2));
    await a.lookUp();
    // Every episode is listed by the time it's on.
    const full = structuredClone(SHOWS.pitt);
    for (let i = 2; i <= 15; i++) full._embedded.episodes.push({ season: 3, number: i, type: "regular", airdate: new Date(Date.UTC(2027, 0, 7 + (i - 1) * 7)).toISOString().slice(0, 10) });
    a.sources.shows.set(String(full.id), showFacts(full));
    a.go("2027-04-14T17:00:00Z");
    await a.lookUp();
    expect((await a.Ana.state()).shelf).toEqual([]);
    expect((await names(a))[0]).toEqual(["The Pitt", 3, "airing"]);
    a.go("2027-04-15T17:00:00Z");
    await a.lookUp();
    await a.lookUp();
    expect((await a.Ana.state()).shelf).toEqual([expect.objectContaining({ name: "The Pitt", season: 3, addedBy: null })]);
    expect(a.told("Dee")).toEqual(["The Pitt is back"]);
    // Taking it off the shelf sticks.
    await a.Ana.post(`/api/titles/${(await a.Ana.state()).shelf[0].id}/remove`);
    await a.lookUp();
    expect((await a.Ana.state()).shelf).toEqual([]);
  });

  it("goes on when it starts, if that's what they chose", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("pitt", 2));
    await a.lookUp();
    const { id } = (await a.Ana.state()).releases[0];
    expect((await a.Ana.post(`/api/releases/${id}/when`, { when: "start" })).shelf).toEqual([]);
    a.go("2027-01-07T17:00:00Z");
    await a.lookUp();
    expect((await a.Ana.state()).shelf).toHaveLength(1);
  });

  it("keeps the list when a lookup fails, and tries again the same day", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("pitt", 2));
    await a.lookUp();
    a.go("2026-12-26T17:00:00Z");
    a.sources.down = true;
    const error = console.error;
    console.error = () => {};
    await a.lookUp();
    console.error = error;
    expect((await a.Ana.state()).releases).toHaveLength(1);
    expect((await a.Ana.state()).checkedAt).toBe("2026-12-25T17:00:00.000Z");
  });

  it("moves on once they've started that season, and hides what they aren't interested in", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    await a.Ana.post("/api/titles", seen("silo", 2));
    await a.Ana.post("/api/titles", seen("horses", 5));
    await a.lookUp();
    const [silo, horses] = (await a.Ana.state()).releases;
    await a.Ana.post(`/api/releases/${horses.id}/hide`);
    const s = await a.Ana.post(`/api/releases/${silo.id}/shelve`);
    await a.Ana.post(`/api/titles/${s.shelf[0].id}/start`);
    await a.lookUp();
    expect((await a.Ana.state()).releases).toEqual([]);
    await a.Ana.post("/api/progress", { watched: 10 });
    await a.lookUp();
    expect(await names(a)).toEqual([["Silo", 4, "dated"]]);
  });
});

describe("sequels", () => {
  it("finds what follows a game, straight or through its series, and asks about the ones that might not be sequels", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    for (const id of ["Q29300592", "Q59756366", "Q21039915", "Q17452"]) await a.Ana.post("/api/titles", played(id));
    // A side game in the same series that came out years ago is only noise.
    a.sources.all.set("Q9", { ...a.sources.all.get("Q124464991")!, id: "Q9", name: "Old Side Game", full: "2019-01-01", early: null });
    await a.lookUp();
    const list = (await a.Ana.state()).releases;
    const by = Object.fromEntries(list.map((r) => [r.name, r]));
    expect(by["Hollow Knight: Silksong"]).toMatchObject({ state: "out", maybe: false });
    expect(by["Hades II"].state).toBe("out");
    expect(by["Grand Theft Auto VI"].state).toBe("out");
    expect(by["Subnautica: Below Zero"].maybe).toBe(false);
    expect(by["Old Side Game"]).toBeUndefined();
    // Only its series says so, so they're asked.
    const maybe = by["Subnautica 2"];
    expect(maybe.maybe).toBe(true);
    expect((await a.Ana.post(`/api/releases/${maybe.id}/keep`)).releases.find((r) => r.id === maybe.id)!.maybe).toBe(false);
    await a.lookUp();
    expect((await a.Ana.state()).releases.find((r) => r.id === maybe.id)!.maybe).toBe(false);
  });
});

describe("asking the sites", () => {
  const answer = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
  it("reads a search, and waits when told to", async () => {
    const urls: string[] = [];
    let first = true;
    const s = liveSources("test", (async (url: string, init: RequestInit) => {
      urls.push(url);
      expect(new Headers(init.headers).get("user-agent")).toBe("test");
      if (first) {
        first = false;
        return answer({}, 429, { "retry-after": "1" });
      }
      return answer([{ show: { ...SHOWS.pitt, premiered: "2025-01-09", image: { medium: "http://static.tvmaze.com/a.jpg" } } }, { show: { id: 5, name: "Other", image: { medium: "https://elsewhere.example/a.jpg" } } }]);
    }) as typeof fetch);
    const t = Date.now();
    const found = await s.findShows("the pitt");
    expect(Date.now() - t).toBeGreaterThan(900);
    expect(urls).toHaveLength(2);
    expect(found[0]).toMatchObject({ name: "The Pitt", about: expect.stringContaining("2025, HBO Max"), art: "https://static.tvmaze.com/a.jpg" });
    expect(found[1].art).toBeNull();
  });
  it("puts the exact name first", async () => {
    const s = liveSources("test", (async (url: string) => (url.includes("list=search") ? answer({ query: { search: [{ title: "Q115641620" }, { title: "Q59756366" }] } }) : answer({ entities: { Q115641620: GAMES.Q115641620, Q59756366: GAMES.Q59756366 } }))) as typeof fetch);
    const found = await s.findGames("hades ");
    expect(found.map((f) => f.name)).toEqual(["Hades", "Hades II"]);
    expect(found[0].about).toBe("Game, 2020");
  });
  it("doesn't take it for an answer when Wikidata says that it's too busy", async () => {
    const s = liveSources("test", (async () => answer({ error: { code: "maxlag", info: "Waiting for a database server" } })) as typeof fetch);
    await expect(s.games(["Q29300592"])).rejects.toThrow("Try again in a minute");
  });
  it("gives up with something a person can act on", async () => {
    const s = liveSources("test", (async () => answer({}, 429, { "retry-after": "60" })) as typeof fetch);
    await expect(s.findShows("x")).rejects.toThrow("Try again in a minute, or add it by name.");
  });
  it("doesn't hold a search up behind a long wait", async () => {
    vi.useFakeTimers();
    try {
      const s = liveSources("test", (async () => answer({}, 429, { "retry-after": "300" })) as typeof fetch);
      const slow = s.show("1").catch(() => "gave up");
      const quick = s.findShows("moss").catch((e) => e.message);
      await vi.advanceTimersByTimeAsync(15_000);
      expect(await Promise.race([quick, Promise.resolve("still waiting")])).toContain("Try again in a minute");
      await vi.advanceTimersByTimeAsync(700_000);
      expect(await slow).toBe("gave up");
    } finally {
      vi.useRealTimers();
    }
  });
  it("leaves out downloadable extras", async () => {
    const extra = { ...structuredClone(GAMES.Q29300592), id: "Q1", claims: { P31: [{ rank: "normal", mainsnak: { datavalue: { value: { id: "Q1066707" } } } }] } };
    const s = liveSources("test", (async () => answer({ entities: { Q1: extra, Q29300592: GAMES.Q29300592 } })) as typeof fetch);
    expect((await s.games(["Q1", "Q29300592"])).map((g) => g.id)).toEqual(["Q29300592"]);
    expect(gameFacts(GAMES.Q29300592).followedBy).toEqual(["Q63294487"]);
  });
});
