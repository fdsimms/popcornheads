import { describe, expect, it } from "vitest";
import { copiesText, missingAt, missingText } from "../../shared/rules.ts";
import { feed } from "../src/calendar.ts";
import { WEB, setup } from "./helpers.ts";

const PEOPLE = [{ name: "You", household: 0 }, { name: "Cam", household: 1 }, { name: "Dee", household: 1 }, { name: "Eve", household: 2 }];

describe("which services each household has", () => {
  it("says who can't watch something, by whatever name it goes by", () => {
    const services = [["Netflix", "Apple TV", "HBO Max"], ["Netflix"]];
    const said = [["Netflix"], ["Hulu"], ["Netflix", "Hulu"]];
    expect(missingText("Apple TV+", services, PEOPLE)).toBe("Cam and Dee don't have Apple TV+");
    expect(missingText("Hulu", said, PEOPLE)).toBe("You don't have Hulu");
    expect(missingText("Hulu", [["Hulu"], ["Hulu"], ["Netflix"]], PEOPLE)).toBe("Eve doesn't have Hulu");
    expect(missingText("Peacock", said, PEOPLE)).toBe("You, Cam, Dee, and Eve don't have Peacock");
    expect(missingText("Netflix", services, PEOPLE)).toBe("");
    expect(missingAt("Max", services)).toEqual([1]);
    expect(missingAt("HBO", services)).toEqual([1]);
    expect(missingAt("Hulu or Netflix", services)).toEqual([]);
  });
  it("says nothing it can't be sure of", () => {
    expect(missingAt("Hulu", [["Netflix"], null])).toEqual([0]);
    expect(missingAt("BBC One", [["Netflix"], ["Hulu"]])).toEqual([]);
    expect(missingAt("Hulu or BBC One", [["Netflix"], []])).toEqual([]);
    expect(missingAt("", [[], []])).toEqual([]);
    // Once one household has it, it's something people here know of.
    expect(missingAt("Crunchyroll", [["Crunchyroll"], ["Hulu"]])).toEqual([1]);
  });
  it("is each household's own to say", async () => {
    const a = await setup();
    expect((await a.Ana.state()).group.services).toEqual([]);
    await a.Cam.post("/api/services", { services: ["Netflix", "netflix", " Tubi "] });
    const s = await a.Ana.post("/api/services", { services: [] });
    expect(s.group.services).toEqual([[], ["Netflix", "Tubi"]]);
    expect(await a.Ana.no("/api/services", { services: "Netflix" })).toContain("Pick what you have");
  });
});

describe("who has a game", () => {
  it("reads as a sentence", () => {
    const people = [{ id: "a", name: "You" }, { id: "b", name: "Ben" }, { id: "c", name: "Cam" }, { id: "d", name: "Dee" }];
    expect(copiesText({ a: "PC", b: "PC", c: "", d: null }, people)).toEqual(["You and Ben have it on PC", "Cam has it", "Dee doesn't have it"]);
    expect(copiesText({ a: null }, people)).toEqual(["You don't have it"]);
    expect(copiesText({}, people)).toEqual([]);
  });
  it("is each person's own to say, and goes in the message when the game is picked", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { kind: "game", name: "Lantern", to: "shelf" });
    const { id } = s.shelf[0];
    await a.Ana.post(`/api/titles/${id}/copy`, { playOn: "PC" });
    expect((await a.Ben.post(`/api/titles/${id}/copy`, { playOn: null })).shelf[0].copies).toEqual({ [a.ids.Ana]: "PC", [a.ids.Ben]: null });
    expect(await a.Ben.no(`/api/titles/${id}/copy`, { playOn: "A toaster" })).toContain("Pick what");
    await a.Ana.post("/api/round");
    for (const p of a.everyone) await p.post("/api/round/vote", { title: id, vote: "want" });
    await a.Ana.post("/api/round/pick", { title: id });
    const { body } = a.db.prepare("SELECT body FROM notices WHERE subject = 'Next up: Lantern' LIMIT 1").get() as { body: string };
    expect(body).toBe("Ana picked Lantern. Ana has it on PC. Ben doesn't have it. Say which nights you can start it.");
  });
});

describe("a one-off for a night when someone can't make it", () => {
  /** Low Tide is on, with Thursday set, which Dee can't make. */
  async function thursday() {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    await a.Ana.post("/api/titles", { kind: "movie", name: "Heat", whereOn: "Netflix", to: "spare" });
    await a.Ana.post("/api/progress", { watched: 2 });
    let s = await a.agree();
    s = await a.Dee.post(`/api/nights/${s.night!.id}/rsvp`, { can: false });
    return { a, night: s.night!.id, heat: s.spare[0].id };
  }
  it("keeps one-offs out of the vote, and seasons out of one-offs", async () => {
    const { a } = await thursday();
    const s = await a.Ana.state();
    expect([s.shelf, s.spare.map((t) => t.name)]).toEqual([[], ["Heat"]]);
    expect(await a.Ana.no("/api/round")).toContain("nothing on the shelf");
    expect(await a.Ana.no("/api/titles", { kind: "show", name: "Moss", to: "spare" })).toContain("a movie, a game");
    expect(await a.Ana.no("/api/titles", { kind: "movie", name: "Heat", to: "shelf" })).toContain("a show or a game");
    expect(await a.Ana.no("/api/titles", { kind: "movie", name: "heat", to: "spare" })).toBe("heat is already in One-offs.");
  });
  it("does it that night, tells everyone, and the show waits", async () => {
    const { a, night, heat } = await thursday();
    let s = await a.Ana.post(`/api/nights/${night}/instead`, { title: heat });
    expect(s.night).toMatchObject({ on: "2026-12-03", what: "", instead: { name: "Heat" } });
    expect(a.told("Ben").at(-1)).toBe("Heat on Thu, Dec 3");
    expect(a.told("Dee").at(-1)).toBe("You won't miss any Low Tide");
    const key = (a.db.prepare("SELECT calendar_key k FROM groups").get() as { k: string }).k;
    expect(feed(a.db, key, a.now(), WEB)).toContain("SUMMARY:Heat");
    expect(await a.Ana.no(`/api/titles/${heat}/remove`)).toContain("Change that night first");
    // The day of: only the ones who are coming hear about it.
    a.go("2026-12-03T16:00:00Z");
    a.remind();
    expect((a.db.prepare("SELECT body FROM notices WHERE about LIKE 'tonight:%'").all() as { body: string }[]).map((n) => n.body)).toEqual(Array(3).fill("Heat, tonight at 8:30 PM. It's on Netflix."));

    // Afterwards the question is about the movie, and progress on the show doesn't answer it.
    a.go("2026-12-04T16:00:00Z");
    expect(await a.Ana.no(`/api/nights/${night}/instead`, { title: null })).toContain("already started");
    s = await a.Ana.post("/api/progress", { watched: 2 });
    expect(s.night).toMatchObject({ id: night, begun: true });
    s = await a.Ana.post(`/api/nights/${night}/done`, { did: true });
    expect(s.now).toMatchObject({ name: "Low Tide", watched: 2 });
    expect(s.night).toBeNull();
    expect(s.spare).toEqual([]);
    expect(s.history[0]).toMatchObject({ title: { name: "Heat", kind: "movie" }, finishedOn: "2026-12-03", missed: [a.ids.Dee] });
    // Whoever wasn't there isn't asked to rate it.
    expect(s.toRate!.name).toBe("Heat");
    expect(a.told("Ben").at(-1)).toBe("How was Heat?");
    expect(a.told("Dee")).not.toContain("How was Heat?");
    expect((await a.Dee.state()).toRate).toBeNull();
  });
  it("can go back to the show, and stays on the list when they didn't get to it", async () => {
    const { a, night, heat } = await thursday();
    await a.Ana.post(`/api/nights/${night}/instead`, { title: heat });
    a.go("2026-12-02T16:00:00Z");
    let s = await a.Ben.post(`/api/nights/${night}/instead`, { title: null });
    expect(s.night).toMatchObject({ what: "Episodes 3 and 4", instead: null });
    expect(a.told("Dee").at(-1)).toBe("Back to Low Tide on Thu, Dec 3");
    expect(await a.Ana.no(`/api/nights/${night}/instead`, { title: s.now!.id })).toContain("isn't in One-offs");
    await a.Ana.post(`/api/nights/${night}/instead`, { title: heat });
    a.go("2026-12-04T16:00:00Z");
    s = await a.Ana.post(`/api/nights/${night}/done`, { did: false });
    expect([s.spare.map((t) => t.name), s.history, s.night]).toEqual([["Heat"], [], null]);
  });
  it("keeps its night when another night is set, or when they finish the show first", async () => {
    const { a, night, heat } = await thursday();
    await a.Ana.post(`/api/nights/${night}/instead`, { title: heat });
    let s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    s = await a.Ana.post(`/api/nights/${s.nights[0].id}/set`);
    expect([s.night!.instead?.name, s.after!.on, s.after!.instead]).toEqual(["Heat", "2026-12-05", null]);
    s = await a.Ana.post("/api/progress", { watched: 8 });
    expect([s.now, s.night!.instead?.name, s.after]).toEqual([null, "Heat", null]);
    expect(await a.Ana.no(`/api/nights/${night}/instead`, { title: null })).toContain("nothing on to go back to");
    a.go("2026-12-04T16:00:00Z");
    s = await a.Ana.post(`/api/nights/${night}/done`, { did: true });
    expect([s.night, s.history[0].title.name]).toEqual([null, "Heat"]);
    // Both are waiting to be rated, newest first.
    expect(s.toRate!.name).toBe("Heat");
    expect((await a.Ana.post(`/api/titles/${heat}/rate`, { stars: 4 })).toRate!.name).toBe("Low Tide");
  });
});
