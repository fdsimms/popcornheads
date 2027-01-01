import type { Files } from "../src/files.ts";
import type { LookAt } from "../src/previews.ts";
import { fileNames } from "../src/talk.ts";
import { PNG, TAKEN_AT, bigFiles, video } from "./madeUp.ts";
import { describe, expect, it, vi } from "vitest";
import { type Outfit, plainOutfit } from "../../shared/outfit.ts";
import { AFTER, type Line, LONG_AGO, MOST_AFTER, type Place, type Reacted, type Reaction, apartText, best, endOf, finished, furthest, heard, holding, lostTrack, moments, nextIn, placedAt, reactionsOn, tvAt, threwText, withEdits, withPreviews } from "../../shared/talk.ts";
import { COUNTDOWN } from "../../shared/together.ts";
import type { Heard } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const T = 1_000_000_000;
const MIN = 60_000;
const line = (id: string, by: string, at: number, pieces = 0): Line => ({ id, by, at, words: pieces ? "" : id, pieces, to: null });
const place = (p: Partial<Place> = {}): Place => ({ position: 10 * MIN, startsAt: T, alone: false, seen: false, ...p });

describe("what someone hears", () => {
  const lines = [line("early", "b", 5 * MIN), line("now", "b", 10 * MIN), line("mine", "a", 12 * MIN), line("later", "b", 10 * MIN + 20_000)];
  const ids = (p: Place | null, now = T, done = false) => heard(lines, "a", p, done, now).map((l) => l.id);
  it("is their own words, and others' up to where their TV is", () => {
    expect(ids(null)).toEqual(["mine"]);
    expect(ids(place())).toEqual(["early", "now", "mine"]);
    expect(ids(place(), T + 20_000)).toEqual(["early", "now", "mine", "later"]);
    expect(ids(place({ startsAt: null }), T + 20_000)).toEqual(["early", "now", "mine"]);
    expect(ids(null, T, true)).toHaveLength(4);
  });
  it("knows when the next thing is due, counting a countdown", () => {
    const next = (p: Place | null, now = T, done = false) => nextIn(lines, "a", p, done, now);
    expect(next(place())).toBe(20_000);
    expect(next(place(), T + 15_000)).toBe(5000);
    expect(next(place({ startsAt: T + COUNTDOWN }))).toBe(20_000 + COUNTDOWN);
    // Never for their own, or while their TV is stopped, or with nothing left.
    expect([next(null), next(place({ startsAt: null })), next(place(), T + MIN), next(place(), T, true)]).toEqual([null, null, null, null]);
  });
  it("is what was said after the end only for whoever has finished, however long their TV has been on", () => {
    const after = [line("theirs", "b", AFTER), line("own", "a", AFTER)];
    const p = place({ startsAt: T - LONG_AGO });
    expect(heard(after, "a", p, false, T).map((l) => l.id)).toEqual(["own"]);
    expect(nextIn(after, "a", p, false, T)).toBeNull();
    expect(heard(after, "a", p, true, T)).toHaveLength(2);
  });
  it("goes no further than where they started once it's lost track of someone watching alone", () => {
    const p = place({ alone: true });
    expect(lostTrack(p, T + LONG_AGO)).toBe(false);
    expect(lostTrack(p, T + LONG_AGO + 1)).toBe(true);
    expect(tvAt(p, T + LONG_AGO + 1)).toBe(10 * MIN);
    expect(ids(p, T + LONG_AGO + 1)).toEqual(["early", "now", "mine"]);
    expect(nextIn(lines, "a", p, false, T + LONG_AGO + 1)).toBeNull();
    expect(holding(p, true, T + LONG_AGO + 1)).toMatchObject({ position: 10 * MIN, startsAt: T + LONG_AGO + 1 });
  });
});

describe("having seen it", () => {
  const done = (p: Place | null, past: boolean, end: number | null = null, now = T, far = 10 * MIN) => finished(p, past, end, far, now);
  it("is saying so, or having been there when the group finished it", () => {
    expect(done(null, true)).toBe(false);
    expect(done(place({ seen: true, alone: true }), false)).toBe(true);
    expect(done(place(), false)).toBe(false);
    expect(done(place(), true)).toBe(true);
    // Nobody said they'd finished, but the night was hours ago.
    expect(done(place(), false, null, T + LONG_AGO + 1)).toBe(true);
    expect(done(place({ alone: true }), true, null, T + LONG_AGO + 1)).toBe(false);
  });
  it("waits for a home whose TV is behind the one that was furthest when the group finished it", () => {
    expect(furthest([place(), place({ position: 44 * MIN, startsAt: null }), place({ position: 50 * MIN, alone: true })], T)).toBe(44 * MIN);
    expect(furthest([], T)).toBe(0);
    const behind = place({ position: 41 * MIN });
    expect(done(behind, true, null, T, 44 * MIN)).toBe(false);
    expect(done(behind, true, null, T + 3 * MIN - 1, 44 * MIN)).toBe(false);
    expect(done(behind, true, null, T + 3 * MIN, 44 * MIN)).toBe(true);
    // One that's stopped for ads while the others are still going isn't at the end either, however close it is.
    expect(done(place({ position: 43 * MIN, startsAt: null }), true, null, T, 44 * MIN)).toBe(false);
  });
  it("isn't for a home that dropped out partway", () => {
    expect(done(place({ startsAt: null }), true, 44 * MIN, T, 44 * MIN)).toBe(false);
    expect(done(place({ startsAt: null, position: 43 * MIN }), true, 44 * MIN, T, 44 * MIN)).toBe(true);
    expect(done(place({ startsAt: null }), true, null, T, 44 * MIN)).toBe(false);
  });
});

it("counts each person's last reaction to something, and none once they've taken it back", () => {
  const r = (line: string, by: string, at: number, what: Reaction | null): Reacted => ({ id: `${line}${by}${at}`, line, by, at, what });
  const on = reactionsOn([r("x", "b", 30, "haha"), r("x", "a", 10, "heart"), r("x", "a", 40, "up"), r("y", "a", 10, "wow"), r("y", "a", 20, null), r("z", "a", 10, "up"), r("z", "a", 20, null), r("z", "a", 30, "down")]);
  expect([...on].map(([line, by]) => [line, Object.fromEntries(by)])).toEqual([["x", { a: "up", b: "haha" }], ["z", { a: "down" }]]);
});

it("has the last words somebody put there, whatever order they came in", () => {
  const e = (id: string, on: string, at: number) => ({ id, line: on, by: "a", at, words: id });
  const lines = [line("x", "a", 0), line("y", "a", 0)];
  expect(withEdits(lines, [e("second", "x", 9), e("first", "x", 5), e("gone", "z", 5)])).toEqual([{ ...lines[0], words: "second", edited: true }, lines[1]]);
  expect(withEdits(lines, [])).toBe(lines);
});

it("takes where the group stopped from whoever got furthest", () => {
  const at = (position: number, p: Partial<Place> = {}) => place({ position, startsAt: null, ...p });
  expect(endOf([at(8 * MIN), at(44 * MIN), at(50 * MIN, { alone: true })])).toBe(44 * MIN);
  expect(endOf([at(8 * MIN), place()])).toBeNull();
  expect(endOf([at(50 * MIN, { alone: true })])).toBeNull();
});

it("moves a time without stopping it, and never before the start", () => {
  expect(placedAt(place(), 9 * MIN, T + 5000)).toMatchObject({ position: 9 * MIN, startsAt: T + 5000 });
  expect(placedAt(place({ startsAt: null }), -5000, T)).toMatchObject({ position: 0, startsAt: null });
  const held = holding(place(), false, T + 1500);
  expect(held).toMatchObject({ position: 10 * MIN + 1500, startsAt: null });
  expect(holding(held, false, T + 9000)).toBe(held);
});

it("says how far apart two TVs are", () => {
  expect([-20_400, 3000, 61_000, -150_000].map(apartText)).toEqual(["20 sec behind", "", "61 sec ahead", "3 min behind"]);
});

it("says who popcorn was thrown at", () => {
  const name = (id: string) => ({ a: "Ana", b: "Ben" })[id]!;
  expect(["b", "a", null].map((to) => threwText({ to }, "a", name))).toEqual(["Threw popcorn at Ben", "Threw popcorn at you", "Threw popcorn"]);
});

describe("reading it back", () => {
  it("counts in equal parts that start on a round minute", () => {
    const m = moments([line("a", "a", 0), line("b", "a", 47 * MIN), line("c", "a", 31 * MIN, 5), line("d", "b", 31 * MIN + 100, 6)]);
    expect(m).toHaveLength(24);
    expect(m[15]).toEqual({ from: 30 * MIN, to: 32 * MIN, words: 0, pieces: 11 });
    expect(m[23].words).toBe(1);
    expect(best(m)).toBe(15);
    expect(best(moments([line("a", "a", 0), line("b", "a", 5 * MIN), line("c", "a", 5 * MIN)]))).toBe(10);
    expect(moments([])).toEqual([]);
    expect(moments([line("before", "a", -1), line("b", "a", 0)])).toEqual([{ from: 0, to: 30_000, words: 1, pieces: 0 }]);
  });
  it("leaves out what was said before it started, and after the end", () => {
    expect(moments([line("a", "a", MIN), line("b", "a", AFTER), line("c", "a", -1)])).toEqual(moments([line("a", "a", MIN)]));
  });
  it("fits whatever is said at the very end of a part", () => {
    for (const at of [0, 29_999, 30_000, 12 * MIN - 1, 12 * MIN, 24 * MIN, 150 * MIN]) {
      const m = moments([line("a", "a", at)]);
      expect(m.length).toBeLessThanOrEqual(24);
      expect(m.at(-1)).toMatchObject({ words: 1 });
    }
  });
});

/** The least that's laid out as a JPEG. */
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 8, 8, 0, 20, 0, 30, 1, 0xff, 0xda, 0, 3, 0, 1, 0xff, 0xd9]).toString("base64");

describe("a night", () => {
  const night = async (more: { files?: Files; lookAt?: LookAt } = {}) => {
    const a = await setup(undefined, more);
    const { now } = await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 4 });
    await a.agree();
    a.go("2026-12-04T01:20:00Z");
    const ep = { title: now!.id, episode: 5 };
    const wait = (ms: number) => a.go(new Date(a.now().getTime() + ms).toISOString());
    const ready = (d: typeof a.Ana, position = 0, episode = 5) => d.post("/api/together/ready", { ready: true, episode, position });
    /** Starts it with both homes, and plays until it's this far in. */
    const begin = async (to = 0) => {
      await ready(a.Ana);
      await ready(a.Cam);
      wait(COUNTDOWN + to);
    };
    /** Everything someone's phone has when it opens the talk. */
    const listen = async (d: typeof a.Ana, on: { title: string; episode: number | null } = ep, after = true) => {
      const res = await d.raw("GET", `/api/talk/live?title=${on.title}${on.episode ? `&episode=${on.episode}` : ""}${after ? "&after=1" : ""}`);
      if (res.status !== 200) throw new Error(`${res.status} ${(await res.json()).error}`);
      const reader = res.body!.getReader();
      let text = "";
      const next = async () => {
        while (!text.includes("\n\n")) text += new TextDecoder().decode((await reader.read()).value);
        const [first, ...rest] = text.split("\n\n");
        text = rest.join("\n\n");
        return JSON.parse(first.replace("data: ", "")) as Heard;
      };
      return { next, close: () => reader.cancel() };
    };
    const open = async (d: typeof a.Ana, on?: { title: string; episode: number | null }) => {
      const l = await listen(d, on);
      const h = await l.next();
      await l.close();
      return h;
    };
    const said = async (d: typeof a.Ana, on?: { title: string; episode: number | null }) => (await open(d, on)).lines.map((l) => l.words || `${l.pieces} pieces`);
    return { ...a, ep, wait, ready, begin, listen, open, said };
  };

  it("is open to everyone while they get ready", async () => {
    const a = await night();
    await a.Ana.post(`/api/nights/${(await a.Ana.state()).night!.id}/rsvp`, { can: false });
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "Popcorn's in the microwave" });
    expect((await a.open(a.Cam)).lines).toMatchObject([{ at: -1, words: "Popcorn's in the microwave" }]);
    expect(await a.Ben.no("/api/talk/throw", { ...a.ep, pieces: 1 })).toContain("hasn't started yet");
    expect(await a.Ana.no("/api/talk/say", { ...a.ep, words: "Have fun" })).toContain("Say where your TV is first");
    // It isn't open to a home that wasn't ready, once the others are under way.
    await a.ready(a.Ben);
    await a.Ben.post("/api/together/start");
    await a.Cam.post("/api/talk/say", { ...a.ep, words: "Wait for us" });
    a.wait(COUNTDOWN);
    expect(await a.Cam.no("/api/talk/say", { ...a.ep, words: "Hello?" })).toContain("Say where your TV is first");
    // Nor to another night's episode.
    expect(await a.Cam.no("/api/talk/say", { ...a.ep, episode: 7, words: "Hello?" })).toContain("Say where your TV is first");
  });

  it("carries what someone says to the others at the minute they said it", async () => {
    const a = await night();
    await a.ready(a.Ana);
    await a.ready(a.Cam);
    expect(await a.Ana.no("/api/talk/place", { ...a.ep, by: 5000 })).toContain("Wait for the countdown");
    a.wait(COUNTDOWN + 31 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "  Don't   open it " });
    await a.Dee.post("/api/talk/throw", { ...a.ep, pieces: 5 });
    const h = await a.open(a.Ben);
    expect(h.lines).toEqual([{ id: h.lines[0].id, by: a.ids.Ana, at: 31 * MIN, words: "Don't open it", pieces: 0, to: null }, { id: h.lines[1].id, by: a.ids.Dee, at: 31 * MIN, words: "", pieces: 5, to: null }]);
    expect(await a.Ana.no("/api/talk/say", { ...a.ep, words: " " })).toContain("Type something to say");
    expect(await a.Ana.no("/api/talk/say", { ...a.ep, words: "x".repeat(141) })).toContain("too long");
    expect(await a.Ana.no("/api/talk/throw", { ...a.ep, pieces: 13 })).toContain("1 to 12");
  });

  it("keeps the id a phone gives what it says, so saying it again says it once", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    const id = "abcdefghij_-1234";
    await a.Ana.post("/api/talk/say", { ...a.ep, id, words: "Did you see that" });
    a.wait(20_000);
    await a.Ana.post("/api/talk/say", { ...a.ep, id, words: "Did you see that" });
    expect((await a.open(a.Ana)).lines).toMatchObject([{ id, at: 31 * MIN, words: "Did you see that" }]);
    // Nobody finds out that an id is someone else's, or can write over what they said. One that isn't usable is replaced.
    await a.Dee.post("/api/talk/say", { ...a.ep, id, words: "Me too" });
    for (const odd of ["x", "<b>", 7, null]) await a.Dee.post("/api/talk/say", { ...a.ep, id: odd, words: `Not ${odd}` });
    const lines = (await a.open(a.Ana)).lines;
    expect(lines.map((l) => l.words)).toEqual(["Did you see that", "Me too", "Not x", "Not <b>", "Not 7", "Not null"]);
    expect(new Set(lines.map((l) => l.id)).size).toBe(6);
    expect(lines.every((l) => /^[\w-]{16}$/.test(l.id))).toBe(true);
  });

  it("waits for a home that's behind, and wakes its phones when it gets there", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    // Ads put Cam and Dee's home behind. One phone says so for both.
    await a.Dee.post("/api/talk/place", { ...a.ep, by: -60 });
    const cam = await a.listen(a.Cam);
    expect((await cam.next()).place).toMatchObject({ position: 31 * MIN - 60 });
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "No no no" });
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "Open it" });
    // The first thing Cam's phone is sent after that is Dee's, with nothing to say that Ana spoke.
    const h = await cam.next();
    expect(h.lines.map((l) => l.words)).toEqual(["Open it"]);
    expect(JSON.stringify(h)).not.toContain("No no no");
    a.wait(60);
    expect((await cam.next()).lines.map((l) => l.words)).toEqual(["No no no"]);
    await cam.close();
    expect((await a.open(a.Ana)).tvs).toEqual({ [a.ids.Ben]: expect.anything(), [a.ids.Cam]: expect.anything(), [a.ids.Dee]: expect.anything() });
  });

  it("keeps a home behind through ads and through a pause", async () => {
    const a = await night();
    await a.begin(20 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, going: false });
    a.wait(90_000);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Oh no" });
    expect(await a.said(a.Dee)).toEqual([]);
    await a.Dee.post("/api/talk/place", { ...a.ep, going: true });
    a.wait(30_000);
    // Everyone pauses at 22:00. Cam's TV is at 20:30, and what was said at 21:30 isn't theirs until they've gone on to where everyone is.
    await a.Ana.post("/api/together/pause");
    expect((await a.open(a.Cam)).place).toMatchObject({ position: 20.5 * MIN, startsAt: null });
    expect(await a.said(a.Cam)).toEqual([]);
    expect(await a.Cam.no("/api/talk/place", { ...a.ep, going: true })).toContain("Tap I'm ready instead");
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "Two minutes" });
    expect(await a.said(a.Ana)).toEqual(["Oh no", "Two minutes"]);
    await a.ready(a.Cam, 22 * MIN);
    expect(await a.said(a.Dee)).toEqual(["Oh no", "Two minutes"]);
  });

  it("asks a home that wasn't ready where its TV is before it hears anything", async () => {
    const a = await night();
    await a.ready(a.Ana);
    await a.Ana.post("/api/together/start");
    a.wait(COUNTDOWN + 10 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "The seagull is back" });
    expect(await a.open(a.Cam)).toMatchObject({ place: null, lines: [], done: false });
    await a.Cam.post("/api/talk/place", { ...a.ep, position: 2 * MIN });
    expect(await a.open(a.Dee)).toMatchObject({ place: { position: 2 * MIN, startsAt: a.now().getTime(), alone: false }, lines: [] });
    await a.Dee.post("/api/talk/place", { ...a.ep, same: true });
    expect(await a.said(a.Cam)).toEqual(["The seagull is back"]);
    expect(await a.Cam.no("/api/talk/place", { ...a.ep, position: -1 })).toContain("Type the time your TV shows");
  });

  it("gives someone who can't make it nothing, until they watch it themselves", async () => {
    const a = await night();
    const { id } = (await a.Ana.state()).night!;
    await a.begin(5 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Marge knows" });
    // Dee leaves in the middle of it.
    await a.Dee.post(`/api/nights/${id}/rsvp`, { can: false });
    expect(await a.open(a.Dee)).toMatchObject({ place: null, lines: [] });
    expect(await a.Dee.no("/api/talk/place", { ...a.ep, same: true })).toContain("Start watching it first");
    a.wait(40 * MIN);
    await a.Ana.post("/api/together/episode", { episode: 6 });
    expect((await a.Dee.state()).talked).toMatchObject([{ title: a.ep.title, episode: 5, done: false }]);
    expect((await a.Cam.state()).talked).toMatchObject([{ title: a.ep.title, episode: 5, done: true }]);

    a.go("2026-12-04T22:00:00Z");
    await a.Dee.post("/api/talk/alone", a.ep);
    a.wait(5000);
    await a.Dee.post("/api/talk/place", { ...a.ep, going: false });
    expect((await a.open(a.Dee)).place).toEqual({ position: 0, startsAt: null, alone: true });
    await a.Dee.post("/api/talk/alone", a.ep);
    a.wait(COUNTDOWN + 4 * MIN);
    expect(await a.said(a.Dee)).toEqual([]);
    a.wait(2 * MIN);
    expect(await a.said(a.Dee)).toEqual(["Marge knows"]);
    // What Dee says a day late is there for the others too, at its minute.
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "She always knew" });
    expect(await a.said(a.Ana)).toEqual(["Marge knows", "She always knew"]);
    expect((await a.open(a.Ana)).tvs).not.toHaveProperty(a.ids.Dee);

    // Dee stops without saying so. The next day it doesn't take it that a whole day of it went by.
    a.go("2026-12-05T22:00:00Z");
    expect(await a.open(a.Dee)).toMatchObject({ lost: true, lines: [{ words: "She always knew" }] });
    await a.Dee.post("/api/talk/alone", { ...a.ep, position: 6 * MIN });
    expect(await a.said(a.Dee)).toEqual(["Marge knows", "She always knew"]);
    await a.Dee.post("/api/talk/seen", a.ep);
    expect((await a.Dee.state()).talked[0].done).toBe(true);
    expect(await a.Dee.no("/api/talk/alone", a.ep)).toContain("already seen");
    // Now it's about the whole of it, and not at a minute.
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "More" });
    expect((await a.open(a.Ana)).lines.at(-1)).toMatchObject({ words: "More", at: AFTER });
  });

  describe("with a home that's 12 minutes behind when the others finish it", () => {
    const late = async () => {
      const a = await night();
      await a.begin(50 * MIN);
      await a.Dee.post("/api/talk/place", { ...a.ep, position: 38 * MIN });
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "They all leave" });
      await a.Ana.post("/api/talk/seen", a.ep);
      /** What Cam can read, and whether Cam's page says that it's over. */
      const cam = async () => {
        const { lines, done } = await a.open(a.Cam);
        return { said: lines.map((l) => l.words), done };
      };
      return { ...a, cam };
    };
    const NOTHING = { said: [], done: false }, ALL = { said: ["They all leave"], done: true };
    const going = async (a: Awaited<ReturnType<typeof late>>) => (await a.Cam.state()).together;

    it("lets them pause without the ones who have finished, and never says that they have", async () => {
      const a = await late();
      // Each phone draws everybody's TV beside its own. Theirs is sent as if it's going along with Cam's.
      const { tvs, place } = await a.open(a.Cam);
      expect([tvs[a.ids.Ana], tvs[a.ids.Ben]]).toEqual([{ position: place!.position, startsAt: place!.startsAt }, { position: place!.position, startsAt: place!.startsAt }]);
      const before = a.push.sent.length;
      await a.Cam.post("/api/together/pause");
      expect(a.push.sent.length).toBe(before);
      expect((await going(a))!.ready.sort()).toEqual([a.ids.Ana, a.ids.Ben].sort());
      await a.Dee.post("/api/together/time", { position: 39 * MIN });
      // Cam's TV has Dee in front of it too, so that's everyone.
      await a.Cam.post("/api/together/ready", { ready: true, episode: 5, position: 39 * MIN });
      expect((await going(a))!.startsAt).toEqual(expect.any(Number));
      a.wait(COUNTDOWN + MIN);
      expect([(await a.open(a.Ana)).done, (await a.open(a.Ben)).done, (await a.cam()).done]).toEqual([true, true, false]);
      a.wait(11 * MIN);
      expect((await a.cam()).said).toEqual(["They all leave"]);
    });
    it("keeps the end from them when somebody saves how far everyone got, until their own TV is there", async () => {
      const a = await late();
      await a.Ana.post("/api/progress", { title: a.ep.title, watched: 5 });
      expect(await a.cam()).toEqual(NOTHING);
      // They can still pause it and say things: it hasn't stopped or gone on to the next one under them.
      expect(await going(a)).toMatchObject({ episode: 5, startsAt: expect.any(Number) });
      await a.Dee.post("/api/talk/say", { ...a.ep, words: "Who is that" });
      const phone = await a.listen(a.Cam);
      expect((await phone.next()).done).toBe(false);
      a.wait(12 * MIN - 60);
      expect((await a.cam()).done).toBe(false);
      // Nobody does anything, and their phone still finds out once their TV gets there.
      a.wait(60);
      await a.Ben.post("/api/talk/say", { ...a.ep, words: "What a show" });
      await phone.close();
      expect(await a.cam()).toEqual({ said: ["Who is that", "They all leave", "What a show"], done: true });
      expect(await going(a)).toMatchObject({ episode: 6, startsAt: null });
    });

    it("wakes their phone when their TV gets to the end, with nothing else going on", async () => {
      const a = await late();
      a.wait(12 * MIN - 60);
      // Everything up to where the others finished, by their own TV.
      await a.Ana.post("/api/progress", { title: a.ep.title, watched: 5 });
      const phone = await a.listen(a.Cam);
      expect(await phone.next()).toMatchObject({ done: false });
      a.wait(60);
      expect(await phone.next()).toMatchObject({ done: true });
      await phone.close();
    });

    it("keeps it from them when it was the last one, and everything is over", async () => {
      const a = await late();
      await a.Ana.post("/api/finish", { title: a.ep.title });
      expect(await a.cam()).toEqual(NOTHING);
      expect(await going(a)).toMatchObject({ episode: 5, startsAt: expect.any(Number) });
      a.wait(12 * MIN);
      expect(await a.cam()).toEqual(ALL);
      expect(await going(a)).toBeNull();
    });

    it("keeps it from them when the others go on to the next one", async () => {
      const a = await late();
      await a.Ana.post("/api/together/episode", { episode: 6 });
      expect(await a.cam()).toEqual(NOTHING);
      a.wait(12 * MIN);
      expect(await a.cam()).toEqual(ALL);
      // Gone back to, it's going on again, so it isn't over for anyone.
      await a.Ana.post("/api/together/episode", { episode: 5 });
      expect((await a.open(a.Ben)).done).toBe(false);
    });

    it("is over for everyone in their home when one of them says so, with the others on the next one", async () => {
      const a = await late();
      await a.Ana.post("/api/together/episode", { episode: 6 });
      await a.Dee.post("/api/talk/seen", a.ep);
      expect(await a.cam()).toEqual(ALL);
      // And nobody is put back into the one after it.
      expect(await going(a)).toMatchObject({ episode: 6, startsAt: null });
    });

    it("starts over when somebody says that it wasn't finished after all", async () => {
      const a = await night();
      await a.begin(50 * MIN);
      await a.Dee.post("/api/talk/place", { ...a.ep, position: 38 * MIN });
      await a.Ana.post("/api/progress", { title: a.ep.title, watched: 5 });
      await a.Ana.post("/api/progress", { title: a.ep.title, watched: 4 });
      a.wait(8 * MIN);
      // Now it's wherever the furthest one is by then, 58 minutes in.
      await a.Ana.post("/api/progress", { title: a.ep.title, watched: 5 });
      a.wait(12 * MIN - 60);
      expect((await a.open(a.Cam)).done).toBe(false);
      a.wait(60);
      expect((await a.open(a.Cam)).done).toBe(true);
    });
  });

  it("keeps guesses sealed until each person has seen it", async () => {
    const a = await night();
    await a.Ben.post("/api/talk/guess", { ...a.ep, words: "It's Marge" });
    await a.Ben.post("/api/talk/guess", { ...a.ep, words: "It's the seagull" });
    await a.Cam.post("/api/talk/guess", { ...a.ep, words: "A second door" });
    expect(await a.open(a.Ana)).toMatchObject({ guesses: {}, sealed: expect.arrayContaining([a.ids.Ben, a.ids.Cam]) });
    expect((await a.open(a.Ben)).guesses).toEqual({ [a.ids.Ben]: "It's the seagull" });
    await a.begin(MIN);
    expect(await a.Ana.no("/api/talk/guess", { ...a.ep, words: "Too late" })).toContain("guesses are closed");
    await a.Ana.post("/api/talk/seen", a.ep);
    expect((await a.open(a.Ana)).guesses).toEqual({ [a.ids.Ben]: "It's the seagull", [a.ids.Cam]: "A second door" });
    // Ben is on the same TV as Ana, so it's over for Ben too, and not for the other home.
    expect(Object.keys((await a.open(a.Ben)).guesses)).toHaveLength(2);
    expect(Object.keys((await a.open(a.Cam)).guesses)).toEqual([a.ids.Cam]);
    // A guess alone isn't something to read back.
    expect((await a.Ana.post("/api/progress", { watched: 5 })).talked).toEqual([]);
  });

  it("ends for the whole home when one of them rolls the credits, and for nobody else", async () => {
    const a = await night();
    await a.begin(8 * MIN);
    const home = a.everyone.filter((p) => p !== a.Ana);
    await a.Ana.post("/api/talk/seen", a.ep);
    const households = (await a.Ana.state()).people;
    const mine = households.find((p) => p.id === a.ids.Ana)!.household;
    for (const p of home) {
      const s = await p.state();
      const theirs = s.people.find((x) => x.id === s.me.id)!.household;
      expect((await a.open(p)).done).toBe(theirs === mine);
    }
  });

  it("opens once the group has finished it, but not for a home that dropped out", async () => {
    const a = await night();
    await a.begin(8 * MIN);
    await a.Ana.post("/api/together/pause");
    await a.ready(a.Ana, 8 * MIN);
    await a.Ana.post("/api/together/start");
    a.wait(COUNTDOWN + 30 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "They can't end it there" });
    expect((await a.Ana.state()).talked).toEqual([]);
    await a.Ana.post("/api/together/pause");
    expect((await a.Ana.post("/api/progress", { watched: 5 })).talked).toEqual([{ title: a.ep.title, episode: 5, on: "2026-12-03", done: true }]);
    expect((await a.Cam.state()).talked[0].done).toBe(false);
    expect(await a.said(a.Cam)).toEqual([]);
    expect(await a.said(a.Ben)).toEqual(["They can't end it there"]);
  });

  it("still knows who was there after they've logged it and begun the next one", async () => {
    const a = await night();
    await a.begin(44 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "One more?" });
    await a.Ana.post("/api/together/pause");
    await a.Ana.post("/api/progress", { watched: 5 });
    for (const d of [a.Ana, a.Cam]) await a.ready(d, 0, 6);
    a.wait(COUNTDOWN + MIN);
    expect(await a.said(a.Dee)).toEqual(["One more?"]);
    expect(await a.open(a.Dee, { ...a.ep, episode: 6 })).toMatchObject({ done: false, place: { startsAt: a.now().getTime() - MIN } });
  });

  it("keeps someone in tonight's when it's the next night they can't make", async () => {
    const a = await night();
    await a.begin(44 * MIN);
    const next = (await a.Ana.post("/api/progress", { watched: 5 })).night ?? (await a.agree("2026-12-10")).night!;
    for (const d of [a.Ana, a.Cam]) await a.ready(d, 0, 6);
    a.wait(COUNTDOWN + MIN);
    await a.Dee.post(`/api/nights/${next.id}/rsvp`, { can: false });
    expect((await a.open(a.Dee, { ...a.ep, episode: 6 })).place).not.toBeNull();
  });

  it("counts someone who said they can't make it and then tapped I'm ready", async () => {
    const a = await night();
    const { id } = (await a.Ana.state()).night!;
    for (const d of [a.Cam, a.Dee]) await d.post(`/api/nights/${id}/rsvp`, { can: false });
    await a.ready(a.Cam);
    await a.ready(a.Ana);
    a.wait(COUNTDOWN + MIN);
    await a.Cam.post("/api/talk/say", { ...a.ep, words: "Made it" });
    expect((await a.open(a.Dee)).place).toBeNull();
  });

  it("puts everyone back when somebody goes on to the next episode by mistake", async () => {
    const a = await night();
    await a.begin(8 * MIN);
    await a.Ben.post("/api/talk/guess", { title: a.ep.title, episode: 6, words: "A flood" });
    await a.Ana.post("/api/together/episode", { episode: 6 });
    expect((await a.open(a.Cam)).done).toBe(true);
    await a.Ana.post("/api/together/episode", { episode: 5 });
    expect(await a.open(a.Cam)).toMatchObject({ done: false, place: { position: 8 * MIN, startsAt: null } });
  });

  it("works for a movie, and stays with it in History", async () => {
    const a = await night();
    const s = await a.Ana.post("/api/titles", { kind: "movie", name: "Heat", to: "shelf" });
    const heat = { title: s.shelf[0].id, episode: null };
    await a.Ana.post(`/api/nights/${s.night!.id}/instead`, { title: heat.title });
    for (const d of [a.Ana, a.Cam]) await d.post("/api/together/ready", { ready: true, ...heat, position: 0 });
    a.wait(COUNTDOWN + 50 * MIN);
    await a.Cam.post("/api/talk/say", { ...heat, words: "The diner" });
    const after = await a.Ana.post(`/api/nights/${s.night!.id}/done`, { did: true });
    expect(after.talked).toEqual([{ title: heat.title, episode: null, on: "2026-12-03", done: true }]);
    expect(await a.said(a.Ben, heat)).toEqual(["The diner"]);
    // Taking it out of History takes what was said with it.
    expect((await a.Ana.post(`/api/past/${heat.title}/remove`)).talked).toEqual([]);
    expect(a.db.prepare("SELECT count(*) AS n FROM said").get()).toEqual({ n: 0 });
  });

  it("opens for everyone who was there when the finale is paused at the credits and then logged", async () => {
    const a = await night();
    await a.Ana.post(`/api/titles/${a.ep.title}/edit`, { episodes: 5 });
    await a.begin(44 * MIN);
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "What an ending" });
    await a.Ana.post("/api/together/pause");
    expect((await a.Ana.post("/api/finish")).talked).toMatchObject([{ title: a.ep.title, episode: 5, done: true }]);
    expect(await a.said(a.Dee)).toEqual(["What an ending"]);
  });

  it("keeps what was said during something they stopped partway", async () => {
    const a = await night();
    await a.begin(20 * MIN);
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "This got silly" });
    await a.Ana.post("/api/together/pause");
    const s = await a.Ana.post("/api/finish", { quit: true });
    expect(s.talked).toMatchObject([{ episode: 5, done: true }]);
    expect(await a.said(a.Cam)).toEqual(["This got silly"]);
  });

  it("sends a photo, which only someone who has got that far can open", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
    const id = "photo-photo-0001";
    await a.Ana.post("/api/talk/photo", { ...a.ep, id, data: JPEG });
    const get = async (d: typeof a.Ana) => (await d.raw("GET", `/api/photo/${id}`)).status;
    expect((await a.open(a.Ben)).lines).toMatchObject([{ words: "", pic: { kind: "photo", w: 30, h: 20 } }]);
    expect([await get(a.Ana), await get(a.Ben), await get(a.Cam)]).toEqual([200, 200, 404]);
    a.wait(10_000);
    expect(await get(a.Cam)).toBe(200);
    await a.Ana.post("/api/talk/unsay", { id });
    expect(await get(a.Ben)).toBe(404);
    expect(await a.Ana.no("/api/talk/photo", { ...a.ep, data: "bm90IG9uZQ==" })).toContain("Couldn't send that photo");
  });

  it("sends a video, which only someone who has got that far can open, and whose files go with it", async () => {
    const { all, files } = bigFiles(), a = await night({ files }), id = "video-video-0001";
    await a.begin(31 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
    const send = (d: typeof a.Ana, as: string, bytes = video(), type = "video/mp4") => a.app.request(`/api/video/${as}?size=${bytes.length}`, { method: "PUT", headers: { "Content-Type": type, Cookie: d.cookie() }, body: new Uint8Array(bytes) });
    const said = { ...a.ep, id, frame: JPEG, seconds: 12 };
    // Somebody who isn't signed in is turned away before any of it is read.
    const big = { read: false };
    const body = new ReadableStream({ pull: (x) => ((big.read = true), x.close()) }, { highWaterMark: 0 });
    for (const [method, path, type] of [["PUT", `/api/video/${id}?size=9`, "video/mp4"], ["POST", "/api/talk/photo", "application/json"]])
      expect((await a.app.request(path, { method, headers: { "Content-Type": type }, body, duplex: "half" } as RequestInit)).status).toBe(401);
    expect(big.read).toBe(false);
    expect(await a.Ana.no("/api/talk/video", said)).toBe("Couldn't send that video. Try again.");
    expect((await send(a.Ana, id)).status).toBe(200);
    expect(Buffer.from(all.get(`videos/${id}.mp4`)!).includes(TAKEN_AT)).toBe(false);
    // Nobody can open it before it's said, whoever sent it included.
    const get = async (d: typeof a.Ana, what = "video") => (await d.raw("GET", `/api/${what}/${id}`)).status;
    expect([await get(a.Ana), await get(a.Ben)]).toEqual([404, 404]);
    await a.Ana.post("/api/talk/video", said);
    expect((await a.open(a.Ben)).lines).toMatchObject([{ words: "", pic: { kind: "video", w: 30, h: 20, seconds: 12 } }]);
    expect((await a.open(a.Cam)).lines).toEqual([]);
    expect([await get(a.Ana), await get(a.Ben), await get(a.Cam), await get(a.Cam, "photo")]).toEqual([200, 200, 404, 404]);
    // Nobody can put another one in its place.
    expect((await send(a.Ben, id)).status).toBe(400);
    a.wait(10_000);
    expect([await get(a.Cam), await get(a.Cam, "photo")]).toEqual([200, 200]);
    expect(fileNames(a.db)).toEqual(new Set([`photos/${id}.jpg`, `videos/${id}.mp4`]));
    await a.Ana.post("/api/talk/unsay", { id });
    expect([await get(a.Ben), all.size]).toEqual([404, 0]);
    const long = await send(a.Ana, "video-video-0002", video(45));
    expect([long.status, await long.json()]).toEqual([400, { error: "That video is 45 seconds long. Pick one of up to 30 seconds." }]);
    // A form on another site can't send one.
    expect((await send(a.Ana, "video-video-0003", video(), "text/plain")).status).toBe(403);
    expect([(await a.Ana.state()).videos, all.size]).toEqual([true, 0]);
  });

  it("shows what a link goes to, no sooner than the link, and with a picture that only they can open", async () => {
    const asked: string[] = [], { all, files } = bigFiles();
    const lookAt: LookAt = async (url) => (asked.push(url), url.includes("nothing") ? null : { title: "A night at a motel", site: "example.com", picture: { bytes: PNG, w: 600, h: 300 } });
    const a = await night({ files, lookAt });
    const soon = () => new Promise((done) => setTimeout(done, 5));
    await a.begin(31 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
    const cam = await a.listen(a.Cam), ben = await a.listen(a.Ben), id = "link-link-link-1";
    await cam.next(), await ben.next();
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "There's a real one https://example.com/motel", id });
    expect(await ben.next()).toMatchObject({ lines: [{ id, words: "There's a real one https://example.com/motel" }] });
    // It comes by itself once it's known.
    expect(await ben.next()).toMatchObject({ lines: [], previews: [{ line: id, url: "https://example.com/motel", title: "A night at a motel", site: "example.com", w: 600, h: 300 }], gone: [] });
    expect((await a.open(a.Cam)).previews).toEqual([]);
    const get = async (d: typeof a.Ana) => (await d.raw("GET", `/api/link/${id}`)).status;
    expect([await get(a.Ben), await get(a.Cam)]).toEqual([200, 404]);
    expect((await a.Ben.raw("GET", `/api/link/${id}`)).headers.get("content-type")).toBe("image/png");
    a.wait(10_000);
    const later = await a.open(a.Cam);
    expect([later.lines.length, later.previews.length, await get(a.Cam)]).toEqual([1, 1, 200]);
    expect(fileNames(a.db)).toEqual(new Set([`links/${id}`]));
    // Changed to go somewhere else, it isn't about that.
    expect(withPreviews(later.lines, later.previews)[0].preview?.title).toBe("A night at a motel");
    expect(withPreviews([{ ...later.lines[0], words: "https://example.com/other" }], later.previews)[0].preview).toBeUndefined();
    await a.Ana.post("/api/talk/unsay", { id });
    expect((await ben.next()).gone).toEqual([id, `p${id}`]);
    expect([await get(a.Ben), all.size]).toEqual([404, 0]);
    // Nothing for one that can't be read, and it never asks this app about its own.
    for (const words of ["https://nothing.example/", `${WEB}/join/abc`, "no link"]) await a.Ana.post("/api/talk/say", { ...a.ep, words });
    await soon();
    expect((await a.open(a.Ana)).previews).toEqual([]);
    expect(asked).toEqual(["https://example.com/motel", "https://nothing.example/"]);
    await cam.close(), await ben.close();
  });

  it("keeps nothing of a link that was taken back while it was being looked at", async () => {
    let found = () => {};
    const { all, files } = bigFiles(), wait = new Promise<void>((done) => (found = done));
    const a = await night({ files, lookAt: async () => (await wait, { title: "Late", site: "example.com", picture: { bytes: PNG, w: 600, h: 300 } }) }), id = "link-link-link-2";
    await a.begin(MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "https://example.com/", id });
    await a.Ana.post("/api/talk/unsay", { id });
    found();
    await new Promise((done) => setTimeout(done, 5));
    expect([all.size, (await a.open(a.Ana)).previews]).toEqual([0, []]);
  });

  it("has no videos where there's nowhere to keep them", async () => {
    const a = await night();
    await a.begin(MIN);
    expect((await a.Ana.state()).videos).toBe(false);
    expect((await a.Ana.raw("PUT", "/api/video/video-video-0001?size=10", {})).status).toBe(404);
    expect(await a.Ana.no("/api/talk/video", { ...a.ep, id: "video-video-0001", frame: JPEG, seconds: 3 })).toContain("Couldn't send that video");
  });

  it("takes a GIF only from KLIPY", async () => {
    const a = await night();
    await a.begin(MIN);
    const gif = { url: "https://static.klipy.com/a.gif", preview: "https://static.klipy.com/b.gif", w: 200, h: 100, title: "popcorn" };
    await a.Ana.post("/api/talk/gif", { ...a.ep, gif });
    expect((await a.open(a.Ben)).lines).toMatchObject([{ words: "", pic: { kind: "gif", url: gif.url } }]);
    expect(await a.Ana.no("/api/talk/gif", { ...a.ep, gif: { ...gif, url: "https://example.com/a.gif" } })).toBe("Pick a GIF.");
  });

  it("throws popcorn at someone, which everyone sees when their own TV gets there", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
    await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 3, to: a.ids.Cam });
    const thrown = { by: a.ids.Ana, to: a.ids.Cam, at: 31 * MIN, words: "", pieces: 3 };
    expect((await a.open(a.Ben)).lines).toMatchObject([thrown]);
    // Not even the one it's thrown at, whose TV is behind.
    expect((await a.open(a.Cam)).lines).toEqual([]);
    expect(JSON.stringify(await a.Cam.state())).not.toContain('"pieces":3');
    a.wait(10_000);
    expect((await a.open(a.Cam)).lines).toMatchObject([thrown]);
    // It stays in the episode, and doesn't hit them on Now as well.
    expect((await a.Cam.state()).hits).toEqual([]);
  });

  it("refuses popcorn thrown at yourself or at someone who isn't in the group, and keeps what was thrown at someone who leaves", async () => {
    const a = await night();
    await a.begin(MIN);
    expect(await a.Ana.no("/api/talk/throw", { ...a.ep, pieces: 1, to: a.ids.Ana })).toContain("someone else");
    for (const to of ["nobody", 3, ""]) expect(await a.Ana.no("/api/talk/throw", { ...a.ep, pieces: 1, to })).toContain("isn't here anymore");
    await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 2, to: a.ids.Dee });
    await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect((await a.open(a.Ana)).lines).toMatchObject([{ pieces: 2, to: null }]);
  });

  it("has what somebody uses heard at its own minute, and by nobody whose TV isn't there yet", async () => {
    const a = await night();
    const wear = (d: typeof a.Ana, hand: Outfit["hand"]) => d.post("/api/me", { outfit: { ...plainOutfit(1), hand } });
    await wear(a.Ana, "soda");
    // There's no minute for it to belong to yet.
    expect(await a.Ana.no("/api/talk/use", a.ep)).toContain("hasn't started yet");
    await a.begin(31 * MIN);
    await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
    await a.Ana.post("/api/talk/use", a.ep);
    const used = { id: expect.any(String), by: a.ids.Ana, to: null, at: 31 * MIN, words: "", pieces: 0, used: "soda" };
    expect((await a.open(a.Ben)).lines).toEqual([used]);
    // It would say that something is happening. They aren't told that there's anything.
    const cam = await a.listen(a.Cam);
    expect((await cam.next()).lines).toEqual([]);
    a.wait(10_000);
    expect((await a.open(a.Cam)).lines).toEqual([used]);
    await cam.close();
    // It's what they had then, whatever they've picked up since.
    await wear(a.Ana, "pizza");
    expect((await a.open(a.Ben)).lines).toEqual([used]);
    // It isn't words, so there's nothing to react to.
    expect(await a.Ben.no("/api/talk/react", { ...a.ep, id: (await a.open(a.Ben)).lines[0].id, what: "wow" })).toBeTruthy();
  });

  it("only uses what does something there, on somebody who's there", async () => {
    const a = await night();
    const wear = (d: typeof a.Ana, hand: Outfit["hand"]) => d.post("/api/me", { outfit: { ...plainOutfit(1), hand } });
    await a.begin(MIN);
    for (const hand of ["none", "remote"] as const) {
      await wear(a.Ana, hand);
      expect(await a.Ana.no("/api/talk/use", a.ep)).toBe("You aren't holding anything that does something here.");
    }
    await wear(a.Ana, "bow-and-arrow");
    for (const to of [a.ids.Dee, "nobody", 4]) await a.Ana.post("/api/talk/use", { ...a.ep, to });
    expect((await a.open(a.Ben)).lines.map((l) => [l.used, l.to])).toEqual([["bow-and-arrow", a.ids.Dee], ["bow-and-arrow", null], ["bow-and-arrow", null]]);
  });

  it("has nothing to read back when all anyone did was use what they were holding", async () => {
    const after = async (more: boolean) => {
      const a = await night();
      await a.Ana.post("/api/me", { outfit: { ...plainOutfit(1), hand: "soda" } });
      await a.begin(MIN);
      await a.Ana.post("/api/talk/use", a.ep);
      if (more) await a.Ben.post("/api/talk/throw", { ...a.ep, pieces: 1 });
      await a.Ana.post("/api/progress", { watched: 5 });
      return (await a.Ana.state()).talked.length;
    };
    expect([await after(false), await after(true)]).toEqual([0, 1]);
  });

  it("keeps the id a phone gives popcorn, so throwing it again throws it once", async () => {
    const a = await night();
    await a.begin(MIN);
    const id = "abcdefghij_-1234";
    for (const d of [a.Ana, a.Ana, a.Dee]) await d.post("/api/talk/throw", { ...a.ep, id, pieces: 3, to: a.ids.Cam });
    const { lines } = await a.open(a.Ben);
    expect(lines.map((l) => [l.by, l.pieces])).toEqual([[a.ids.Ana, 3], [a.ids.Dee, 3]]);
    expect(lines.map((l) => l.id === id)).toEqual([true, false]);
  });

  it("keeps a reaction from a home that's behind until its TV gets there, along with changing it and taking it back", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "It's the sister" });
    const { id } = (await a.open(a.Ana)).lines[0];
    // Ads put Cam and Dee's home a minute behind.
    await a.Dee.post("/api/talk/place", { ...a.ep, by: -MIN });
    const cam = await a.listen(a.Cam);
    await cam.next();
    const react = (d: typeof a.Ana, what: Reaction | null) => d.post("/api/talk/react", { ...a.ep, id, what });
    const on = async (d: typeof a.Ana) => Object.fromEntries(reactionsOn((await a.open(d)).reactions).get(id) ?? []);
    await react(a.Ana, "heart");
    a.wait(10_000);
    await react(a.Ana, "wow");
    a.wait(10_000);
    await react(a.Ana, null);
    expect(await on(a.Ben)).toEqual({});
    await react(a.Ben, "up");
    // Dee said it, so it's hers to react to, but nothing says that anybody else has.
    expect(await on(a.Dee)).toEqual({});
    await react(a.Dee, "down");
    expect(await on(a.Dee)).toEqual({ [a.ids.Dee]: "down" });
    // The first thing Cam's phone is sent since is the next thing Dee says, with nothing in it about any of that.
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "Ads" });
    const h = await cam.next();
    expect(h).toMatchObject({ lines: [{ words: "Ads" }], gone: [], reactions: [] });
    expect(JSON.stringify(h)).not.toMatch(/"(heart|wow|up|down)"/);
    // Then each at its own minute, as it happened.
    const dee = { [a.ids.Dee]: "down" };
    a.wait(40_000);
    expect(await on(a.Cam)).toEqual({ ...dee, [a.ids.Ana]: "heart" });
    a.wait(10_000);
    expect(await on(a.Cam)).toEqual({ ...dee, [a.ids.Ana]: "wow" });
    a.wait(10_000);
    expect(await on(a.Cam)).toEqual({ ...dee, [a.ids.Ben]: "up" });
    await cam.close();
  });

  it("wakes a phone for a reaction at its own minute", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "It's the sister" });
    a.wait(MIN);
    await a.Dee.post("/api/talk/place", { ...a.ep, by: -60 });
    const cam = await a.listen(a.Cam);
    const { lines, reactions } = await cam.next();
    expect([lines.length, reactions]).toEqual([1, []]);
    await a.Ana.post("/api/talk/react", { ...a.ep, id: lines[0].id, what: "wow" });
    a.wait(60);
    expect(await cam.next()).toMatchObject({ lines: [], reactions: [{ by: a.ids.Ana, what: "wow" }] });
    await cam.close();
  });

  it("has one reaction from each person, however often it's sent or changed", async () => {
    const a = await night();
    await a.begin(31 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Hello?" });
    const { id } = (await a.open(a.Ana)).lines[0];
    const ben = await a.listen(a.Ben);
    await ben.next();
    const react = (what: Reaction | null) => a.Ben.post("/api/talk/react", { ...a.ep, id, what });
    await react("haha");
    const [first] = (await ben.next()).reactions;
    expect(first).toMatchObject({ line: id, by: a.ids.Ben, at: 31 * MIN, what: "haha" });
    // At the same moment, one takes the place of the other. The same one again changes nothing.
    await react("haha");
    await react("up");
    expect(await ben.next()).toMatchObject({ gone: [first.id], reactions: [{ what: "up" }] });
    await react(null);
    expect((await ben.next()).reactions).toEqual([]);
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM reactions").get()).toEqual({ n: 0 });
    // Moving the time back doesn't put one before the words it's on, or leave a later one to come back.
    a.wait(MIN);
    await react("heart");
    await a.Ben.post("/api/talk/place", { ...a.ep, by: -MIN });
    await a.Ben.post("/api/talk/place", { ...a.ep, by: -MIN });
    await react("wow");
    expect((await a.open(a.Dee)).reactions).toMatchObject([{ at: 31 * MIN, what: "wow" }]);
    await ben.close();
  });

  it("only takes one of the six, on words that are there, and drops them with the words", async () => {
    const a = await night();
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Popcorn's ready" });
    const { id } = (await a.open(a.Ana)).lines[0];
    const no = (b: object) => a.Dee.no("/api/talk/react", { ...a.ep, id, what: "heart", ...b });
    // While everyone gets ready, it's for anyone to see.
    await a.Dee.post("/api/talk/react", { ...a.ep, id, what: "heart" });
    expect((await a.open(a.Ben)).reactions).toMatchObject([{ line: id, by: a.ids.Dee, at: -1, what: "heart" }]);
    for (const what of ["love", "", 1, undefined]) expect(await no({ what })).toContain("one of the six");
    for (const other of ["nope", 5, null]) expect(await no({ id: other })).toBe("That isn't here anymore.");
    expect(await no({ episode: 6 })).toBe("That isn't here anymore.");
    await a.begin(MIN);
    await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 3 });
    const thrown = (await a.open(a.Ana)).lines.find((l) => l.pieces)!;
    expect(await no({ id: thrown.id })).toBe("That isn't here anymore.");
    const ben = await a.listen(a.Ben);
    const [{ id: on }] = (await ben.next()).reactions;
    await a.Ana.post("/api/talk/unsay", { id });
    expect((await ben.next()).gone.sort()).toEqual([id, on].sort());
    await ben.close();
    // Once they've finished it, it's kept with what's said after the end, so nobody who's still watching finds out that they have.
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "The end" });
    const last = (await a.open(a.Ana)).lines.at(-1)!;
    await a.Dee.post("/api/talk/seen", a.ep);
    await a.Dee.post("/api/talk/react", { ...a.ep, id: last.id, what: "heart" });
    expect((await a.open(a.Dee)).reactions).toMatchObject([{ line: last.id, at: AFTER }]);
    expect((await a.open(a.Ana)).reactions).toEqual([]);
  });

  it("lets someone take back their own words, and nobody else's", async () => {
    const a = await night();
    await a.begin(MIN);
    const ben = await a.listen(a.Ben);
    await ben.next();
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Oops" });
    const { id } = (await ben.next()).lines[0];
    expect(await a.Ben.no("/api/talk/unsay", { id })).toContain("already gone");
    await a.Ana.post("/api/talk/unsay", { id });
    expect(await ben.next()).toMatchObject({ gone: [id], lines: [] });
    await ben.close();
  });

  it("answers something somebody said, never at a minute before it", async () => {
    const a = await night();
    await a.begin(10 * MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "He was already dead" });
    const { id } = (await a.open(a.Ben)).lines[0];
    // Ben's TV turns out to be behind. What he answered is still at the minute of what it's on, or somebody would hear the answer first.
    await a.Ben.post("/api/talk/place", { ...a.ep, by: -MIN });
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "Who?", re: id });
    const cam = (await a.open(a.Cam)).lines;
    expect(cam).toMatchObject([{ id }, { words: "Who?", re: id, at: 10 * MIN }]);
    // Something that isn't there, or in another episode, is left off, so nobody finds out whether it is.
    for (const re of ["nope", 7, null]) await a.Dee.post("/api/talk/say", { ...a.ep, words: "Odd", re });
    expect((await a.open(a.Cam)).lines.filter((l) => l.words === "Odd").map((l) => l.re)).toEqual([undefined, undefined, undefined]);
    // The answer stays when what it's on is taken back.
    await a.Ana.post("/api/talk/unsay", { id });
    const left = (await a.open(a.Cam)).lines.find((l) => l.words === "Who?")!;
    expect(left).not.toHaveProperty("re");
  });

  it("changes words at the minute they were changed, for each home", async () => {
    const a = await night();
    await a.begin(25 * MIN);
    // Three minutes of ads put Ana and Ben's home behind.
    await a.Ben.post("/api/talk/place", { ...a.ep, going: false });
    a.wait(3 * MIN);
    await a.Ben.post("/api/talk/place", { ...a.ep, going: true });
    await a.Dee.post("/api/talk/say", { ...a.ep, words: "Its the sister" });
    a.wait(3 * MIN);
    const cam = await a.listen(a.Cam);
    const [{ id }] = (await cam.next()).lines;
    await a.Dee.post("/api/talk/edit", { ...a.ep, id, words: "It's the brother" });
    expect(await cam.next()).toMatchObject({ lines: [], edits: [{ line: id, words: "It's the brother", at: 31 * MIN }] });
    const now = async (d: typeof a.Ana) => { const h = await a.open(d); return withEdits(h.lines, h.edits).map((l) => [l.words, !!l.edited]); };
    expect(await now(a.Cam)).toEqual([["It's the brother", true]]);
    expect(await now(a.Ben)).toEqual([["Its the sister", false]]);
    a.wait(3 * MIN);
    expect(await now(a.Ben)).toEqual([["It's the brother", true]]);
    // Taking it back takes the change with it.
    await a.Dee.post("/api/talk/unsay", { id });
    expect((await cam.next()).gone).toHaveLength(2);
    await cam.close();
  });

  it("only lets someone change their own words, and only words", async () => {
    const a = await night();
    await a.begin(MIN);
    await a.Ana.post("/api/talk/say", { ...a.ep, words: "Oops" });
    await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 2 });
    const [said, thrown] = (await a.open(a.Ana)).lines;
    const no = (d: typeof a.Ana, id: unknown, words: unknown = "Hi") => d.no("/api/talk/edit", { ...a.ep, id, words });
    for (const [d, id] of [[a.Ben, said.id], [a.Ana, thrown.id], [a.Ana, "nope"], [a.Ana, null]] as const) expect(await no(d, id)).toBe("That isn't here anymore.");
    expect(await no(a.Ana, said.id, " ")).toContain("Type something to say");
    expect(await no(a.Ana, said.id, "x".repeat(141))).toContain("under 140 characters");
    // The same words again isn't a change, and neither is changing them back at the same minute.
    await a.Ana.post("/api/talk/edit", { ...a.ep, id: said.id, words: " Oops " });
    await a.Ana.post("/api/talk/edit", { ...a.ep, id: said.id, words: "Oh" });
    await a.Ana.post("/api/talk/edit", { ...a.ep, id: said.id, words: "Oops" });
    expect((await a.open(a.Ana)).edits).toEqual([]);
  });

  describe("after the end", () => {
    const over = async () => {
      const a = await night();
      await a.begin(44 * MIN);
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "Wait for it" });
      await a.Ana.post("/api/talk/seen", a.ep);
      return a;
    };
    it("goes on for whoever has finished, and nobody else is told that it does", async () => {
      const a = await over();
      const cam = await a.listen(a.Cam);
      await cam.next();
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "So it was the sister all along" });
      await a.Ben.post("/api/talk/say", { ...a.ep, words: "x".repeat(MOST_AFTER) });
      expect(await a.Ben.no("/api/talk/say", { ...a.ep, words: "x".repeat(MOST_AFTER + 1) })).toContain("under 1,000 characters");
      const mine = await a.open(a.Ana);
      expect(mine.lines.map((l) => [l.at === AFTER, l.on])).toEqual([[false, undefined], [true, "2026-12-03"], [true, "2026-12-03"]]);
      expect(mine.finished.sort()).toEqual([a.ids.Ana, a.ids.Ben].sort());
      // Cam's home is still watching. Neither their phones nor the rest of the app say that there's anything.
      expect(await a.open(a.Cam)).toMatchObject({ done: false, finished: [], lines: [{ words: "Wait for it" }] });
      expect((await a.Cam.state()).chat).toBeNull();
      expect(await a.Cam.no("/api/talk/say", { ...a.ep, words: "x".repeat(141) })).toContain("under 140 characters");
      // The next thing Cam's phone hears is the answer to rolling the credits, with all of it.
      await a.Cam.post("/api/talk/seen", a.ep);
      const h = await cam.next();
      expect(h.done).toBe(true);
      expect(h.lines.map((l) => l.at)).toEqual([AFTER, AFTER]);
      expect(h.finished).toHaveLength(4);
      await cam.close();
      // It has no minute to throw popcorn at.
      expect(await a.Ana.no("/api/talk/throw", { ...a.ep, pieces: 2 })).toBe("You've finished this one.");
    });
    it("shows how loud it got only to whoever has seen it, and never what was said since", async () => {
      const a = await night();
      const loud = async (d: typeof a.Ana) => (await d.call("GET", `/api/titles/${a.ep.title}/loud`)).body;
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "Is everyone here" });
      await a.begin(10 * MIN);
      await a.Ben.post("/api/talk/say", { ...a.ep, words: "Who left the lamp on" });
      a.wait(20 * MIN);
      await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 3 });
      a.wait(1000);
      await a.Ben.post("/api/talk/say", { ...a.ep, words: "NO" });
      a.wait(14 * MIN);
      expect(await loud(a.Ana)).toEqual([]);
      await a.Ana.post("/api/talk/seen", a.ep);
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "All along" });
      expect(await loud(a.Ana)).toEqual([{ episode: 5, much: 3, at: 30 * MIN, said: { by: a.ids.Ben, words: "NO" } }]);
      // Cam's home is still watching, so nothing says that there's anything.
      expect(await loud(a.Cam)).toEqual([]);
      await a.Cam.post("/api/talk/seen", a.ep);
      expect(await loud(a.Dee)).toHaveLength(1);
    });
    it("isn't sent to a page from before there was any", async () => {
      const a = await over();
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "All along" });
      const old = await a.listen(a.Ana, a.ep, false);
      expect((await old.next()).lines.map((l) => l.words)).toEqual(["Wait for it"]);
      await old.close();
    });
    it("tells nobody who's partway through that somebody has been talking about it since", async () => {
      const a = await night();
      await a.begin(8 * MIN);
      await a.Cam.post("/api/talk/place", { ...a.ep, going: false });
      a.wait(36 * MIN);
      await a.Ana.post("/api/together/pause");
      await a.Ana.post("/api/progress", { watched: 5 });
      a.go("2026-12-06T22:00:00Z");
      // Only what's said after the end, days later: Cam has the same as before anybody said it.
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "Still thinking about it" });
      expect((await a.Cam.state()).talked).toEqual([]);
      expect((await a.Ben.state()).talked).toMatchObject([{ on: "2026-12-06", done: true }]);
    });
    it("is on Now until the next one starts, with how much of it is new", async () => {
      const a = await over();
      const chat = async (d: typeof a.Ana) => (await d.state()).chat;
      expect(await chat(a.Ben)).toEqual({ ...a.ep, fresh: 0 });
      a.wait(1000);
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "One" });
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "Two" });
      expect([await chat(a.Ana), await chat(a.Ben)]).toEqual([{ ...a.ep, fresh: 0 }, { ...a.ep, fresh: 2 }]);
      expect((await a.Ben.post("/api/talk/caught-up", a.ep)).chat).toMatchObject({ fresh: 0 });
      a.wait(1000);
      await a.Ana.post("/api/talk/say", { ...a.ep, words: "Three" });
      expect(await chat(a.Ben)).toMatchObject({ fresh: 1 });
      // Logging it changes nothing, and neither does getting ready for the next one. Pressing play does.
      await a.Ana.post("/api/together/pause");
      await a.Ana.post("/api/progress", { watched: 5 });
      expect(await chat(a.Ben)).toMatchObject({ fresh: 1 });
      for (const d of [a.Ana, a.Cam]) await a.ready(d, 0, 6);
      expect(await chat(a.Ben)).toBeNull();
    });
    it("is there for a while once the show is over, and until there's a night for something else", async () => {
      const a = await night();
      await a.begin(44 * MIN);
      await a.Ana.post("/api/together/pause");
      await a.Ana.post("/api/progress", { watched: 10 });
      const chat = async () => (await a.Ana.state()).chat;
      expect(await chat()).toEqual({ ...a.ep, fresh: 0 });
      a.go("2026-12-16T22:00:00Z");
      expect(await chat()).toEqual({ ...a.ep, fresh: 0 });
      a.go("2026-12-19T22:00:00Z");
      expect(await chat()).toBeNull();
    });
  });

  it("isn't there for another group, a game or an episode that isn't in the season", async () => {
    const a = await night();
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    expect(await a.open(x)).toBeNull();
    expect((await a.device().raw("GET", `/api/talk/live?title=${a.ep.title}&episode=5`)).status).toBe(401);
    for (const path of ["say", "throw", "guess", "place", "alone", "seen"]) {
      expect((await x.call("POST", `/api/talk/${path}`, { ...a.ep, words: "Hi", pieces: 1 })).status, path).toBe(404);
      expect((await a.Ana.call("POST", `/api/talk/${path}`, { ...a.ep, episode: 11, words: "Hi" })).status, path).toBe(404);
    }
    const game = (await a.Ana.post("/api/titles", { kind: "game", name: "Quips", to: "shelf" })).shelf[0].id;
    expect(await a.Ana.no("/api/talk/guess", { title: game, words: "Hi" })).toContain("isn't here anymore");
  });

  describe("notifications from it", () => {
    /** Everyone has them on, on something that isn't open. */
    const quiet = async () => {
      const a = await night();
      for (const [name, d] of [["Ana", a.Ana], ["Ben", a.Ben], ["Cam", a.Cam], ["Dee", a.Dee]] as const) await d.post("/api/push/on", { endpoint: `https://push.example/${name}`, keys: { p256dh: "p", auth: "a" } });
      const line = async (d: typeof a.Ana, words: string, re?: string, ep = a.ep) => {
        const id = `${words.replace(/\W/g, "").slice(0, 12)}-${Math.random().toString(36).slice(2, 5)}`.padEnd(16, "0").slice(0, 16);
        await d.post("/api/talk/say", { ...ep, words, id, re });
        return id;
      };
      /** What's been sent since the last time this was asked, as "Cam: Ana replied to you: Yes". */
      const sent = async () => {
        await new Promise((done) => setImmediate(done));
        const all = a.push.sent.splice(0);
        urls = [...new Set(all.map((x) => x.push.url))];
        return all.map(({ to, push }) => `${to.split("/").pop()}: ${push.title}: ${push.body}`).sort();
      };
      /** Where those go. */
      let urls: string[] = [];
      return { ...a, line, sent, urls: () => urls };
    };

    it("are every message during a show, once that person's own TV gets there", async () => {
      const a = await quiet();
      await a.begin(10 * MIN);
      await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
      const first = await a.line(a.Cam, "Who is that");
      expect(await a.sent()).toEqual(["Ana: Cam, on episode 5: Who is that", "Ben: Cam, on episode 5: Who is that", "Dee: Cam, on episode 5: Who is that"]);
      a.wait(1000);
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      try {
        await a.line(a.Ana, "Her sister", first);
        // Cam's TV isn't there yet (Dee watches on it too), and saying that there's something would be a clue as well.
        vi.advanceTimersByTime(9_990);
        expect(await a.sent()).toEqual(["Ben: Ana, on episode 5: Her sister"]);
        a.wait(10_000);
        vi.advanceTimersByTime(20);
      } finally {
        vi.useRealTimers();
      }
      expect(await a.sent()).toEqual(["Cam: Ana replied to you: Her sister", "Dee: Ana, on episode 5: Her sister"]);
      expect(a.urls()).toEqual([`${WEB}/together`]);
      // Once, and nobody hears about what they said themselves.
      a.wait(60_000);
      await a.line(a.Cam, "Oh right", first);
      expect((await a.sent()).filter((x) => x.startsWith("Cam:"))).toEqual([]);
      // It's no use by email.
      await a.deliver();
      expect(a.mailer.sent.map((m) => m.subject).filter((x) => x.includes("replied"))).toEqual([]);
    });

    it("don't come while the chat is open, or for what's been taken back, and say what it says now", async () => {
      const a = await quiet();
      await a.begin(10 * MIN);
      const first = await a.line(a.Cam, "Who is that");
      await a.sent();
      /** What Cam is sent. */
      const cams = async () => (await a.sent()).filter((x) => x.startsWith("Cam:"));
      const cam = await a.listen(a.Cam);
      await cam.next();
      await a.line(a.Ana, "Her sister", first);
      expect((await cam.next()).lines).toMatchObject([{ words: "Her sister" }]);
      await cam.close();
      await new Promise((done) => setTimeout(done, 5));
      expect(await cams()).toEqual([]);
      // Having another one open doesn't count.
      const other = await a.listen(a.Cam, { ...a.ep, episode: 4 });
      await a.line(a.Ana, "Or her twin", first);
      expect(await cams()).toEqual(["Cam: Ana replied to you: Or her twin"]);
      await other.close();
      await a.Cam.post("/api/talk/place", { ...a.ep, by: -10_000 });
      const wrong = await a.line(a.Ana, "It's her mom", first), typo = await a.line(a.Ben, "Hre mom", first);
      await a.Ana.post("/api/talk/unsay", { id: wrong });
      await a.Ben.post("/api/talk/edit", { ...a.ep, id: typo, words: "Her mom" });
      a.wait(10_000);
      await a.Dee.post("/api/talk/throw", { ...a.ep, pieces: 1 });
      expect(await cams()).toEqual(["Cam: Ben replied to you: Her mom"]);
    });

    it("don't pile up for somebody who missed the night", async () => {
      const a = await quiet();
      await a.Dee.post(`/api/nights/${(await a.Dee.state()).night!.id}/rsvp`, { can: false });
      await a.begin(10 * MIN);
      await a.sent();
      await a.line(a.Ana, "Who is that");
      expect((await a.sent()).map((x) => x.split(":")[0])).toEqual(["Ben", "Cam"]);
      expect(a.db.prepare("SELECT COUNT(*) AS n FROM pings WHERE person_id = ?").get(a.ids.Dee)).toEqual({ n: 0 });
    });

    it("are everything after the end, for whoever has finished it", async () => {
      const a = await quiet();
      await a.begin(40 * MIN);
      const first = await a.line(a.Cam, "Who is that");
      await a.sent();
      // One tap is for a home.
      await a.Ana.post("/api/talk/seen", a.ep);
      const re = await a.line(a.Ana, "That ending", first);
      expect(await a.sent()).toEqual(["Ben: Ana, on episode 5: That ending"]);
      expect(a.urls()).toEqual([`${WEB}/after/${a.ep.title}/5`]);
      await a.Cam.post("/api/talk/seen", a.ep);
      // What was said before that is there to read, and isn't sent all at once.
      expect(await a.sent()).toEqual([]);
      await a.line(a.Dee, "Wow ".repeat(80).trim(), re);
      const all = await a.sent();
      expect(all.map((x) => x.slice(0, 32))).toEqual(["Ana: Dee, on episode 5: Wow Wow ", "Ben: Dee, on episode 5: Wow Wow ", "Cam: Dee, on episode 5: Wow Wow "]);
      expect(all[0].endsWith("…") && all[0].length < 240).toBe(true);
      // Nor is a reply that was waiting for somebody's TV, once the credits have shown them all of it.
      const c = await quiet();
      await c.begin(40 * MIN);
      const asked = await c.line(c.Cam, "Who is that");
      await c.sent();
      await c.Cam.post("/api/talk/place", { ...c.ep, position: 20 * MIN });
      await c.line(c.Ana, "Her sister", asked);
      c.wait(2 * MIN);
      await c.Cam.post("/api/talk/seen", c.ep);
      expect((await c.sent()).filter((x) => x.startsWith("Cam:"))).toEqual([]);
      expect(c.db.prepare("SELECT COUNT(*) AS n FROM pings WHERE person_id = ?").get(c.ids.Cam)).toEqual({ n: 0 });
      // One from somebody who's still watching comes right away.
      await c.line(c.Ana, "Or her twin", asked);
      expect((await c.sent()).filter((x) => x.startsWith("Cam:"))).toEqual(["Cam: Ana replied to you: Or her twin"]);
      // Not to somebody in the middle of another one.
      await a.Ben.post("/api/talk/alone", { ...a.ep, episode: 4 });
      await a.line(a.Dee, "Ready for six");
      expect(await a.sent()).toEqual(["Ana: Dee, on episode 5: Ready for six", "Cam: Dee, on episode 5: Ready for six"]);
    });

    it("can each be turned off, and are only for whoever is in the group", async () => {
      const a = await quiet();
      expect((await a.Ana.state()).me).toMatchObject({ pushOn: true, pings: { replies: true, after: true } });
      const riley = a.device();
      await riley.post((await a.Ana.state()).night!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: a.ids.Ana });
      a.push.sent = [];
      await a.begin(10 * MIN);
      const theirs = await a.line(riley, "Who is that"), first = await a.line(a.Cam, "Good question");
      await a.line(a.Ana, "Her sister", theirs);
      // A guest gets none, and what they say is sent like anyone's.
      expect((await a.sent()).filter((x) => x.startsWith("Cam:"))).toEqual(["Cam: Ana, on episode 5: Her sister", "Cam: Riley, on episode 5: Who is that"]);
      expect((await a.Cam.post("/api/me", { pingReplies: false })).me.pings).toEqual({ replies: false, after: true });
      await a.line(riley, "Not her sister", first);
      expect((await a.sent()).filter((x) => x.startsWith("Cam:"))).toEqual([]);
      expect((await a.Ben.post("/api/me", { pingAfter: false })).me.pings).toEqual({ replies: true, after: false });
      await a.Ana.post("/api/talk/seen", a.ep);
      await a.Cam.post("/api/talk/seen", a.ep);
      await a.line(a.Ana, "That ending");
      expect(await a.sent()).toEqual(["Cam: Ana, on episode 5: That ending", "Dee: Ana, on episode 5: That ending"]);
      expect((await a.Ana.state()).me.emails).toBe(false);
    });

    it("reach the iPhone app too, until it's gone from the phone", async () => {
      const a = await night(), iphone = "ab".repeat(32);
      expect((await a.Cam.state())).toMatchObject({ pushApp: true, me: { pushOn: false } });
      expect(await a.Cam.no("/api/push/on", { iphone: "nope" })).toContain("Couldn't turn on notifications");
      expect((await a.Cam.post("/api/push/on", { iphone })).me.pushOn).toBe(true);
      await a.begin(10 * MIN);
      const say = async (words: string) => {
        await a.Cam.post("/api/talk/say", { ...a.ep, words: "Who is that", id: "cam-cam-cam-cam1" });
        await a.Ana.post("/api/talk/say", { ...a.ep, words, re: "cam-cam-cam-cam1" });
        await new Promise((done) => setTimeout(done, 5));
        return a.push.sent.splice(0).map((x) => [x.to, x.push.body]);
      };
      expect(await say("Her sister")).toEqual([[iphone, "Her sister"]]);
      // Apple said which of its services this one is from, so the next one goes there first.
      expect(a.db.prepare("SELECT test FROM iphones").get()).toEqual({ test: 1 });
      // It's somebody else's now.
      await a.Dee.post("/api/push/on", { iphone });
      expect([(await a.Cam.state()).me.pushOn, (await a.Dee.state()).me.pushOn, await say("Her twin")]).toEqual([false, true, [[iphone, "Her twin"]]]);
      await a.Cam.post("/api/push/off", { iphone });
      expect((await a.Dee.state()).me.pushOn).toBe(true);
      await a.Cam.post("/api/push/on", { iphone });
      a.push.gone.add(iphone);
      expect([await say("Her mom"), (await a.Cam.state()).me.pushOn]).toEqual([[], false]);
    });
  });

  it("stops a flood", async () => {
    const a = await night();
    await a.begin(MIN);
    for (let i = 0; i < 90; i++) await a.Ana.post("/api/talk/throw", { ...a.ep, pieces: 1 });
    expect(await a.Ana.no("/api/talk/say", { ...a.ep, words: "Hi" })).toContain("Wait a minute");
    await a.Ben.post("/api/talk/say", { ...a.ep, words: "Hi" });
  });
});
