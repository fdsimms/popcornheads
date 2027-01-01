import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_COOKIE, createApp } from "../src/app.ts";
import { createDemo, createDemos } from "../src/demo.ts";
import { memoryFiles } from "../src/files.ts";
import { getPeople } from "../src/rows.ts";
import { ASKED, BACK, CHATTER, GUESSED, MISSED, NAMES, NO_IDEA, REACTED, SAID, SINCE, TONIGHT, WONDERS } from "../src/script.ts";
import { uproars } from "../../shared/acting.ts";
import { KNOWS_KINDS } from "../../shared/kinds.ts";
import { AFTER, MOST_AFTER, MOST_GUESS, MOST_PIECES, MOST_WORDS, reactionsOn } from "../../shared/talk.ts";
import { COUNTDOWN, readTime } from "../../shared/together.ts";
import { type Volley, tapped } from "../../shared/thrown.ts";
import type { Heard, State, Live } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((close) => close()));

/** A demo for Ana, with the clock in hand and nobody doing anything until it moves. */
async function demo(start = "2026-12-01T17:00:00Z", own_countdown = 0) {
  const a = await setup(start);
  const d = createDemo({ sources: a.sources, webUrl: WEB, now: a.now }, getPeople(a.db, a.group)[0], { tz: "America/New_York", own_countdown });
  open.push(() => d.stop());
  const headers = { Cookie: `${DEMO_COOKIE}=${d.key}`, "Content-Type": "application/json", [KNOWS_KINDS]: "1" };
  const state = async () => (await (await d.app.request("/api/state", { headers })).json()) as State;
  const post = async (path: string, body: unknown = {}) => {
    const res = await d.app.request(`/api${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${path}: ${((await res.json()) as { error: string }).error}`);
  };
  /** Opens something that stays open, and answers with everything it has been sent. */
  const listen = async <T>(path: string) => {
    const reader = (await d.app.request(`/api${path}`, { headers })).body!.getReader();
    const got: T[] = [];
    void (async () => {
      for (let text = ""; ; ) {
        const { done, value } = await reader.read();
        if (done) return;
        const parts = (text + new TextDecoder().decode(value)).split("\n\n");
        text = parts.pop()!;
        for (const x of parts) if (x.startsWith("data: ")) got.push(JSON.parse(x.slice(6)) as T);
      }
    })();
    open.push(() => void reader.cancel());
    return got;
  };
  /** Lets this many seconds go by. */
  const wait = async (seconds: number) => {
    for (let i = 0; i < seconds * 2; i++) {
      a.go(new Date(a.now().getTime() + 500).toISOString());
      await d.tick();
      // What was sent is read a moment later.
      await new Promise((done) => setImmediate(done));
    }
  };
  const s = await state();
  const id = (name: string) => s.people.find((p) => p.name === name)!.id;
  const talk = (episode: number) => listen<Heard>(`/talk/live?title=${s.now!.id}&episode=${episode}&after=1`);
  const words = (got: Heard[]) => got.flatMap((h) => h.lines).map((l) => l.words || (l.used ? `used ${l.used}` : `${l.pieces} pieces`));
  /** Gets everyone ready and presses play. */
  const begin = async () => {
    await listen("/together/live");
    await wait(10);
    await post("/together/ready", { ready: true, episode: 7, position: 0 });
    await wait(COUNTDOWN / 1000);
  };
  return { ...a, d, state, post, listen, wait, id, talk, words, begin, title: s.now!.id };
}

/** Pieces of your own popcorn, thrown at someone. */
const at = (id: string, pieces = 1) => ({ thrown: Array.from({ length: pieces }, (_, i) => tapped({ id: "you", flavor: "butter" }, id, true, i)) });

describe("when your group counts down out loud", () => {
  it("has one of them say they pressed play, if you don't", async () => {
    const a = await demo(undefined, 1);
    const got = await a.listen<Live>("/together/live");
    await a.wait(10);
    await a.post("/together/ready", { ready: true, episode: 7, position: 0 });
    await a.wait(2);
    expect(got.at(-1)!.together).toMatchObject({ startsAt: null });
    await a.wait(13);
    expect(got.at(-1)!.together!.startsAt).not.toBeNull();
  });
});

describe("what's in it", () => {
  it("has something waiting on every screen", async () => {
    const s = await (await demo()).state();
    expect(s.people.map((p) => p.name)).toEqual(["Ana", "Olive", "Gus", "Pearl"]);
    expect(new Set(s.people.map((p) => p.box)).size).toBe(4);
    expect(s.now).toMatchObject({ name: "Magnolia Motel", watched: 6, episodes: 8 });
    // The curtain can be tried here, and nobody is told to have anything drawn.
    expect([s.unveil, s.drawings]).toEqual([{ covered: true, fresh: [] }, []]);
    expect(s.night).toMatchObject({ on: s.today, begun: false, what: "Episodes 7 and 8" });
    expect(s.together).toMatchObject({ episode: 7, position: 0 });
    expect(s.talked).toMatchObject([{ episode: 5, done: true }, { episode: 6, done: false }]);
    expect(s.toRate?.name).toBe("Lanternfish");
    expect(s.round).toMatchObject({ state: "voting", pickerId: s.me.id });
    expect(s.round!.voted).toHaveLength(3);
    expect(s.shelf).toHaveLength(4);
    expect(s.hits).toHaveLength(1);
    // What they have the game on is something they said they play on.
    for (const t of s.shelf) for (const [who, on] of Object.entries(t.copies)) if (on) expect(s.group.playsOn[s.people.find((p) => p.id === who)!.household]).toContain(on);
    // Nothing in it asks for Settings, which a demo doesn't have.
    expect([s.me.email, s.group.services[0]]).not.toContain("");
    expect(s.pushKey).toBeNull();
  });
  it("is on tonight however late it is, and wherever they are", async () => {
    for (const at of ["2026-12-02T04:59:40Z", "2026-12-02T05:00:10Z", "2026-07-01T03:58:30Z"]) {
      const { state, wait } = await demo(at);
      expect((await state()).together).not.toBeNull();
      await wait(60);
      expect((await state()).together).not.toBeNull();
    }
  });
  it("never has two people with one name", async () => {
    const a = await setup();
    a.db.prepare("UPDATE people SET name = 'gus', box = 5 WHERE id = ?").run(a.ids.Ana);
    const d = createDemo({ sources: a.sources, webUrl: WEB, now: a.now }, getPeople(a.db, a.group)[0], { tz: "Europe/Paris", own_countdown: 0 });
    open.push(() => d.stop());
    const s = (await (await d.app.request("/api/state", { headers: { Cookie: `${DEMO_COOKIE}=${d.key}` } })).json()) as State;
    expect(s.people.map((p) => p.name)).toEqual(["gus", "Olive", "Pearl", "Hank"]);
    expect(s.people[0].box).toBe(5);
    expect(s.group.tz).toBe("Europe/Paris");
  });
  it("only has them say what the app takes", () => {
    const said = [...Object.values(SAID).flat().map((x) => x[2]), ...TONIGHT.flatMap((n) => [...n.before.map((b) => b.say), ...n.beats.flatMap((b) => ("say" in b ? b.say : "edits" in b ? b.to : "pause" in b ? b.pause : "throws" in b ? b.throws : []))]), ...CHATTER, ...BACK, ...NO_IDEA];
    for (const x of said) typeof x === "string" ? expect(x.length).toBeLessThanOrEqual(MOST_WORDS) : expect(x).toBeLessThanOrEqual(MOST_PIECES);
    for (const x of [...Object.values(GUESSED).flat().map((g) => g[1]), ...TONIGHT.flatMap((n) => n.guesses)]) expect(x.length).toBeLessThanOrEqual(MOST_GUESS);
    for (const [at] of Object.values(SAID).flat()) expect(readTime(at)).not.toBeNull();
    for (const x of [...Object.values(SINCE).flat().map((l) => l[1]), ...TONIGHT.flatMap((n) => n.since.map((b) => b.say))]) expect(x.length).toBeLessThanOrEqual(MOST_AFTER);
    // Nobody replies to what hasn't been said yet.
    for (const all of [...Object.values(SINCE).map((x) => x.map(([, say, re]) => ({ say, re }))), ...TONIGHT.map((n) => n.since)]) all.forEach((l, i) => l.re && expect(all.slice(0, i).some((x) => x.say === l.re), l.re).toBe(true));
    // Nobody reacts to what hasn't been said yet, or to their own words.
    for (const [episode, all] of Object.entries(REACTED)) {
      for (const [at, by, , words] of all) {
        const [on, ...more] = SAID[Number(episode)].filter((x) => x[2] === words);
        expect([words, more, readTime(at)! > readTime(on[0])!, on[1] === by]).toEqual([words, [], true, false]);
      }
    }
    for (const { beats } of TONIGHT) {
      for (const b of beats) if ("reacts" in b) expect(beats.find((x) => "say" in x && x.say === b.to && x.after < b.after && x.by !== b.by), b.to).toBeTruthy();
      for (const b of beats) if ("say" in b && b.re) expect(beats.find((x) => "say" in x && x.say === b.re && x.after < b.after), b.re).toBeTruthy();
      for (const b of beats) if ("edits" in b) expect(beats.find((x) => "say" in x && x.say === b.edits && x.after < b.after && x.by === b.by), b.edits).toBeTruthy();
      expect(beats.map((b) => b.after)).toEqual(beats.map((b) => b.after).sort((x, y) => x - y));
    }
    // The most there can be is three of them and a guest.
    expect(NAMES.length).toBeGreaterThan(4);
  });
});

describe("the pretend people", () => {
  it("wait for you, then come one at a time and get ready", async () => {
    const a = await demo();
    await a.wait(20);
    expect((await a.state()).together!.ready).toEqual([]);
    await a.listen("/together/live");
    const talk = await a.talk(7);
    await a.wait(2);
    expect((await a.state()).together!.here).not.toContain(a.id("Pearl"));
    await a.wait(8);
    const { together } = await a.state();
    expect(together!.here).toHaveLength(5);
    expect(together).toMatchObject({ startsAt: null, ready: [a.id("Olive"), a.id("Pearl")] });
    expect(a.words(talk)).toEqual(TONIGHT[0].before.map((b) => b.say));
    expect(talk.at(-1)!.sealed).toHaveLength(3);
    // Nobody presses play until you're ready too.
    await a.wait(30);
    expect((await a.state()).together!.startsAt).toBeNull();
    await a.post("/together/ready", { ready: true, episode: 7, position: 0 });
    expect((await a.state()).together!.startsAt).not.toBeNull();
  });

  it("say and do all of it, with an ad break, a pause and popcorn at you", async () => {
    const a = await demo();
    const talk = await a.talk(7);
    await a.begin();
    await a.wait(50);
    // Pearl's TV is stopped for the ads, so she's quiet, and the others aren't.
    expect(talk.at(-1)!.tvs[a.id("Pearl")].startsAt).toBeNull();
    expect(a.words(talk)).toContain("Nobody gets ice at 3 AM");
    await a.wait(35);
    const { tvs, place } = talk.at(-1)!;
    expect(tvs[a.id("Pearl")].startsAt).not.toBeNull();
    expect(tvs[a.id("Pearl")].startsAt! - tvs[a.id("Pearl")].position - (place!.startsAt! - place!.position)).toBeGreaterThan(20_000);
    expect(talk.flatMap((h) => h.lines).some((l) => l.to === a.title || l.pieces === 4)).toBe(true);
    await a.wait(10);
    expect((await a.state()).together).toMatchObject({ startsAt: null, by: a.id("Gus"), position: 90_000 });
    expect(a.words(talk)).toContain("Sorry, someone's at the door");
    // They're ready to go on again by themselves.
    await a.wait(10);
    await a.post("/together/ready", { ready: true, episode: 7, position: 90_000 });
    await a.wait(COUNTDOWN / 1000 + 70);
    const all = a.words(talk);
    for (const b of TONIGHT[0].beats) if ("say" in b) expect(all).toContain(b.say);
    const wrong = talk.flatMap((h) => h.lines).find((l) => l.words === "It was the nieghbor")!;
    expect(talk.flatMap((h) => h.edits ?? [])).toContainEqual(expect.objectContaining({ line: wrong.id, words: "It was the neighbor" }));
    const lines = talk.flatMap((h) => h.lines), on = reactionsOn(talk.flatMap((h) => h.reactions));
    for (const b of TONIGHT[0].beats) if ("reacts" in b) expect([b.to, ...on.get(lines.find((l) => l.words === b.to)!.id)!.values()]).toContain(b.reacts);
    // They use what they're holding, and there's a time when everyone goes off at once.
    expect(all).toEqual(expect.arrayContaining(["used coconut", "used flare-gun"]));
    expect(uproars(lines).length).toBeGreaterThan(0);
    // Then it's anything, for as long as it's on.
    await a.wait(60);
    expect(a.words(talk).slice(all.length).filter((x) => CHATTER.includes(x)).length).toBeGreaterThan(1);
  });

  it("answer what you say and throw, once their own TV gets there", async () => {
    const a = await demo();
    const talk = await a.talk(7);
    const says = (words: string) => a.post("/talk/say", { title: a.title, episode: 7, words });
    const last = () => talk.flatMap((h) => h.lines).at(-1)!;
    await a.begin();
    await says("Is that a real dog?");
    await a.wait(3);
    expect(NO_IDEA).toContain(last().words);
    const reacted = talk.flatMap((h) => h.reactions);
    expect(reacted).toHaveLength(1);
    expect(WONDERS).toContain(reacted[0].what);
    await a.post("/talk/throw", { title: a.title, episode: 7, pieces: 2, to: a.id("Pearl") });
    await a.wait(3);
    expect(last()).toMatchObject({ by: a.id("Pearl"), to: (await a.state()).me.id, pieces: 4 });
    // And uses what they're holding when you use yours.
    const { people, me } = await a.state();
    await a.post("/me", { outfit: { ...people.find((p) => p.id === me.id)!.outfit, hand: "pizza" } });
    await a.post("/talk/use", { title: a.title, episode: 7 });
    await a.wait(3);
    expect(a.words(talk).slice(-2)).toEqual(["used pizza", expect.stringMatching(/^used (coconut|machete|flare-gun)$/)]);
    // Two minutes ahead of everyone, so they haven't heard this yet.
    await a.post("/talk/place", { title: a.title, episode: 7, by: 60_000 });
    await a.post("/talk/place", { title: a.title, episode: 7, by: 60_000 });
    await says("The end!");
    await a.wait(20);
    expect(a.words(talk).filter((x) => BACK.includes(x))).toEqual([]);
  });

  it("answer you in a reply", async () => {
    const a = await demo();
    const talk = await a.talk(7);
    await a.begin();
    await a.wait(20);
    const theirs = talk.flatMap((h) => h.lines).findLast((l) => l.by === a.id("Pearl") && l.words)!;
    await a.post("/talk/say", { title: a.title, episode: 7, words: "I saw that", re: theirs.id });
    await a.wait(3);
    const all = talk.flatMap((h) => h.lines), mine = all.find((l) => l.words === "I saw that")!;
    expect(mine.re).toBe(theirs.id);
    expect(all.find((l) => l.re === mine.id)).toMatchObject({ by: a.id("Pearl") });
  });

  it("finish once you have, and talk about it with you", async () => {
    const a = await demo();
    await a.begin();
    await a.wait(20);
    await a.post("/talk/seen", { title: a.title, episode: 7 });
    const talk = await a.talk(7);
    await a.wait(2);
    expect(talk.at(-1)!.finished).toHaveLength(1);
    await a.wait(45);
    const since = talk.flatMap((h) => h.lines).filter((l) => l.at === AFTER);
    expect(since.map((l) => l.words)).toEqual(TONIGHT[0].since.map((b) => b.say));
    expect(since[1].re).toBe(since[0].id);
    expect(talk.at(-1)!.finished).toHaveLength(5);
    // None of what they'd have said during it comes after that.
    expect(talk.flatMap((h) => h.lines).some((l) => l.words === "It was the nieghbor")).toBe(false);
    expect((await a.state()).chat).toMatchObject({ episode: 7, fresh: 4 });
    await a.post("/talk/say", { title: a.title, episode: 7, words: "Who let the dog in?" });
    await a.wait(3);
    expect(talk.flatMap((h) => h.lines).at(-1)).toMatchObject({ at: AFTER, words: expect.stringMatching(new RegExp(NO_IDEA.map((x) => x.replace(/[?.]/g, "\\$&")).join("|"))) });
  });

  it("finish it with you even when you did during the countdown", async () => {
    const a = await demo();
    await a.listen("/together/live");
    await a.wait(1);
    await a.post("/together/ready", { ready: true, episode: 7, position: 0 });
    await a.post("/together/start");
    const talk = await a.talk(7);
    await a.post("/talk/seen", { title: a.title, episode: 7 });
    await a.wait(45);
    expect(talk.at(-1)!.finished).toHaveLength(5);
    expect(talk.flatMap((h) => h.lines).filter((l) => l.at === AFTER).map((l) => l.words)).toEqual(TONIGHT[0].since.map((b) => b.say));
  });

  it("join in when you start without them, and go on to the next one", async () => {
    const a = await demo();
    await a.listen("/together/live");
    await a.wait(1);
    await a.post("/together/ready", { ready: true, episode: 7, position: 0 });
    await a.post("/together/start");
    const talk = await a.talk(7);
    await a.wait(COUNTDOWN / 1000 + 6);
    expect(Object.keys(talk.at(-1)!.tvs)).toHaveLength(4);
    await a.post("/together/episode", { episode: 8 });
    const next = await a.talk(8);
    await a.wait(10);
    await a.post("/together/ready", { ready: true, episode: 8, position: 0 });
    await a.wait(COUNTDOWN / 1000 + 12);
    expect(a.words(next)).toEqual([...TONIGHT[1].before.map((b) => b.say), "It's snowing now?", "It was June a minute ago"].sort((x, y) => a.words(next).indexOf(x) - a.words(next).indexOf(y)));
  });

  it("rate the finale, see your pick through and answer about nights", async () => {
    const a = await demo();
    const { round } = await a.state();
    for (const t of round!.options) await a.post("/round/vote", { title: t.id, vote: "fine" });
    let s = await a.state();
    expect(s.round).toMatchObject({ state: "picking", dropped: ["Tiny Lighthouse"], remaining: 2 });
    await a.post("/round/pick", { title: s.round!.left[0].title.id });
    await a.post("/progress", { watched: 8 });
    await a.wait(10);
    await a.post(`/titles/${a.title}/rate`, { stars: 5 });
    s = await a.state();
    expect(Object.keys(s.history[0].ratings)).toHaveLength(4);
    // They say what they thought of it as well.
    expect([s.history[0].lines, s.history[0].hearts].map((x) => Object.keys(x!).length)).toEqual([3, 3]);
    expect(s.now?.name).toBe(round!.options.find((t) => t.id === s.now!.id)!.name);
    expect(s.answered).toHaveLength(3);
    await a.post("/nights/answers", { answers: Object.fromEntries(s.nights.map((n) => [n.id, true])) });
    expect((await a.state()).night).toMatchObject({ on: s.nights[0].on });
    // And theirs, when it's one of them who picks.
    await a.post("/round");
    for (const t of (await a.state()).round!.options) await a.post("/round/vote", { title: t.id, vote: "fine" });
    await a.wait(20);
    s = await a.state();
    expect(s.round).toMatchObject({ state: "picked", pickerId: a.id("Olive") });
  });

  it("guess on what's been asked, say what happened, and leave the prize for you to win", async () => {
    const a = await demo();
    const find = async (words: string) => (await a.state()).questions.find((q) => q.words === words)!;
    const [prize, old, small] = ASKED;
    expect((await a.state()).questions.map((q) => [q.mine, q.locked, q.answered])).toEqual([[null, null, false], [old.guesses[3], "all", true], [null, null, false], [null, null, false]]);
    await a.post(`/questions/${(await find(old.words)).id}/look`);
    expect(await find(old.words)).toMatchObject({ answer: old.happened, mine: old.happened });
    await a.post(`/questions/${(await find(prize.words)).id}/guess`, { picks: prize.happened });
    // One of yours, for all of them to guess on.
    await a.post(`/titles/${a.title}/ask`, { words: "Does the dog keep the tie on?", choices: ["Yes", "No"], one: true, locks: 8, prize: false });
    await a.wait(8);
    expect((await a.state()).questions.map((q) => q.guessed.length)).toEqual([4, 4, 3, 3, 3]);
    await a.post("/progress", { watched: 7 });
    await a.wait(5);
    expect(await find(small.words)).toMatchObject({ answered: true, answer: null });
    // How the show turns out isn't known until it's over.
    expect(await find(prize.words)).toMatchObject({ locked: "all", answered: false });
    await a.post("/progress", { watched: 8 });
    await a.wait(5);
    // You missed an episode, so it says so before you look.
    expect(await find(prize.words)).toMatchObject({ answered: true, answer: null, behind: MISSED });
    expect(await find("Does the dog keep the tie on?")).toMatchObject({ locked: "all", answered: false });
    await a.post(`/questions/${(await find(prize.words)).id}/look`);
    const s = await a.state();
    // One of the others guesses at random, so now and then they've won it too.
    expect(s.prizes.filter((p) => p.person === s.me.id)).toMatchObject([{ name: "Magnolia Motel", picked: ["The clerk", "The dog"] }]);
    const { outfit } = s.people.find((p) => p.id === s.me.id)!;
    await a.post("/me", { outfit: { ...outfit, hand: "gold-key" } });
  });
  it("answer every kind of question you ask, and vote on whose words were the closest", async () => {
    const a = await demo();
    const choices = ["The clerk", "The sister", "The man from Ohio", "The dog"];
    for (const kind of ["many", "when", "us", "two"]) await a.post(`/titles/${a.title}/ask`, { words: `About ${kind}?`, kind, choices, locks: 7, prize: false });
    await a.wait(10);
    const of = (s: State, kind: string) => s.questions.find((q) => q.words === `About ${kind}?`)!;
    let s = await a.state();
    expect(["many", "when", "us", "two"].map((k) => of(s, k).guessed.length)).toEqual([3, 3, 3, 3]);
    const last = () => a.state().then((x) => x.questions.find((q) => q.words === "What's the last line?")!), { id } = await last();
    await a.post(`/questions/${id}/guess`, { wrote: "Who let the dog in?" });
    await a.post("/progress", { watched: 8 });
    await a.wait(5);
    await a.post(`/questions/${id}/look`);
    s = await a.state();
    expect(s.questions.find((q) => q.id === id)).toMatchObject({ wrote: { happened: "Stay. Good boy." }, vote: { mine: null }, won: null });
    await a.wait(15);
    expect((await last()).vote!.voted).toHaveLength(3);
    await a.post(`/questions/${id}/vote`, { person: a.id("Gus") });
    // The others vote for whoever they like, so it can be anyone.
    expect([(await last()).vote, (await last()).won!.length > 0]).toEqual([null, true]);
  });
  it("vote on who gets the prize when it's a tie", async () => {
    // One of them guesses at random. With this it's none of them, which is two of four right, as Olive's is and yours will be.
    let fixed: number | null = null;
    const real = Math.random, spy = vi.spyOn(Math, "random").mockImplementation(() => fixed ?? real());
    open.push(() => spy.mockRestore());
    const a = await demo();
    const find = async () => (await a.state()).questions.find((q) => q.prize)!;
    const { id } = await find(), you = (await a.state()).me.id;
    await a.post(`/questions/${id}/guess`, { picks: [0, 1] });
    fixed = 0.9;
    await a.wait(8);
    fixed = null;
    await a.post("/progress", { watched: 8 });
    await a.wait(5);
    await a.post(`/questions/${id}/look`);
    const tie = await find();
    expect(tie).toMatchObject({ vote: { mine: null }, won: null });
    expect([tie.tied!.length, tie.tied!.includes(you), tie.vote!.voters.length]).toEqual([3, true, 4]);
    await a.wait(15);
    // They've all voted by now, and wait for you.
    expect((await find()).vote!.voted).toHaveLength(3);
    await a.post(`/questions/${id}/vote`, { person: a.id("Olive") });
    const { vote, won } = await find();
    expect([vote, won!.length > 0, won!.every((x) => tie.tied!.includes(x))]).toEqual([null, true, true]);
  });

  it("throw popcorn back at you on Now, while you're there to see it", async () => {
    const a = await demo();
    await a.post("/hits/seen", { ids: (await a.state()).hits.map((h) => h.id) });
    const got = await a.listen<Volley | null>("/popcorn/live");
    await a.post("/popcorn/throw", at(a.id("Gus"), 5));
    await a.wait(2);
    expect((await a.state()).hits).toMatchObject([{ from: a.id("Gus"), pieces: 3 }]);
    // Gus has a machete, and swings it at whatever else you throw.
    expect(got.filter((v) => v)).toMatchObject([{ by: a.id("Gus"), thrown: [], used: { of: a.id("Gus"), hand: "machete", on: true } }, { by: a.id("Gus"), thrown: [{ popped: true }, { popped: true }, { popped: true }], saved: (await a.state()).hits[0].id }]);
  });
  it("put a sticker on the show's picture once you have", async () => {
    const a = await demo();
    const on = async () => Object.values((await a.state()).stickers).flat().map((s) => [s.by, s.sticker]);
    const theirs = [a.id("Gus"), "curled-mustache"], yours = [(await a.state()).me.id, "crab"];
    await a.wait(10);
    expect(await on()).toEqual([theirs]);
    await a.post("/stickers", { title: a.title, add: { id: "one-of-mine", sticker: "crab", color: "", x: 0.5, y: 0.5, wide: 0.1, turn: 0, flip: false } });
    await a.wait(2);
    expect(await on()).toEqual([theirs, yours]);
    await a.wait(2);
    expect(await on()).toEqual([theirs, yours, [a.id("Olive"), "party"]]);
    // Once is enough, even when you take it off.
    const theirHat = Object.values((await a.state()).stickers).flat()[2].id;
    await a.post("/stickers", { title: a.title, take: theirHat });
    await a.wait(10);
    expect(await on()).toEqual([theirs, yours]);
  });

  it("throw a tool back at you, tickle you when you've tickled them, and spray you when you've sprayed them", async () => {
    const a = await demo();
    const got = await a.listen<Volley | null>("/popcorn/live"), you = (await a.state()).me.id;
    await a.wait(1);
    await a.post("/popcorn/tool", { to: a.id("Gus"), row: "front", tool: "paddle", hit: { x: 10, y: 80, vx: 1400, vy: -60 } });
    await a.post("/popcorn/tool", { to: a.id("Pearl"), row: "front", tool: "duster", hit: null });
    await a.post("/popcorn/tool", { to: a.id("Olive"), row: "front", tool: "champagne", hit: null });
    await a.wait(3);
    const back = got.filter((v) => v);
    expect(back).toHaveLength(3);
    expect(back).toEqual(expect.arrayContaining([
      expect.objectContaining({ by: a.id("Olive"), tooled: { to: you, row: "front", tool: "duster", is: "champagne", hit: null } }),
      expect.objectContaining({ by: a.id("Gus"), tooled: { to: you, row: "front", tool: "paddle", hit: { x: 60, y: 50, vx: 900, vy: -100 } } }),
      expect.objectContaining({ by: a.id("Pearl"), tooled: { to: you, row: "front", tool: "duster", hit: null } }),
    ]));
  });
  it("throw it back while everyone gets ready, kernels until they are", async () => {
    const a = await demo();
    const got = await a.listen<Volley | null>("/popcorn/live");
    await a.listen("/together/live");
    await a.wait(1);
    await a.post("/popcorn/throw", at(a.id("Pearl"), 1));
    await a.wait(2);
    await a.wait(10);
    await a.post("/popcorn/throw", at(a.id("Pearl"), 1));
    await a.wait(2);
    expect(got.filter((v) => v).map((v) => [v!.by === a.id("Pearl"), v!.thrown[0].popped])).toEqual([[true, false], [true, true]]);
  });
});

describe("the guest", () => {
  it("is there with one of them, and says their part", async () => {
    const a = await demo();
    const s = await a.state();
    const [hank] = s.night!.guests;
    expect(s.guests.map((g) => g.id)).toEqual([hank.id]);
    expect([hank.name, hank.household]).toEqual(["Hank", s.people.find((p) => p.name === "Pearl")!.household]);
    const talk = await a.talk(7);
    await a.begin();
    await a.wait(5);
    await a.post("/talk/throw", { title: a.title, episode: 7, pieces: 2, to: hank.id });
    await a.wait(65);
    const said = talk.flatMap((h) => h.lines).filter((l) => l.by === hank.id);
    expect(said.map((l) => l.words || l.pieces)).toEqual(["Thanks for having me", 4, "Is the dog always there?"]);
  });
  it("throws popcorn back while everyone gets ready", async () => {
    const a = await demo();
    const [hank] = (await a.state()).night!.guests;
    const got = await a.listen<Volley | null>("/popcorn/live");
    await a.listen("/together/live");
    await a.wait(6);
    await a.post("/popcorn/throw", at(hank.id, 2));
    await a.wait(3);
    // Pearl isn't ready yet, and it's one TV.
    expect(got.filter((v) => v)).toMatchObject([{ by: hank.id, thrown: [{ popped: false }, { popped: false }, { popped: false }] }]);
    await a.wait(5);
    await a.post("/popcorn/throw", at(hank.id));
    await a.wait(3);
    expect(got.filter((v) => v).at(-1)).toMatchObject({ by: hank.id, thrown: [{ popped: true }, {}, {}] });
  });
  it("can be removed, and the others carry on", async () => {
    const a = await demo();
    const { night } = await a.state();
    await a.post(`/nights/${night!.id}/guests/remove`, { person: night!.guests[0].id });
    const talk = await a.talk(7);
    await a.begin();
    await a.wait(80);
    const by = new Set(talk.flatMap((h) => h.lines).map((l) => l.by));
    expect(by.has(night!.guests[0].id)).toBe(false);
    expect(a.words(talk)).toContain("She still has the key");
  });
});

describe("keeping it apart", () => {
  async function both() {
    const a = await setup();
    const demos = createDemos({ sources: a.sources, webUrl: WEB, now: a.now });
    const app = createApp({ db: a.db, sources: a.sources, mailer: a.mailer, push: a.push, cards: a.cards, webUrl: WEB, setupCode: "letmein", now: a.now, deliver: () => {}, demos });
    /** A browser with somebody signed in, which sends each cookie only where it belongs. */
    const browser = (key: string) => {
      const jar: { name: string; value: string; path: string }[] = key ? [{ name: "popcornheads", value: key, path: "/" }] : [];
      return async (method: string, path: string, body?: unknown) => {
        const cookie = jar.filter((c) => path === c.path || path.startsWith(c.path === "/" ? "/" : `${c.path}/`)).map((c) => `${c.name}=${c.value}`).join("; ");
        const res = await app.request(path, { method, headers: { Cookie: cookie, ...(method === "POST" ? { "Content-Type": "application/json", Origin: WEB } : {}) }, body: method === "POST" ? JSON.stringify(body ?? {}) : undefined });
        const set = /^([^=]+)=([^;]*);.*Path=([^;]+)/.exec(res.headers.get("set-cookie") ?? "");
        if (set) jar.push({ name: set[1], value: set[2], path: set[3] });
        return { status: res.status, body: (await res.json()) as any, set: res.headers.get("set-cookie") ?? "" };
      };
    };
    const signIn = async (name: "Ana" | "Ben") => {
      const { addDevice } = await import("../src/members.ts");
      return browser(addDevice(a.db, a.ids[name], a.now()));
    };
    return { ...a, demos, browser, signIn };
  }

  it("is only for someone who's in a group", async () => {
    const a = await both();
    const stranger = a.browser("");
    expect((await stranger("POST", "/api/demo")).status).toBe(401);
    expect((await stranger("GET", "/api/demo/state")).status).toBe(401);
    // Being signed in isn't enough to open one that was never started.
    expect((await (await a.signIn("Ana"))("GET", "/api/demo/state")).status).toBe(401);
  });

  it("changes nothing in the real group, and tells nobody", async () => {
    const a = await both();
    const ana = await a.signIn("Ana");
    const tables = (a.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
    const all = () => JSON.stringify(tables.map((t) => a.db.prepare(`SELECT * FROM ${t}`).all()));
    const before = all();
    const { status, set } = await ana("POST", "/api/demo");
    expect(status).toBe(200);
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toContain("Path=/api/demo");
    const { body: s } = await ana("GET", "/api/demo/state");
    expect(s).toMatchObject({ now: { name: "Magnolia Motel" }, group: { name: "Pretend group", tz: "America/New_York" } });
    expect((await ana("POST", "/api/demo/progress", { watched: 8 })).body.now).toBeNull();
    expect((await ana("POST", "/api/demo/nights", { nights: [{ on: "2026-12-03", at: "20:30" }] })).status).toBe(409);
    expect((await ana("POST", "/api/demo/popcorn/throw", at(s.people[1].id))).status).toBe(200);
    expect((await ana("GET", "/api/state")).body).toMatchObject({ now: null, history: [], people: [{ name: "Ana" }, { name: "Ben" }, { name: "Cam" }, { name: "Dee" }] });
    // Nor does anything in it work on the real group, or the other way round.
    expect((await ana("POST", "/api/popcorn/throw", at(s.people[1].id))).status).toBe(404);
    expect((await ana("POST", "/api/demo/popcorn/throw", at(a.ids.Ben))).status).toBe(404);
    expect(all()).toBe(before);
    expect([a.mailer.sent, a.push.sent]).toEqual([[], []]);
    expect((await ana("GET", `/calendar/${s.group.calendarUrl.split("/").pop()}`).catch(() => ({ status: 404 }))).status).toBe(404);
  });

  it("starts over when it's started again, and is each person's own", async () => {
    const a = await both();
    const ana = await a.signIn("Ana");
    const ben = await a.signIn("Ben");
    await ana("POST", "/api/demo");
    await ben("POST", "/api/demo");
    await ana("POST", "/api/demo/progress", { watched: 7 });
    const watched = async (who: typeof ana) => (await who("GET", "/api/demo/state")).body.now.watched;
    expect([await watched(ana), await watched(ben)]).toEqual([7, 6]);
    const old = await a.signIn("Ana");
    await old("POST", "/api/demo");
    // Ana's first one is over. Ben's isn't.
    expect((await ana("GET", "/api/demo/state")).status).toBe(401);
    expect([await watched(old), await watched(ben)]).toEqual([6, 6]);
  });

  it("is over once nobody has used it for a while", async () => {
    const a = await both();
    const ana = await a.signIn("Ana");
    await ana("POST", "/api/demo");
    const later = (minutes: number) => (a.go(new Date(a.now().getTime() + minutes * 60_000).toISOString()), new Promise((done) => setTimeout(done, 1100)));
    await later(29);
    expect((await ana("GET", "/api/demo/state")).status).toBe(200);
    await later(29);
    expect((await ana("GET", "/api/demo/state")).status).toBe(200);
    await later(31);
    expect((await ana("GET", "/api/demo/state")).body.error).toContain("The demo is over");
  });

  it("waits while nobody is looking at it, and keeps only so much of what's sent", async () => {
    const a = await both();
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      const key = a.demos.start(getPeople(a.db, a.group)[0], { tz: "America/New_York", own_countdown: 0 }), tick = vi.spyOn(a.demos.find(key)!, "tick").mockResolvedValue();
      const ticks = () => (tick.mockClear(), vi.advanceTimersByTime(1000), tick.mock.calls.length);
      expect(ticks()).toBe(2);
      a.go(new Date(a.now().getTime() + 21_000).toISOString());
      expect(ticks()).toBe(0);
      a.demos.find(key);
      expect(ticks()).toBe(2);
    } finally {
      vi.useRealTimers();
    }
    const files = memoryFiles(10);
    for (const name of ["a", "b", "c"]) await files.put(name, new Uint8Array(4), "image/jpeg");
    expect(await Promise.all(["a", "b", "c"].map(async (x) => !!(await files.get(x))))).toEqual([false, true, true]);
    await files.put("big", new Uint8Array(20), "image/jpeg");
    expect([!!(await files.get("c")), !!(await files.get("big"))]).toEqual([false, true]);
  });
  it("doesn't keep more than a few", async () => {
    const a = await both();
    const keys = Array.from({ length: 7 }, (_, i) => a.demos.start({ ...getPeople(a.db, a.group)[0], id: `person ${i}` }, { tz: "America/New_York", own_countdown: 0 }));
    expect(keys.map((k) => !!a.demos.find(k))).toEqual([false, ...Array(6).fill(true)]);
  });
});
