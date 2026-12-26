import { describe, expect, it } from "vitest";
import { setup } from "./helpers.ts";

describe("how many episodes a night is for", () => {
  it("is the usual number unless the night says, and can be changed", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    let s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-03", at: "20:30", episodes: 3 }], agreed: true });
    expect(s.night).toMatchObject({ what: "Episodes 1 to 3", perNight: 3 });
    s = await a.Ben.post(`/api/nights/${s.night!.id}/episodes`, { episodes: 1 });
    expect(s.night!.what).toBe("Episode 1");
    s = await a.Ben.post(`/api/nights/${s.night!.id}/episodes`, { episodes: null });
    expect(s.night!.what).toBe("Episodes 1 and 2");
    expect(await a.Ben.no(`/api/nights/${s.night!.id}/episodes`, { episodes: 11 })).toBe("Pick from 1 to 10 episodes.");
  });
});

describe("a night on the calendar", () => {
  it("lasts as long as the group's usual night", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    await a.agree();
    const url = new URL((await a.Ana.state()).group.calendarUrl).pathname;
    const ends = async () => /DTEND:(\w+)/.exec(await (await a.Ana.raw("GET", url)).text())![1];
    // It starts at 8:30 in New York.
    expect(await ends()).toBe("20261204T033000Z");
    await a.Ana.post("/api/group", { nightMinutes: 180 });
    expect(await ends()).toBe("20261204T043000Z");
  });
});
