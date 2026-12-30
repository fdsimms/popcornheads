import { describe, expect, it } from "vitest";
import { fillIn } from "../src/details.ts";
import { liveIgdb } from "../src/igdb.ts";
import { liveSources } from "../src/sources.ts";
import { liveTmdb } from "../src/tmdb.ts";
import { gameNights } from "../../shared/rules.ts";
import { setup } from "./helpers.ts";

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const game = { kind: "game", name: "Lantern", source: "wikidata", sourceId: "Q1" };
const cover = "https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg";

describe("how long a game takes", () => {
  it("is counted in the group's own nights, rounded up", async () => {
    expect([gameNights(7, 120), gameNights(8, 120), gameNights(0.5, 180)]).toEqual([4, 4, 1]);
    const a = await setup();
    a.sources.known.set("Q1", { art: cover, hours: 7 });
    let s = await a.Ana.post("/api/titles", game);
    expect(s.shelf[0]).toMatchObject({ art: cover, hours: 7, nights: 4 });
    s = await a.Ben.post("/api/group", { nightMinutes: 180 });
    expect(s.shelf[0].nights).toBe(3);
    expect(await a.Ben.no("/api/group", { nightMinutes: 7 })).toBe("Pick how long a session is.");
  });

  it("gives way to what somebody said, and changing something else doesn't fix it in place", async () => {
    const a = await setup();
    a.sources.known.set("Q1", { art: null, hours: 7 });
    let s = await a.Ana.post("/api/titles", { ...game, nights: 9 });
    expect(s.shelf[0].nights).toBe(9);
    a.sources.known.set("Q2", { art: null, hours: 7 });
    s = await a.Ana.post("/api/titles", { ...game, name: "Moss", sourceId: "Q2" });
    const id = s.shelf.find((t) => t.name === "Moss")!.id;
    await a.Ana.post(`/api/titles/${id}/edit`, { whereOn: "PC" });
    s = await a.Ana.post("/api/group", { nightMinutes: 60 });
    expect(s.shelf.find((t) => t.id === id)!.nights).toBe(7);
  });

  it("is filled in later for one that was added without it", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", game);
    // Nothing could be asked, so it's still to do.
    await fillIn(a.db, a.sources, a.now);
    a.sources.known.set("Q1", { art: cover, hours: 7 });
    await fillIn(a.db, a.sources, a.now);
    expect((await a.Ana.state()).shelf[0]).toMatchObject({ art: cover, hours: 7 });
  });
});

describe("asking IGDB and TMDB", () => {
  it("signs in to IGDB once, and takes times in seconds", async () => {
    const asked: string[] = [];
    const igdb = liveIgdb("id", "secret", (async (url: string) => {
      asked.push(url);
      if (url.includes("oauth2")) return answer({ access_token: "t", expires_in: 3600 });
      if (url.endsWith("/games")) return answer([{ id: 5, slug: "lantern", cover: { image_id: "co1" } }, { id: 6, slug: "moss" }]);
      return answer([{ game_id: 5, hastily: 18000, normally: 25200 }]);
    }) as typeof fetch);
    const found = await igdb.games(["lantern", "moss", 'x"); drop']);
    expect([...found]).toEqual([["lantern", { art: cover, hours: 7 }], ["moss", { art: null, hours: null }]]);
    await igdb.games(["lantern"]);
    expect(asked.filter((u) => u.includes("oauth2"))).toHaveLength(1);
  });

  it("takes either of TMDB's keys", async () => {
    const seen: [string, unknown][] = [];
    const fetcher = (async (url: string, init: RequestInit) => (seen.push([url, (init.headers as Record<string, string>).Authorization]), answer({ poster_path: "/a1.jpg", runtime: 131 }))) as typeof fetch;
    expect(await liveTmdb("short", fetcher).movie("5")).toEqual({ art: "https://image.tmdb.org/t/p/w342/a1.jpg", minutes: 131 });
    await liveTmdb("eyJlong", fetcher).movie("5");
    expect(seen).toEqual([["https://api.themoviedb.org/3/movie/5?api_key=short", undefined], ["https://api.themoviedb.org/3/movie/5", "Bearer eyJlong"]]);
  });

  it("still finds a game when IGDB is down", async () => {
    const entity = { id: "Q1", labels: { en: { value: "Lantern" } }, claims: { P5794: [{ mainsnak: { datavalue: { value: "lantern" } } }] } };
    const wikidata = (async (url: string) => answer(url.includes("list=search") ? { query: { search: [{ title: "Q1" }] } } : { entities: { Q1: entity } })) as typeof fetch;
    const down = { like: async () => [], trailer: async () => null, games: async () => Promise.reject(new Error("down")) };
    expect(await liveSources("test", wikidata, { igdb: down }).findGames("lantern")).toMatchObject([{ name: "Lantern", art: null, hours: null }]);
  });
});
