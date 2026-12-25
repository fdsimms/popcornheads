import { describe, expect, it } from "vitest";
import { NAMES, setup } from "./helpers.ts";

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
    for (const n of ["Ana", "Cam", "Dee"] as const) for (const o of options) await a[n].post("/api/round/vote", { title: o.id, vote: "want" });
    s = await a.Ana.state();
    expect(s.round!.mine).toEqual({ [moss]: "want", [quarry]: "want" });
    expect(s.round!.vetoed).toEqual(["Moss, season 1"]);
    expect(s.round!.left).toEqual([{ title: expect.objectContaining({ name: "Quarry" }), wants: 3, nos: 1 }]);
    // Counts only: nothing pairs a person with a vote, for the picker either.
    expect(JSON.stringify({ ...s.round, pickerId: "", voted: [] })).not.toContain(a.ids.Ben.concat('":"'));
    // Everyone else only learns that there's something left to pick from.
    expect((await a.Cam.state()).round).toMatchObject({ state: "picking", remaining: 1, left: [], vetoed: [], dropped: [] });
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
  it("counts a new season's ratings the same way", async () => {
    const a = await setup("2026-12-25T17:00:00Z");
    const s = await a.Ana.post("/api/titles", { kind: "show", name: "Severance", season: 2, episodes: 10, source: "tvmaze", sourceId: String((await import("./helpers.ts")).SHOWS.severance.id), to: "past" });
    await a.Ben.post(`/api/titles/${s.history[0].title.id}/rate`, { stars: 3 });
    await a.lookUp();
    expect((await a.Ana.state()).releases[0].liked).toBeNull();
    expect((await a.Ben.state()).releases[0].liked).toEqual([3, 3]);
  });
});

describe("one group can't see or touch another", () => {
  it("treats another group's things as not there", async () => {
    const a = await setup();
    const mine = await a.Ana.post("/api/titles", { ...add("Moss"), to: "now" });
    const shelf = await a.Ana.post("/api/titles", add("Quarry"));
    const night = (await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] })).nights[0].id;
    const x = a.device();
    await x.post("/api/groups", { code: "letmein", name: "Others", households: ["Here"], tz: "Europe/London", usualDay: 1, usualTime: "19:00", me: 0, people: [{ name: "Xan", household: 0 }, { name: "Yaz", household: 0 }] });
    expect((await x.state()).history).toEqual([]);
    expect(JSON.stringify(await x.state())).not.toContain("Quarry");
    for (const path of [`/api/titles/${shelf.shelf[0].id}/remove`, `/api/titles/${shelf.shelf[0].id}/start`, `/api/titles/${shelf.shelf[0].id}/edit`, `/api/titles/${mine.now!.id}/rate`, `/api/nights/${night}/remove`, `/api/nights/${night}/set`, `/api/nights/${night}/rsvp`, `/api/past/${mine.now!.id}/remove`]) {
      expect((await x.call("POST", path, { stars: 1, can: true })).status, path).toBe(404);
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
