import { describe, expect, it } from "vitest";
import { NAMES, setup } from "./helpers.ts";

type App = Awaited<ReturnType<typeof setup>>;
const idea = (name: string, more = {}) => ({ kind: "show", name, season: 1, episodes: 8, whereOn: "Hulu", ...more });

/** Something on now, with an idea on the shelf from each person. */
async function midSeason() {
  const a = await setup();
  await a.Ana.post("/api/titles", { ...idea("Low Tide"), to: "now" });
  for (const n of NAMES) await a[n as "Ana"].post("/api/titles", idea(`${n}'s idea`));
  return a;
}
const optionNamed = async (a: App, name: string) => (await a.Ana.state()).round!.options.find((o) => o.name === name)!.id;
/** Everyone votes "fine" on everything, except as said: { "Ben's idea": { Ana: "veto" } }. */
async function vote(a: App, special: Record<string, Record<string, string>> = {}) {
  const { options } = (await a.Ana.state()).round!;
  for (const n of NAMES) for (const o of options) await a[n as "Ana"].post("/api/round/vote", { title: o.id, vote: special[o.name]?.[n] ?? "fine" });
}

describe("a whole season", () => {
  it("goes from halfway to the vote, the pick, the finale and the next first night", async () => {
    const a = await setup();
    let s = await a.Ana.post("/api/titles", { ...idea("Low Tide"), to: "now" });
    expect(s.now).toMatchObject({ name: "Low Tide", watched: 0, nights: 4 });

    // Halfway: whoever has nothing on the shelf is asked for an idea, once.
    await a.Ben.post("/api/titles", idea("Quarry"));
    s = await a.Ana.post("/api/progress", { watched: 4 });
    // Ana started the group, so is also reminded to have the show drawn (weekly.ts).
    expect(a.told("Ana")).toEqual(["Ask for art for Low Tide before you start", "What should we do next?", "Ask for art for the Low Tide prize"]);
    expect(a.told("Ben")).toEqual([]);
    expect(a.told("Dee")).toEqual(["What should we do next?"]);
    // Nothing is planned for them. They agree on Thursday while they're still talking, and everyone else gets it in writing.
    expect([s.night, s.nights]).toEqual([null, []]);
    s = await a.agree();
    expect(s.night).toMatchObject({ on: "2026-12-03", at: "20:30", what: "Episodes 5 and 6" });
    expect(a.told("Ben")).toEqual(["Thu, Dec 3 at 8:30 PM"]);

    await a.Cam.post("/api/titles", idea("Moss"));
    await a.Dee.post("/api/titles", { kind: "game", name: "Lantern", nights: 3 });

    // Two left: the vote opens by itself.
    s = await a.Ana.post("/api/progress", { watched: 6 });
    expect(s.round).toMatchObject({ state: "voting", pickerId: a.ids.Ana, voted: [] });
    expect(a.told("Dee").at(-1)).toBe("Vote on what's next");
    await vote(a, { Quarry: { Dee: "veto" }, Moss: { Ana: "want", Cam: "want" }, Lantern: { Ben: "no" } });
    s = await a.Ana.state();
    // Moss did better than the rest, so it's picked without anyone's turn, and announced to everybody right away.
    expect(s.round).toMatchObject({ state: "picked", byVote: true, picked: { name: "Moss" }, vetoed: ["Quarry, season 1"], dropped: [] });
    expect(a.told("Ben").at(-1)).toBe("Next up: Moss");
    expect((await a.Ben.state()).round!.picked!.name).toBe("Moss");
    expect(s.now!.name).toBe("Low Tide");

    // The finale: it goes to History, and the pick is on with the week ahead to answer about.
    s = await a.Ana.post("/api/progress", { watched: 8 });
    expect(s.toRate!.name).toBe("Low Tide");
    expect(s.history[0]).toMatchObject({ finishedOn: "2026-12-01", rated: 0 });
    expect(s.now!.name).toBe("Moss");
    expect(s.round).toBeNull();
    expect(s.nights.map((n) => n.on)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
    // Quarry was vetoed this time, and is still on the shelf for the next.
    expect(s.shelf.map((t) => t.name).sort()).toEqual(["Lantern", "Quarry"]);
    // The vote picked it, so it's still Ana's turn next time there's a tie.
    expect(s.nextPickerId).toBe(a.ids.Ana);

    // The first night everyone can make is set once all four have answered.
    const [one, two, three] = s.nights.map((n) => n.id);
    await a.Ana.post("/api/nights/answers", { answers: { [one]: true, [two]: true, [three]: true } });
    await a.Ben.post("/api/nights/answers", { answers: { [two]: true, [three]: true } });
    await a.Cam.post("/api/nights/answers", { answers: { [one]: true, [two]: true } });
    expect((await a.Ana.state()).answered).toEqual([a.ids.Ana, a.ids.Ben, a.ids.Cam]);
    s = await a.Dee.post("/api/nights/answers", { answers: { [two]: true, [three]: true } });
    expect(s.nights).toEqual([]);
    expect(s.night).toMatchObject({ on: "2026-12-02", what: "Episodes 1 and 2" });
    expect(a.told("Ana").at(-1)).toBe("Wed, Dec 2 at 8:30 PM");
  });
});

describe("the vote", () => {
  it("says when nothing made it through, and can start again", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a, Object.fromEntries(NAMES.map((n) => [`${n}'s idea`, { Ben: "veto" }])));
    let s = await a.Ana.state();
    expect(s.round).toMatchObject({ state: "picking", left: [] });
    expect(s.round!.vetoed).toHaveLength(4);
    // Nobody is told that it's their turn when there's nothing to pick from, and everyone can add to it.
    for (const who of ["Ben", "Cam", "Dee"]) expect([who, a.told(who).includes("Every idea was voted out"), a.told(who).includes("It's your turn to pick")]).toEqual([who, who !== s.people.find((p) => p.id === s.round!.voted.at(-1))?.name, false]);
    await a.Cam.post("/api/titles", idea("Something new"));
    s = await a.Cam.post("/api/round/again");
    expect(s.round).toMatchObject({ state: "voting", voted: [] });
    expect(s.round!.options).toHaveLength(5);
  });
  it("can be called off by anyone while something is on", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await a.Cam.post("/api/round/vote", { title: await optionNamed(a, "Ben's idea"), vote: "want" });
    expect((await a.Ben.post("/api/round/off")).round).toBeNull();
    expect(await a.Ben.no("/api/round/off")).toBe("There's no vote open.");
    expect((await a.Ana.post("/api/round")).round).toMatchObject({ state: "voting", voted: [] });
  });
  it("stays when nothing is on, since it's how the next thing gets chosen", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", idea("Low Tide"));
    await a.Ana.post("/api/round");
    expect(await a.Ana.no("/api/round/off")).toBe("Nothing is on, so this vote is for what you do next. Finish it or vote again.");
  });
  it("picks a winner by itself, without using up anyone's turn", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a, { "Ben's idea": { Cam: "want" } });
    const s = await a.Ana.state();
    expect(s.round).toMatchObject({ state: "picked", byVote: true, picked: { name: "Ben's idea" } });
    expect(s.nextPickerId).toBe(a.ids.Ana);
    expect(await a.Ana.no("/api/round/pick", { title: await optionNamed(a, "Cam's idea") })).toBe("The vote already picked one.");
    // Whoever's turn it wasn't can leave without taking the pick back.
    expect((await a.Ben.post(`/api/people/${a.ids.Ana}/remove`)).round).toMatchObject({ state: "picked", picked: { name: "Ben's idea" } });
  });
  it("offers only what's tied for best when nothing won", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a, { "Ben's idea": { Cam: "want" }, "Cam's idea": { Ben: "want" } });
    const s = await a.Ana.state();
    expect(s.round!.left.map((l) => l.title.name).sort()).toEqual(["Ben's idea", "Cam's idea"]);
    expect(a.told("Ana").at(-1)).toBe("Break the tie");
    expect(await a.Ana.no("/api/round/pick", { title: await optionNamed(a, "Dee's idea") })).toContain("isn't in the running");
  });
  it("lets only the picker pick, end the voting or pass", async () => {
    const a = await midSeason();
    const s = await a.Ana.post("/api/round");
    const { id } = s.round!.options[0];
    expect(await a.Ana.no("/api/round/pick", { title: id })).toBe("People are still voting.");
    expect(await a.Ben.no("/api/round/close")).toContain("Only Ana can end the voting");
    expect(await a.Ana.no("/api/round/close")).toBe("Finish your own votes first.");
    for (const o of s.round!.options) await a.Ana.post("/api/round/vote", { title: o.id, vote: "want" });
    expect((await a.Ana.post("/api/round/close")).round!.state).toBe("picking");
    expect(await a.Ben.no("/api/round/pick", { title: id })).toBe("It's Ana's turn to pick.");
    expect(await a.Ben.no("/api/round/vote", { title: id, vote: "veto" })).toBe("The voting is over.");
    // Passing goes to the other household, and they're told.
    expect((await a.Ana.post("/api/round/pass")).round!.pickerId).toBe(a.ids.Cam);
    expect(a.told("Cam").at(-1)).toBe("Break the tie");
    expect((await a.Cam.post("/api/round/pick", { title: id })).round!.picked!.id).toBe(id);
  });
  it("lets anyone who has voted end the voting once it has been open for a day", async () => {
    const a = await midSeason();
    const { options } = (await a.Ben.post("/api/round")).round!;
    for (const o of options) await a.Ben.post("/api/round/vote", { title: o.id, vote: o.name === "Cam's idea" ? "want" : "fine" });
    a.go("2026-12-02T16:59:00Z");
    expect([(await a.Ben.state()).round!.canEnd, (await a.Ana.state()).round!.canEnd]).toEqual([false, true]);
    expect(await a.Ben.no("/api/round/close")).toContain("on the first day");
    a.go("2026-12-02T17:00:00Z");
    expect(await a.Dee.no("/api/round/close")).toBe("Finish your own votes first.");
    expect((await a.Ben.state()).round).toMatchObject({ canEnd: true, passTo: null });
    const s = await a.Ben.post("/api/round/close");
    expect(s.round).toMatchObject({ state: "picked", byVote: true, picked: { name: "Cam's idea" }, canEnd: false });
  });
  it("lets anyone pass the turn of somebody who hasn't picked for a day", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    // The vote had been open for most of a day, and the turn is only as long as it has been theirs.
    a.go("2026-12-02T12:00:00Z");
    await vote(a);
    const turn = (d: App["Ana"], of: string) => d.no("/api/round/pass", { of });
    expect((await a.Ben.state()).round).toMatchObject({ state: "picking", pickerId: a.ids.Ana, passTo: null });
    a.go("2026-12-03T11:59:00Z");
    expect(await turn(a.Ben, a.ids.Ana)).toBe("It's Ana's turn to pick.");
    a.go("2026-12-03T12:00:00Z");
    expect([(await a.Ben.state()).round!.passTo, (await a.Ana.state()).round!.passTo]).toEqual([a.ids.Cam, null]);
    // A page from before this doesn't say whose turn it means.
    expect(await a.Ben.no("/api/round/pass")).toBe("It's Ana's turn to pick.");
    let s = await a.Ben.post("/api/round/pass", { of: a.ids.Ana });
    expect(s.round).toMatchObject({ pickerId: a.ids.Cam, passTo: null });
    expect(a.told("Cam").at(-1)).toBe("Break the tie");
    // Somebody else tapped it a moment later, and Cam has a day too.
    expect(await turn(a.Dee, a.ids.Ana)).toBe("It's Cam's turn to pick.");
    a.go("2026-12-04T12:00:00Z");
    s = await a.Ana.post("/api/round/pass", { of: a.ids.Cam });
    expect(s.round!.pickerId).toBe(a.ids.Ben);
  });
  it("has nobody's turn to pass when every idea was voted out", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a, Object.fromEntries(NAMES.map((n) => [`${n}'s idea`, { Dee: "veto" }])));
    a.go("2026-12-05T17:00:00Z");
    expect((await a.Ben.state()).round).toMatchObject({ state: "picking", remaining: 0, passTo: null });
    expect(await a.Ben.no("/api/round/pass", { of: a.ids.Ana })).toBe("It's Ana's turn to pick.");
  });
  it("won't let anyone pick something that was vetoed", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a, { "Dee's idea": { Cam: "veto" } });
    expect(await a.Ana.no("/api/round/pick", { title: await optionNamed(a, "Dee's idea") })).toContain("isn't in the running");
  });
  it("lets the picker change their mind before it starts", async () => {
    const a = await midSeason();
    await a.Ana.post("/api/round");
    await vote(a);
    await a.Ana.post("/api/round/pick", { title: await optionNamed(a, "Ben's idea") });
    const s = await a.Ana.post("/api/round/pick", { title: await optionNamed(a, "Cam's idea") });
    expect(s.round!.picked!.name).toBe("Cam's idea");
    expect(s.shelf.map((t) => t.name)).toContain("Ben's idea");
    expect(a.told("Dee").slice(-2)).toEqual(["Next up: Ben's idea", "Next up: Cam's idea"]);
    // It was still Ana's one turn.
    expect(s.nextPickerId).toBe(a.ids.Cam);
  });
  it("ends when the last vote missing was on an idea that's been taken off", async () => {
    const a = await midSeason();
    const s = await a.Ana.post("/api/round");
    const last = s.round!.options.find((o) => o.name === "Dee's idea")!;
    for (const n of NAMES) for (const o of s.round!.options) if (o.id !== last.id) await a[n as "Ana"].post("/api/round/vote", { title: o.id, vote: "fine" });
    expect((await a.Dee.state()).round!.state).toBe("voting");
    expect((await a.Dee.post(`/api/titles/${last.id}/remove`)).round!.state).toBe("picking");
  });
  it("starts right away when nothing is on", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", idea("Moss"));
    await a.Ana.post("/api/round");
    await vote(a);
    const s = await a.Ana.post("/api/round/pick", { title: await optionNamed(a, "Moss") });
    expect(s.now!.name).toBe("Moss");
    expect(s.nights).toHaveLength(7);
    expect(s.round).toBeNull();
  });
  it("leaves tonight out once its time has passed", async () => {
    // 9 PM on December 1 in New York, half an hour after the night would have started.
    const a = await setup("2026-12-02T02:00:00Z");
    await a.Ana.post("/api/titles", idea("Moss"));
    await a.Ana.post("/api/round");
    await vote(a);
    const s = await a.Ana.post("/api/round/pick", { title: await optionNamed(a, "Moss") });
    expect(s.nights.map((n) => n.on)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
  });
  it("refuses with nothing on the shelf", async () => {
    const a = await setup();
    expect(await a.Ana.no("/api/round")).toContain("Add an idea first");
  });
});

describe("nights", () => {
  async function planned() {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...idea("Low Tide"), to: "now" });
    return a;
  }
  it("asks for another when none works for everyone", async () => {
    const a = await planned();
    let s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    // Whoever suggests a night can make it.
    expect(s.answered).toEqual([a.ids.Ana]);
    for (const n of [a.Ben, a.Cam]) await n.post("/api/nights/answers", { answers: { [s.nights[0].id]: true } });
    s = await a.Dee.post("/api/nights/answers", { answers: {} });
    expect(s.night).toBeNull();
    expect(a.told("Ana").at(-1)).toBe("No date works for everyone");
    // They can go ahead with it anyway.
    s = await a.Ana.post(`/api/nights/${s.nights[0].id}/set`);
    expect(s.night).toMatchObject({ on: "2026-12-05" });
    expect(s.night!.answers[a.ids.Dee]).toBe(false);
  });
  it("refuses a night that has passed, in the group's time zone", async () => {
    const a = await planned();
    a.go("2026-12-06T01:30:00Z"); // 8:30 PM on the 5th in New York
    expect(await a.Ana.no("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] })).toBe("Sat, Dec 5 at 8:00 PM has already passed.");
    expect((await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "21:00" }] })).nights).toHaveLength(1);
  });
  it("tells everyone once when somebody can't make it", async () => {
    const a = await planned();
    const { id } = (await a.agree()).night!;
    await a.Ben.post(`/api/nights/${id}/rsvp`, { can: true });
    const drawings = "Ask for art for Low Tide before you start";
    expect(a.told("Ana")).toEqual([drawings]);
    await a.Ben.post(`/api/nights/${id}/rsvp`, { can: false });
    await a.Ben.post(`/api/nights/${id}/rsvp`, { can: true });
    await a.Ben.post(`/api/nights/${id}/rsvp`, { can: false });
    expect(a.told("Ana")).toEqual([drawings, "Ben can't make Thu, Dec 3"]);
  });
  it("asks how far they got once a night has begun, and starts from that time for the next", async () => {
    const a = await planned();
    expect((await a.Ana.state()).nightTime).toBe("20:30");
    await a.agree("2026-12-03", "20:15");
    expect((await a.Ana.state()).night!.begun).toBe(false);
    a.go("2026-12-04T01:31:00Z");
    expect((await a.Ana.state()).night!.begun).toBe(true);
    let s = await a.Ana.post("/api/progress", { watched: 4 });
    expect([s.night, s.nightTime]).toEqual([null, "20:15"]);
    // Nothing watched after all is an answer too.
    await a.agree("2026-12-08");
    a.go("2026-12-09T01:31:00Z");
    s = await a.Ana.post("/api/progress", { watched: 4 });
    expect(s.night).toBeNull();
  });
  it("sets one they've agreed on without asking, and only one", async () => {
    const a = await planned();
    const nights = [{ on: "2026-12-05", at: "20:00" }, { on: "2026-12-06", at: "20:00" }];
    expect(await a.Ana.no("/api/nights", { nights, agreed: true })).toBe("Pick the one date you agreed on.");
    // Even when everyone was already being asked about it.
    await a.Ben.post("/api/nights", { nights });
    const s = await a.Ana.post("/api/nights", { nights: [nights[1]], agreed: true });
    expect([s.nights, s.night!.on]).toEqual([[], "2026-12-06"]);
    expect(a.told("Cam")).toEqual(["When do we start Low Tide?", "Sun, Dec 6 at 8:00 PM"]);
  });
  it("stops asking about a night that has gone by", async () => {
    const a = await planned();
    let s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-02", at: "20:00" }, { on: "2026-12-05", at: "20:00" }] });
    const [gone, still] = s.nights.map((n) => n.id);
    for (const p of [a.Ben, a.Cam]) await p.post("/api/nights/answers", { answers: { [gone]: true, [still]: true } });
    a.go("2026-12-04T17:00:00Z");
    expect((await a.Dee.state()).nights.map((n) => n.id)).toEqual([still]);
    expect(await a.Dee.no(`/api/nights/${gone}/set`)).toContain("has changed");
    // Everyone could make both, and the first one is over.
    s = await a.Dee.post("/api/nights/answers", { answers: { [gone]: true, [still]: true } });
    expect(s.night!.on).toBe("2026-12-05");
  });
  it("calls one off", async () => {
    const a = await planned();
    const s = await a.agree();
    expect((await a.Ana.post(`/api/nights/${s.night!.id}/cancel`)).night).toBeNull();
    expect(a.told("Ben").at(-1)).toBe("Thu, Dec 3 is off");
  });
});

describe("the shelf and History", () => {
  it("won't hold the same thing twice", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", idea("Moss"));
    expect(await a.Ben.no("/api/titles", idea("moss"))).toBe("moss, season 1 is already on the shelf.");
    await a.Ben.post("/api/titles", idea("Moss", { season: 2 }));
    await a.Ben.post("/api/titles", { ...idea("Quarry"), to: "past" });
    expect(await a.Ana.no("/api/titles", idea("Quarry"))).toContain("already finished");
  });
  it("puts one that's already on the shelf on Now", async () => {
    const a = await setup();
    const shelved = (await a.Ana.post("/api/titles", idea("Moss", { whereOn: "Hulu" }))).shelf[0];
    const s = await a.Ben.post("/api/titles", idea("moss", { to: "now", watched: 3, episodes: 10 }));
    expect(s.now).toMatchObject({ id: shelved.id, addedBy: shelved.addedBy, watched: 3, episodes: 10, whereOn: "Hulu" });
    expect(s.shelf).toEqual([]);
    expect(await a.Ana.no("/api/titles", idea("Moss", { to: "now" }))).toBe("You're watching Moss, season 1 now.");
  });
  it("stops partway without asking for a rating", async () => {
    const a = await midSeason();
    const s = await a.Ana.post("/api/finish", { quit: true });
    expect(s.now).toBeNull();
    expect(s.history[0]).toMatchObject({ quit: true, title: { name: "Low Tide" } });
    expect(s.toRate).toBeNull();
    expect(s.round!.state).toBe("voting");
  });
  it("finishes a game when they say so, and counts its nights until then", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "game", name: "Lantern", nights: 3, to: "now" });
    await a.Ben.post("/api/titles", idea("Moss"));
    let s = await a.Ana.post("/api/progress", { watched: 2 });
    expect(s.now).toMatchObject({ name: "Lantern", watched: 2 });
    expect(s.round!.state).toBe("voting");
    s = await a.Ana.post("/api/progress", { watched: 3 });
    expect(s.now!.name).toBe("Lantern");
    s = await a.Ana.post("/api/finish");
    expect(s.toRate!.name).toBe("Lantern");
  });
  it("doesn't ask for ratings of what was typed in as already watched", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { ...idea("Quarry"), to: "past" });
    expect(s.toRate).toBeNull();
    expect(s.history).toHaveLength(1);
  });
  it("only takes a picture from where searches get them", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { ...idea("Moss"), source: "tvmaze", sourceId: "12", art: "https://evil.example/x.png" });
    expect(s.shelf[0].art).toBeNull();
  });
});
