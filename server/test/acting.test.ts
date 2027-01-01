import { describe, expect, it } from "vitest";
import { AGAIN, CROWD, MOST_STUCK, TOGETHER, type Uproar, actOf, drawnAs, keptOff, onlyEmoji, pieceKey, rainOf, stuckOn, uproars, worksHere, louder } from "../../shared/acting.ts";
import type { Outfit } from "../../shared/outfit.ts";
import { AFTER, BEFORE, type Line, MOST_WORDS, moments, toRead } from "../../shared/talk.ts";
import { TAKES, trickOf } from "../../shared/tricks.ts";

const MIN = 60_000;
const says = (id: string, by: string, at: number, words: string = id): Line => ({ id, by, at, words, pieces: 0, to: null });
const throws = (id: string, by: string, at: number, pieces = 1, to: string | null = null): Line => ({ id, by, at, words: "", pieces, to });
const uses = (id: string, by: string, at: number, used: Outfit["hand"]): Line => ({ id, by, at, words: "", pieces: 0, to: null, used });

describe("how something is said", () => {
  it("is in the words", () => {
    const how = (all: string[]) => all.map(actOf);
    expect(how(["WHAT IS THAT", "RUN", "no way!!", "He WHAT?!", "WHY IS THE ICE MACHINE ON"])).toEqual(["shout", null, "shout", "shout", "shout"]);
    // A laugh in something long is still heard, but the words are drawn like any others, or nobody could read them at a glance.
    const long = "hahaha who is that guy, he looks exactly like somebody I know";
    expect([actOf(long), drawnAs(long), drawnAs("Hahahaha stop"), drawnAs("NO WAY DID THEY JUST DO THAT AGAIN TO ALL OF THEM AT ONCE")]).toEqual(["laugh", null, "laugh", "shout"]);
    expect(how(["haha", "Hahahaha stop", "HAHAHA", "bahaha", "lol", "LMAO", "I can't 😂"])).toEqual(Array(7).fill("laugh"));
    expect(how(["aww", "Awwww look at him", "the dog ❤️"])).toEqual(["love", "love", "love"]);
    expect(how(["nooooo", "Sooo good", "whaaaat"])).toEqual(["drawn", "drawn", "drawn"]);
  });
  it("is plain for nearly everything", () => {
    for (const x of ["It was the dog", "OK", "HBO", "I know", "A TV", "Ha", "He has a hat", "Shall we?", "1999", "...", "That's awful", "Hello", "Same!", "它在动", `${"So here's what I think. ".repeat(9).slice(0, MOST_WORDS)}!!`]) expect([x, actOf(x)]).toEqual([x, null]);
  });
});

it("draws one to three emoji big, and nothing with words in it", () => {
  for (const x of ["😱", "❤️", "👍🏽", "👨‍👩‍👧‍👦", "🇺🇸", "🏳️‍🌈", "❤️‍🔥", "1️⃣", "😱🍿", "😂 😂 😂"]) expect([x, onlyEmoji(x)]).toEqual([x, true]);
  for (const x of ["😂😂😂😂", "ok 😂", "12", "#", "™", "", "!!", "https://example.com"]) expect([x, onlyEmoji(x)]).toEqual([x, false]);
});

it("only uses what does something here", () => {
  expect((["none", "remote", "soda", "machete", "coconut", "flare-gun"] as const).map(worksHere)).toEqual([false, false, true, true, true, true]);
});

describe("popcorn that somebody had something up against", () => {
  const up = uses("u", "b", MIN, "coconut"), long = TAKES[trickOf("coconut")] * 1000;
  it("is kept off them for as long as it's up", () => {
    const kept = (at: number, to: string | null = "b", lines = [up]) => keptOff({ to, at }, lines);
    expect([kept(MIN - 1), kept(MIN), kept(MIN + long - 1), kept(MIN + long)]).toEqual([false, true, true, false]);
    // Not off anyone else, or by something that doesn't keep anything off.
    expect([kept(MIN, "a"), kept(MIN, null), kept(MIN, "b", [uses("u", "b", MIN, "soda")]), kept(MIN, "b", [])]).toEqual([false, false, false, false]);
  });
});

describe("everyone going off at once", () => {
  const three = (at = 0, ids = "xyz") => [says(ids[0], "a", at, "NO WAY"), throws(ids[1], "b", at + 4000), says(ids[2], "c", at + 8000, "hahaha")];
  it("takes three people being loud close together", () => {
    expect(uproars(three())).toEqual([{ id: "z", at: 8000, by: ["a", "b", "c"] }]);
    // However it's sorted, because phones hear things in different orders.
    expect(uproars(three().reverse())).toEqual(uproars(three()));
    expect(uproars([says("x", "a", 0, "NO WAY"), throws("y", "b", 4000), says("z", "c", 4001 + TOGETHER, "hahaha")])).toEqual([]);
    expect(uproars([says("w", "a", 0, "WHAT"), ...three().slice(0, CROWD - 1)])).toEqual([]);
  });
  it("isn't set off by plain words, by what they're holding, or before it starts", () => {
    expect(uproars([says("x", "a", 0, "Oh"), throws("y", "b", 0), says("z", "c", 0, "hahaha")])).toEqual([]);
    expect(uproars([uses("x", "a", 0, "soda"), throws("y", "b", 0), says("z", "c", 0, "hahaha")])).toEqual([]);
    for (const at of [BEFORE, AFTER]) expect(uproars(three().map((l) => ({ ...l, at })))).toEqual([]);
  });
  it("doesn't come again right away", () => {
    const soon = uproars([...three(), ...three(30_000, "def"), ...three(8000 + AGAIN, "ghi")]);
    expect(soon.map((u) => u.id)).toEqual(["z", "i"]);
  });
});

describe("letters that go on and on", () => {
  const sizes = (word: string) => louder(word).map((x) => (typeof x === "string" ? x : x.map((g) => g.size)));
  it("are each bigger than the one before, and end bigger when there are more", () => {
    const [start, run] = sizes("nooo") as [string, number[]];
    expect(start).toBe("n");
    expect(run[0]).toBe(1);
    expect(run[1]).toBeGreaterThan(run[0]!);
    expect(run[2]).toBeCloseTo(1.65);
    expect((sizes("nooooo")[1] as number[]).at(-1)).toBeGreaterThan(run[2]!);
    expect((sizes("n" + "o".repeat(60))[1] as number[]).at(-1)).toBeCloseTo(2.1);
  });
  it("are every run there is, in capitals too, and the rest is left as it was", () => {
    const text = (word: string) => louder(word).map((x) => (typeof x === "string" ? x : `[${x.map((g) => g.c).join("")}]`)).join("");
    expect(text("Sooooooo")).toBe("S[ooooooo]");
    expect(text("YESSS!!!NOOo")).toBe("YE[SSS]!!!N[OOo]");
    expect(text("good...")).toBe("good...");
    expect(louder("")).toEqual([]);
  });
});

describe("popcorn that sticks", () => {
  const on = (lines: Line[], all: Uproar[] = []) => Object.fromEntries([...stuckOn(lines, all)].map(([id, x]) => [id, x.map((s) => s.key)]));
  it("is on the last thing they'd said when it hit them", () => {
    const lines = [says("one", "b", 0), says("two", "b", 5000), throws("t", "a", 6000, 2, "b"), says("three", "b", 7000)];
    expect(on(lines)).toEqual({ two: [pieceKey("t", 0), pieceKey("t", 1)] });
    expect(stuckOn(lines, []).get("two")![0]).toEqual({ key: pieceKey("t", 0), from: "t", by: "a" });
  });
  it("needs something to be on that wasn't said long ago, and room on it", () => {
    expect(on([throws("t", "a", 0, 2, "b")])).toEqual({});
    expect(on([says("one", "b", 0), throws("t", "a", 5 * MIN, 2, "b")])).toEqual({});
    expect(on([says("one", "b", 0), throws("t", "a", 1000, 12, "b")]).one).toHaveLength(MOST_STUCK);
    // Said while everyone was getting ready.
    expect(on([says("one", "b", BEFORE), throws("t", "a", 2000, 1, "b")])).toEqual({ one: [pieceKey("t", 0)] });
  });
  it("isn't what went up in the air, or was kept off them", () => {
    expect(on([says("one", "b", 0), throws("t", "a", 1000, 3)])).toEqual({});
    expect(on([says("one", "b", 0), uses("u", "b", 1000, "coconut"), throws("t", "a", 2000, 3, "b")])).toEqual({});
  });
  it("comes down on the last few things when everyone goes off, from whoever was loud", () => {
    const lines = [...Array.from({ length: 9 }, (_, i) => says(`s${i}`, "abc"[i % 3], i * 100)), says("x", "a", 2000, "NO WAY"), throws("y", "b", 3000), says("z", "c", 4000, "hahaha")];
    const all = uproars(lines), rain = stuckOn(lines, all);
    expect([...rain.keys()].sort()).toEqual(["s5", "s6", "s7", "s8", "x", "z"]);
    expect(new Set([...rain.values()].flat().map((s) => s.by))).toEqual(new Set(["a", "b", "c"]));
    expect([...rain.values()].flat().every((s) => s.from === rainOf(all[0]))).toBe(true);
    // The same on every phone, and none without it.
    expect(stuckOn([...lines].reverse(), all)).toEqual(rain);
    expect(on(lines)).toEqual({});
  });
  it("never moves to something that's said later", () => {
    const lines = [says("one", "b", 0), throws("t", "a", 1000, 3, "b")], before = on(lines);
    expect(on([...lines, says("two", "b", 2000), throws("u", "a", 3000, 1, "b")])).toMatchObject(before);
  });
});

it("leaves what somebody was holding out of reading it back", () => {
  const lines = [says("one", "b", 0), uses("u", "b", 5 * MIN, "soda"), throws("t", "a", 6 * MIN)];
  expect(toRead(lines).map((l) => l.id)).toEqual(["one", "t"]);
  expect(moments([uses("u", "b", 5 * MIN, "soda")])).toEqual(moments([]));
});
