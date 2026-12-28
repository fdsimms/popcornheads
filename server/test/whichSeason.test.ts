import { expect, it } from "vitest";
import { SHOWS, setup } from "./helpers.ts";

// Putting right which season something is, once they know (`changeSeason`, server/src/actions.ts).

const severance = (season: number, more: object = {}) => ({ kind: "show", name: "Severance", season, episodes: 9, source: "tvmaze", sourceId: String(SHOWS.severance.id), ...more });

it("changes the season of what's on, and keeps how far they've got", async () => {
  const a = await setup();
  const { now } = await a.Ana.post("/api/titles", severance(1, { to: "now", watched: 2 }));
  const s = await a.Ben.post(`/api/titles/${now!.id}/which`, { season: 2 });
  expect(s.now).toMatchObject({ id: now!.id, season: 2, episodes: 10, watched: 2 });
});

it("refuses a season that's here already, isn't out, or is shorter than what they've watched", async () => {
  const a = await setup();
  const { now } = await a.Ana.post("/api/titles", severance(2, { to: "now", episodes: 10, watched: 9 }));
  const which = `/api/titles/${now!.id}/which`;
  expect(await a.Ana.no(which, { season: 1 })).toBe("Season 1 has 9 episodes, and you've watched 9. Change how many you've watched first.");
  expect(await a.Ana.no(which, { season: 3 })).toBe("That season isn't out yet.");
  await a.Ana.post("/api/titles", severance(1));
  expect(await a.Ana.no(which, { season: 1 })).toContain("already on the shelf");
});

it("lets an idea be for a season that isn't out, and says it isn't", async () => {
  const a = await setup();
  const { shelf } = await a.Ana.post("/api/titles", severance(1));
  const s = await a.Ana.post(`/api/titles/${shelf[0].id}/which`, { season: 3 });
  expect(s.shelf[0]).toMatchObject({ season: 3 });
  expect(s.shelf[0].notOut).toBeTruthy();
});

it("takes any season for one that was typed by name", async () => {
  const a = await setup();
  const { now } = await a.Ana.post("/api/titles", { kind: "show", name: "Moss", season: 1, episodes: 8, to: "now" });
  expect((await a.Ana.post(`/api/titles/${now!.id}/which`, { season: 4 })).now).toMatchObject({ season: 4, episodes: 8 });
});
