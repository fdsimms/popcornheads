import { describe, expect, it } from "vitest";
import { type Outfit, plainOutfit } from "../../shared/outfit.ts";
import { type Guessed, MOST_OPEN, allRight, closest, dueOn, isRight, lastLock, linesOf, locksText, picksFrom, rightOf, startsText, twice, votedFor, votersOn } from "../../shared/questions.ts";
import type { Volley } from "../../shared/thrown.ts";
import { COUNTDOWN } from "../../shared/together.ts";
import type { Heard, Question, State } from "../../shared/types.ts";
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
    expect([locksText("show", 10), locksText("game", 3), locksText("movie", 1), locksText("other", 1)]).toEqual(["before episode 10", "before session 3", "before it starts", "before it starts"]);
    expect([startsText("show", 10), startsText("game", 3), startsText("movie", 1), startsText("other", 1)]).toEqual(["episode 10 starts", "session 3 starts", "the movie starts", "it starts"]);
    expect([lastLock({ kind: "show", episodes: 12, nights: null }), lastLock({ kind: "show", episodes: null, nights: null }), lastLock({ kind: "game", episodes: null, nights: 4 }), lastLock({ kind: "movie", episodes: null, nights: 1 })]).toEqual([12, null, null, 1]);
  });
});

describe("who's closest", () => {
  const of = (one: boolean, happened: number[], ...guesses: number[][]): Guessed => ({ kind: null, choices: 5, one, happened, guesses: guesses.map((g, i) => [`p${i}`, g]) });
  it("is everyone who got all of it right, or else whoever got the most right", () => {
    expect(closest(of(false, [0, 2], [0, 2], [0], [2, 0]))).toEqual(["p0", "p2"]);
    expect(closest(of(false, [0, 2], [0], [1, 3], []))).toEqual(["p0"]);
    // Leaving out what didn't happen counts too, so these two are as close as each other.
    expect(closest(of(false, [0, 2], [0, 1], [], [1, 3]))).toEqual(["p0", "p1"]);
    expect([closest(of(false, [0])), closest(of(true, [0]))]).toEqual([[], []]);
  });
  it("is everyone who guessed when there was one to pick and nobody did, none of them included", () => {
    expect(closest(of(true, [2], [2], [1], []))).toEqual(["p0"]);
    expect(closest(of(true, [2], [0], [1], []))).toEqual(["p0", "p1", "p2"]);
    expect(closest(of(true, [], [0], []))).toEqual(["p1"]);
    expect(allRight(of(true, [2], [0], [1]))).toEqual([]);
  });
  it("is voted on by everyone with somebody else to choose between", () => {
    expect(votersOn(["a", "b", "c", "d"], ["a", "b"])).toEqual(["c", "d"]);
    expect(votersOn(["a", "b", "c", "d"], ["a", "b", "c"])).toEqual(["a", "b", "c", "d"]);
    expect([votersOn(["a", "b"], ["a", "b"]), votersOn(["a", "b", "c"], ["a"])]).toEqual([[], []]);
  });
  it("goes to whoever has the most votes, and to all of them when that's a tie too", () => {
    expect([votedFor(["a", "b", "c"], ["b", "b", "a"]), votedFor(["a", "b", "c"], ["b", "a"]), votedFor(["a", "b"], []), votedFor([], [])]).toEqual([["b"], ["a", "b"], ["a", "b"], []]);
  });
});

describe("what's left to do about one", () => {
  const q: Question = { id: "q", title: "t", by: null, words: "Who wins?", choices: ["A", "B"], one: true, locks: 7, prize: true, season: true, locked: null, mine: null, guessed: ["x"], guesses: null, behind: null, answered: false, answer: null, tied: null, vote: null, won: null };
  const due = (more: Partial<Question>, watched = 7, over: number | null = null) => dueOn({ ...q, ...more }, "me", watched, over);
  it("is to guess while it's open", () => {
    expect([due({}, 3), due({ mine: [] }, 3), due({ locked: "me" }, 3)]).toEqual(["guess", null, null]);
  });
  it("is to say what happened once that's known: how it turns out at the end, and anything smaller right after", () => {
    const locked = { locked: "all" } as const;
    expect([due(locked), due(locked, 8, 0), due({ ...locked, prize: false, season: false }), due({ ...locked, prize: false, season: false }, 6)]).toEqual([null, "answer", "answer", null]);
    // Never someone who's behind, or when nobody guessed.
    expect([due({ ...locked, behind: 6 }, 8, 0), due({ ...locked, guessed: [] }, 8, 0), due(locked, 8, 15)]).toEqual([null, null, null]);
  });
  it("is to look at what happened, for a small one only when they guessed, and not for long", () => {
    const done = { locked: "all", answered: true } as const, small = { ...done, prize: false, season: false };
    expect([due(done, 8, 90), due({ ...done, answer: [1], won: ["x"] }), due(small), due({ ...small, mine: [0] }), due({ ...small, mine: [0] }, 8, 15)]).toEqual(["look", null, null, "look", null]);
  });
  it("is to vote on who gets the prize, unless they have or it's between them and one other, and then to see who did", () => {
    const tie = { locked: "all", answered: true, answer: [1], tied: ["x", "y"] } as const;
    const vote = (voters: string[], mine: string | null) => ({ ...tie, tied: ["x", "y"], answer: [1], vote: { voters, voted: [], mine, by: "2026-12-04" } });
    expect([due(vote(["me", "z"], null), 8, 0), due(vote(["me", "z"], "x"), 8, 0), due(vote(["z"], null), 8, 0)]).toEqual(["vote", null, null]);
    expect([due({ ...tie, tied: ["x", "y"], answer: [1] }, 8, 90), due({ ...tie, tied: ["x", "y"], answer: [1], won: ["x"] }, 8, 0)]).toEqual(["won", null]);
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
    expect(await a.see(a.Dee)).toEqual({ id: a.id, title: a.title, by: a.ids.Ana, words: "Who gets married?", choices: COUPLES, one: false, locks: 7, prize: true, season: true, locked: null, mine: null, guessed: [], guesses: null, behind: null, answered: false, answer: null, tied: null, vote: null, won: null });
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
  it("about the whole season asks nobody what happened until it's over", async () => {
    const a = await asked({ prize: false, season: true });
    const q = await a.see(a.Ana);
    expect(q.season).toBe(true);
    await a.guess(a.Ben, [0]);
    await a.log(7);
    const locked = await a.see(a.Ana);
    expect([dueOn(locked, a.ids.Ana, 7, null), dueOn(locked, a.ids.Ana, 8, 0)]).toEqual([null, "answer"]);
  });
  it("can be for the prize once", async () => {
    const a = await asked();
    expect(await a.Ben.no(`/api/titles/${a.title}/ask`, a.ask())).toBe("Someone already asked the prize question. Ask yours with no prize.");
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false }));
  });
  it("tells everyone else only when there's a prize, and never what it asks", async () => {
    const a = await asked();
    await a.Ben.post(`/api/titles/${a.title}/ask`, a.ask({ prize: false }));
    expect([a.told("Ana"), a.told("Ben"), a.told("Dee")]).toEqual([[], ["The closest guess about Outlast wins a prize"], ["The closest guess about Outlast wins a prize"]]);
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
    expect(await g.Ben.no(`/api/questions/${g.id}/guess`, { picks: [0] })).toBe("Session 2 has started, so guesses are locked.");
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
    expect(await a.Ben.no(`/api/questions/${a.id}/guess`, { picks: [3] })).toBe("Pick everything you think will happen.");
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
    expect(await a.Dee.no(`/api/questions/${a.id}/answer`, { picks: RIGHT })).toBe("Guesses are still open. They close when episode 7 starts.");
    expect(await a.Dee.no(`/api/questions/${a.id}/look`)).toBe("Nobody has said what happened yet.");
    await a.log(7);
    expect(await a.Dee.no(`/api/questions/${a.id}/answer`, { picks: "x" })).toBe("Pick everything that happened.");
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
    // Whole words, because the ids in there are random letters, and "Ari" turns up in one now and then.
    expect(JSON.stringify(a.db.prepare("SELECT * FROM notices").all())).not.toMatch(/\b(Ari|married|Eli)\b/);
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
  it("goes to whoever was closest when nobody got all of it right", async () => {
    const a = await over();
    // Nobody gets married. Ben said that two would, and Cam only one.
    expect(await a.say(a.Dee, [])).toMatchObject({ tied: null, vote: null, won: [a.ids.Cam] });
    expect((await a.look(a.Ben)).won).toEqual([a.ids.Cam]);
    expect((await a.look(a.Cam)).won).toEqual([a.ids.Cam]);
    await a.wear(a.Cam, "gold-flare-gun");
  });
  it("goes to nobody only when nobody guessed", async () => {
    const a = await asked();
    await a.log(7);
    expect(await a.say(a.Dee, RIGHT)).toMatchObject({ vote: null, won: [] });
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM prizes").get()).toEqual({ n: 0 });
  });
  it("goes to everyone who got all of it right, with no vote", async () => {
    const a = await over();
    a.db.prepare("UPDATE guesses SET picks = ?").run(JSON.stringify(RIGHT));
    expect(await a.say(a.Dee, RIGHT)).toMatchObject({ tied: null, vote: null, won: [a.ids.Ben, a.ids.Cam] });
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
  it("is something else that they used during a show, to anyone who doesn't", async () => {
    const a = await over();
    await a.wear(a.Ben, "soda");
    await a.say(a.Dee, RIGHT);
    await a.look(a.Ben);
    await a.wear(a.Ben, "gold-flare-gun");
    await a.agree();
    const now = Date.parse("2026-12-04T01:30:00Z"), on = { title: a.title, episode: 8 };
    a.go(new Date(now).toISOString());
    for (const d of [a.Ana, a.Cam]) await d.post("/api/together/ready", { ready: true, episode: 8, position: 0 });
    a.go(new Date(now + COUNTDOWN + 60_000).toISOString());
    await a.Ben.post("/api/talk/use", on);
    const used = async (d: typeof a.Ana) => {
      const reader = (await d.raw("GET", `/api/talk/live?title=${a.title}&episode=8`)).body!.getReader();
      const text = new TextDecoder().decode((await reader.read()).value);
      await reader.cancel();
      return (JSON.parse(text.split("\n\n")[0].replace("data: ", "")) as Heard).lines.map((l) => l.used);
    };
    expect([await used(a.Ben), await used(a.Dee), await used(a.Cam)]).toEqual([["gold-flare-gun"], ["gold-flare-gun"], ["soda"]]);
    await a.look(a.Cam);
    expect(await used(a.Cam)).toEqual(["gold-flare-gun"]);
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
    expect(await b.Cam.no("/api/popcorn/use", { of: b.ids.Ben, row: "front", on: true })).toBe("You can only use what you're holding.");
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

describe("the vote on who gets the prize", () => {
  /** Only one could be right and nobody was, so everyone who guessed is tied: Ana, Ben and Cam, unless told otherwise. Dee says what happened. */
  const tied = async (who: ("Ana" | "Ben" | "Cam" | "Dee")[] = ["Ana", "Ben", "Cam"]) => {
    const a = await asked({ one: true });
    for (const [i, n] of who.entries()) await a.guess(a[n], [i % 2]);
    await a.log(7);
    a.db.exec("DELETE FROM notices");
    const q = await a.say(a.Dee, [2]);
    const vote = async (d: typeof a.Ana, name: string) => a.q(await d.post(`/api/questions/${a.id}/vote`, { person: a.ids[name] }));
    const refused = (d: typeof a.Ana, person: unknown) => d.no(`/api/questions/${a.id}/vote`, { person });
    const count = () => (a.db.prepare("SELECT person_id FROM prizes").all() as { person_id: string }[]).map((z) => z.person_id).sort();
    return { ...a, q, vote, refused, count, tie: who.map((n) => a.ids[n]) };
  };
  it("is for everyone, once they've asked what happened, and never for yourself", async () => {
    const a = await tied();
    expect(a.q).toMatchObject({ tied: a.tie, vote: { voters: [a.ids.Ana, a.ids.Ben, a.ids.Cam, a.ids.Dee], voted: [], mine: null, by: "2026-12-04" }, won: null });
    // It would say that nobody was right.
    expect(await a.see(a.Ben)).toMatchObject({ answered: true, answer: null, tied: null, vote: null, won: null });
    expect(await a.refused(a.Ben, a.ids.Ana)).toBe("Find out what happened first, then vote.");
    await a.look(a.Ben);
    expect(await a.refused(a.Ben, a.ids.Ben)).toBe("You can't vote for yourself. Pick someone else.");
    for (const bad of [a.ids.Dee, "x", null]) expect(await a.refused(a.Ben, bad)).toBe("Pick one of the people who tied.");
    expect((await a.vote(a.Ben, "Cam")).vote).toMatchObject({ voted: [a.ids.Ben], mine: a.ids.Cam });
    expect(a.count()).toEqual([]);
  });
  it("tells nobody how anyone else voted, before or after", async () => {
    const a = await tied();
    for (const d of [a.Ana, a.Ben, a.Cam]) await a.look(d);
    await a.vote(a.Ben, "Cam");
    expect((await a.see(a.Dee)).vote).toEqual({ voters: [a.ids.Ana, a.ids.Ben, a.ids.Cam, a.ids.Dee], voted: [a.ids.Ben], mine: null, by: "2026-12-04" });
    await a.vote(a.Dee, "Cam");
    await a.vote(a.Ana, "Ben");
    await a.vote(a.Cam, "Ana");
    expect(Object.keys(await a.see(a.Cam)).sort()).toEqual(Object.keys(a.q).sort());
    expect(await a.see(a.Cam)).toMatchObject({ vote: null, won: [a.ids.Cam] });
  });
  it("is over once everyone has voted, and then each of them finds out when they ask to", async () => {
    const a = await tied();
    await a.wear(a.Ana, "soda");
    for (const d of [a.Ana, a.Ben, a.Cam]) await a.look(d);
    // A vote can be changed until then.
    for (const [d, name] of [[a.Ana, "Ben"], [a.Ben, "Ana"], [a.Cam, "Ana"], [a.Ana, "Cam"]] as const) await a.vote(d, name);
    expect(await a.vote(a.Dee, "Ana")).toMatchObject({ vote: null, tied: a.tie, won: [a.ids.Ana] });
    expect(a.count()).toEqual([a.ids.Ana]);
    expect(await a.see(a.Ana)).toMatchObject({ answer: [2], vote: null, won: null });
    expect((await a.Ana.state()).prizes).toEqual([]);
    expect(await a.look(a.Ana)).toMatchObject({ won: [a.ids.Ana] });
    await a.wear(a.Ana, "gold-flare-gun");
    expect([await a.hand(a.Ben, "Ana"), await a.hand(a.Dee, "Ana")]).toEqual(["soda", "gold-flare-gun"]);
    expect(await a.refused(a.Ben, a.ids.Cam)).toBe("The voting is over.");
    expect(["Ana", "Ben", "Cam", "Dee"].map((n) => a.told(n).filter((x) => x.startsWith("See who")))).toEqual([["See who won the prize for Outlast"], ["See who won the prize for Outlast"], ["See who won the prize for Outlast"], []]);
  });
  it("is up to the others when it's between two", async () => {
    const a = await tied(["Ana", "Ben"]);
    expect(a.q.vote!.voters).toEqual([a.ids.Cam, a.ids.Dee]);
    await a.look(a.Ana);
    expect(await a.refused(a.Ana, a.ids.Ben)).toBe("You're in the tie, so the others decide.");
    await a.vote(a.Dee, "Ana");
    await a.look(a.Cam);
    // Which is a tie too, so they both get it.
    expect((await a.vote(a.Cam, "Ben")).won).toEqual([a.ids.Ana, a.ids.Ben]);
  });
  it("doesn't wait for someone who never looks, and says nothing about it to them", async () => {
    const a = await tied();
    await a.look(a.Ana);
    await a.vote(a.Dee, "Ben");
    await a.vote(a.Ana, "Cam");
    await a.vote(a.Dee, "Cam");
    a.go("2026-12-05T04:00:00Z");
    a.sweep();
    expect(a.count()).toEqual([]);
    a.go("2026-12-05T06:00:00Z");
    a.sweep();
    expect(a.count()).toEqual([a.ids.Cam]);
    expect([a.told("Dee").includes("See who won the prize for Outlast"), a.told("Ben").includes("See who won the prize for Outlast")]).toEqual([true, false]);
    // They hear all of it at once when they do.
    expect(await a.look(a.Ben)).toMatchObject({ answer: [2], tied: a.tie, vote: null, won: [a.ids.Cam] });
  });
  it("goes to all of them when nobody votes", async () => {
    const a = await tied();
    a.go("2026-12-06T17:00:00Z");
    a.sweep();
    expect(a.count()).toEqual([...a.tie].sort());
  });
  it("starts over when what happened is corrected, and is off when somebody was right after all", async () => {
    const a = await tied();
    await a.wear(a.Ana, "soda");
    await a.vote(a.Dee, "Ben");
    // Saying the same again changes nothing.
    expect((await a.say(a.Ana, [2])).vote!.voted).toEqual([a.ids.Dee]);
    expect(await a.say(a.Ana, [])).toMatchObject({ tied: a.tie, vote: { voted: [], mine: null } });
    // Ana and Cam said the first.
    expect(await a.say(a.Ana, [0])).toMatchObject({ tied: null, vote: null, won: [a.ids.Ana, a.ids.Cam] });
    expect(await a.see(a.Dee)).toMatchObject({ answer: [0], vote: null, won: null });
    // And back again, with whoever had it on losing it.
    await a.wear(a.Ana, "gold-flare-gun");
    expect(await a.say(a.Ben, [2])).toMatchObject({ vote: { voted: [] }, won: null });
    expect([a.count(), await a.hand(a.Ana, "Ana"), (await a.see(a.Ana)).won]).toEqual([[], "soda", null]);
  });
  it("goes on without somebody who's removed", async () => {
    const a = await tied();
    for (const d of [a.Ana, a.Ben]) await a.look(d);
    await a.vote(a.Dee, "Cam");
    await a.vote(a.Ben, "Ana");
    // That leaves Ana and Ben, so it's only up to Dee, whose vote went with Cam.
    await a.Ana.post(`/api/people/${a.ids.Cam}/remove`);
    expect((await a.see(a.Dee)).vote).toEqual({ voters: [a.ids.Dee], voted: [], mine: null, by: "2026-12-04" });
    expect((await a.vote(a.Dee, "Ben")).won).toEqual([a.ids.Ben]);
  });
  it("is over when the only vote still to come was theirs", async () => {
    const a = await tied(["Ana", "Ben"]);
    await a.vote(a.Dee, "Ben");
    await a.Ana.post(`/api/people/${a.ids.Cam}/remove`);
    expect(a.count()).toEqual([a.ids.Ben]);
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
  for (const path of [`/api/questions/${a.id}/guess`, `/api/questions/${a.id}/answer`, `/api/questions/${a.id}/look`, `/api/questions/${a.id}/vote`, `/api/questions/${a.id}/remove`, `/api/titles/${a.title}/caught-up`]) expect((await x.call("POST", path, { picks: [0], episode: 1 })).status, path).toBe(404);
  expect((await x.call("POST", `/api/titles/${a.title}/ask`, a.ask())).status).toBe(409);
});
