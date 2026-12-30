import { describe, expect, it } from "vitest";
import { showFor } from "../../shared/outfit.ts";
import { HOME, PROPOSE, hasItem, itemFor } from "../../shared/weekly.ts";
import type { State } from "../../shared/types.ts";
import { setup } from "./helpers.ts";

/** Made-up contestants of a made-up show. */
const PEOPLE = ["Bo", "Juniper", "Marlo", "Priya", "Sol"];

async function weekly(show: Record<string, unknown> = {}) {
  const a = await setup();
  const title = (await a.Ana.post("/api/titles", { kind: "show", name: "Rose Island", season: 2, episodes: 8, to: "now", watched: 4, ...show })).now!.id;
  const set = (more: Record<string, unknown> = {}) => a.Ana.post(`/api/titles/${title}/weekly`, { people: PEOPLE, home: true, propose: true, own: [], ...more });
  await set();
  type Phone = typeof a.Ana;
  const at = (s: State, locks: number, words = HOME) => s.questions.find((q) => q.locks === locks && q.words === words)!;
  const guess = async (d: Phone, locks: number, picks: number[], words = HOME) => d.post(`/api/questions/${at(await d.state(), locks, words).id}/guess`, { picks });
  const log = (watched: number) => a.Ana.post("/api/progress", { watched });
  const say = async (d: Phone, locks: number, picks: number[]) => d.post(`/api/questions/${at(await d.state(), locks).id}/answer`, { picks });
  const look = async (d: Phone, locks: number) => d.post(`/api/questions/${at(await d.state(), locks).id}/look`);
  const holds = async (d: Phone) => (await d.state()).people.filter((p) => p.left).map((p) => p.name);
  return { ...a, title, set, at, guess, log, say, look, holds };
}

describe("weekly questions", () => {
  it("ask themselves about the next episode, and only that one", async () => {
    const a = await weekly();
    const s = await a.Dee.state();
    expect(s.questions.map((q) => [q.words, q.locks, q.by])).toEqual([[HOME, 5, null], [PROPOSE, 5, null]]);
    expect(a.at(s, 5).weekly).toEqual({ yesno: false, pass: true, gone: [], from: [] });
    expect(a.at(s, 5, PROPOSE).choices).toEqual(["Yes", "No"]);
    const next = await a.log(5);
    expect(next.questions.filter((q) => q.locks === 6)).toHaveLength(2);
    expect((await a.Ana.state()).questions).toHaveLength(4);
  });
  it("have to have a yes or a no", async () => {
    const a = await weekly();
    const q = a.at(await a.Ana.state(), 5, PROPOSE);
    expect(await a.Ana.no(`/api/questions/${q.id}/guess`, { picks: [] })).toBe("Pick one answer.");
    expect(await a.Ana.no(`/api/questions/${q.id}/remove`)).toContain("before every episode");
  });
  it("pass the item to whoever is right, and leave it there when nobody is", async () => {
    const a = await weekly();
    await a.guess(a.Dee, 5, [2]);
    await a.guess(a.Ben, 5, [0]);
    await a.log(5);
    await a.say(a.Ana, 5, [2]);
    // Dee hasn't looked, so nothing on their screen says who was right.
    expect(await a.holds(a.Dee)).toEqual([]);
    expect(await a.holds(a.Ana)).toEqual(["Dee"]);
    await a.look(a.Dee, 5);
    expect(await a.holds(a.Dee)).toEqual(["Dee"]);
    // Nobody right: it stays.
    await a.guess(a.Ben, 6, [0]);
    await a.log(6);
    await a.say(a.Ana, 6, [1]);
    expect(await a.holds(a.Ana)).toEqual(["Dee"]);
    await a.guess(a.Ben, 7, [3]);
    await a.log(7);
    await a.say(a.Ana, 7, [3]);
    expect(await a.holds(a.Ana)).toEqual(["Ben"]);
    expect(a.at(await a.Ana.state(), 7).weekly!.from).toHaveLength(1);
    // Putting it right moves it back.
    await a.say(a.Ana, 7, [4]);
    expect(await a.holds(a.Ana)).toEqual(["Dee"]);
  });
  it("hide who's gone only from whoever has seen them go", async () => {
    const a = await weekly();
    await a.guess(a.Dee, 5, [2]);
    await a.log(5);
    await a.say(a.Ana, 5, [2]);
    expect(a.at(await a.Ana.state(), 6).weekly!.gone).toEqual([2]);
    const dee = a.at(await a.Dee.state(), 6);
    expect([dee.weekly!.gone, dee.choices]).toEqual([[], PEOPLE]);
  });
  it("keep everybody's guess on the same people when the list changes, and stop when turned off", async () => {
    const a = await weekly();
    await a.guess(a.Dee, 5, [3]);
    await a.guess(a.Ben, 5, [0]);
    await a.set({ people: ["Juniper", "Priya", "Tate"] });
    expect(a.at(await a.Dee.state(), 5)).toMatchObject({ choices: ["Juniper", "Priya", "Tate"], mine: [1] });
    // Whoever Ben named isn't there anymore, so they're asked again.
    expect(a.at(await a.Ben.state(), 5).mine).toBeNull();
    expect((await a.set({ home: false, propose: false })).questions).toEqual([]);
  });
  it("word the one that passes the item as each show likes, and keep whoever's still on", async () => {
    const a = await weekly();
    const rose = "Who gets the rose?";
    await a.guess(a.Dee, 5, [2]);
    const s = await a.set({ ask: rose, leaves: false });
    // In other words it's another question, so the guess about the old one is gone.
    expect(a.at(s, 5, rose).guessed).toEqual([]);
    expect(s.questions.some((q) => q.words === HOME)).toBe(false);
    await a.guess(a.Dee, 5, [2], rose);
    await a.log(5);
    await a.Ana.post(`/api/questions/${a.at(await a.Ana.state(), 5, rose).id}/answer`, { picks: [2] });
    expect(await a.holds(a.Ana)).toEqual(["Dee"]);
    expect(a.at(await a.Ana.state(), 6, rose).weekly!.gone).toEqual([]);
  });
  it("can be tapped only by whoever has it", async () => {
    const a = await weekly();
    await a.guess(a.Dee, 5, [2]);
    await a.log(5);
    await a.say(a.Ana, 5, [2]);
    const dee = (await a.Ana.state()).people.find((p) => p.name === "Dee")!.id;
    const tap = { of: dee, row: "front", on: true, left: true };
    // Until they've looked, there's nothing on their own screen to tap.
    expect(await a.Dee.no("/api/popcorn/use", tap)).toContain("don't have that");
    await a.look(a.Dee, 5);
    await a.Dee.post("/api/popcorn/use", tap);
    expect(await a.Ana.no("/api/popcorn/use", tap)).toBe("You can only use what you're holding.");
  });
  it("send no messages", async () => {
    const a = await weekly();
    await a.guess(a.Dee, 5, [2]);
    await a.log(5);
    await a.say(a.Ana, 5, [2]);
    // Only the usual one about what's next, halfway through.
    expect(a.told("Dee")).toEqual(["What should we do next?"]);
  });
});

describe("being reminded to have things drawn", () => {
  it("is for whoever has been there longest, once before it starts, again for the item, and for the prize halfway", async () => {
    const a = await weekly({ watched: 0 });
    expect((await a.Ana.state()).drawings).toEqual([{ title: a.title, name: "Rose Island, season 2", missing: ["set", "title", "scene", "place", "way", "item"] }]);
    const dee = await a.Dee.state();
    expect([dee.drawings, dee.keeper, (await a.Ana.state()).keeper]).toEqual([[], false, true]);
    await a.log(3);
    await a.Ana.state();
    expect(a.told("Ana").filter((x) => x.includes("Rose Island"))).toEqual(["Ask for art for Rose Island before you start", "Rose Island is missing art for the item that gets passed around"]);
    await a.log(4);
    expect((await a.Ana.state()).drawings[0].missing).toContain("prize");
    await a.Ana.state();
    expect(a.told("Ana").filter((x) => x.includes("prize"))).toEqual(["Ask for art for the Rose Island prize"]);
    expect(await a.Dee.no(`/api/titles/${a.title}/no-drawings`)).toContain("Only whoever");
    const off = await a.Ana.post(`/api/titles/${a.title}/no-drawings`);
    expect([off.drawings, off.noArt, (await a.Dee.state()).noArt]).toEqual([[], [a.title], []]);
    const back = await a.Ana.post(`/api/titles/${a.title}/no-drawings`, { back: true });
    expect([back.drawings.length, back.noArt]).toEqual([1, []]);
  });
});

it("has an item for each set there is, and a mystery box for anything else", () => {
  for (const name of ["Outlast", "Love Is Blind", "Magnolia Motel"]) expect(hasItem(showFor({ kind: "show", name })), name).toBe(true);
  expect(itemFor(showFor({ kind: "show", name: "Rose Island" }))).toBe("mystery");
});
