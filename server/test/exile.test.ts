import { describe, expect, it } from "vitest";
import { HOME, SCROLL } from "../../shared/weekly.ts";
import type { State } from "../../shared/types.ts";
import type { Live } from "../../shared/types.ts";
import { listen, onNow, setup } from "./helpers.ts";

/** Made-up people, on the season the scroll is from. */
const PEOPLE = ["Bo", "Juniper", "Marlo", "Priya", "Sol"];
const FROM = SCROLL.episode;
type Phone = Awaited<ReturnType<typeof setup>>["Ana"];

/** Everyone has seen the scroll's episode, and the weekly question about the next one is open. */
async function jungle(more: Record<string, unknown> = {}) {
  const a = await setup();
  const title = (await a.Ana.post("/api/titles", { kind: "show", name: "Outlast: The Jungle", season: SCROLL.season, episodes: 12, to: "now", watched: FROM, ...more })).now!.id;
  await a.Ana.post(`/api/titles/${title}/weekly`, { people: PEOPLE, home: true, propose: false, own: [] });
  const at = (s: State, locks: number) => s.questions.find((q) => q.locks === locks && q.words === HOME)!.id;
  const guess = async (d: Phone, locks: number, picks: number[]) => d.post(`/api/questions/${at(await d.state(), locks)}/guess`, { picks });
  const watched = (n: number) => a.Ana.post("/api/progress", { watched: n });
  const say = async (d: Phone, locks: number, picks: number[]) => d.post(`/api/questions/${at(await d.state(), locks)}/answer`, { picks });
  const look = async (d: Phone, locks: number) => d.post(`/api/questions/${at(await d.state(), locks)}/look`);
  /** Whoever is in `who` gets the scroll for the next episode, and everybody has looked. */
  const win = async (episode: number, who: Phone[]) => {
    for (const d of who) await guess(d, episode, [1]);
    await watched(episode);
    await say(a.Ana, episode, [1]);
    for (const d of [a.Ben, a.Cam, a.Dee]) await look(d, episode);
  };
  const off = (d: Phone, name: string) => d.post("/api/exile", { who: a.ids[name] });
  const cant = (d: Phone, name: string) => d.no("/api/exile", { who: a.ids[name] });
  const held = async (d: Phone) => Object.fromEntries((await d.state()).people.flatMap((p) => (p.left ? [[p.name, p.spent ? `${p.left}, used` : p.left]] : [])));
  /** Who's on the island, and who did it. */
  const gone = async (d: Phone) => { const { exile, people } = await d.state(), name = (id: string) => people.find((p) => p.id === id)!.name; return exile && [name(exile.who), name(exile.by)]; };
  return { ...a, title, guess, watched, say, look, win, off, cant, held, gone };
}

describe("the scroll", () => {
  it("takes the place of the ferro rod for whoever has seen its episode", async () => {
    const a = await jungle({ watched: FROM - 2 });
    await a.win(FROM - 1, [a.Dee]);
    expect([await a.held(a.Ana), (await a.Ana.state()).now!.item]).toEqual([{ Dee: "outlast" }, undefined]);
    expect(await a.cant(a.Dee, "Ben")).toBe("You don't have the scroll anymore.");
    // Nothing says that there's something else to come.
    expect(JSON.stringify(await a.Ana.state())).not.toContain("scroll");
    await a.watched(FROM);
    expect([await a.held(a.Ana), (await a.Ana.state()).now!.item]).toEqual([{ Dee: "scroll" }, "scroll"]);
  });
  it("is only from that season, in that place", async () => {
    for (const more of [{ season: SCROLL.season + 1 }, { name: "Outlast" }]) {
      const a = await jungle(more);
      await a.win(FROM + 1, [a.Dee]);
      expect(await a.held(a.Ana)).toEqual({ Dee: "outlast" });
      expect(await a.cant(a.Dee, "Ben")).toBe("You don't have the scroll anymore.");
    }
  });
});

describe("Start together, with the scroll's show on", () => {
  it("still goes to every phone, and says nothing about the scroll", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    const { on } = (await a.agree()).night!;
    a.go(`${on}T20:31:00-05:00`);
    const phone = await listen<Live>(a.Ben, "/api/together/live"), episode = FROM + 2;
    // Everyone gets the same, so it's worked out for nobody, who hasn't seen anything.
    await a.Ana.post("/api/together/ready", { ready: true, episode, position: 0 });
    const last = (await phone.sent()).at(-1)!;
    expect(last.together).toMatchObject({ episode, ready: [a.ids.Ana], title: { name: "Outlast: The Jungle" } });
    expect(JSON.stringify(last)).not.toContain("scroll");
    for (const d of [a.Ben, a.Cam, a.Dee]) await d.post("/api/together/ready", { ready: true, episode, position: 0 });
    expect((await phone.sent()).at(-1)!.together!.startsAt).not.toBeNull();
    await phone.close();
  });
});

describe("voting somebody off the island", () => {
  it("is for whoever has the scroll, once for each time they win it", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    expect(await a.gone(a.Ana)).toBeNull();
    expect(await a.cant(a.Ben, "Cam")).toBe("You don't have the scroll anymore.");
    expect(await a.cant(a.Dee, "Dee")).toBe("You can't vote yourself off. Pick someone else.");
    expect(await a.Dee.no("/api/exile", { who: "nobody" })).toBe("That person isn't here anymore.");
    const s = await a.off(a.Dee, "Ben");
    expect(s.exile).toEqual({ who: a.ids.Ben, by: a.ids.Dee, vote: expect.any(String) });
    expect(await a.held(a.Ana)).toEqual({ Dee: "scroll, used" });
    expect(await a.cant(a.Dee, "Cam")).toBe("You've used your scroll already.");
    // Right again, so there's another one.
    await a.win(FROM + 2, [a.Dee]);
    expect(await a.held(a.Ana)).toEqual({ Dee: "scroll" });
    await a.off(a.Dee, "Cam");
    expect(await a.gone(a.Ana)).toEqual(["Cam", "Dee"]);
  });
  it("shows on everyone's phone right away, and sends no messages", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    const [ana, told] = [await onNow(a.Ana), NAMES.map((n) => a.told(n))];
    await ana.sent();
    await a.off(a.Dee, "Ben");
    expect(await ana.sent()).toEqual([{ by: a.ids.Dee, thrown: [], dressed: true, saved: null }]);
    for (const d of a.everyone) expect(await a.gone(d)).toEqual(["Ben", "Dee"]);
    expect(NAMES.map((n) => a.told(n))).toEqual(told);
    await ana.close();
  });
  it("lasts until the next night starts, whatever that's for", async () => {
    const a = await jungle();
    // It's December 1. They watch on the 3rd at 8:30 PM, and somebody is voted off after it.
    await a.agree();
    await a.guess(a.Dee, FROM + 1, [1]);
    a.go("2026-12-04T03:30:00Z");
    await a.say(a.Ana, FROM + 1, [1]);
    await a.look(a.Dee, FROM + 1);
    await a.off(a.Dee, "Ben");
    // Saying how far they got that night doesn't end it, and neither does a few days.
    await a.watched(FROM + 1);
    expect(await a.gone(a.Ana)).toEqual(["Ben", "Dee"]);
    a.go("2026-12-07T17:00:00Z");
    await a.agree("2026-12-10");
    expect(await a.gone(a.Ana)).toEqual(["Ben", "Dee"]);
    a.go("2026-12-11T01:29:00Z");
    expect(await a.gone(a.Ana)).toEqual(["Ben", "Dee"]);
    a.go("2026-12-11T01:30:00Z");
    expect(await a.gone(a.Ana)).toBeNull();
    // The scroll stays used, and that night still counts once they've said they watched.
    expect(await a.held(a.Ana)).toEqual({ Dee: "scroll, used" });
    await a.watched(FROM + 2);
    expect(await a.gone(a.Ana)).toBeNull();
  });
  it("ends when they've watched on without setting a night", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    await a.off(a.Dee, "Ben");
    a.go("2026-12-09T17:00:00Z");
    expect(await a.gone(a.Ana)).toEqual(["Ben", "Dee"]);
    await a.watched(FROM + 2);
    expect(await a.gone(a.Ana)).toBeNull();
  });
  it("only ever has the last one who was voted off there, and nobody is told there was another", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Cam, a.Dee]);
    expect(await a.held(a.Ana)).toEqual({ Cam: "scroll", Dee: "scroll" });
    await a.off(a.Dee, "Ben");
    expect(await a.cant(a.Cam, "Ben")).toBe("Ben has been voted off already. Pick someone else.");
    // Even whoever used it can be.
    await a.off(a.Cam, "Dee");
    expect(await a.gone(a.Ana)).toEqual(["Dee", "Cam"]);
    expect(await a.held(a.Ana)).toEqual({ Cam: "scroll, used", Dee: "scroll, used" });
  });
  it("is undone when they turn out to have been wrong", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    await a.off(a.Dee, "Ben");
    await a.say(a.Ana, FROM + 1, [2]);
    expect([await a.gone(a.Ana), await a.held(a.Ana)]).toEqual([null, {}]);
    await a.say(a.Ana, FROM + 1, [1]);
    expect(await a.gone(a.Ana)).toEqual(["Ben", "Dee"]);
  });
  it("is over once the show is", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    await a.off(a.Dee, "Ben");
    expect((await a.Ana.post("/api/finish")).exile).toBeNull();
    expect(await a.cant(a.Dee, "Cam")).toBe("You don't have the scroll anymore.");
  });
  it("goes with whoever leaves the group", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    await a.off(a.Dee, "Ben");
    await a.Ana.post(`/api/people/${a.ids.Ben}/remove`);
    expect(await a.gone(a.Ana)).toBeNull();
  });
});

describe("what it gives away", () => {
  it("waits until you've looked at that week's answer", async () => {
    const a = await jungle();
    await a.guess(a.Dee, FROM + 1, [1]);
    await a.watched(FROM + 1);
    await a.say(a.Ana, FROM + 1, [1]);
    await a.look(a.Dee, FROM + 1);
    await a.off(a.Dee, "Ben");
    // Ben is the one who was voted off, and hasn't looked either.
    for (const d of [a.Ben, a.Cam]) expect([await a.gone(d), await a.held(d)]).toEqual([null, {}]);
    await a.look(a.Ben, FROM + 1);
    expect([await a.gone(a.Ben), await a.held(a.Ben)]).toEqual([["Ben", "Dee"], { Dee: "scroll, used" }]);
    expect(await a.gone(a.Cam)).toBeNull();
  });
  it("lets somebody who doesn't know that it has moved on use the one they still have", async () => {
    const a = await jungle();
    await a.win(FROM + 1, [a.Dee]);
    await a.guess(a.Cam, FROM + 2, [1]);
    await a.watched(FROM + 2);
    await a.say(a.Ana, FROM + 2, [1]);
    await a.look(a.Cam, FROM + 2);
    await a.off(a.Cam, "Ben");
    // Dee hasn't looked, so to them it's still theirs and everyone is there. Refusing it would tell them.
    expect([await a.held(a.Dee), await a.gone(a.Dee)]).toEqual([{ Dee: "scroll" }, null]);
    await a.off(a.Dee, "Ana");
    expect(await a.gone(a.Dee)).toEqual(["Ana", "Dee"]);
    expect([await a.gone(a.Cam), await a.held(a.Cam)]).toEqual([["Ana", "Dee"], { Cam: "scroll, used" }]);
  });
  it("waits until you've seen the scroll's episode, for somebody who's behind the others", async () => {
    const a = await jungle({ watched: FROM - 1 });
    await a.agree();
    const night = (await a.Ana.state()).night!.id;
    // Ana and Ben can't make the night of its episode.
    for (const d of [a.Ana, a.Ben]) await d.post(`/api/nights/${night}/rsvp`, { can: false });
    a.go("2026-12-04T01:40:00Z");
    for (const d of [a.Cam, a.Dee]) await d.post("/api/together/ready", { ready: true, episode: FROM, position: 0 });
    if ((await a.Cam.state()).together!.startsAt === null) await a.Cam.post("/api/together/start");
    a.go("2026-12-04T03:00:00Z");
    await a.Cam.post("/api/progress", { watched: FROM });
    for (const d of [a.Cam, a.Dee]) await d.post(`/api/titles/${a.title}/caught-up`, { episode: FROM });
    await a.guess(a.Dee, FROM + 1, [1]);
    await a.Cam.post("/api/progress", { watched: FROM + 1 });
    await a.say(a.Cam, FROM + 1, [1]);
    for (const d of [a.Ana, a.Dee]) await a.look(d, FROM + 1);
    await a.off(a.Dee, "Ben");
    expect([await a.gone(a.Cam), await a.held(a.Cam)]).toEqual([["Ben", "Dee"], { Dee: "scroll, used" }]);
    // Ana has looked at who was right, and still hasn't seen that there's such a thing.
    expect([await a.gone(a.Ana), await a.held(a.Ana)]).toEqual([null, { Dee: "outlast" }]);
    expect(JSON.stringify(await a.Ana.state())).not.toContain("scroll");
    await a.Ana.post(`/api/titles/${a.title}/caught-up`, { episode: FROM });
    expect([await a.gone(a.Ana), await a.held(a.Ana)]).toEqual([["Ben", "Dee"], { Dee: "scroll, used" }]);
  });
});

const NAMES = ["Ana", "Ben", "Cam", "Dee"];
