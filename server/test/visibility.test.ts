import { describe, expect, it } from "vitest";
import { NAMES, setup } from "./helpers.ts";
import { suggest } from "../src/suggest.ts";

const add = (name: string) => ({ kind: "show", name, season: 1, episodes: 8 });

describe("votes stay secret", () => {
  it("sends each person their own votes and nobody else's, before and after the voting ends", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", add("Moss"));
    await a.Ben.post("/api/titles", add("Quarry"));
    const { options } = (await a.Ana.post("/api/round")).round!;
    const [moss, quarry] = ["Moss", "Quarry"].map((n) => options.find((o) => o.name === n)!.id);
    await a.Ben.post("/api/round/vote", { title: moss, vote: "veto" });
    let s = await a.Ana.state();
    expect(s.round).toMatchObject({ mine: {}, voted: [], left: [], vetoed: [], dropped: [] });
    expect(JSON.stringify(s)).not.toContain("veto\"");
    await a.Ben.post("/api/round/vote", { title: quarry, vote: "no" });
    s = await a.Ana.state();
    // Everyone can see who still has to vote, but no counts yet.
    expect(s.round).toMatchObject({ voted: [a.ids.Ben], left: [], vetoed: [], dropped: [] });
    for (const n of ["Ana", "Cam", "Dee"] as const) for (const o of options) await a[n].post("/api/round/vote", { title: o.id, vote: "fine" });
    s = await a.Ana.state();
    expect(s.round!.mine).toEqual({ [moss]: "fine", [quarry]: "fine" });
    expect(s.round!.vetoed).toEqual(["Moss, season 1"]);
    expect(s.round!.left).toEqual([{ title: expect.objectContaining({ name: "Quarry" }), wants: 0, nos: 1 }]);
    // Counts only: nothing pairs a person with a vote, for the picker either.
    expect(JSON.stringify({ ...s.round, pickerId: "", voted: [] })).not.toContain(a.ids.Ben.concat('":"'));
    // Everyone else only learns that there's something left to pick from.
    expect((await a.Cam.state()).round).toMatchObject({ state: "picking", remaining: 1, left: [], vetoed: [], dropped: [] });
  });
});

describe("a vote with a winner", () => {
  it("says what won, and not how anyone voted or whose turn it wasn't", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Low Tide"), to: "now" });
    await a.Ana.post("/api/titles", add("Moss"));
    const { options } = (await a.Ana.post("/api/round")).round!;
    for (const p of a.everyone) await p.post("/api/round/vote", { title: options[0].id, vote: "want" });
    expect((await a.Cam.state()).round).toMatchObject({ state: "picked", byVote: true, left: [], vetoed: [], dropped: [] });
    expect(a.db.prepare("SELECT DISTINCT body FROM notices WHERE subject = 'Next up: Moss'").all()).toEqual([{ body: expect.stringMatching(/^Moss.* won the vote\./) }]);
  });
});

describe("someone who joins or leaves partway", () => {
  it("is asked to vote too, and learns nothing about the votes already in", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", add("Moss"));
    const { options } = (await a.Ana.post("/api/round")).round!;
    for (const p of [a.Ana, a.Ben, a.Cam]) await p.post("/api/round/vote", { title: options[0].id, vote: "no" });
    // What the invite link shows before joining says nothing about a vote, or anyone's address.
    const seen = (await a.device().call("GET", `/api/join/${a.code}`)).body;
    expect(Object.keys(seen).sort()).toEqual(["group", "people"]);
    expect(Object.keys(seen.people[0]).sort()).toEqual(["box", "household", "id", "name", "outfit"]);
    const x = await a.joinAs(a.code, { name: "Eve", box: 5 });
    // Nor does anyone's address go to the others once they're in.
    expect(JSON.stringify({ ...(await x.state()), me: null })).not.toContain("@");
    await a.Dee.post("/api/round/vote", { title: options[0].id, vote: "want" });
    const { round } = await x.state();
    expect(round).toMatchObject({ state: "voting", mine: {}, left: [], vetoed: [], dropped: [] });
    expect(round!.voted).toHaveLength(4);
    expect((await x.post("/api/round/vote", { title: options[0].id, vote: "want" })).round).toMatchObject({ state: "picking", left: [], vetoed: [], dropped: [] });
  });
  it("takes their votes and ratings with them, without saying what they were", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Moss"), to: "now" });
    await a.Ana.post("/api/progress", { watched: 8 });
    const { id } = (await a.Ana.state()).toRate!;
    await a.Dee.post(`/api/titles/${id}/rate`, { stars: 1 });
    await a.Ana.post("/api/titles", add("Quarry"));
    const { options } = (await a.Ana.post("/api/round")).round!;
    for (const [p, vote] of [[a.Ben, "fine"], [a.Cam, "fine"], [a.Dee, "veto"]] as const) await p.post("/api/round/vote", { title: options[0].id, vote });
    const s = await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect(s.history[0]).toMatchObject({ rated: 0, ratings: {} });
    const after = await a.Ana.post("/api/round/vote", { title: options[0].id, vote: "fine" });
    expect(after.round).toMatchObject({ state: "picking", vetoed: [], left: [{ wants: 0, nos: 0 }] });
    expect(JSON.stringify(a.db.prepare("SELECT subject, body FROM notices").all())).not.toMatch(/veto/i);
  });
});

describe("ratings wait for yours", () => {
  it("shows only how many there are until you've given one", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Moss"), to: "now" });
    await a.Ana.post("/api/progress", { watched: 8 });
    const { id } = (await a.Ana.state()).toRate!;
    await a.Ben.post(`/api/titles/${id}/rate`, { stars: 2 });
    let s = await a.Ana.state();
    expect(s.history[0]).toMatchObject({ ratings: {}, rated: 1 });
    s = await a.Ana.post(`/api/titles/${id}/rate`, { stars: 5 });
    expect(s.history[0].ratings).toEqual({ [a.ids.Ana]: 5, [a.ids.Ben]: 2 });
    expect(s.toRate).toBeNull();
    expect(await a.Ana.no(`/api/titles/${id}/rate`, { stars: 6 })).toContain("1 to 5");
  });
  it("shows what somebody says about it, and their favorite episodes, no sooner", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Moss"), to: "now" });
    await a.Ana.post("/api/progress", { watched: 8 });
    const { id } = (await a.Ana.state()).toRate!;
    // Both go with a rating, so there's no saying either without one.
    expect(await a.Ben.no(`/api/titles/${id}/line`, { line: "The lighthouse did it" })).toBe("Rate it first.");
    expect(await a.Ben.no(`/api/titles/${id}/heart`, { episode: 7, on: true })).toBe("Rate it first.");
    await a.Ben.post(`/api/titles/${id}/rate`, { stars: 2 });
    await a.Ben.post(`/api/titles/${id}/line`, { line: "  The   lighthouse did it " });
    await a.Ben.post(`/api/titles/${id}/heart`, { episode: 7, on: true });
    let s = await a.Ana.state();
    expect(s.history[0]).toMatchObject({ ratings: {}, lines: {}, hearts: {}, favorites: {}, rated: 1 });
    expect(JSON.stringify(s)).not.toContain("lighthouse");
    s = await a.Ana.post(`/api/titles/${id}/rate`, { stars: 5 });
    expect(s.history[0]).toMatchObject({ lines: { [a.ids.Ben]: "The lighthouse did it" }, hearts: { [a.ids.Ben]: [7] } });
    // Rating it again keeps them, and either can be taken back.
    await a.Ben.post(`/api/titles/${id}/rate`, { stars: 3 });
    expect((await a.Ana.state()).history[0]).toMatchObject({ lines: { [a.ids.Ben]: "The lighthouse did it" }, hearts: { [a.ids.Ben]: [7] } });
    await a.Ben.post(`/api/titles/${id}/line`, { line: " " });
    await a.Ben.post(`/api/titles/${id}/heart`, { episode: 7, on: false });
    expect((await a.Ana.state()).history[0]).toMatchObject({ lines: {}, hearts: {}, favorites: {} });
  });
  it("counts a new season's ratings the same way", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    const s = await a.Ana.post("/api/titles", { kind: "show", name: "Severance", season: 2, episodes: 10, source: "tvmaze", sourceId: String((await import("./helpers.ts")).SHOWS.severance.id), to: "past" });
    await a.Ben.post(`/api/titles/${s.history[0].title.id}/rate`, { stars: 3 });
    await a.lookUp();
    expect((await a.Ana.state()).releases[0].liked).toBeNull();
    expect((await a.Ben.state()).releases[0].liked).toEqual([3, 3]);
  });
});

describe("suggestions", () => {
  it("say what they're after and nothing about how it was rated, and another group can't touch them", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    const s = await a.Ana.post("/api/titles", { ...add("Moss"), source: "tvmaze", sourceId: "1", to: "past" });
    await a.Ben.post(`/api/titles/${s.history[0].title.id}/rate`, { stars: 5 });
    a.sources.likes.set("1", ["a"]);
    a.sources.similar.set("a", { sourceId: "2", name: "Fern", art: null, wide: null, whereOn: "", hours: null });
    const { group_id } = a.db.prepare("SELECT group_id FROM people LIMIT 1").get() as { group_id: string };
    await suggest(a.db, a.sources, group_id, a.now);
    const [x] = (await a.Ana.state()).suggestions;
    expect(Object.keys(x).sort()).toEqual(["after", "art", "because", "colors", "hours", "id", "kind", "name", "nights", "whereOn", "wide"]);
    const other = a.device();
    await other.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(other, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    expect((await other.state()).suggestions).toEqual([]);
    expect((await other.call("POST", `/api/suggestions/${x.id}/shelve`, {})).status).toBe(404);
    expect((await other.call("POST", `/api/suggestions/${x.id}/hide`, {})).status).toBe(404);
  });
});

describe("one group can't see or touch another", () => {
  it("treats another group's things as not there", async () => {
    const a = await setup();
    const mine = await a.Ana.post("/api/titles", { ...add("Moss"), to: "now" });
    const shelf = await a.Ana.post("/api/titles", add("Quarry"));
    const night = (await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] })).nights[0].id;
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    expect((await x.state()).history).toEqual([]);
    expect(JSON.stringify(await x.state())).not.toContain("Quarry");
    for (const path of [`/api/titles/${shelf.shelf[0].id}/remove`, `/api/titles/${shelf.shelf[0].id}/start`, `/api/titles/${shelf.shelf[0].id}/edit`, `/api/titles/${mine.now!.id}/rate`, `/api/nights/${night}/remove`, `/api/nights/${night}/set`, `/api/nights/${night}/rsvp`, `/api/past/${mine.now!.id}/remove`, `/api/people/${a.ids.Ben}/remove`, `/api/people/${a.ids.Ben}/hit`]) {
      expect((await x.call("POST", path, { stars: 1, can: true, pieces: 1 })).status, path).toBe(404);
    }
    expect((await x.call("POST", "/api/link", { person: a.ids.Ana })).status).toBe(404);
  });
  it("needs a device that has joined for everything", async () => {
    const a = await setup();
    const out = a.device();
    for (const path of ["/api/state", "/api/find?q=moss"]) expect((await out.call("GET", path)).status).toBe(401);
    for (const path of ["/api/titles", "/api/round", "/api/me", "/api/group", "/api/link"]) expect((await out.call("POST", path, {})).status).toBe(401);
    expect(NAMES).toHaveLength(4);
  });
});
