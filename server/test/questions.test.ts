import { describe, expect, it } from "vitest";
import { type Outfit, plainOutfit } from "../../shared/outfit.ts";
import { MOST_OPEN, dueOn, isRight, lastLock, linesOf, locksText, picksFrom, rightOf, twice } from "../../shared/questions.ts";
import type { Volley } from "../../shared/thrown.ts";
import type { Question, State } from "../../shared/types.ts";
import { setup } from "./helpers.ts";

describe("what counts as right", () => {
  it("is all of it, exactly, and none is an answer too", () => {
    expect([isRight([0, 2], [0, 2]), isRight([2, 0], [0, 2]), isRight([], [])]).toEqual([true, true, true]);
    expect([isRight([0], [0, 2]), isRight([0, 1, 2], [0, 2]), isRight([], [1]), isRight([1], [])]).toEqual([false, false, false, false]);
  });
  it("counts what they left out as well as what they picked", () => {
    expect(rightOf([0, 2], [0, 2], 5)).toBe(5);
    expect(rightOf([0, 1], [0, 2], 5)).toBe(3);
    expect(rightOf([], [0, 2], 5)).toBe(3);
  });
  it("only takes what can be picked", () => {
    expect(picksFrom([3, 0], 4, false)).toEqual([0, 3]);
    expect([picksFrom([], 4, true), picksFrom([2], 4, true)]).toEqual([[], [2]]);
    for (const bad of [null, "1", [4], [-1], [1.5], [1, 1], ["1"]]) expect(picksFrom(bad, 4, false)).toBeNull();
    expect(picksFrom([1, 2], 4, true)).toBeNull();
  });
  it("reads answers from lines, and says when two are the same", () => {
    expect(linesOf(" Ari and  Bo \n\nCleo and Drew\r\n")).toEqual(["Ari and Bo", "Cleo and Drew"]);
    expect([twice(["A", "b", "B"]), twice(["A", "b"])]).toEqual(["B", null]);
  });
  it("says when it locks in the words for what it is", () => {
    expect([locksText("show", 10), locksText("game", 3), locksText("movie", 1), locksText("other", 1)]).toEqual(["before episode 10", "before night 3", "before it starts", "before it starts"]);
    expect([lastLock({ kind: "show", episodes: 12, nights: null }), lastLock({ kind: "show", episodes: null, nights: null }), lastLock({ kind: "game", episodes: null, nights: 4 }), lastLock({ kind: "movie", episodes: null, nights: 1 })]).toEqual([12, null, null, 1]);
  });
});

describe("what's left to do about one", () => {
  const q: Question = { id: "q", title: "t", by: null, words: "Who wins?", choices: ["A", "B"], one: true, locks: 7, prize: true, locked: null, mine: null, guessed: ["x"], guesses: null, behind: null, answered: false, answer: null };
  const due = (more: Partial<Question>, watched = 7, over: number | null = null) => dueOn({ ...q, ...more }, watched, over);
  it("is to guess while it's open", () => {
    expect([due({}, 3), due({ mine: [] }, 3), due({ locked: "me" }, 3)]).toEqual(["guess", null, null]);
  });
  it("is to say what happened once that's known: how it turns out at the end, and anything smaller right after", () => {
    const locked = { locked: "all" } as const;
    expect([due(locked), due(locked, 8, 0), due({ ...locked, prize: false }), due({ ...locked, prize: false }, 6)]).toEqual([null, "answer", "answer", null]);
    // Never someone who's behind, or when nobody guessed.
    expect([due({ ...locked, behind: 6 }, 8, 0), due({ ...locked, guessed: [] }, 8, 0), due(locked, 8, 15)]).toEqual([null, null, null]);
  });
  it("is to look at what happened, for a small one only when they guessed, and not for long", () => {
    const done = { locked: "all", answered: true } as const, small = { ...done, prize: false };
    expect([due(done, 8, 90), due({ ...done, answer: [1] }), due(small), due({ ...small, mine: [0] }), due({ ...small, mine: [0] }, 8, 15)]).toEqual(["look", null, null, "look", null]);
  });
});

/** The made-up couples of a made-up show. The first and the third turn out to get married. */
const COUPLES = ["Ari and Bo", "Cleo and Drew", "Eli and Fay"];
const RIGHT = [0, 2];
/** The group partway through something, with a question about it. */
async function asked(b: Record<string, unknown> = {}, t: Record<string, unknown> = {}) {
  const a = await setup();
  const title = (await a.Ana.post("/api/titles", { kind: "show", name: "Outlast", season: 4, episodes: 8, to: "now", watched: 4, ...t })).now!.id;
  const ask = (more: Record<string, unknown> = {}) => ({ words: "Who gets married?", choices: COUPLES, one: false, locks: 7, prize: true, ...more });
  const s = await a.Ana.post(`/api/titles/${title}/ask`, ask(b));
  const { id } = s.questions[0];
  type Phone = typeof a.Ana;
  const q = (x: State) => x.questions.find((y) => y.id === id)!;
  const guess = async (d: Phone, picks: number[]) => q(await d.post(`/api/questions/${id}/guess`, { picks }));
  const say = async (d: Phone, picks: number[]) => q(await d.post(`/api/questions/${id}/answer`, { picks }));
  const look = async (d: Phone) => q(await d.post(`/api/questions/${id}/look`));
  const see = async (d: Phone) => q(await d.state());
  const log = (watched: number) => a.Ana.post("/api/progress", { watched });
  const hand = async (d: Phone, name: string) => (await d.state()).people.find((p) => p.name === name)!.outfit.hand;
  const wear = (d: Phone, hand: Outfit["hand"]) => d.post("/api/me", { outfit: { ...plainOutfit(1), hand } });
  return { ...a, title, id, ask, q, guess, say, look, see, log, hand, wear };
}

describe("asking a question", () => {
  it("is there for everyone, with nothing in it but what they need", async () => {
    const a = await asked();
    expect(await a.see(a.Dee)).toEqual({ id: a.id, title: a.title, by: a.ids.Ana, words: "Who gets married?", choices: COUPLES, one: false, locks: 7, prize: true, locked: null, mine: null, guessed: [], guesses: null, behind: null, answered: false, answer: null });
  });
  it("has to have a few different answers, and lock before something they haven't started", async () => {
    const a = await asked({ prize: false });
    const no = (b: Record<string, unknown>) => a.Ben.no(`/api/titles/${a.title}/ask`, a.ask({ prize: false, ...b }));
    expect(await no({ words: " " })).toBe("Type a question.");
    expect(await no({ choices: ["One"] })).toBe("Type from 2 to 20 answers to pick from.");
    expect(await no({ choices: "One\nTwo" })).toContain("Type from 2");
    expect(await no({ choices: ["The dog", "the dog"] })).toBe('"the dog" is there twice. Take one out.');
    expect(await no({ locks: 4 })).toBe("Pick another time for guesses to lock. Episode 4 has started.");
    for (const locks of [9, 0, null, "7", 7.5]) expect(await no({ locks })).toContain("Pick another time");
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false, locks: 8 }));
    expect(await a.Ben.no("/api/titles/nope/ask", a.ask())).toBe("You can only ask about something while it's on.");
  });
  it("stops when there's nothing left of it, or enough are waiting", async () => {
    const a = await asked({ prize: false, locks: 8 });
    for (let i = 1; i < MOST_OPEN; i++) await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false }));
    expect(await a.Ben.no(`/api/titles/${a.title}/ask`, a.ask({ prize: false }))).toContain("Say what happened in one of them first.");
    a.db.exec("UPDATE titles SET episodes = 12"); // so the last of what was announced isn't the end
    await a.log(8);
    await a.say(a.Ana, []);
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false, locks: 12 }));
    await a.Ana.post("/api/finish");
    expect(await a.Ben.no(`/api/titles/${a.title}/ask`, a.ask())).toBe("You can only ask about something while it's on.");
  });
  it("can be for the prize once", async () => {
    const a = await asked();
    expect(await a.Ben.no(`/api/titles/${a.title}/ask`, a.ask())).toBe("There's already a question for this one's prize. Ask yours without it.");
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false }));
  });
  it("tells everyone else only when there's a prize, and never what it asks", async () => {
    const a = await asked();
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false }));
    expect([a.told("Ana"), a.told("Ben"), a.told("Dee")]).toEqual([[], ["Guess right about Outlast and win its prize"], ["Guess right about Outlast and win its prize"]]);
    expect(JSON.stringify(a.db.prepare("SELECT * FROM notices").all())).not.toContain("married");
  });
  it("can be taken back by whoever asked, until somebody says what happened", async () => {
    const a = await asked();
    expect(await a.Ben.no(`/api/questions/${a.id}/remove`)).toBe("Only whoever asked can remove a question.");
    await a.log(7);
    await a.say(a.Ben, RIGHT);
    expect(await a.Ana.no(`/api/questions/${a.id}/remove`)).toBe("This one has its answer, so it stays.");
    const b = await asked();
    expect((await b.Ana.post(`/api/questions/${b.id}/remove`)).questions).toEqual([]);
    // Anyone can once whoever asked has left.
    const c = await asked();
    await c.Ben.post(`/api/people/${c.ids.Ana}/remove`);
    expect((await c.see(c.Cam)).by).toBeNull();
    expect((await c.Dee.post(`/api/questions/${c.id}/remove`)).questions).toEqual([]);
  });
  it("works for a game, by the night, and for a movie on a night of its own", async () => {
    const g = await asked({ locks: 2 }, { kind: "game", name: "Tiny Lighthouse", watched: 0 });
    await g.guess(g.Ben, [1]);
    await g.log(2);
    expect(await g.Ben.no(`/api/questions/${g.id}/guess`, { picks: [0] })).toBe("Night 2 has started, so guesses are locked.");
    const a = await asked();
    await a.agree();
    const movie = (await a.Ana.post("/api/titles", { kind: "movie", name: "Goose Chase" })).shelf[0].id;
    expect(await a.Ana.no(`/api/titles/${movie}/ask`, a.ask({ locks: 1 }))).toContain("while it's on");
    const { night } = await a.Ana.state();
    await a.Ana.post(`/api/nights/${night!.id}/instead`, { title: movie });
    const mine = (await a.Ana.post(`/api/titles/${movie}/ask`, a.ask({ locks: 1 }))).questions.find((x) => x.title === movie)!;
    await a.Ben.post(`/api/questions/${mine.id}/guess`, { picks: [] });
    // Thursday at 8:30 in New York, and an hour after it.
    a.go("2026-12-04T02:29:00Z");
    expect((await a.Ben.state()).questions.find((x) => x.id === mine.id)!.locked).toBeNull();
    a.go("2026-12-04T02:30:00Z");
    expect((await a.Ben.state()).questions.find((x) => x.id === mine.id)!.locked).toBe("all");
    expect(await a.Ben.no(`/api/questions/${mine.id}/guess`, { picks: [1] })).toBe("It has started, so guesses are locked.");
  });
});

describe("guesses", () => {
  it("can be changed, and nobody else learns more than that there is one until they lock", async () => {
    const a = await asked();
    expect((await a.guess(a.Ben, [1])).mine).toEqual([1]);
    expect(await a.guess(a.Ben, [])).toMatchObject({ mine: [], guessed: [a.ids.Ben], guesses: null });
    expect(await a.see(a.Cam)).toMatchObject({ mine: null, guessed: [a.ids.Ben], guesses: null, locked: null });
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: [3] })).toBe("Pick from the answers.");
    await a.log(6);
    await a.guess(a.Cam, RIGHT);
    expect((await a.see(a.Ana)).guesses).toBeNull();
    await a.log(7);
    expect(await a.see(a.Dee)).toMatchObject({ locked: "all", mine: null, guesses: { [a.ids.Ben]: [], [a.ids.Cam]: RIGHT } });
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: RIGHT })).toBe("Episode 7 has started, so guesses are locked.");
    await a.Ana.post("/api/finish");
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: RIGHT })).toBe("It's over, so guesses are locked.");
  });
  it("are only one answer, or none, when that's how it was asked", async () => {
    const a = await asked({ one: true });
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: RIGHT })).toBe("Pick one answer.");
    expect((await a.guess(a.Ben, [2])).mine).toEqual([2]);
    expect((await a.guess(a.Ben, [])).mine).toEqual([]);
  });
  it("lock as that episode starts with Start together, however long everyone takes to get ready", async () => {
    const a = await asked({ locks: 5 });
    await a.agree();
    a.go("2026-12-04T01:20:00Z");
    const ready = (d: typeof a.Ana) => d.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    await ready(a.Ana);
    // Two hours late, and still not on.
    a.go("2026-12-04T03:40:00Z");
    expect((await a.guess(a.Ben, [0])).locked).toBeNull();
    await ready(a.Cam);
    expect((await a.see(a.Ben)).locked).toBeNull();
    a.go("2026-12-04T03:41:00Z");
    expect(await a.see(a.Ben)).toMatchObject({ locked: "all", guesses: { [a.ids.Ben]: [0] } });
    expect(await a.Ana.no(`/api/questions/${a.id}/guess`, { picks: [0] })).toContain("Episode 5 has started");
  });
  it("lock an hour into the night when nobody says that it has started", async () => {
    const a = await asked({ locks: 6 });
    await a.agree();
    // The night is for episodes 5 and 6.
    expect((await a.Ana.state()).night!.perNight).toBeGreaterThan(1);
    a.go("2026-12-04T02:29:00Z");
    expect((await a.see(a.Ben)).locked).toBeNull();
    a.go("2026-12-04T02:31:00Z");
    expect((await a.see(a.Ben)).locked).toBe("all");
  });
  it("lock for someone who has watched ahead, without showing them the others'", async () => {
    const a = await asked();
    await a.guess(a.Cam, [1]);
    await a.Ben.post("/api/talk/alone", { title: a.title, episode: 7 });
    a.go("2026-12-01T18:00:00Z");
    expect(await a.see(a.Ben)).toMatchObject({ locked: "me", guesses: null });
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: [0] })).toBe("You've started that one already, so your guess is locked.");
    expect((await a.guess(a.Dee, [0])).locked).toBeNull();
  });
});

describe("what happened", () => {
  it("can be said by anyone once they're locked, and goes to nobody who hasn't asked to be told", async () => {
    const a = await asked();
    await a.guess(a.Ben, RIGHT);
    await a.guess(a.Cam, [0, 1]);
    expect(await a.Dee.no(`/api/questions/${a.id}/answer`, { picks: RIGHT })).toBe("Guesses are still open. They lock before episode 7.");
    expect(await a.Dee.no(`/api/questions/${a.id}/look`)).toBe("Nobody has said what happened yet.");
    await a.log(7);
    expect(await a.Dee.no(`/api/questions/${a.id}/answer`, { picks: "x" })).toBe("Pick what happened.");
    // Whoever says it has seen it.
    expect(await a.say(a.Dee, RIGHT)).toMatchObject({ answered: true, answer: RIGHT, mine: null, guessed: [a.ids.Ben, a.ids.Cam] });
    expect(await a.see(a.Ben)).toMatchObject({ answered: true, answer: null });
    expect((await a.Ben.state()).prizes).toEqual([]);
    expect(await a.look(a.Ben)).toMatchObject({ answer: RIGHT, mine: RIGHT });
    expect(await a.see(a.Cam)).toMatchObject({ answer: null });
  });
  it("sends a message that doesn't say it, and only when there's a prize", async () => {
    const a = await asked();
    a.db.exec("DELETE FROM notices");
    await a.log(7);
    await a.say(a.Dee, RIGHT);
    await a.say(a.Ana, [1]);
    expect(a.told("Ben").filter((x) => x.includes("prize"))).toEqual(["See if you won the prize for Outlast"]);
    expect(JSON.stringify(a.db.prepare("SELECT * FROM notices").all())).not.toMatch(/Ari|married|Eli/);
    const b = await asked({ prize: false });
    await b.log(7);
    await b.say(b.Dee, RIGHT);
    expect(b.told("Ben").filter((x) => x.includes("prize"))).toEqual([]);
  });
});

describe("the prize", () => {
  /** Episode 7 is over, Ben got it right and Cam didn't. */
  const over = async (t: Record<string, unknown> = {}) => {
    const a = await asked({}, t);
    await a.guess(a.Ben, RIGHT);
    await a.guess(a.Cam, [0]);
    await a.log(7);
    return a;
  };
  it("goes to whoever got all of it right, and can be worn once they've seen that they did", async () => {
    const a = await over();
    const refused = "Part of that has to be won, and you haven't won it. Pick something else, then try again.";
    const gold = { outfit: { ...plainOutfit(1), hand: "gold-flare-gun" } };
    expect(await a.Ben.no("/api/me", gold)).toBe(refused);
    await a.say(a.Dee, RIGHT);
    // It would say that they were right.
    expect(await a.Ben.no("/api/me", gold)).toBe(refused);
    await a.look(a.Ben);
    expect((await a.Ben.state()).prizes).toEqual([{ id: expect.any(String), person: a.ids.Ben, kind: "show", name: "Outlast", words: "Who gets married?", picked: ["Ari and Bo", "Eli and Fay"], on: "2026-12-01" }]);
    await a.wear(a.Ben, "gold-flare-gun");
    await a.Ben.post("/api/me/outfits", gold);
    expect(await a.hand(a.Ben, "Ben")).toBe("gold-flare-gun");
    await a.look(a.Cam);
    for (const [path, b] of [["/api/me", gold], ["/api/me/outfits", gold]] as const) expect(await a.Cam.no(path, b)).toBe(refused);
    // Another show's prize is another thing to win.
    expect(await a.Ben.no("/api/me", { outfit: { ...plainOutfit(1), hand: "just-married" } })).toBe(refused);
  });
  it("can go to nobody", async () => {
    const a = await over();
    await a.say(a.Dee, []);
    await a.look(a.Ben);
    expect((await a.Dee.state()).prizes).toEqual([]);
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM prizes").get()).toEqual({ n: 0 });
  });
  it("goes to someone who said none of it would happen, when none of it does", async () => {
    const a = await asked();
    await a.guess(a.Ben, []);
    await a.log(7);
    await a.say(a.Dee, []);
    await a.look(a.Ben);
    expect((await a.Ben.state()).prizes).toMatchObject([{ person: a.ids.Ben, picked: ["None of these"] }]);
    // Dee is right about it too, but never guessed.
    expect((await a.Dee.state()).prizes).toHaveLength(1);
  });
  it("isn't part of a small question", async () => {
    const a = await asked({ prize: false });
    await a.guess(a.Ben, RIGHT);
    await a.log(7);
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    expect((await a.Ben.state()).prizes).toEqual([]);
  });
  it("moves when what happened is corrected, and comes off whoever had it on", async () => {
    const a = await over();
    await a.wear(a.Ben, "soda");
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "gold-flare-gun");
    await a.Ben.post("/api/me/outfits", { outfit: { ...plainOutfit(1), hand: "gold-flare-gun" } });
    await a.say(a.Ana, [0]);
    const s = await a.Ben.state();
    expect([await a.hand(a.Ben, "Ben"), s.me.outfits.map((o) => o.outfit.hand)]).toEqual(["soda", ["none"]]);
    expect(s.prizes).toMatchObject([{ person: a.ids.Cam }]);
    await a.look(a.Cam);
    await a.wear(a.Cam, "gold-flare-gun");
    await a.say(a.Dee, [0]);
    expect((await a.Cam.state()).prizes).toHaveLength(1);
    expect(await a.hand(a.Ana, "Cam")).toBe("gold-flare-gun");
  });
  it("shows on them only to someone who knows what happened", async () => {
    const a = await over();
    await a.wear(a.Ben, "soda");
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "gold-flare-gun");
    expect([await a.hand(a.Ben, "Ben"), await a.hand(a.Dee, "Ben"), await a.hand(a.Cam, "Ben")]).toEqual(["gold-flare-gun", "gold-flare-gun", "soda"]);
    // Whatever else they change, it's still what they had before.
    await a.Ben.post("/api/me", { outfit: { ...plainOutfit(1), hat: "cap", hand: "gold-flare-gun" } });
    const cam = await a.Cam.state();
    expect(cam.people.find((p) => p.name === "Ben")!.outfit).toMatchObject({ hat: "cap", hand: "soda" });
    expect(JSON.stringify(cam)).not.toMatch(/gold|"answer":\[/);
    await a.look(a.Cam);
    expect(await a.hand(a.Cam, "Ben")).toBe("gold-flare-gun");
  });
  it("is something else on the phone of someone who doesn't, when it's tapped", async () => {
    const a = await over();
    const open = async (d: typeof a.Ana) => {
      const reader = (await d.raw("GET", "/api/popcorn/live")).body!.getReader();
      let text = "";
      void (async () => { for (let r = await reader.read(); !r.done; r = await reader.read()) text += new TextDecoder().decode(r.value); })();
      const hands = async () => { await new Promise((done) => setTimeout(done, 5)); return text.split("\n\n").filter((x) => x.startsWith("data: {")).map((x) => (JSON.parse(x.slice(6)) as Volley).used!.hand); };
      return { hands, close: () => reader.cancel() };
    };
    await a.wear(a.Ben, "soda");
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "gold-flare-gun");
    const [cam, dee] = [await open(a.Cam), await open(a.Dee)];
    await a.Ben.post("/api/popcorn/use", { of: a.ids.Ben, row: "front", on: true });
    expect([await cam.hands(), await dee.hands()]).toEqual([["soda"], ["gold-flare-gun"]]);
    await Promise.all([cam.close(), dee.close()]);
    // Someone who had nothing isn't seen using it at all.
    const b = await over();
    await b.wear(b.Ben, "none");
    await b.say(b.Dee, RIGHT);
    await b.look(b.Ben);
    await b.wear(b.Ben, "gold-flare-gun");
    expect(await b.Cam.no("/api/popcorn/use", { of: b.ids.Ben, row: "front", on: true })).toBe("Ben isn't holding anything.");
  });
  it("stays theirs when it's taken out of History", async () => {
    const a = await over();
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "gold-flare-gun");
    await a.Ana.post("/api/finish");
    const s = await a.Ana.post(`/api/past/${a.title}/remove`);
    expect(s.questions).toEqual([]);
    // There's nothing left for it to give away.
    expect(s.prizes).toMatchObject([{ person: a.ids.Ben, name: "Outlast" }]);
    expect(await a.hand(a.Cam, "Ben")).toBe("gold-flare-gun");
    await a.wear(a.Ben, "gold-flare-gun");
  });
  it("is won for a show that has nothing drawn, and is there when it does", async () => {
    const a = await over({ name: "Love Is Blind: Somewhere Else" });
    a.go("2026-12-28T17:00:00Z");
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "just-married");
    expect((await a.Ben.state()).sets).toEqual(["love-is-blind", "outlast"]);
    const b = await over({ name: "Harbor Lights" });
    await b.say(b.Dee, RIGHT);
    const s = (await b.look(b.Ben), await b.Ben.state());
    expect([s.prizes.map((p) => p.name), s.sets]).toEqual([["Harbor Lights"], ["outlast"]]);
    // Once it's drawn, its name is all there is to go by.
    b.db.exec("UPDATE prizes SET name = 'Outlast'");
    await b.wear(b.Ben, "gold-flare-gun");
  });
});

describe("a show that waits", () => {
  it("has nothing to wear until it's on, and keeps it afterwards", async () => {
    const a = await setup("2026-12-28T17:00:00Z");
    expect((await a.Ana.state()).sets).toEqual(["outlast"]);
    await a.Ana.post("/api/titles", { kind: "show", name: "Love Is Blind", season: 3, episodes: 10 });
    await a.Ana.post("/api/titles", { kind: "show", name: "Love Is Blind", season: 2, episodes: 10, to: "past" });
    const { shelf, sets } = await a.Ana.state();
    expect(sets).toEqual(["outlast"]);
    expect((await a.Ana.post(`/api/titles/${shelf[0].id}/start`)).sets).toEqual(["love-is-blind", "outlast"]);
    a.go("2027-02-01T17:00:00Z");
    await a.Ana.post("/api/finish", { quit: true });
    expect((await a.Ben.state()).sets).toEqual(["love-is-blind", "outlast"]);
  });
});

describe("someone who missed an episode", () => {
  /** Thursday's episodes 5 and 6, which Dee isn't there for. */
  const missed = async () => {
    const a = await asked({ prize: false });
    await a.agree();
    await a.Dee.post(`/api/nights/${(await a.Ana.state()).night!.id}/rsvp`, { can: false });
    a.go("2026-12-04T01:20:00Z");
    for (const [episode, at] of [[5, "2026-12-04T01:40:00Z"], [6, "2026-12-04T02:30:00Z"]] as const) {
      a.go(at);
      if (episode > 5) await a.Ana.post("/api/together/episode", { episode });
      for (const d of [a.Ana, a.Ben, a.Cam]) await d.post("/api/together/ready", { ready: true, episode, position: 0 });
      if ((await a.Ana.state()).together!.startsAt === null) await a.Ana.post("/api/together/start");
    }
    a.go("2026-12-04T03:20:00Z");
    return a;
  };
  it("isn't shown a question from past where they are until they say they've caught up", async () => {
    const a = await missed();
    // Ana asks about episode 7 while the group hasn't said how far they got.
    const s = await a.Ana.post(`/api/titles/${a.title}/ask`, a.ask({ words: "Who took the boat?", prize: true, locks: 7 }));
    const late = s.questions.at(-1)!;
    expect(late.words).toBe("Who took the boat?");
    // Cam hasn't finished it either, as far as anyone has said.
    expect((await a.Cam.state()).later).toEqual([{ title: a.title, episode: 6 }]);
    await a.log(6);
    expect((await a.Cam.state()).questions.map((x) => x.words)).toEqual(["Who gets married?", "Who took the boat?"]);
    let dee = await a.Dee.state();
    expect([dee.questions.map((x) => x.words), dee.later]).toEqual([["Who gets married?"], [{ title: a.title, episode: 6 }]]);
    expect(JSON.stringify(dee)).not.toContain("boat");
    for (const [what, b] of [["guess", { picks: [0] }], ["look", {}], ["remove", {}], ["answer", { picks: [] }]] as const) expect(await a.Dee.no(`/api/questions/${late.id}/${what}`, b)).toBe("That question isn't here anymore.");
    dee = await a.Dee.post(`/api/titles/${a.title}/caught-up`, { episode: 6 });
    expect([dee.questions.length, dee.later]).toEqual([2, []]);
    expect((await a.Cam.state()).later).toEqual([]);
    expect(await a.Dee.no(`/api/titles/${a.title}/caught-up`, { episode: 9 })).toBe("That episode isn't in this season.");
  });
  it("is told how far what happened goes, and doesn't get the guesses without it", async () => {
    const a = await missed();
    await a.guess(a.Ben, RIGHT);
    await a.log(7);
    expect(await a.see(a.Dee)).toMatchObject({ locked: "all", guesses: null, behind: 5 });
    expect((await a.see(a.Cam)).guesses).toEqual({ [a.ids.Ben]: RIGHT });
    await a.say(a.Ana, RIGHT);
    expect(await a.see(a.Dee)).toMatchObject({ answered: true, answer: null, guesses: null, behind: 5 });
    // It's up to them.
    expect(await a.look(a.Dee)).toMatchObject({ answer: RIGHT, guesses: { [a.ids.Ben]: RIGHT }, behind: null });
  });
});

it("is kept to the group it's in", async () => {
  const a = await asked();
  const x = a.device();
  await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
  const s = await x.state();
  expect([s.questions, s.later, s.prizes]).toEqual([[], [], []]);
  for (const path of [`/api/questions/${a.id}/guess`, `/api/questions/${a.id}/answer`, `/api/questions/${a.id}/look`, `/api/questions/${a.id}/remove`, `/api/titles/${a.title}/caught-up`]) expect((await x.call("POST", path, { picks: [0], episode: 1 })).status, path).toBe(404);
  expect((await x.call("POST", `/api/titles/${a.title}/ask`, a.ask())).status).toBe(409);
});
