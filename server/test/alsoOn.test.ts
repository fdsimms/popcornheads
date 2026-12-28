import { describe, expect, it } from "vitest";
import { setup } from "./helpers.ts";

const show = (name: string, more: Record<string, unknown> = {}) => ({ kind: "show", name, season: 1, episodes: 18, to: "now", ...more });

/** Low Tide is on, 9 episodes in, with a night set. */
async function halfway() {
  const a = await setup();
  await a.Ana.post("/api/titles", show("Low Tide", { watched: 9 }));
  const s = await a.agree();
  return { a, tide: s.now!.id, night: s.night!.id };
}

describe("more than one thing on", () => {
  it("puts a new one up front, keeps the other, and moves the night", async () => {
    const { a, tide, night } = await halfway();
    const s = await a.Ana.post("/api/titles", show("Moss"));
    expect(s.now).toMatchObject({ name: "Moss", watched: 0 });
    expect(s.aside).toMatchObject([{ id: tide, watched: 9, back: null }]);
    expect(s.night).toMatchObject({ id: night });
    expect(a.told("Ben").at(-1)).toContain("Moss");
    expect(await a.Ben.no("/api/titles", { ...show("Low Tide"), to: "shelf" })).toBe("Low Tide, season 1 is under Also on.");
  });
  it("switches back to where it was", async () => {
    const { a, tide } = await halfway();
    await a.Ana.post("/api/titles", show("Moss"));
    let s = await a.Ana.post(`/api/titles/${tide}/start`);
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
    expect(s.aside).toMatchObject([{ name: "Moss" }]);
    // Adding it again does the same, without losing how far it got.
    await a.Ana.post(`/api/titles/${s.aside[0].id}/start`);
    s = await a.Ana.post("/api/titles", show("Low Tide"));
    expect(s.now).toMatchObject({ id: tide, watched: 9 });
  });
  it("says when one is back, until then", async () => {
    const { a, tide } = await halfway();
    await a.Ana.post("/api/titles", show("Moss"));
    expect(await a.Ana.no(`/api/titles/${tide}/back`, { month: "2026-01" })).toContain("year to come");
    const s = await a.Ana.post(`/api/titles/${tide}/back`, { month: "2027-02" });
    expect(s.aside[0].back).toBe("2027-02");
    expect((await a.Ana.post(`/api/titles/${tide}/start`)).now!.back).toBeNull();
  });
  it("stops one that was waiting", async () => {
    const { a, tide } = await halfway();
    await a.Ana.post("/api/titles", show("Moss"));
    const s = await a.Ana.post(`/api/titles/${tide}/stop`);
    expect(s.aside).toEqual([]);
    expect(s.history[0]).toMatchObject({ quit: true, title: { id: tide } });
    expect(s.now!.name).toBe("Moss");
  });
  it("stays when what's up front is finished", async () => {
    const { a, tide } = await halfway();
    await a.Ana.post("/api/titles", show("Moss", { episodes: 2 }));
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
