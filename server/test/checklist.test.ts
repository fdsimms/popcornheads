import { describe, expect, it } from "vitest";
import { setup } from "./helpers.ts";
import { askFor, checklistFor, missingIn, toAsk } from "../../shared/checklist.ts";
import { SHOWS } from "../../shared/outfit.ts";
import { SCENES } from "../../web/src/scenes.ts";
import { TITLES } from "../../web/src/parts.ts";

const show = (name: string) => ({ kind: "show", name }) as const;

describe("what there is to have drawn before a season", () => {
  it("is everything for a new show, and only where it is for a season of one that has been on", () => {
    expect(missingIn(checklistFor(show("Rose Island"), true))).toEqual(["set", "title", "scene", "prize", "place", "way", "item"]);
    expect(missingIn(checklistFor(show("Outlast: The Jungle"), true))).toEqual([]);
    // The jungle was last time.
    expect(checklistFor(show("Outlast"), true).map((x) => [x.what, x.done])).toEqual([["set", true], ["title", true], ["scene", true], ["prize", true], ["place", false], ["way", false], ["item", true]]);
  });
  it("only has something to pass around once that's set up, and nothing at all for a game or a movie", () => {
    expect(missingIn(checklistFor(show("Rose Island"), false))).not.toContain("item");
    for (const kind of ["game", "movie"] as const) expect(checklistFor({ kind, name: "Outlast" }, true)).toEqual([]);
  });
  it("is right that a title and a scene for who won come with a set", () => {
    for (const { id } of SHOWS) expect([!!TITLES[id], !!SCENES[id]]).toEqual([true, true]);
  });
  it("can be pasted to whoever draws them", () => {
    expect(askFor("Rose Island, season 2", ["prize", "place"])).toBe("Draw these for Rose Island, season 2 in Popcornheads:\n- The prize: An accessory prize for the final winner\n- Scenery: Where this season is, behind everyone on Now");
  });
  it("leaves the prize until they're halfway through the season", () => {
    const list = checklistFor(show("Rose Island"), false);
    const asks = (episodes: number | null, watched: number) => toAsk(list, { episodes, watched }).includes("prize");
    expect([asks(8, 0), asks(8, 3), asks(8, 4), asks(8, 8), asks(9, 4), asks(9, 5), asks(null, 0)]).toEqual([false, false, true, true, false, true, true]);
  });
  it("comes up once something is picked, before it's on, and only for whoever has been there longest", async () => {
    const a = await setup();
    const { id } = (await a.Ben.post("/api/titles", { kind: "show", name: "Rose Island", season: 2, episodes: 8, to: "shelf" })).shelf[0];
    // An idea may never be watched, so there's no reminder yet, only somewhere to look.
    const s = await a.Ana.state();
    expect([s.drawings, s.keeper, (await a.Ben.state()).keeper]).toEqual([[], true, false]);
    await a.Ana.post(`/api/titles/${id}/start`);
    expect((await a.Ana.state()).drawings).toEqual([{ title: id, name: "Rose Island, season 2", missing: ["set", "title", "scene", "place", "way"] }]);
    expect((await a.Ben.state()).drawings).toEqual([]);
  });
});
