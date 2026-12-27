import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { GAP, ITEM_FEELS, PLAY, REACTION_FEELS, TAPS, TICK, TRICK_FEELS, type Tap, countFeel, hitTap, isStronger } from "../../shared/buzz.ts";
import { KNOCK } from "../../shared/hat.ts";
import { type Outfit, PARTS } from "../../shared/outfit.ts";
import { type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { TAKES, WHEN, trickOf } from "../../shared/tricks.ts";

// What a phone does under a finger, in the iPhone app.

/** Two people beside each other. Whoever is looking is Ana. */
function start(hand: Outfit["hand"] = "none", { still = false, hat = "cap" as Outfit["hat"] } = {}) {
  const felt: { at: number; tap: Tap }[] = [];
  let at = 0;
  const t = new Toss({ random: seeded(1), feel: (tap) => felt.push({ at, tap }) });
  [t.still, t.catches] = [still, 0];
  t.seat(["ana", "ben"].map((id): Seated => ({ id, me: id === "ana", hand, mood: "in", hat, body: "box", shape: "mound", flavor: "butter", print: "none" as Seated["print"], face: "none" as Seated["face"] })));
  t.place({ w: 390, floor: 700, shelf: null, boxes: new Map([["ana", { x: 40, y: 400, k: 81 / WIDE }], ["ben", { x: 230, y: 400, k: 81 / WIDE }]]) });
  const run = (seconds: number) => {
    for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), (at += 1 / 60));
  };
  const hit = (to: string, vx: number, vy: number, [x, y] = [14, 100]) => t.replay({ of: `x ${to}`, by: null, from: null, to, popped: true, flavor: "butter", hit: { x, y, vx, vy } });
  return { t, felt, run, hit, taps: () => felt.map((f) => f.tap) };
}

describe("popcorn that hits your box", () => {
  it("is a light tap, and a harder one for a hard throw", () => {
    expect(hitTap(KNOCK * 0.6)).toBe("light");
    expect(isStronger(hitTap(KNOCK * 1.5), hitTap(KNOCK * 0.6))).toBe(true);
    const soft = start(), hard = start();
    soft.hit("ana", 500, 0);
    hard.hit("ana", 1900, 0);
    for (const one of [soft, hard]) one.run(1.2);
    expect(soft.felt[0].tap).toBe("light");
    expect(hard.felt[0].tap).toBe("rigid");
  });
  it("is one tap for a piece that rattles between two boxes side by side", () => {
    let rattled = 0;
    for (let seed = 0; seed < 20; seed++) {
      const felt: number[] = [];
      let at = 0;
      const t = new Toss({ random: seeded(seed), feel: () => felt.push(at) });
      t.seat(["ana", "ben"].map((id): Seated => ({ id, me: id === "ana", hand: "none", mood: "in", hat: "none", body: "box", shape: "mound", flavor: "butter", print: "none" as Seated["print"], face: "none" as Seated["face"] })));
      t.place({ w: 390, floor: 700, shelf: null, boxes: new Map([["ana", { x: 102, y: 189, k: 81 / WIDE }], ["ben", { x: 200, y: 189, k: 81 / WIDE }]]) });
      const ana = t.tubs.get("ana")!;
      t.replay({ of: "x", by: "ben", from: null, to: "ana", popped: true, flavor: "butter", hit: { x: 4, y: 86, vx: 920, vy: 40 } });
      // Every time it hits her box is another moment that it looks hurt for.
      let hurt = ana.ouchTill, hits = 0;
      for (; at < 0.55; at += 1 / 60) (t.tick(1 / 60), ana.ouchTill !== hurt && ((hurt = ana.ouchTill), hits++));
      if (hits > 1) rattled++;
      expect(felt).toHaveLength(1);
    }
    expect(rattled).toBeGreaterThan(0);
  });
  it("isn't felt when it hits somebody else", () => {
    const { felt, hit, run } = start();
    hit("ben", 500, 0);
    run(0.8);
    expect(felt).toEqual([]);
  });
  it("is felt for each that was thrown while they were away", () => {
    const { t, felt, run } = start("none", { hat: "none" });
    t.arrive("ana", 0, "butter");
    run(2);
    expect(felt.length).toBeGreaterThan(0);
  });
});

/** The side of the cap, in the units of the drawing. */
const HAT: [number, number] = [32, -5];

describe("a hat that comes off", () => {
  it("is a thump when it's your own", () => {
    const { t, taps, hit, run } = start();
    hit("ana", 1900, 0, HAT);
    run(1);
    expect(t.tubs.get("ana")!.hat.on).toBe(false);
    expect(taps()).toContain("heavy");
  });
  it("isn't when somebody else knocked somebody else's off", () => {
    const { t, felt, hit, run } = start();
    hit("ben", 1900, 0, HAT);
    run(0.8);
    expect(t.tubs.get("ben")!.hat.on).toBe(false);
    expect(felt).toEqual([]);
  });
  it("is when you threw what did it", () => {
    const { t, felt } = start();
    // Pulled out of Ana's box, held up, and swung at the hat on Ben's.
    let at = 0;
    t.press(1, 79, 407, at, false, { box: "ana" });
    t.move(1, 79, 340, (at += 100));
    for (let x = 90; x < 200; x += 8) (t.move(1, x, 388, (at += 16)), t.tick(1 / 60));
    for (let x = 200; x < 330; x += 32) (t.move(1, x, 388, (at += 16)), t.tick(1 / 60));
    expect(t.tubs.get("ben")!.hat.on).toBe(false);
    expect(felt.map((f) => f.tap)).toEqual(["heavy"]);
  });
});

describe("a tap on what a box is holding", () => {
  const hands = PARTS.hand.map((h) => h.id).filter((h) => h !== "none");
  it.each(hands)("is felt, and never after it's over: %s", (hand) => {
    const { t, felt, run } = start(hand, { hat: "none" });
    expect(t.use("ana")).toBe("on");
    run(0.02);
    if (trickOf(hand) === "remote") t.play();
    run(8);
    expect(felt.length).toBeGreaterThan(0);
    for (const { tap } of felt) expect(TAPS).toContain(tap);
  });
  it("comes as the thing happens", () => {
    const { t, felt, run } = start("flare-gun");
    t.use("ana");
    run(1);
    expect(felt[0].tap).toBe("heavy");
    expect(felt[0].at).toBeCloseTo(WHEN.flare, 1);
  });
  it("is felt whoever's box it is, and only on the phone it was tapped on", () => {
    const mine = start("flare-gun", { hat: "none" }), theirs = start("flare-gun", { hat: "none" });
    mine.t.use("ben");
    theirs.t.follow("ben", true);
    for (const one of [mine, theirs]) one.run(1);
    expect(mine.taps()).toContain("heavy");
    expect(theirs.felt).toEqual([]);
  });
  it("waits while a remote has stopped everything", () => {
    const { t, felt, run } = start("soda");
    t.use("ana");
    run(0.3);
    const before = felt.length;
    t.paused = "ben";
    run(3);
    expect(felt.length).toBe(before);
    t.play();
    run(1);
    expect(felt.length).toBeGreaterThan(before);
  });
  it("clicks for a remote that starts it all again", () => {
    const { t, taps, run } = start("remote");
    t.use("ana");
    run(0.5);
    expect(t.paused).toBe("ana");
    expect(t.use("ana")).toBe("off");
    expect(taps()).toEqual(["rigid", "rigid"]);
  });
  it("bangs at the balloon's third", () => {
    const { t, taps, run } = start("balloon", { hat: "none" });
    for (let i = 0; i < 3; i++) (t.use("ana"), run(0.5));
    expect(taps().slice(0, 4)).toEqual(["soft", "soft", "soft", "heavy"]);
  });
  it("lands after a jump, for whoever made everybody jump", () => {
    const mine = start("controller"), theirs = start("controller");
    mine.t.use("ana");
    theirs.t.follow("ben", true);
    for (const one of [mine, theirs]) one.run(1.5);
    expect(mine.taps()).toEqual(["rigid", "medium"]);
    expect(theirs.felt).toEqual([]);
  });
  it("beats twice with the big heart, however often the goblets clink meanwhile", () => {
    const { t, taps, run } = start("just-married");
    t.use("ana");
    run(0.7);
    t.use("ana");
    run(4);
    expect(taps().filter((x) => x === "medium")).toHaveLength(2);
  });
  it("is one tap with less motion, where the rest of it isn't shown", () => {
    const { t, felt, run } = start("soda", { still: true });
    t.use("ana");
    run(3);
    expect(felt).toHaveLength(1);
  });
  it("has nothing to feel twice at once", () => {
    for (const feel of [...Object.values(TRICK_FEELS), ...Object.values(ITEM_FEELS), ...Object.values(REACTION_FEELS), PLAY])
      feel.forEach(([at, tap], i) => {
        if (!i) return;
        const [before, was] = feel[i - 1], apart = (at - before) * 1000;
        expect(apart).toBeGreaterThan(0);
        expect(apart > GAP || isStronger(tap, was)).toBe(true);
      });
  });
  it("is over about when the arm is down", () => {
    for (const [trick, feel] of Object.entries(TRICK_FEELS)) expect(feel.at(-1)![0], trick).toBeLessThan(TAKES[trick as keyof typeof TAKES] + 0.2);
  });
});

describe("your own reaction", () => {
  it.each(Object.entries(REACTION_FEELS))("is felt hardest as it lands, and is over when it stops moving: %s", (_, feel) => {
    expect(feel[0][0]).toBe(0);
    for (const [, tap] of feel.slice(1)) expect(isStronger(feel[0][1], tap)).toBe(true);
    expect(feel.at(-1)![0]).toBeLessThan(0.68);
  });
});

describe("a countdown", () => {
  it("ticks for the last three seconds, and more at the start", () => {
    const all = Array.from({ length: 14 }, (_, i) => 10 - i).map((left) => countFeel(left + 1, left));
    expect(all.map((f) => (f === TICK ? "tick" : f === PLAY ? "play" : ""))).toEqual(["", "", "", "", "", "", "", "tick", "tick", "tick", "play", "", "", ""]);
  });
  it("does nothing when it's stopped, starts over, or the phone was asleep", () => {
    expect(countFeel(1, null)).toBeNull();
    expect(countFeel(null, 0)).toBeNull();
    expect(countFeel(0, 10)).toBeNull();
    expect(countFeel(8, 0)).toBeNull();
    expect(countFeel(3, 3)).toBeNull();
  });
  it("has minus nothing as the start as well, which is how it comes out of rounding", () => expect(countFeel(1, Math.ceil(-0.005))).toBe(PLAY));
});
