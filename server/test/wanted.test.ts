import { describe, expect, it } from "vitest";
import { MOST_WANTED, MOST_WANTED_WORDS, wantText, wantedText } from "../../shared/wanted.ts";
import type { State } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

type App = Awaited<ReturnType<typeof setup>>;
type Phone = App["Ana"];
const LANTERN = { kind: "show", name: "Lantern Hill", season: 2, episodes: 8, to: "now", watched: 4 };
/** The group with Lantern Hill on, and a hat to suggest for it. */
async function on() {
  const a = await setup();
  const title = (await a.Ana.post("/api/titles", LANTERN)).now!.id;
  // Nothing to have drawn, so the only messages are about suggestions.
  await a.Ana.post(`/api/titles/${title}/no-drawings`);
  a.db.exec("DELETE FROM notices");
  return { ...a, title, HAT: { words: "The captain's hat", place: "hat", title } };
}
const wordsIn = (s: State) => s.wants.list.map((x) => x.words);
const only = (s: State) => s.wants.list[0];
/** Bodies of the messages lined up for someone, oldest first. */
const bodies = (a: App, name: string) => (a.db.prepare("SELECT body FROM notices WHERE person_id = ? ORDER BY rowid").all(a.ids[name]) as { body: string }[]).map((n) => n.body);

describe("what a suggestion says", () => {
  it("puts whoever is reading first", () => {
    expect([wantText(["Ben"]), wantText(["You"]), wantText(["Ben", "You"]), wantText(["Ben", "Cam", "Dee"])]).toEqual(["Ben wants this too", "You want this too", "You and Ben want this too", "Ben, Cam, and Dee want this too"]);
  });
  it("copies as text with nobody's name in it", () => {
    expect(wantedText([{ words: "The captain's hat", at: "hat", too: ["x", "y"], from: "Low Tide" }, { words: "A lantern", at: "hand", too: [], from: "Lantern Hill, season 2" }])).toBe(
      "Things people would like to see added:\n\n- The captain's hat\n  Where: Hat\n  From: Low Tide\n  Wanted by: 3\n\n- A lantern\n  Where: Hand\n  From: Lantern Hill, season 2\n  Wanted by: 1",
    );
  });
});

const TOLD = "Cam would like to see something added from Lantern Hill, season 2. What it is isn't in this message, in case you haven't seen that far.";

describe("suggesting something to wear", () => {
  it("is there for everyone, and only whoever started the group gets a message", async () => {
    const a = await on(), { HAT } = a;
    await a.Cam.post("/api/wanted", { ...HAT, words: "  The captain's \n hat " });
    for (const p of a.everyone) {
      expect((await p.state()).wants).toEqual({ drawer: a.ids.Ana, show: a.title, later: [], list: [{ id: expect.any(String), by: a.ids.Cam, words: "The captain's hat", at: "hat", title: a.title, on: "2026-12-01", episode: null, too: [] }] });
    }
    expect(["Ana", "Ben", "Cam", "Dee"].map((n) => a.told(n))).toEqual([["Cam suggested something to add"], [], [], []]);
    expect(bodies(a, "Ana")).toEqual([TOLD]);
    // Their own idea is nothing to tell them about.
    await a.Ana.post("/api/wanted", { ...HAT, words: "A pan" });
    expect(a.told("Ana")).toHaveLength(1);
  });
  it("has to say what it is and where it goes", async () => {
    const a = await on(), { HAT } = a;
    expect(await a.Cam.no("/api/wanted", { ...HAT, words: " " })).toBe("Type what it should be.");
    expect(await a.Cam.no("/api/wanted", { ...HAT, words: "a".repeat(MOST_WANTED_WORDS + 1) })).toContain("That's too long.");
    for (const place of [undefined, "shoe", 1]) expect(await a.Cam.no("/api/wanted", { ...HAT, place })).toBe("Pick where this goes.");
  });
  it("stops when one person has a lot waiting", async () => {
    const a = await on(), { HAT } = a;
    for (let i = 0; i < MOST_WANTED; i++) await a.Cam.post("/api/wanted", HAT);
    expect(await a.Cam.no("/api/wanted", HAT)).toContain("which is the most");
    await a.Dee.post("/api/wanted", HAT);
    await a.Cam.post(`/api/wanted/${only(await a.Cam.state()).id}/remove`);
    await a.Cam.post("/api/wanted", HAT);
  });
  it("can be wanted by others, and the most wanted is first", async () => {
    const a = await on(), { HAT } = a;
    await a.Cam.post("/api/wanted", HAT);
    const { list } = (await a.Dee.post("/api/wanted", { ...HAT, words: "A pan", place: "hand" })).wants;
    const pan = list[1].id;
    await a.Ben.post(`/api/wanted/${pan}/too`, { want: true });
    let s = await a.Ben.post(`/api/wanted/${pan}/too`, { want: true });
    expect([wordsIn(s), only(s).too]).toEqual([["A pan", "The captain's hat"], [a.ids.Ben]]);
    expect(await a.Dee.no(`/api/wanted/${pan}/too`, { want: true })).toBe("You suggested that one.");
    expect(await a.Ben.no(`/api/wanted/${pan}/too`)).toBe("Say whether you want it.");
    s = await a.Ben.post(`/api/wanted/${pan}/too`, { want: false });
    expect(s.wants.list.map((x) => x.too)).toEqual([[], []]);
    // Nobody needs a message about that.
    expect([a.told("Dee"), a.told("Cam")]).toEqual([[], []]);
  });
  it("is removed by whoever suggested it or whoever draws them, and nobody else", async () => {
    const a = await on(), { HAT } = a;
    const add = async () => only(await a.Cam.post("/api/wanted", HAT)).id;
    const first = await add();
    expect(await a.Ben.no(`/api/wanted/${first}/remove`)).toBe("Only whoever suggested it can remove it.");
    expect((await a.Cam.post(`/api/wanted/${first}/remove`)).wants.list).toEqual([]);
    expect((await a.Ana.post(`/api/wanted/${await add()}/remove`)).wants.list).toEqual([]);
    expect(await a.Ana.no(`/api/wanted/${first}/remove`)).toBe("That suggestion isn't here anymore.");
  });
  it("comes off the list once it's drawn, and everyone who wanted it hears", async () => {
    const a = await on(), { HAT } = a;
    const { id } = only(await a.Cam.post("/api/wanted", HAT));
    await a.Ben.post(`/api/wanted/${id}/too`, { want: true });
    for (const p of [a.Ben, a.Cam]) expect(await p.no(`/api/wanted/${id}/ready`)).toBe("Only whoever draws them can say that one is ready.");
    expect((await a.Ana.post(`/api/wanted/${id}/ready`)).wants.list).toEqual([]);
    for (const n of ["Ben", "Cam"]) expect([a.told(n), bodies(a, n)]).toEqual([["Something you wanted has been added"], ["Ana has added this: The captain's hat"]]);
    expect([a.told("Dee"), a.told("Ana")]).toEqual([[], ["Cam suggested something to add"]]);
  });
  it("stays when whoever suggested it leaves, and stops when whoever draws them does", async () => {
    const a = await on(), { HAT } = a;
    const { id } = only(await a.Cam.post("/api/wanted", HAT));
    await a.Dee.post(`/api/wanted/${id}/too`, { want: true });
    await a.Ana.post(`/api/people/${a.ids.Cam}/remove`);
    expect(only(await a.Ben.state())).toMatchObject({ by: null, words: "The captain's hat", too: [a.ids.Dee] });
    await a.Ben.post(`/api/people/${a.ids.Ana}/remove`);
    expect((await a.Ben.state()).wants).toMatchObject({ drawer: null, show: null });
    expect(await a.Ben.no("/api/wanted", HAT)).toContain("nobody to suggest it to");
  });
  it("is kept to the group it's in, and goes to whoever started that one", async () => {
    const a = await on(), { HAT } = a;
    const { id } = only(await a.Cam.post("/api/wanted", HAT));
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    const s = await x.state();
    expect(s.wants).toEqual({ drawer: s.me.id, show: null, list: [], later: [] });
    for (const what of ["too", "ready", "remove"]) expect(await x.no(`/api/wanted/${id}/${what}`, { want: true })).toBe("That suggestion isn't here anymore.");
  });
  it("is only for the show that's on", async () => {
    const a = await setup();
    const { shelf } = await a.Ana.post("/api/titles", { ...LANTERN, to: "shelf", watched: undefined });
    const HAT = { words: "The captain's hat", place: "hat", title: shelf[0].id };
    const OFF = "That show isn't on anymore, and you can only suggest things for the one that is.";
    expect((await a.Cam.state()).wants.show).toBeNull();
    for (const title of [HAT.title, null, undefined]) expect(await a.Cam.no("/api/wanted", { ...HAT, title })).toBe(OFF);
    await a.Ana.post(`/api/titles/${HAT.title}/start`);
    expect((await a.Cam.state()).wants.show).toBe(HAT.title);
    for (const title of ["nope", null, undefined]) expect(await a.Cam.no("/api/wanted", { ...HAT, title })).toBe(OFF);
    await a.Cam.post("/api/wanted", HAT);
    // What was suggested is still there once it's over, for as long as the show is.
    const s = await a.Ana.post("/api/finish", { quit: true });
    expect([s.wants.show, wordsIn(s)]).toEqual([null, ["The captain's hat"]]);
    expect(await a.Cam.no("/api/wanted", HAT)).toBe(OFF);
    expect((await a.Ana.post(`/api/past/${HAT.title}/remove`)).wants.list).toEqual([]);
  });
  it("isn't for a game that's on", async () => {
    const a = await setup();
    const { now } = await a.Ana.post("/api/titles", { kind: "game", name: "Low Tide", nights: 5, to: "now" });
    expect((await a.Cam.state()).wants.show).toBeNull();
    expect(await a.Cam.no("/api/wanted", { words: "A net", place: "hand", title: now!.id })).toContain("That show isn't on");
  });
});

describe("a suggestion from an episode", () => {
  it("keeps which one, as far as its suggester has seen", async () => {
    const a = await on(), { HAT } = a;
    const s = await a.Cam.post("/api/wanted", { ...HAT, place: "scenery", episode: 3 });
    expect(only(s)).toMatchObject({ at: "scenery", episode: 3 });
    for (const episode of [5, 0, "3"]) expect(await a.Cam.no("/api/wanted", { ...HAT, episode })).toBe("You haven't seen that episode yet.");
  });
});

describe("what a suggestion could give away", () => {
  /** Lantern Hill is on, and Thursday was episodes 5 and 6, which only `there` had on. */
  const missed = async (there: (a: App) => Phone[]) => {
    const a = await on();
    await a.agree();
    const night = (await a.Ana.state()).night!.id;
    for (const p of a.everyone) if (!there(a).includes(p)) await p.post(`/api/nights/${night}/rsvp`, { can: false });
    for (const [episode, at] of [[5, "2026-12-04T01:40:00Z"], [6, "2026-12-04T02:30:00Z"]] as const) {
      a.go(at);
      if (episode > 5) await there(a)[0].post("/api/together/episode", { episode });
      for (const d of there(a)) await d.post("/api/together/ready", { ready: true, episode, position: 0 });
      if ((await there(a)[0].state()).together!.startsAt === null) await there(a)[0].post("/api/together/start");
    }
    a.go("2026-12-04T03:20:00Z");
    await there(a)[0].post("/api/progress", { watched: 6 });
    await a.Ana.post(`/api/titles/${a.title}/no-drawings`);
    a.db.exec("DELETE FROM notices");
    return { ...a, BOAT: { words: "The boat that sinks", place: "hand", title: a.title } };
  };
  it("is nothing when everyone has seen it", async () => {
    const a = await missed((x) => x.everyone);
    await a.Cam.post("/api/wanted", a.BOAT);
    for (const p of a.everyone) expect((await p.state()).wants).toMatchObject({ list: [{ words: "The boat that sinks" }], later: [] });
  });
  it("waits for anyone who hasn't seen as far, whoever draws them too", async () => {
    const a = await missed((x) => [x.Ben, x.Cam]);
    const { list } = (await a.Cam.post("/api/wanted", a.BOAT)).wants;
    expect(wordsIn(await a.Ben.state())).toEqual(["The boat that sinks"]);
    for (const p of [a.Ana, a.Dee]) {
      const s = await p.state();
      expect(s.wants).toMatchObject({ show: a.title, list: [], later: [{ title: a.title, episode: 6 }] });
      expect(JSON.stringify(s)).not.toContain("boat");
    }
    for (const what of ["too", "ready", "remove"]) expect(await a.Ana.no(`/api/wanted/${list[0].id}/${what}`, { want: true })).toBe("That suggestion isn't here anymore.");
    // The message says there's one, and nothing about what it is.
    expect(bodies(a, "Ana")).toEqual([TOLD]);
    // Until they've caught up.
    const s = await a.Ana.post(`/api/titles/${a.title}/caught-up`, { episode: 6 });
    expect(s.wants).toMatchObject({ list: [{ words: "The boat that sinks" }], later: [] });
    expect((await a.Dee.state()).wants.later).toHaveLength(1);
  });
  it("still waits once the show is over", async () => {
    const a = await missed((x) => [x.Ben, x.Cam]);
    await a.Cam.post("/api/wanted", a.BOAT);
    await a.Ben.post("/api/finish", { quit: true });
    a.go("2027-01-20T17:00:00Z");
    expect(wordsIn(await a.Ben.state())).toEqual(["The boat that sinks"]);
    expect(JSON.stringify(await a.Dee.state())).not.toContain("boat");
  });
  it("is never sent to a guest", async () => {
    const a = await missed((x) => x.everyone);
    await a.Cam.post("/api/wanted", a.BOAT);
    a.go("2026-12-05T17:00:00Z");
    const s = await a.agree("2026-12-10");
    const riley = a.device();
    await riley.post(s.night!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    const seen = await riley.state();
    expect(seen.wants).toEqual({ drawer: null, show: null, list: [], later: [] });
    expect(JSON.stringify(seen)).not.toContain("boat");
    expect((await riley.call("POST", "/api/wanted", a.BOAT)).status).toBe(403);
  });
});
