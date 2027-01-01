import { describe, expect, it } from "vitest";
import { KINDS, KNOWS_KINDS, MOST_THROWN, STARTER, howTo, prizeWords, suits } from "../../shared/kinds.ts";
import { type AnswerKind, FEWEST_LISTED, type Guessed, LIST_PICKS, MOST_COUNT, MOST_MINUTES, MOST_CHOICES, closest, givenFrom, offBy, isSaved, pickedText, putFor, rightIn, scoreText, sendOf, spelled, stillToPick, toldOf, twice } from "../../shared/questions.ts";
import type { KindsFor, Question, State } from "../../shared/types.ts";
import { MOST_WEEKLY, asBefore, asksIn } from "../../shared/weekly.ts";
import { setup } from "./helpers.ts";

/** Made-up contestants of a made-up show. */
const PEOPLE = ["Bo", "Juniper", "Marlo", "Priya", "Sol"];
const THINGS = ["Somebody lies", "The lights go out", "It rains", "A phone rings", "Somebody runs"];
const of = (kind: AnswerKind | null, happened: number[], ...guesses: number[][]): Guessed => ({ kind, choices: 5, one: true, happened, guesses: guesses.map((g, i) => [`p${i}`, g]) });

describe("each kind of question", () => {
  it("takes one, two, three, or a number", () => {
    const ok = (kind: AnswerKind, value: unknown, happened = false) => givenFrom(value, { kind, choices: 5, one: true }, happened);
    for (const kind of ["leaves", "person", "us"] as const) {
      expect([ok(kind, [2]), ok(kind, []), ok(kind, [1, 2]), ok(kind, [5])], kind).toEqual([[2], [], null, null]);
      expect([ok(kind, [2, 1], true), ok(kind, [], true)], kind).toEqual([[1, 2], []]);
    }
    expect([ok("two", [3, 1]), ok("two", []), ok("two", [1]), ok("two", [0, 1, 2])]).toEqual([[1, 3], [], null, null]);
    expect([ok("two", [0, 1, 2], true), ok("two", [1], true)]).toEqual([[0, 1, 2], null]);
    expect([ok("list", [0, 1, 2]), ok("list", [0, 1]), ok("list", []), ok("list", [], true), ok("list", [0, 1, 2, 3], true)]).toEqual([[0, 1, 2], null, null, [], [0, 1, 2, 3]]);
    expect([ok("yesno", [1]), ok("yesno", []), ok("yesno", [], true)]).toEqual([[1], null, null]);
    expect([ok("many", [0]), ok("many", [MOST_COUNT]), ok("many", [MOST_COUNT + 1]), ok("many", [-1]), ok("many", [1.5]), ok("many", []), ok("many", "3")]).toEqual([[0], [MOST_COUNT], null, null, null, null, null]);
    expect([ok("when", [12]), ok("when", []), ok("when", [MOST_MINUTES + 1]), ok("when", [1, 2])]).toEqual([[12], [], null, null]);
  });
  it("is right with either of two people who leave", () => {
    for (const kind of ["leaves", "person", "us"] as const) expect(rightIn(of(kind, [1, 3], [1], [3], [2], [])), kind).toEqual(["p0", "p1"]);
    expect(rightIn(of("leaves", [], [1], []))).toEqual(["p1"]);
    // The ones from before there were kinds still have to be all of it.
    expect(rightIn(of(null, [1, 3], [1], [1, 3]))).toEqual(["p1"]);
  });
  it("goes to the closest number", () => {
    expect(rightIn(of("many", [5], [3], [9], [7]))).toEqual(["p0", "p2"]);
    expect(rightIn(of("many", [5], [3], [5]))).toEqual(["p1"]);
    expect(rightIn(of("when", [22], [4], [30], []))).toEqual(["p1"]);
    // It never happened, and nobody said so. A minute isn't close to that.
    expect(rightIn(of("when", [], [4], [30]))).toEqual([]);
    expect(rightIn(of("when", [], [4], []))).toEqual(["p1"]);
    expect(closest(of("when", [], [4], [30]))).toEqual(["p0", "p1"]);
  });
  it("goes to whoever got the most of a few right, and to nobody when that's none", () => {
    expect(rightIn(of("two", [0, 2], [0, 1], [2, 3], [1, 3]))).toEqual(["p0", "p1"]);
    expect(rightIn(of("two", [0, 2], [0, 1], [0, 2]))).toEqual(["p1"]);
    expect(rightIn(of("two", [0, 2], [1, 3], []))).toEqual([]);
    expect(rightIn(of("two", [], [1, 3], []))).toEqual(["p1"]);
    expect(rightIn(of("list", [0, 1, 2, 3], [0, 1, 4], [1, 2, 3], [0, 3, 4]))).toEqual(["p1"]);
    expect(rightIn(of("list", [], [0, 1, 4]))).toEqual([]);
    // For three people who fought, any two of them are right.
    expect(offBy(of("two", [0, 1, 2]), [0, 2])).toBe(0);
  });
  it("only knows the closest words when they're the same, however they're written", () => {
    const { choices, guesses, happened } = spelled([["a", "Then call me a taxi!"], ["b", "Is that my hat?"], ["c", "then call me a taxi"]], "“Then call me a taxi.”");
    expect([choices, happened, guesses.map(([, g]) => g)]).toEqual([["Then call me a taxi!", "Is that my hat?"], [0], [[0], [1], [0]]]);
    expect(rightIn({ kind: "own", choices: 2, one: true, happened, guesses })).toEqual(["a", "c"]);
    // Nothing but signs isn't the same as everything else that is.
    expect(spelled([["a", "?!"], ["b", "..."]], "?!").guesses).toEqual([["a", [0]], ["b", [1]]]);
  });
  it("says how far off somebody was", () => {
    const say = (g: Guessed, picks: number[]) => [scoreText(g, picks, true), scoreText(g, picks, false)];
    expect(say(of("many", [5]), [2])).toEqual(["You were 3 off", "3 off"]);
    expect(say(of("when", [5]), [4])).toEqual(["You were 1 minute off", "1 minute off"]);
    expect(say(of("when", [5]), [])).toEqual(["You were wrong", "Wrong"]);
    expect(say(of("two", [0, 1]), [0, 1])).toEqual(["You got both right", "2 of 2"]);
    expect(say(of("two", [0, 1]), [0, 2])).toEqual(["You got 1 of 2 right", "1 of 2"]);
    expect(say(of("two", [0, 1]), [])).toEqual(["You were wrong", "Wrong"]);
    expect(say(of("list", [0, 1, 2, 3]), [0, 1, 3])).toEqual(["You got all 3 right", "3 of 3"]);
    expect(say(of("leaves", [0, 1]), [1])).toEqual(["You were right", "Right"]);
    expect(say({ ...of(null, [0, 1]), one: false }, [0])).toEqual(["You got 4 of 5 right", "4 of 5"]);
  });
  it("knows what can be sent, and what's still missing", () => {
    const q = (kind: AnswerKind, more: Partial<Question> = {}) => ({ kind, choices: PEOPLE, one: false, mine: null, answer: null, ...more });
    expect(sendOf(q("two"), [3, 1], false)).toEqual({ picks: [1, 3] });
    expect([sendOf(q("two"), [3], false), stillToPick("two", [3], false), stillToPick("two", null, false), stillToPick("two", [], false)]).toEqual([null, 1, 0, 0]);
    expect([stillToPick("list", [3], false), stillToPick("list", [3], true), stillToPick("person", [3], false)]).toEqual([2, 0, 0]);
    expect(sendOf(q("many", { choices: [] }), null, false)).toBeNull();
    const own = q("own", { wrote: { mine: "Is that my hat?", all: null, happened: null } });
    expect([putFor(own, false), putFor(own, true), sendOf(own, "  Is that  my hat?\n", false), sendOf(own, " ", false)]).toEqual(["Is that my hat?", null, { wrote: "Is that my hat?" }, null]);
    expect([isSaved(own, " Is that my hat? ", false), isSaved(own, "No", false), isSaved(own, "Is that my hat?", true)]).toEqual([true, false, false]);
    // What the app counted is only filled in, and still has to be saved.
    const counted = q("when", { choices: [], counted: [12] });
    expect([putFor(counted, true), isSaved(counted, [12], true), isSaved({ ...counted, answer: [12] }, [12], true)]).toEqual([[12], false, true]);
  });
  it("says how its prize is won", () => {
    expect((["own", "when", "list", "us", null] as const).map((k) => prizeWords(k, true).win)).toEqual(["Be the closest", "Be the closest", "Get the most right", "Guess right", "Guess right"]);
    expect(prizeWords(null, false).won).toBe("got the most right");
  });
  it("has words for picking nothing", () => {
    expect((["leaves", "two", "us", "when", null] as const).map((k) => pickedText(k, PEOPLE, [], false))).toEqual([["Nobody"], ["Nobody"], ["Nobody"], ["Never happens"], ["None of these"]]);
    expect([pickedText("many", [], [7], false), pickedText("when", [], [1], false), pickedText("person", PEOPLE, [0], true), pickedText("when", [], [], true)]).toEqual([["7"], ["1 minute in"], ["Bo"], ["Never happened"]]);
  });
  it("comes with something to ask, and a list there's enough in", () => {
    for (const [kind, k] of Object.entries(KINDS)) {
      expect(k.eg.length, kind).toBeGreaterThan(0);
      for (const text of [k.name, k.wins, ...k.eg, howTo(kind as AnswerKind, true, false), howTo(kind as AnswerKind, true, true)]) expect(text, kind).not.toMatch(/—|·/);
    }
    expect(STARTER.length).toBeGreaterThanOrEqual(FEWEST_LISTED);
    expect(STARTER.length).toBeLessThanOrEqual(MOST_CHOICES);
    expect(twice(STARTER)).toBeNull();
  });
  it("suits some shows more than others, and only some have anybody leaving", () => {
    const first = (type: string, genres: string[], name = "Rose Island") => suits(type, genres, name).asks.map((a) => a.kind);
    expect(first("Reality", ["Adventure"])).toEqual(["leaves", "person", "yesno"]);
    expect(first("Reality", ["Romance"])).toEqual(["two", "many", "yesno"]);
    expect(first("Scripted", ["Drama", "Mystery"])).toEqual(["list", "own", "yesno"]);
    expect(first("Scripted", ["Comedy", "Romance"])).toEqual(["many", "own", "yesno"]);
    expect(first("", [])).toEqual(["own", "many", "us"]);
    for (const [type, genres] of [["Reality", []], ["Reality", ["Romance"]], ["Scripted", ["Crime"]], ["Scripted", []], ["", []]] as const) {
      const { fits, asks } = suits(type, [...genres], "Rose Island");
      expect(asks.every((a) => fits.includes(a.kind) && a.words)).toBe(true);
    }
  });
});

const KIND_OF: Record<AnswerKind, Record<string, unknown>> = {
  leaves: {}, person: { choices: PEOPLE }, two: { choices: PEOPLE }, yesno: {}, many: {}, when: { minutes: 42 }, list: { choices: THINGS }, own: {}, us: {},
};
async function on(show: Record<string, unknown> = {}) {
  const a = await setup();
  const title = (await a.Ana.post("/api/titles", { kind: "show", name: "Rose Island", season: 2, episodes: 8, to: "now", watched: 4, ...show })).now!.id;
  type Phone = typeof a.Ana;
  const words = "What about it?";
  const ask = async (kind: AnswerKind, b: Record<string, unknown> = {}) => (await a.Ana.post(`/api/titles/${title}/ask`, { words, kind, locks: 5, prize: false, ...KIND_OF[kind], ...b })).questions.at(-1)!;
  const q = async (d: Phone, id: string) => (await d.state()).questions.find((x) => x.id === id)!;
  const does = (what: string) => async (d: Phone, id: string, b: Record<string, unknown> = {}) => (await d.post(`/api/questions/${id}/${what}`, b)).questions.find((x) => x.id === id)!;
  const log = (watched: number) => a.Ana.post("/api/progress", { watched });
  const weekly = (d: Phone, asks: Record<string, unknown>[], people: string[] = PEOPLE) => d.post(`/api/titles/${title}/weekly`, { people, asks });
  const old = (d: Phone) => ({
    state: async () => (await (await d.raw("GET", "/api/state", undefined, { [KNOWS_KINDS]: "" })).json()) as State,
    post: async (path: string, b: unknown) => { const res = await d.raw("POST", path, b, { [KNOWS_KINDS]: "" }); return { status: res.status, body: (await res.json()) as State & { error?: string } }; },
  });
  return { ...a, title, ask, q, guess: does("guess"), say: does("answer"), look: does("look"), vote: does("vote"), mark: does("mark"), log, weekly, old };
}

describe("asking one of a kind", () => {
  it("has the answers that go with it", async () => {
    const a = await on();
    expect(await a.ask("yesno", { choices: ["Maybe"] })).toMatchObject({ kind: "yesno", choices: ["Yes", "No"], one: true });
    expect(await a.ask("many")).toMatchObject({ kind: "many", choices: [], one: true });
    expect(await a.ask("when")).toMatchObject({ kind: "when", choices: [], minutes: 42 });
    expect(await a.ask("two")).toMatchObject({ kind: "two", choices: PEOPLE, one: false });
    expect(await a.ask("list")).toMatchObject({ kind: "list", choices: THINGS, one: false });
    expect(await a.ask("own")).toMatchObject({ kind: "own", choices: [], wrote: { mine: null, all: null, happened: null } });
    expect(await a.ask("us")).toMatchObject({ kind: "us", choices: ["Ana", "Ben", "Cam", "Dee"], who: Object.values(a.ids) });
  });
  it("refuses what it can't be asked with", async () => {
    const a = await on(), no = (b: Record<string, unknown>) => a.Ana.no(`/api/titles/${a.title}/ask`, { words: "What about it?", locks: 5, prize: false, ...b });
    for (const kind of ["leaves", "everything", 3, null]) expect(await no({ kind, choices: undefined })).toMatch(/Pick another kind|Type from 2 to 20/);
    expect(await no({ kind: "person", choices: ["Bo"] })).toBe("Type from 2 to 40 names to pick from.");
    expect(await no({ kind: "list", choices: THINGS.slice(0, LIST_PICKS) })).toContain("Type from 4 to 20");
    const g = await on({ kind: "game", name: "Tiny Lighthouse", watched: 0 });
    expect(await g.Ana.no(`/api/titles/${g.title}/ask`, { words: "When?", kind: "when", locks: 2 })).toBe("Pick another kind of question.");
  });
  it("can be about the whole season, unless it's about a minute", async () => {
    const a = await on();
    expect([(await a.ask("person", { season: true })).season, (await a.ask("many", { prize: true })).season, (await a.ask("when")).season]).toEqual([true, true, false]);
    for (const b of [{ season: true }, { prize: true }]) expect(await a.Ana.no(`/api/titles/${a.title}/ask`, { words: "When?", kind: "when", locks: 5, prize: false, ...b })).toBe("Pick another kind of question. That one is only for one episode.");
  });
  it("says how to answer it when somebody hasn't", async () => {
    const a = await on(), no = async (kind: AnswerKind, b: Record<string, unknown>) => a.Ben.no(`/api/questions/${(await a.ask(kind)).id}/guess`, b);
    expect(await no("two", { picks: [1] })).toBe("Pick two people.");
    expect(await no("list", { picks: [0, 1] })).toBe("Pick 3.");
    expect(await no("many", { picks: [] })).toBe("Say how many.");
    expect(await no("own", { wrote: " " })).toBe("Type your guess.");
    // Somebody's page from before there were kinds sends picks for everything.
    expect(await no("own", { picks: [] })).toBe("Type your guess.");
  });
  it("gives the prize to the closest number, and votes when two are as close", async () => {
    const a = await on(), { id } = await a.ask("many", { prize: true });
    await a.guess(a.Ben, id, { picks: [9] });
    await a.guess(a.Cam, id, { picks: [3] });
    await a.guess(a.Dee, id, { picks: [30] });
    await a.log(5);
    expect(await a.say(a.Ana, id, { picks: [4] })).toMatchObject({ answer: [4], tied: null, won: [a.ids.Cam] });
    expect((await a.Cam.state()).prizes).toEqual([]);
    await a.look(a.Cam, id);
    expect((await a.Cam.state()).prizes).toMatchObject([{ person: a.ids.Cam, picked: ["3"] }]);
    // Put right, it's between Ben and Cam.
    const tie = await a.say(a.Ana, id, { picks: [6] });
    expect([tie.tied, tie.vote!.voters.length, tie.won]).toEqual([[a.ids.Ben, a.ids.Cam], 2, null]);
  });
  it("adds whoever joins to who it could be, and leaves everyone's guess as it was", async () => {
    const a = await on(), { id } = await a.ask("us");
    await a.guess(a.Ben, id, { picks: [3] });
    const eve = await a.joinAs(a.code, { name: "Eve" });
    const q = (await eve.state()).questions[0];
    expect([q.choices, q.who!.at(-1)]).toEqual([["Ana", "Ben", "Cam", "Dee", "Eve"], (await eve.state()).me.id]);
    expect((await a.q(a.Ben, id)).mine).toEqual([3]);
    await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect((await a.q(a.Ben, id)).choices[3]).toBe("Someone who left");
  });
});

describe("in people's own words", () => {
  const wrote = async (b: Record<string, unknown> = {}) => {
    const a = await on(), { id } = await a.ask("own", b);
    await a.guess(a.Ben, id, { wrote: "Is that my hat?" });
    await a.guess(a.Cam, id, { wrote: "  Then call   me a taxi. " });
    await a.guess(a.Dee, id, { wrote: "We never leave." });
    return { ...a, id };
  };
  it("keeps what everyone wrote until it's locked", async () => {
    const a = await wrote();
    const cam = await a.q(a.Cam, a.id);
    expect([cam.wrote, cam.guessed.length, cam.guesses]).toEqual([{ mine: "Then call me a taxi.", all: null, happened: null }, 3, null]);
    expect(JSON.stringify(await a.Ana.state())).not.toMatch(/taxi|my hat/);
    await a.log(5);
    expect((await a.q(a.Ana, a.id)).wrote!.all).toEqual({ [a.ids.Ben]: "Is that my hat?", [a.ids.Cam]: "Then call me a taxi.", [a.ids.Dee]: "We never leave." });
  });
  it("has everyone vote on whose is the closest, with no prize and no message", async () => {
    const a = await wrote();
    await a.log(5);
    const said = await a.say(a.Ana, a.id, { wrote: "Then get me a taxi, and don't wait up." });
    expect(said).toMatchObject({ answer: [], won: null, vote: { mine: null, voted: [] } });
    expect([said.tied!.length, said.wrote!.happened]).toEqual([3, "Then get me a taxi, and don't wait up."]);
    // Nobody who hasn't looked hears what happened, or that there's a vote.
    expect(await a.q(a.Ben, a.id)).toMatchObject({ answered: true, answer: null, tied: null, vote: null, won: null, wrote: { happened: null } });
    for (const d of [a.Ben, a.Cam, a.Dee]) await a.look(d, a.id);
    for (const [d, who] of [[a.Ana, "Cam"], [a.Ben, "Cam"], [a.Cam, "Ben"]] as const) await a.vote(d, a.id, { person: a.ids[who] });
    expect(await a.Ben.no(`/api/questions/${a.id}/vote`, { person: a.ids.Ben })).toBe("You can't vote for yourself. Pick someone else.");
    const last = await a.vote(a.Dee, a.id, { person: a.ids.Ben });
    // Two each, so they're both the closest.
    expect(last).toMatchObject({ vote: null, won: [a.ids.Ben, a.ids.Cam] });
    expect((await a.q(a.Ana, a.id)).won).toBeNull();
    expect((await a.look(a.Ana, a.id)).won).toEqual([a.ids.Ben, a.ids.Cam]);
    expect([a.told("Ana"), a.told("Ben"), (await a.Ben.state()).prizes]).toEqual([["Ask for art for the Rose Island prize", "What should we do next?"], ["What should we do next?"], []]);
  });
  it("needs no vote when somebody has it word for word", async () => {
    const a = await wrote();
    await a.log(5);
    expect(await a.say(a.Ana, a.id, { wrote: "THEN CALL ME A TAXI!" })).toMatchObject({ tied: null, vote: null, won: [a.ids.Cam] });
    // And when that's put right, there's one after all.
    expect(await a.say(a.Ana, a.id, { wrote: "I'll walk." })).toMatchObject({ won: null, vote: { voted: [] } });
  });
  it("goes to the only one who guessed, and ends by itself when nobody votes", async () => {
    const a = await on(), one = await a.ask("own"), more = await a.ask("own");
    await a.guess(a.Ben, one.id, { wrote: "Is that my hat?" });
    await a.guess(a.Ben, more.id, { wrote: "Is that my hat?" });
    await a.guess(a.Cam, more.id, { wrote: "We never leave." });
    await a.log(5);
    expect(await a.say(a.Ana, one.id, { wrote: "I'll walk." })).toMatchObject({ tied: null, vote: null, won: [a.ids.Ben] });
    await a.say(a.Ana, more.id, { wrote: "I'll walk." });
    a.go("2026-12-08T17:00:00Z");
    a.sweep();
    expect((await a.look(a.Ana, more.id)).won).toEqual([a.ids.Ben, a.ids.Cam]);
  });
  it("gives its prize to whoever the votes say, with what they wrote", async () => {
    const a = await wrote({ prize: true });
    await a.log(5);
    await a.say(a.Ana, a.id, { wrote: "I'll walk." });
    for (const d of [a.Ben, a.Cam, a.Dee]) await a.look(d, a.id);
    for (const [d, who] of [[a.Ana, "Cam"], [a.Ben, "Cam"], [a.Cam, "Ben"], [a.Dee, "Cam"]] as const) await a.vote(d, a.id, { person: a.ids[who] });
    expect((await a.Dee.state()).prizes).toMatchObject([{ person: a.ids.Cam, picked: ["Then call me a taxi."] }]);
  });
});

describe("what the app knows itself", () => {
  /** Thursday's episode 5, with everyone there from 8:40. */
  const watching = async (kind: AnswerKind, b: Record<string, unknown> = {}) => {
    const a = await on(), { id } = await a.ask(kind, b);
    await a.agree();
    a.go("2026-12-04T01:40:00Z");
    for (const d of a.everyone) await d.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    if ((await a.Ana.state()).together!.startsAt === null) await a.Ana.post("/api/together/start");
    return { ...a, id };
  };
  it("keeps the minute somebody marks to themselves until the others have seen it", async () => {
    const a = await watching("when");
    a.go("2026-12-04T01:52:30Z");
    const { marked } = await a.mark(a.Cam, a.id);
    expect([marked, (await a.q(a.Cam, a.id)).counted]).toEqual([12, undefined]);
    const ben = await a.q(a.Ben, a.id);
    expect(["marked" in ben, "counted" in ben, ben.guessed]).toEqual([false, false, []]);
    // It can be undone, and marked again.
    expect("marked" in (await a.mark(a.Cam, a.id, { off: true }))).toBe(false);
    a.go("2026-12-04T02:01:10Z");
    await a.mark(a.Cam, a.id);
    for (const d of a.everyone) await d.post("/api/together/pause");
    a.go("2026-12-04T02:40:00Z");
    await a.log(5);
    for (const d of [a.Ben, a.Cam]) await d.post(`/api/titles/${a.title}/caught-up`, { episode: 5 });
    expect([(await a.q(a.Ben, a.id)).counted, (await a.q(a.Cam, a.id)).counted]).toEqual([[21], [21]]);
    expect(await a.say(a.Ben, a.id, { picks: [21] })).not.toHaveProperty("counted");
    expect(await a.Cam.no(`/api/questions/${a.id}/mark`)).toContain("already said when it happened");
  });
  it("doesn't tell whoever still has it on that somebody has said when it happened", async () => {
    const a = await watching("when");
    a.go("2026-12-04T01:52:30Z");
    const before = await a.q(a.Ben, a.id);
    await a.say(a.Cam, a.id, { picks: [12] });
    expect(await a.q(a.Ben, a.id)).toEqual(before);
    expect(before).toMatchObject({ answered: false, locked: "all", behind: null });
    // What they can do about it is the same as before, too.
    expect((await a.mark(a.Ben, a.id)).marked).toBe(12);
    for (const d of a.everyone) await d.post("/api/together/pause");
    a.go("2026-12-04T02:40:00Z");
    await a.log(5);
    await a.Ben.post(`/api/titles/${a.title}/caught-up`, { episode: 5 });
    expect((await a.q(a.Ben, a.id)).answered).toBe(true);
  });
  it("only marks what's on, and never a guess", async () => {
    const a = await on(), { id } = await a.ask("when"), many = await a.ask("many");
    expect(await a.Ben.no(`/api/questions/${id}/mark`)).toBe("It isn't on for you right now.");
    expect(await a.Ben.no(`/api/questions/${many.id}/mark`)).toBe("That question isn't about when something happens.");
  });
  it("counts who throws the most, for whoever has seen it", async () => {
    const a = await watching("us", { words: MOST_THROWN });
    a.go("2026-12-04T01:52:30Z");
    for (const [d, pieces] of [[a.Ben, 2], [a.Cam, 5], [a.Dee, 5]] as const) await d.post("/api/talk/throw", { title: a.title, episode: 5, pieces, id: `throwing-${pieces}-${a.everyone.indexOf(d)}` });
    expect(await a.q(a.Ben, a.id)).not.toHaveProperty("counted");
    a.go("2026-12-04T02:40:00Z");
    await a.log(5);
    await a.Ben.post(`/api/titles/${a.title}/caught-up`, { episode: 5 });
    expect((await a.q(a.Ben, a.id)).counted).toEqual([2, 3]);
  });
  it("counts nothing for a whole season, from the one episode it locks before", async () => {
    const a = await watching("us", { words: MOST_THROWN, season: true });
    a.go("2026-12-04T01:52:30Z");
    await a.Ben.post("/api/talk/throw", { title: a.title, episode: 5, pieces: 5, id: "throwing-5-1" });
    a.go("2026-12-04T02:40:00Z");
    await a.log(5);
    await a.Ben.post(`/api/titles/${a.title}/caught-up`, { episode: 5 });
    expect(await a.q(a.Ben, a.id)).not.toHaveProperty("counted");
  });
});

describe("weekly questions of any kind", () => {
  const MANY = { kind: "many", words: "How many hats?", pass: true }, OWN = { kind: "own", words: "What's the last line?", pass: false }, LEAVES = { kind: "leaves", words: "Who goes home?", pass: false };
  const LIST = { kind: "list", words: "Which of these happen?", pass: false, list: THINGS };
  type On = Awaited<ReturnType<typeof on>>;
  const at = async (a: On, d: On["Ana"], words: string, locks = 5) => (await d.state()).questions.find((q) => q.words === words && q.locks === locks)!;
  const holds = async (d: On["Ana"]) => (await d.state()).people.filter((p) => p.left).map((p) => p.name);

  it("ask themselves, and the closest takes the item", async () => {
    const a = await on(), s = await a.weekly(a.Ana, [MANY, OWN, LIST], []);
    expect(s.now!.weekly!.asks).toEqual([{ ...MANY, list: [], minutes: null }, { ...OWN, list: [], minutes: null }, { ...LIST, minutes: null }]);
    expect(s.questions.map((q) => [q.kind, q.locks, q.weekly!.pass])).toEqual([["many", 5, true], ["own", 5, false], ["list", 5, false]]);
    const q = await at(a, a.Ana, MANY.words);
    await a.guess(a.Ben, q.id, { picks: [3] });
    await a.guess(a.Cam, q.id, { picks: [8] });
    await a.log(5);
    await a.say(a.Ana, q.id, { picks: [7] });
    expect([await holds(a.Ana), await holds(a.Ben)]).toEqual([["Cam"], []]);
  });
  it("move the item only once somebody has seen who the votes gave it to", async () => {
    const a = await on();
    await a.weekly(a.Ana, [{ ...OWN, pass: true }]);
    const { id } = await at(a, a.Ana, OWN.words);
    for (const [d, wrote] of [[a.Ben, "My hat."], [a.Cam, "My boat."]] as const) await a.guess(d, id, { wrote });
    await a.log(5);
    await a.say(a.Ana, id, { wrote: "My goat." });
    await a.look(a.Dee, id);
    expect([await holds(a.Ana), (await a.q(a.Ana, id)).vote!.voters]).toEqual([[], [a.ids.Ana, a.ids.Dee]]);
    await a.vote(a.Ana, id, { person: a.ids.Cam });
    await a.vote(a.Dee, id, { person: a.ids.Cam });
    // Dee had the last vote, so they know. Ana hasn't asked yet.
    expect([await holds(a.Dee), await holds(a.Ana)]).toEqual([["Cam"], []]);
    await a.look(a.Ana, id);
    expect(await holds(a.Ana)).toEqual(["Cam"]);
  });
  it("keep everyone's guess when the item goes to another one, and when something else on the list changes", async () => {
    const a = await on();
    await a.weekly(a.Ana, [MANY, LEAVES, LIST]);
    await a.guess(a.Ben, (await at(a, a.Ben, MANY.words)).id, { picks: [3] });
    await a.guess(a.Ben, (await at(a, a.Ben, LEAVES.words)).id, { picks: [2] });
    await a.guess(a.Ben, (await at(a, a.Ben, LIST.words)).id, { picks: [0, 1, 2] });
    await a.weekly(a.Ana, [{ ...MANY, pass: false }, { ...LEAVES, pass: true }, { ...LIST, list: ["It snows", ...THINGS.slice(0, 4)] }]);
    const mine = async () => { const s = await a.Ben.state(); return s.questions.map((q) => [q.words, q.mine, q.weekly!.pass]); };
    expect((await mine()).sort()).toEqual([[MANY.words, [3], false], [LIST.words, [1, 2, 3], false], [LEAVES.words, [2], true]].sort());
    // Taking off what Ben picked leaves only two, so they pick again.
    await a.weekly(a.Ana, [{ ...LIST, list: ["It snows", "Somebody sings", ...THINGS.slice(0, 2)] }]);
    expect(await mine()).toEqual([[LIST.words, null, false]]);
  });
  it("hide a name only for the ones about who leaves, and let either name be right", async () => {
    const a = await on();
    await a.weekly(a.Ana, [{ ...LEAVES, pass: true }, { kind: "person", words: "Who cries?", pass: false }]);
    const { id } = await at(a, a.Ana, LEAVES.words);
    await a.guess(a.Ben, id, { picks: [1] });
    await a.guess(a.Cam, id, { picks: [3] });
    await a.guess(a.Dee, id, { picks: [4] });
    await a.log(5);
    await a.say(a.Ana, id, { picks: [1, 3] });
    expect(await holds(a.Ana)).toEqual(["Ben", "Cam"]);
    expect([(await at(a, a.Ana, "Who cries?", 6)).weekly!.gone, (await at(a, a.Dee, "Who cries?", 6)).weekly!.gone]).toEqual([[1, 3], []]);
  });
  it("are refused when they can't be asked", async () => {
    const a = await on(), no = (asks: unknown[], people: string[] = PEOPLE) => a.Ana.no(`/api/titles/${a.title}/weekly`, { people, asks });
    expect(await no([{ ...MANY, kind: "guess" }])).toBe("Pick what kind of question it is.");
    expect(await no([{ ...MANY, words: "" }])).toBe("Type a question.");
    expect(await no([MANY, { ...LEAVES, pass: true }])).toContain("Only one question");
    expect(await no([MANY, { ...MANY, words: "how many hats?", pass: false }])).toContain("is there twice");
    expect(await no([LEAVES], ["Bo"])).toBe("Type from 2 to 40 names of people on the show.");
    expect(await no([{ ...LIST, list: THINGS.slice(0, 3) }])).toContain("things that could happen");
    expect(await no(Array.from({ length: MOST_WEEKLY + 1 }, (_, i) => ({ ...MANY, words: `Hat ${i}?`, pass: false })))).toContain("too many");
    // Names aren't needed when nothing asks for one, and stopping is asking nothing.
    await a.weekly(a.Ana, [MANY], []);
    expect((await a.weekly(a.Ana, [])).questions).toEqual([]);
  });
});

describe("a page that was opened before there were kinds", () => {
  it("gets a list to pick from for a number, and nothing it couldn't answer", async () => {
    const a = await on();
    const many = await a.ask("many"), when = await a.ask("when"), own = await a.ask("own");
    const page = a.old(a.Ben), s = await page.state(), q = (id: string) => s.questions.find((x) => x.id === id);
    expect([q(many.id)!.choices.length, q(many.id)!.choices[7], q(when.id)!.choices.length, q(when.id)!.choices[7], q(own.id)]).toEqual([MOST_COUNT + 1, "7", 43, "7 minutes in", undefined]);
    // What it sends is the place in that list, which is the number.
    const sent = await page.post(`/api/questions/${many.id}/guess`, { picks: [7] });
    expect([sent.status, sent.body.questions.find((x) => x.id === many.id)!.mine]).toEqual([200, [7]]);
    // Everything somebody could have said has words, however late it was.
    await a.guess(a.Cam, when.id, { picks: [200] });
    await a.log(5);
    await a.say(a.Ana, when.id, { picks: [201] });
    await a.look(a.Ben, when.id);
    const seen = (await page.state()).questions.find((x) => x.id === when.id)!;
    for (const n of [...seen.answer!, ...Object.values(seen.guesses!).flat()]) expect(typeof seen.choices[n]).toBe("string");
  });
  it("reads and changes the weekly ones it can show, and is told to open again for the rest", async () => {
    const a = await on(), page = a.old(a.Ana), body = { people: PEOPLE, home: true, ask: "Who gets the rose?", leaves: false, propose: true, own: [{ words: "Is there a fight?", yesno: true }] };
    await page.post(`/api/titles/${a.title}/weekly`, body);
    const { weekly } = (await a.Ana.state()).now!;
    expect(weekly!.asks.map((x) => [x.kind, x.words, x.pass])).toEqual([["person", "Who gets the rose?", true], ["yesno", "Does anyone propose?", false], ["yesno", "Is there a fight?", false]]);
    expect(weekly).toMatchObject({ people: PEOPLE, home: true, ask: "Who gets the rose?", leaves: false });
    const { id } = (await a.Ben.state()).questions[1];
    await a.guess(a.Ben, id, { picks: [0] });
    // It sends back what it was sent, with one name more, and nobody has to guess again.
    const { asks: _, ...same } = weekly!;
    expect((await page.post(`/api/titles/${a.title}/weekly`, { ...same, people: [...PEOPLE, "Tate"] })).status).toBe(200);
    expect((await a.q(a.Ben, id)).mine).toEqual([0]);
    await a.weekly(a.Ana, [{ kind: "many", words: "How many hats?", pass: true }]);
    const no = await page.post(`/api/titles/${a.title}/weekly`, body);
    expect([no.status, no.body.error]).toEqual([409, expect.stringContaining("Close it, open it again")]);
  });
  it("left set-ups that still work", async () => {
    const a = await on();
    // Exactly as one was saved, with its questions already asked.
    a.db.prepare("UPDATE titles SET weekly = ? WHERE id = ?").run(JSON.stringify({ people: PEOPLE, home: true, ask: "Who goes home?", leaves: true, propose: true, own: [{ id: "abc", words: "Who cries?", yesno: false }], since: "2026-11-20T00:00:00Z" }), a.title);
    const s = await a.Ana.state();
    expect(s.questions.map((q) => [q.kind, q.words, q.weekly!.pass])).toEqual([["leaves", "Who goes home?", true], ["yesno", "Does anyone propose?", false], ["person", "Who cries?", false]]);
    const ids = s.questions.map((q) => q.id);
    await a.guess(a.Ben, ids[2], { picks: [1] });
    expect((await a.weekly(a.Ana, s.now!.weekly!.asks as unknown as Record<string, unknown>[])).questions.map((q) => q.id)).toEqual(ids);
    expect((await a.q(a.Ben, ids[2])).mine).toEqual([1]);
  });
  it("gets what it can show back the way it sent it", () => {
    const old = { people: PEOPLE, home: true, ask: "Who goes home?", leaves: true, propose: false, own: [{ words: "Is there a fight?", yesno: true }] };
    expect(asBefore(PEOPLE, asksIn(old))).toEqual(old);
  });
});

it("tells the set-up page what suits a show, and still does when nothing can be looked up", async () => {
  const a = await on({ source: "tvmaze", sourceId: "44458" });
  const kinds = async () => (await a.Ana.call("GET", `/api/titles/${a.title}/kinds`)).body as KindsFor;
  expect((await kinds()).asks.length).toBeGreaterThan(0);
  const plain = await on();
  expect((await plain.Ana.call("GET", `/api/titles/${plain.title}/kinds`)).body).toMatchObject({ cast: [], minutes: null });
  expect((await a.Ana.call("GET", "/api/titles/nope/kinds")).status).toBe(404);
});

it("goes through a question the same way for whoever has seen it", () => {
  const q = { kind: "own", choices: [], one: true, guesses: { a: [], b: [] }, answer: [], wrote: { mine: null, all: { a: "Yes!", b: "No" }, happened: "yes" } } as unknown as Question;
  expect(toldOf(q)).toEqual({ of: { kind: "own", one: true, choices: 2, happened: [0], guesses: [["a", [0]], ["b", [1]]] }, choices: ["Yes!", "No"] });
});
