import { describe, expect, it } from "vitest";
import { checkBack } from "../src/back.ts";
import { setup, show as facts } from "./helpers.ts";

const show = (name: string, more: Record<string, unknown> = {}) => ({ kind: "show", name, season: 1, episodes: 18, to: "now", ...more });

/** Low Tide is on, 9 episodes in, with a night set. */
async function halfway() {
  const a = await setup();
  await a.Ana.post("/api/titles", show("Low Tide", { watched: 9 }));
  const s = await a.agree();
  return { a, tide: s.now!.id, night: s.night!.id };
}

/** Adds it and switches to it, so what was up front goes under Also on. */
async function switchTo(a: Awaited<ReturnType<typeof setup>>, body: Record<string, unknown>) {
  const added = await a.Ana.post("/api/titles", body);
  return a.Ana.post(`/api/titles/${added.aside.find((t: { name: string }) => t.name === body.name)!.id}/start`);
}

describe("more than one thing on", () => {
  it("adds a new one under Also on, and leaves what's up front alone", async () => {
    const { a, tide, night } = await halfway();
    const told = a.told("Ben").length;
    const s = await a.Ana.post("/api/titles", show("Moss", { watched: 2 }));
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
    expect(s.aside).toMatchObject([{ name: "Moss", watched: 2 }]);
    expect(s.night).toMatchObject({ id: night });
    expect(a.told("Ben")).toHaveLength(told);
    // Adding it again changes nothing about what's up front.
    expect((await a.Ana.post("/api/titles", show("Moss"))).aside).toMatchObject([{ name: "Moss", watched: 2 }]);
  });
  it("adds an idea from the shelf under Also on, and takes it out of the vote", async () => {
    const { a, tide } = await halfway();
    await a.Ben.post("/api/titles", show("Moss", { to: "shelf" }));
    await a.Ana.post("/api/round");
    const s = await a.Ana.post("/api/titles", show("Moss"));
    expect(s).toMatchObject({ now: { id: tide }, aside: [{ name: "Moss" }], shelf: [], round: null });
  });
  it("takes one that's switched to out of the vote", async () => {
    const { a } = await halfway();
    await a.Ben.post("/api/titles", show("Quarry", { to: "shelf" }));
    const { shelf } = await a.Ben.post("/api/titles", show("Moss", { to: "shelf" }));
    await a.Ana.post("/api/round");
    const s = await a.Ana.post(`/api/titles/${shelf.find((t: { name: string }) => t.name === "Moss")!.id}/start`);
    expect(s.round!.options.map((t) => t.name)).toEqual(["Quarry"]);
  });
  it("switches to a new one, keeps the other, and moves the night", async () => {
    const { a, tide, night } = await halfway();
    const added = await a.Ana.post("/api/titles", show("Moss"));
    const s = await a.Ana.post(`/api/titles/${added.aside[0].id}/start`);
    expect(s.now).toMatchObject({ name: "Moss", watched: 0 });
    expect(s.aside).toMatchObject([{ id: tide, watched: 9, back: null }]);
    expect(s.night).toMatchObject({ id: night });
    expect(a.told("Ben").at(-1)).toContain("Moss");
    expect(await a.Ben.no("/api/titles", { ...show("Low Tide"), to: "shelf" })).toBe("Low Tide, season 1 is under Also on.");
  });
  it("switches back to where it was", async () => {
    const { a, tide } = await halfway();
    const added = await a.Ana.post("/api/titles", show("Moss"));
    await a.Ana.post(`/api/titles/${added.aside[0].id}/start`);
    let s = await a.Ana.post(`/api/titles/${tide}/start`);
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
    expect(s.aside).toMatchObject([{ name: "Moss" }]);
    // With nothing up front, adding it again puts it there, without losing how far it got.
    await a.Ana.post("/api/break");
    s = await a.Ana.post("/api/titles", show("Low Tide"));
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
  });
  it("says when one is back, until then", async () => {
    const { a, tide } = await halfway();
    await switchTo(a, show("Moss"));
    expect(await a.Ana.no(`/api/titles/${tide}/back`, { month: "2026-01" })).toContain("year to come");
    const s = await a.Ana.post(`/api/titles/${tide}/back`, { month: "2027-02" });
    expect(s.aside[0].back).toBe("2027-02");
    expect((await a.Ana.post(`/api/titles/${tide}/start`)).now!.back).toBeNull();
  });
  it("stops one that was waiting", async () => {
    const { a, tide } = await halfway();
    await switchTo(a, show("Moss"));
    const s = await a.Ana.post(`/api/titles/${tide}/stop`);
    expect(s.aside).toEqual([]);
    expect(s.history[0]).toMatchObject({ quit: true, title: { id: tide } });
    expect(s.now!.name).toBe("Moss");
  });
  it("stays when what's up front is finished", async () => {
    const { a, tide } = await halfway();
    await switchTo(a, show("Moss", { episodes: 2 }));
    const s = await a.Ana.post("/api/progress", { watched: 2 });
    expect(s.now).toBeNull();
    expect(s.aside).toMatchObject([{ id: tide }]);
  });
  it("takes a break with nothing to put in its place", async () => {
    const { a, tide } = await halfway();
    let s = await a.Ana.post("/api/break");
    expect(s).toMatchObject({ now: null, night: null, aside: [{ id: tide, watched: 9 }] });
    expect(a.told("Ben").at(-1)).toContain("Low Tide");
    s = await a.Ana.post(`/api/titles/${tide}/start`);
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
  });
  it("opens a vote for a break when there are ideas", async () => {
    const { a } = await halfway();
    await a.Ben.post("/api/titles", show("Moss", { to: "shelf" }));
    expect((await a.Ana.post("/api/break")).round!.options.map((t) => t.name)).toEqual(["Moss"]);
  });
});

describe("when one that's waiting is back", () => {
  /** A show nine episodes in, whose tenth is in February. */
  async function waiting() {
    const a = await setup();
    const real = facts("silo");
    const episodes = Array.from({ length: 18 }, (_, i) => ({ number: i + 1, name: "", on: i < 9 ? "2026-11-01" : "2027-02-04" }));
    a.sources.shows.set("1", { ...real, id: "1", seasons: [{ ...real.seasons[0], number: 1, episodes }] });
    const s = await a.Ana.post("/api/titles", show("Low Tide", { watched: 9, source: "tvmaze", sourceId: "1" }));
    return { a, id: s.now!.id };
  }
  it("is looked up, and everyone is told on the day", async () => {
    const { a } = await waiting();
    expect((await a.Ana.post("/api/break")).aside[0].back).toBe("2027-02-04");
    const said = () => a.told("Ben").filter((x) => x === "Low Tide is back").length;
    // Early in the morning there, and then later, twice.
    a.go("2027-02-04T12:00:00Z");
    await checkBack(a.db, a.sources, a.now);
    expect(said()).toBe(0);
    a.go("2027-02-04T15:00:00Z");
    await checkBack(a.db, a.sources, a.now);
    await checkBack(a.db, a.sources, a.now);
    expect(said()).toBe(1);
  });
  it("goes by what somebody said when there's no date", async () => {
    const { a, id } = await waiting();
    a.sources.down = true;
    await a.Ana.post("/api/break");
    expect((await a.Ana.post(`/api/titles/${id}/back`, { month: "2027-03" })).aside[0].back).toBe("2027-03");
  });
});
