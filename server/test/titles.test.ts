import { describe, expect, it } from "vitest";
import type { ShowMore } from "../../shared/types.ts";
import { COUNTDOWN } from "../../shared/together.ts";
import { showFacts } from "../src/sources.ts";
import { SHOWS, setup } from "./helpers.ts";

// What the page for one show, game or movie has (server/src/titles.ts). What's hidden on it until you've rated it is in visibility.test.ts, and
// how loud each episode got is in talk.test.ts.

const severance = (season: number, more: object = {}) => ({ kind: "show", name: "Severance", season, episodes: 9, source: "tvmaze", sourceId: String(SHOWS.severance.id), ...more });

it("says which show a season is of, so two called the same aren't taken for one", async () => {
  const a = await setup();
  const add = async (more: object) => (await a.Ana.post("/api/titles", { ...severance(1), to: "past", ...more })).history[0].title.show;
  const looked = await add({}), typed = { source: null, sourceId: null };
  expect(await add({ season: 2 })).toBe(looked);
  expect(await add({ sourceId: "999999" })).not.toBe(looked);
  const byName = await add({ ...typed, name: "Moss" });
  expect(await add({ ...typed, name: "moss", season: 2 })).toBe(byName);
  // A number can be a show's name, and somebody else's id.
  expect(await add({ ...typed, name: String(SHOWS.severance.id), season: 3 })).not.toBe(looked);
  expect(await add({ ...typed, kind: "game", name: "Quarry" })).toBeNull();
});

describe("a show's page", () => {
  const more = async (d: Awaited<ReturnType<typeof setup>>["Ana"], id: string) => (await d.call("GET", `/api/titles/${id}/more`)).body as ShowMore;

  it("says how long an episode of that season usually is, or the show's usual while none has a time", async () => {
    const a = await setup();
    const { now } = await a.Ana.post("/api/titles", severance(1, { to: "now" }));
    expect((await more(a.Ana, now!.id)).minutes).toBe(48);
    const { seasons } = showFacts({ id: 1, name: "Moss", averageRuntime: 30, _embedded: { seasons: [{ number: 1 }], episodes: [{ season: 1, number: 1, type: "regular", runtime: null }] } });
    expect(seasons[0].minutes).toBe(30);
  });

  it("names only the episodes they've watched", async () => {
    const a = await setup();
    const { now } = await a.Ana.post("/api/titles", severance(1, { to: "now", watched: 2 }));
    expect(await more(a.Ana, now!.id)).toMatchObject({ startOn: "2022-02-18", episodes: [{ number: 1, name: "Good News About Hell", on: "2022-02-18" }, { number: 2, name: "Half Loop" }] });
    expect(JSON.stringify(await more(a.Ana, now!.id))).not.toContain("In Perpetuity");
    await a.Ana.post("/api/progress", { watched: 9 });
    expect((await more(a.Ana, now!.id)).episodes.map((e) => e.name)).toContain("The We We Are");
  });

  it("doesn't name one to whoever missed it, even once the others are past it", async () => {
    const a = await setup();
    const { now } = await a.Ana.post("/api/titles", severance(1, { to: "now", watched: 4 }));
    const named = async (d: typeof a.Ana) => (await more(d, now!.id)).episodes.map((e) => e.number);
    await a.agree();
    a.go("2026-12-04T01:20:00Z");
    await a.Cam.post(`/api/nights/${(await a.Ana.state()).night!.id}/rsvp`, { can: false });
    const ep = { title: now!.id, episode: 5 };
    await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    await a.Dee.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    a.go(new Date(a.now().getTime() + COUNTDOWN + 44 * 60_000).toISOString());
    // It's on, which isn't having seen it.
    expect(await named(a.Ana)).toEqual([1, 2, 3, 4]);
    await a.Ana.post("/api/together/pause");
    await a.Ana.post("/api/progress", { watched: 5 });
    expect(await named(a.Ana)).toEqual([1, 2, 3, 4, 5]);
    expect(await named(a.Cam)).toEqual([1, 2, 3, 4]);
    await a.Cam.post("/api/talk/seen", ep);
    expect(await named(a.Cam)).toEqual([1, 2, 3, 4, 5]);
  });

  it("names none of an idea's, and leaves out a name that's only the number again", async () => {
    const a = await setup();
    const { shelf } = await a.Ana.post("/api/titles", severance(2));
    expect((await more(a.Ana, shelf[0].id)).episodes).toEqual([]);
    const { history } = await a.Ana.post("/api/titles", severance(1, { to: "past" }));
    expect((await more(a.Ana, history[0].title.id)).episodes).toHaveLength(9);
    await a.Ana.post(`/api/titles/${shelf[0].id}/remove`);
    const past = await a.Ana.post("/api/titles", severance(2, { episodes: 10, to: "past" }));
    expect((await more(a.Ana, past.history[0].title.id)).episodes[0]).toMatchObject({ number: 1, name: "" });
  });

  it("has the other seasons, says which are here, and puts one on the shelf", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    const { history } = await a.Ana.post("/api/titles", severance(1, { to: "past" }));
    const { id } = history[0].title;
    const before = await more(a.Ben, id);
    // The third has been announced, with no date.
    expect(before.seasons).toEqual([{ number: 2, episodes: 10, out: true, year: "2025", id: null }, { number: 3, episodes: null, out: false, year: null, id: null }]);
    // Nothing about what happens in it.
    expect(JSON.stringify(before.seasons)).not.toContain("about");
    const s = await a.Ben.post(`/api/titles/${id}/season`, { season: 2 });
    expect(s.shelf).toMatchObject([{ name: "Severance", season: 2, episodes: 10, addedBy: a.ids.Ben, fromApp: false, notOut: null }]);
    expect((await more(a.Ana, id)).seasons[0].id).toBe(s.shelf[0].id);
    expect(await a.Ana.no(`/api/titles/${id}/season`, { season: 2 })).toContain("already on the shelf");
    expect(await a.Ana.no(`/api/titles/${id}/season`, { season: 9 })).toBe("Couldn't find that season anymore.");
  });

  it("puts a season they've already watched in History, without asking anyone to rate it", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    const { history } = await a.Ana.post("/api/titles", severance(1, { to: "past" }));
    const { id } = history[0].title;
    const s = await a.Ben.post(`/api/titles/${id}/season`, { season: 2, watched: true });
    expect([s.shelf, s.toRate]).toEqual([[], null]);
    const added = s.history.find((p) => p.title.season === 2)!;
    expect(added).toMatchObject({ finishedOn: null, quit: false, title: { watched: 10 } });
    expect((await more(a.Ana, id)).seasons[0].id).toBe(added.title.id);
    expect(await a.Ana.no(`/api/titles/${id}/season`, { season: 2 })).toContain("already finished");
    // One that hasn't started can't have been watched.
    expect(await a.Ana.no(`/api/titles/${id}/season`, { season: 3, watched: true })).toBe("That season isn't out yet.");
  });

  it("has nothing more for something typed in, or when TVmaze can't be asked", async () => {
    const a = await setup();
    const typed = await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1 });
    expect((await a.Ana.call("GET", `/api/titles/${typed.shelf[0].id}/more`)).status).toBe(404);
    const { shelf } = await a.Ana.post("/api/titles", severance(1));
    a.sources.down = true;
    expect((await a.Ana.call("GET", `/api/titles/${shelf.find((t) => t.name === "Severance")!.id}/more`)).status).toBe(500);
  });
});

describe("favorite episodes", () => {
  it("are ones they watched, of a show, as many as they like", async () => {
    const a = await setup();
    const { now } = await a.Ana.post("/api/titles", { kind: "show", name: "Moss", season: 1, episodes: 8, to: "now", watched: 3 });
    await a.Ana.post("/api/finish", { quit: true });
    await a.Ana.post(`/api/titles/${now!.id}/rate`, { stars: 1 });
    for (const episode of [0, 4, 1.5, "2"]) expect(await a.Ana.no(`/api/titles/${now!.id}/heart`, { episode, on: true })).toBe("Pick an episode you've watched.");
    const heart = async (episode: number, on: boolean) => (await a.Ana.post(`/api/titles/${now!.id}/heart`, { episode, on })).history[0].hearts;
    await heart(3, true);
    await heart(1, true);
    expect(await heart(3, true)).toEqual({ [a.ids.Ana]: [3, 1] });
    expect(await heart(3, false)).toEqual({ [a.ids.Ana]: [1] });
    expect(await heart(1, false)).toEqual({});
    // A page from before hearts changes the first one only.
    await heart(1, true);
    await heart(2, true);
    const old = async (episode: number | null) => (await a.Ana.post(`/api/titles/${now!.id}/favorite`, { episode })).history[0].hearts;
    expect(await old(3)).toEqual({ [a.ids.Ana]: [3, 2] });
    expect(await old(null)).toEqual({ [a.ids.Ana]: [2] });
    const { history } = await a.Ana.post("/api/titles", { kind: "game", name: "Quarry", to: "past" });
    const game = history.find((p) => p.title.name === "Quarry")!.title.id;
    await a.Ana.post(`/api/titles/${game}/rate`, { stars: 4 });
    expect(await a.Ana.no(`/api/titles/${game}/heart`, { episode: 1, on: true })).toBe("Pick an episode you've watched.");
  });
});

describe("why somebody added something", () => {
  it("is theirs to say, change and take back, and everyone sees it", async () => {
    const a = await setup();
    const { shelf } = await a.Ben.post("/api/titles", { kind: "game", name: "Quarry", why: " One of us gets to be   the foreman " });
    const [{ id }] = shelf;
    expect((await a.Ana.state()).shelf[0].why).toBe("One of us gets to be the foreman");
    expect(await a.Ana.no(`/api/titles/${id}/why`, { why: "Because" })).toBe("Only whoever added it can say why.");
    expect(await a.Ben.no(`/api/titles/${id}/why`, { why: "x".repeat(141) })).toContain("under 140 characters");
    await a.Ben.post(`/api/titles/${id}/why`, { why: "It's short" });
    expect((await a.Ana.state()).shelf[0].why).toBe("It's short");
    await a.Ben.post(`/api/titles/${id}/why`, { why: "" });
    expect((await a.Ana.state()).shelf[0].why).toBe("");
  });
});
