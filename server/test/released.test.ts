import { describe, expect, it } from "vitest";
import { checkOut, seasonOut } from "../src/released.ts";
import type { GameFacts } from "../src/sources.ts";
import { setup, show } from "./helpers.ts";

const facts = (full: string | null, early: string | null = null): GameFacts => ({ id: "Q1", name: "Lantern", full, early, followedBy: [], series: [] });
const lantern = { kind: "game", name: "Lantern", source: "wikidata", sourceId: "Q1" };

describe("ideas that aren't out yet", () => {
  it("are set apart, and can't be voted on or started until the day comes", async () => {
    const a = await setup();
    a.sources.all.set("Q1", facts("2027-03-05"));
    const s = await a.Ana.post("/api/titles", lantern);
    expect(s.shelf[0].notOut).toEqual({ on: "2027-03-05" });
    const id = s.shelf[0].id;
    expect(await a.Ana.no(`/api/titles/${id}/start`)).toContain("isn't out yet");
    expect(await a.Ana.no("/api/round")).toContain("nothing on the shelf");
    a.go("2027-03-05T17:00:00Z");
    expect((await a.Ana.state()).shelf[0].notOut).toBeNull();
  });

  it("count early access as out, and no date as not", async () => {
    const a = await setup();
    a.sources.all.set("Q1", facts(null, "2025-01-01"));
    a.sources.all.set("Q2", { ...facts(null), id: "Q2" });
    await a.Ana.post("/api/titles", lantern);
    const s = await a.Ana.post("/api/titles", { ...lantern, name: "Moss", sourceId: "Q2" });
    expect(Object.fromEntries(s.shelf.map((t) => [t.name, t.notOut]))).toEqual({ Lantern: null, Moss: { on: null } });
  });

  it("take what somebody says over the lookup", async () => {
    const a = await setup();
    a.sources.all.set("Q1", facts(null));
    const id = (await a.Ana.post("/api/titles", lantern)).shelf[0].id;
    expect((await a.Ben.post(`/api/titles/${id}/out`, { out: true })).shelf[0].notOut).toBeNull();
    a.go("2026-12-03T17:00:00Z");
    await checkOut(a.db, a.sources, a.now);
    expect((await a.Ana.state()).shelf[0].notOut).toBeNull();
    await a.Ben.post(`/api/titles/${id}/out`, { out: false });
    a.sources.all.set("Q1", facts("2020-01-01"));
    a.go("2026-12-05T17:00:00Z");
    await checkOut(a.db, a.sources, a.now);
    expect((await a.Ana.state()).shelf[0].notOut).toEqual({ on: null });
  });

  it("are looked up again for ones already on the shelf", async () => {
    const a = await setup();
    a.sources.down = true;
    await a.Ana.post("/api/titles", lantern);
    a.sources.down = false;
    a.sources.all.set("Q1", facts("2027"));
    await checkOut(a.db, a.sources, a.now);
    expect((await a.Ana.state()).shelf[0].notOut).toEqual({ on: "2027" });
  });

  it("include a season that hasn't been listed", () => {
    const silo = show("silo");
    const last = Math.max(...silo.seasons.map((x) => x.number));
    expect(seasonOut(silo, last + 1, "2026-12-01").notOut).toBe(true);
    expect(seasonOut(silo, 1, "2026-12-01").notOut).toBe(false);
  });
});
