import { describe, expect, it } from "vitest";
import { NAMES, setup } from "./helpers.ts";

const show = (name: string, more: Record<string, unknown> = {}) => ({ kind: "show", name, season: 1, episodes: 8, ...more });

/** Low Tide is on, 5 episodes of 8 in. `shelf` is what there is to pick from after it. */
async function watching(...shelf: string[]) {
  const a = await setup();
  const s = await a.Ana.post("/api/titles", show("Low Tide", { to: "now", watched: 5 }));
  for (const name of shelf) await a.Ben.post("/api/titles", show(name, { to: "shelf" }));
  return { a, tide: s.now!.id, back: (d = a.Ben) => d.post(`/api/past/${s.now!.id}/back`) };
}
/** Everyone wants the first thing in the vote. */
async function voteFor(a: Awaited<ReturnType<typeof setup>>) {
  const { options } = (await a.Ana.post("/api/round")).round!;
  for (const n of NAMES) for (const [i, o] of options.entries()) await a[n as "Ana"].post("/api/round/vote", { title: o.id, vote: i ? "fine" : "want" });
  return options[0];
}

describe("putting something that was finished by mistake back on Now", () => {
  it("is on again at the episode it was at, with its ratings", async () => {
    const { a, tide, back } = await watching();
    let s = await a.Ana.post("/api/progress", { watched: 8 });
    expect(s.now).toBeNull();
    expect(s.history[0]).toMatchObject({ title: { id: tide }, putBack: { watched: 5, next: null } });
    await a.Ana.post(`/api/titles/${tide}/rate`, { stars: 4 });
    s = await back();
    expect(s).toMatchObject({ now: { id: tide, watched: 5 }, history: [], toRate: null });
    expect(a.told("Ana").at(-1)).toBe("Low Tide isn't finished");
    // Everyone is told again when it's really over, and what they gave it is still there.
    const told = () => a.told("Cam").filter((x) => x === "You finished Low Tide").length, before = told();
    s = await a.Ana.post("/api/progress", { watched: 8 });
    expect(s.history[0].ratings).toEqual({ [a.ids.Ana]: 4 });
    expect(told()).toBe(before + 1);
  });
  it("is for the day it was finished and the one after", async () => {
    const { a, back, tide } = await watching();
    await a.Ana.post("/api/finish");
    a.go("2026-12-03T04:59:00Z");
    expect((await a.Ben.state()).history[0].putBack).toEqual({ watched: 5, next: null });
    a.go("2026-12-03T05:01:00Z");
    expect((await a.Ben.state()).history[0].putBack).toBeNull();
    expect(await a.Ben.no(`/api/past/${tide}/back`)).toBe("That can't go back on Now anymore.");
    a.go("2026-12-02T12:00:00Z");
    await back();
    expect(await a.Ben.no(`/api/past/${tide}/back`)).toBe("That can't go back on Now anymore.");
  });
  it("isn't for what was only ever typed in as watched", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", show("Quarry", { to: "past" }));
    expect(s.history[0].putBack).toBeNull();
    expect(await a.Ana.no(`/api/past/${s.history[0].title.id}/back`)).toBe("That can't go back on Now anymore.");
  });
  it("leaves what was picked after it as the pick again", async () => {
    const { a, tide, back } = await watching("Moss", "Quarry");
    const { id, name } = await voteFor(a);
    let s = await a.Ana.post("/api/finish");
    expect(s).toMatchObject({ now: { id }, round: null });
    expect(s.nights.length).toBeGreaterThan(0);
    expect(s.history[0].putBack).toEqual({ watched: 5, next: name });
    s = await back();
    expect(s).toMatchObject({ now: { id: tide }, aside: [], nights: [], round: { state: "picked", picked: { id } } });
    // It's still what comes next.
    s = await a.Ana.post("/api/finish");
    expect(s).toMatchObject({ now: { id }, round: null });
  });
  it("leaves what was picked on too, once they have a date for it", async () => {
    const { a, tide, back } = await watching("Moss");
    const { id } = await voteFor(a);
    await a.Ana.post("/api/finish");
    const { night } = await a.agree();
    let s = await a.Ana.state();
    expect(s.history[0].putBack).toEqual({ watched: 5, next: null });
    s = await back();
    expect(s).toMatchObject({ now: { id: tide }, aside: [{ id }], night: { id: night!.id } });
  });
  it("ends the vote that only opened because of it, unless somebody has voted", async () => {
    const { a, back } = await watching("Moss", "Quarry");
    let s = await a.Ana.post("/api/finish");
    expect(s.round!.state).toBe("voting");
    s = await back();
    expect(s.round).toBeNull();
    s = await a.Ana.post("/api/finish");
    await a.Cam.post("/api/round/vote", { title: s.round!.options[0].id, vote: "want" });
    s = await back();
    expect(s.round!.state).toBe("voting");
  });
  it("leaves a vote that was open already", async () => {
    const { a, back } = await watching("Moss");
    const { id } = (await a.Ana.post("/api/round")).round!;
    await a.Ana.post("/api/finish");
    expect((await back()).round).toMatchObject({ id, state: "voting" });
  });
  it("goes back further down when that's where it was, also when they stopped partway", async () => {
    const { a, tide } = await watching();
    const moss = (await a.Ana.post("/api/titles", show("Moss", { to: "now", watched: 2 }))).aside[0].id;
    let s = await a.Ana.post("/api/finish", { title: moss, quit: true });
    expect(s.history[0]).toMatchObject({ quit: true, putBack: { watched: 2 } });
    s = await a.Ben.post(`/api/past/${moss}/back`);
    expect(s).toMatchObject({ now: { id: tide }, aside: [{ id: moss, watched: 2 }], history: [] });
  });
});
