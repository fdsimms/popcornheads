import { describe, expect, it } from "vitest";
import { SHOWS, setup } from "./helpers.ts";
import { suggest } from "../src/suggest.ts";
import { liveSources, type Similar } from "../src/sources.ts";
import { liveTmdb } from "../src/tmdb.ts";
import { liveIgdb } from "../src/igdb.ts";

const finished = (key: string, season = 1) => ({ kind: "show", name: SHOWS[key].name, season, source: "tvmaze", sourceId: String(SHOWS[key].id), to: "past" });
const like = (sourceId: string, name: string): Similar => ({ sourceId, name, art: null, wide: null, whereOn: "Netflix", hours: null });

async function withSuggestions() {
  const a = await setup("2026-12-25T17:00:00Z");
  await a.Ana.post("/api/titles", finished("pitt"));
  await a.Ana.post("/api/titles", finished("silo"));
  const pitt = String(SHOWS.pitt.id);
  const silo = String(SHOWS.silo.id);
  a.sources.likes.set(pitt, ["a", "b", "c"]);
  a.sources.likes.set(silo, ["d", "a"]);
  // Severance can be shelved, because its seasons can be looked up.
  a.sources.similar.set("a", like(String(SHOWS.severance.id), "Severance"));
  for (const [ref, id, name] of [["b", "9001", "Two"], ["c", "9002", "Three"], ["d", "9003", "Four"]]) a.sources.similar.set(ref, like(id, name));
  const { group_id } = a.db.prepare("SELECT group_id FROM people LIMIT 1").get() as { group_id: string };
  const find = () => suggest(a.db, a.sources, group_id, a.now);
  await find();
  return { ...a, find, pitt, silo };
}
const names = async (a: Awaited<ReturnType<typeof withSuggestions>>) => (await a.Ana.state()).suggestions.map((s) => `${s.name}, after ${s.because}`);

describe("suggestions", () => {
  it("takes turns between what was finished, and lists each thing once", async () => {
    const a = await withSuggestions();
    expect(await names(a)).toEqual(["Four, after Silo", "Severance, after The Pitt", "Two, after The Pitt", "Three, after The Pitt"]);
  });

  it("puts one on the shelf as the idea of whoever tapped it, from its first season", async () => {
    const a = await withSuggestions();
    const x = (await a.Ana.state()).suggestions.find((s) => s.name === "Severance")!;
    const s = await a.Ben.post(`/api/suggestions/${x.id}/shelve`);
    expect(s.shelf[0]).toMatchObject({ name: "Severance", season: 1, addedBy: s.me.id });
    expect(s.suggestions.map((y) => y.name)).not.toContain("Severance");
    // Taking it off the shelf doesn't bring it back as a suggestion.
    await a.Ben.post(`/api/titles/${s.shelf[0].id}/remove`);
    await a.find();
    expect((await names(a)).join()).not.toContain("Severance");
  });

  it("doesn't suggest what they've turned down again", async () => {
    const a = await withSuggestions();
    const x = (await a.Ana.state()).suggestions[0];
    await a.Ana.post(`/api/suggestions/${x.id}/hide`);
    await a.find();
    expect(await names(a)).not.toContain("Four, after Silo");
    expect(await names(a)).toHaveLength(3);
  });

  it("keeps what's there when nothing can be looked up", async () => {
    const a = await withSuggestions();
    const before = await names(a);
    a.sources.down = true;
    await a.find();
    expect(await names(a)).toEqual(before);
  });

  it("leaves out what they rated low", async () => {
    const a = await withSuggestions();
    const s = await a.Ana.state();
    await a.Ana.post(`/api/titles/${s.history.find((p) => p.title.name === "Silo")!.title.id}/rate`, { stars: 2 });
    await a.find();
    expect((await names(a)).join()).not.toContain("after Silo");
  });

  it("asks TMDB by the show's IMDb number, and nothing without the keys", async () => {
    const asked: string[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      asked.push(String(url));
      const json = (x: unknown) => new Response(JSON.stringify(x));
      if (url.includes("tvmaze.com/shows/1?")) return json({ id: 1, name: "One", externals: { imdb: "tt0000001" } });
      if (url.includes("/find/tt0000001")) return json({ tv_results: [{ id: 5 }] });
      if (url.includes("/tv/5/recommendations")) return json({ results: [{ id: 6 }, { id: 7 }] });
      if (url.includes("oauth2")) return json({ access_token: "t", expires_in: 3600 });
      if (url.includes("/v4/games")) return json([{ similar_games: [{ slug: "other-game" }] }]);
      throw new Error(`Not expected: ${url} ${init?.body}`);
    }) as typeof fetch;
    const sources = liveSources("test", fake, { tmdb: liveTmdb("k", fake), igdb: liveIgdb("i", "s", fake) });
    expect(await sources.like("show", "1")).toEqual(["6", "7"]);
    expect(asked.some((u) => u.includes("find/tt0000001?external_source=imdb_id&api_key=k"))).toBe(true);
    expect(await liveIgdb("i", "s", fake).like("hades")).toEqual(["other-game"]);
    expect(await liveSources("test", fake).like("show", "1")).toEqual([]);
  });
});

it("only suggests a movie that's out", async () => {
  const movie = (date: string) => ({ id: "Q1", labels: { en: { value: "Lantern" } }, claims: { P577: [{ mainsnak: { datavalue: { value: { time: `+${date}T00:00:00Z`, precision: 11 } } } }] } });
  const find = (date: string) => {
    const fake = (async (url: string) => new Response(JSON.stringify(url.includes("list=search") ? { query: { search: [{ title: "Q1" }] } } : { entities: { Q1: movie(date) } }))) as typeof fetch;
    return liveSources("test", fake).lookLike("movie", "5", "2026-12-25");
  };
  expect(await find("2020-01-01")).toMatchObject({ sourceId: "Q1", name: "Lantern" });
  expect(await find("2027-06-01")).toBeNull();
}, 15_000);
