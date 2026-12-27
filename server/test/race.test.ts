import { describe, expect, it } from "vitest";
import { listen, onNow, setup } from "./helpers.ts";
import { seeded } from "./seeded.ts";
import { AHEAD, ALONE, CANOE_AT, COUNT, CRABS, type Craft, FAR, HALF, type Heard, type Kind, LONGEST, ROOM, type Race, type Sea, SOONEST, type Spot, TIES, blockAt, crabRun, float, inRip, isOn, isOver, nth, paddle, raftAt, reached, readSpot, seaOf, since, start, steer, waiting, waveAt, wavesIn, whiteAt, whoseTurn, withCrew } from "../../shared/race.ts";
import { Run } from "../../shared/run.ts";

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const SHOW = { kind: "show", name: "Outlast: The Jungle", season: 1, episodes: 8, to: "now", watched: 5 };
type Pick = (c: Craft, sea: Sea, s: number, n: number) => -1 | 0 | 1;
const AT = { canoe: CANOE_AT, raft: raftAt(1, 3) }, KINDS: Kind[] = ["canoe", "raft"];
/** Out to the drop by somebody who paddles every `wait` seconds. It answers with how long that took, or null when they never got there. */
function out(kind: Kind, seed: number, wait: number, pick: Pick, each?: (c: Craft, sea: Sea, s: number) => void): number | null {
  const sea = seaOf(seed);
  let c = AT[kind], next = 0.2;
  for (let i = 0, n = 0; i < (LONGEST / 1000) * 60; i++) {
    const s = i / 60;
    if (reached(c, sea)) return s;
    if (s >= next) {
      const side = pick(c, sea, s, n++);
      if (side) c = paddle(c, side, s);
      next = s + wait;
    }
    c = float(c, sea, s, 1 / 60);
    each?.(c, sea, s);
  }
  return null;
}
const middle = (all: number[]) => [...all].sort((a, b) => a - b)[all.length >> 1];
const steered: Pick = (c, sea, s) => steer(c, sea, s);
const eachSide: Pick = (_c, _r, _s, n) => (n % 2 ? 1 : -1);

describe("the sea", () => {
  it("is the same on every phone, and another one the next time", () => {
    for (const x of SEEDS) expect(seaOf(x)).toEqual(seaOf(x));
    expect(new Set(SEEDS.map((x) => JSON.stringify(seaOf(x)))).size).toBe(SEEDS.length);
  });
  it("has the drop in the water at the end, and nothing on top of it, the beach or the rafts", () => {
    for (const x of SEEDS) {
      const sea = seaOf(x);
      expect(Math.abs(sea.drop.x)).toBeLessThan(HALF - 20);
      expect(sea.blocks.length).toBeGreaterThan(3);
      for (const b of sea.blocks) expect(b.y - b.r > 40 && b.y + b.r < FAR - 24 && Math.abs(b.y - AHEAD) - b.r > 30).toBe(true);
    }
  });
  it("always lets everyone get there, however they paddle", () => {
    const random = seeded(5), ways: [string, Pick][] = [["not at all", () => 0], ["only on the left", () => -1], ["only on the right", () => 1], ["on each side in turn", eachSide], ["anyhow", () => (random() < 0.5 ? 1 : -1)]];
    for (const kind of KINDS) for (const [name, way] of ways) for (const x of SEEDS) expect(out(kind, x, 0.3, way), `${kind}, ${name}, sea ${x}`).not.toBeNull();
  });
  it("keeps everyone close enough to each other, and never lets anybody end up in a rock", () => {
    const random = seeded(9);
    // How far to the side anybody got, and how far into a rock. It's thousands of moments, so only the worst are looked at.
    let past = -Infinity, into = -Infinity;
    for (const kind of KINDS) for (const x of SEEDS) {
      out(kind, x, 0.3, () => (random() < 0.5 ? 1 : -1), (c, sea, s) => {
        past = Math.max(past, Math.abs(c.x) - HALF);
        for (const b of sea.blocks) if (b.kind === "rock") into = Math.max(into, b.r + ROOM - Math.hypot(c.x - blockAt(b, s), c.y - b.y));
      });
    }
    expect([past < 1, into < 3]).toEqual([true, true]);
  });
});

describe("the waves", () => {
  const sea = seaOf(3);
  it("come in to the beach one after another, and stay the same as they do", () => {
    const [w] = wavesIn(sea, 10, 200, 210), later = wavesIn(sea, 12, 200, 210).find((x) => x.n === w.n)!;
    expect(later).toEqual(w);
    expect(waveAt(later, 0, 12)).toBeLessThan(waveAt(w, 0, 10));
    // Before the start too, while people wait.
    expect(wavesIn(sea, -9000, 0, 500).length).toBeGreaterThan(4);
  });
  it("always leave room to go around the white part", () => {
    for (const x of SEEDS) for (const w of seaOf(x).waves) {
      const clear = Array.from({ length: 95 }, (_, i) => i - 47).filter((at) => !whiteAt(w, at));
      expect(clear.length).toBeGreaterThan(ROOM * 2);
    }
  });
  it("slow down whoever goes over a white one, and more so side on", () => {
    const n = wavesIn(sea, 0, 100, 500).find((w) => w.half > 15 && !sea.blocks.some((b) => Math.abs(b.y - waveAt(w, w.x, 0)) < 60) && !inRip(sea, w.x, waveAt(w, w.x, 0)))!;
    /** How far out they are three seconds later. */
    const after = (x: number, turn: number) => {
      let c: Craft = { ...CANOE_AT, x, y: waveAt(n, x, 0) - 14, turn, speed: 20 };
      const from = c.y;
      for (let i = 0; i < 180; i++) c = float(c, sea, i / 60, 1 / 60);
      return c.y - from;
    };
    // Going as fast in calm water.
    const calm = { ...sea, blocks: [], rips: [], waves: sea.waves.map((w) => ({ ...w, half: 0 })) };
    let c: Craft = { ...CANOE_AT, x: n.x, y: 200, turn: 0, speed: 20 };
    for (let i = 0; i < 180; i++) c = float(c, calm, i / 60, 1 / 60);
    expect(after(n.x, 0)).toBeLessThan(c.y - 200);
    expect(after(n.x, 1.1)).toBeLessThan(after(n.x, 0));
  });
});

describe("paddling", () => {
  it("pushes them on, and turns them to the other side", () => {
    for (const kind of KINDS) {
      const c = AT[kind], left = paddle(c, -1, 1), right = paddle(c, 1, 1);
      expect([left.speed > 0, left.spin > 0, right.spin < 0, right.speed]).toEqual([true, true, true, left.speed]);
    }
  });
  it("is faster in an even rhythm than as fast as you can", () => {
    for (const kind of KINDS) {
      const [even, mad] = [0.3, 0.1].map((wait) => middle(SEEDS.map((x) => out(kind, x, wait, eachSide)!)));
      expect(mad).toBeGreaterThan(even * 1.2);
    }
  });
  it("is faster when you go around things", () => {
    const steering = middle(SEEDS.map((x) => out("canoe", x, 0.3, steered)!)), not = middle(SEEDS.map((x) => out("canoe", x, 0.3, eachSide)!));
    expect(steering).toBeLessThan(not);
    // About half a minute, and nobody can do it before the server believes them.
    expect([steering > 18, steering < 33]).toEqual([true, true]);
    for (const kind of KINDS) for (const x of SEEDS) expect(out(kind, x, 0.3, steered)).toBeGreaterThan(SOONEST);
  });
});

describe("one canoe and rafts", () => {
  it("start with the canoe on the beach, and the rafts side by side, closer to the drop", () => {
    expect([CANOE_AT.y, raftAt(0, 1).y]).toEqual([0, AHEAD]);
    for (const of of [1, 2, 4, 5, 9, 12]) {
      const all = Array.from({ length: of }, (_, i) => raftAt(i, of));
      for (const [i, a] of all.entries()) {
        expect(Math.abs(a.x)).toBeLessThan(42 - ROOM / 2);
        for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(ROOM * 2);
      }
    }
  });
  it("go so that the canoe is faster, and either can win", () => {
    /** How far each goes in the same calm water in 10 seconds. */
    const calm = { ...seaOf(1), blocks: [], rips: [], waves: seaOf(1).waves.map((w) => ({ ...w, half: 0 })) };
    const [canoe, raft] = KINDS.map((kind) => {
      let c = { ...AT[kind], x: 0, y: 0 };
      for (let i = 0; i < 600; i++) { if (i % 20 === 0) c = paddle(c, i % 40 ? 1 : -1, i / 60); c = float(c, calm, i / 60, 1 / 60); }
      return c.y;
    });
    expect(canoe).toBeGreaterThan(raft * 1.25);
    // Two who paddle as well as each other, well and less well.
    for (const [wait, way] of [[0.3, steered], [0.4, steered], [0.45, eachSide]] as const) {
      const first = SEEDS.filter((x) => out("canoe", x, wait, way)! < out("raft", x, wait, way)!).length;
      expect([first > SEEDS.length * 0.2, first < SEEDS.length * 0.85], `${wait}: ${first}`).toEqual([true, true]);
    }
  });
  it("has a paddle in the canoe that gets loose, comes apart, and is tied back together by tapping", () => {
    let c = CANOE_AT, n = 0;
    while (!c.apart) { const was = c.loose; c = paddle(c, n % 2 ? 1 : -1, n++ * 0.3); expect(c.loose).toBeGreaterThan(was); }
    expect([n > 30, n < 60, c.apart]).toEqual([true, true, TIES]);
    // It goes nowhere until it's back together.
    const { speed, spin } = c;
    for (let i = 0; i < TIES; i++) { expect(c.apart).toBe(TIES - i); c = paddle(c, 1, 20 + i * 0.1); expect([c.speed, c.spin]).toEqual([speed, spin]); }
    expect([c.apart, c.loose < 0.5, paddle(c, 1, 22).speed > speed]).toEqual([0, true, true]);
  });
  it("has a paddle that comes apart a few times at most, however it's tapped", () => {
    // Tapping fast is how it's fixed. When that also broke it, whoever kept it up had a broken paddle all the way.
    for (const wait of [0.08, 0.12, 0.2, 0.3, 0.45]) for (const way of [steered, eachSide]) {
      const often = SEEDS.map((x) => {
        const sea = seaOf(x);
        let c = CANOE_AT, next = 0, taps = 0, broke = 0;
        for (let i = 0; !reached(c, sea); i++) {
          const s = i / 60;
          if (s >= next) { const was = c.apart; c = paddle(c, way(c, sea, s, taps++) || 1, s); if (c.apart && !was) broke++; next = s + wait; }
          c = float(c, sea, s, 1 / 60);
        }
        return broke;
      });
      expect(Math.max(...often), `every ${wait}`).toBeLessThanOrEqual(3);
      if (wait === 0.3) expect(middle(often)).toBeGreaterThanOrEqual(1);
    }
  });
  it("has real paddles on the rafts", () => {
    let c = raftAt(0, 1);
    for (let i = 0; i < 200; i++) c = paddle(c, 1, i * 0.1);
    expect([c.loose, c.apart]).toEqual([0, 0]);
  });
  it("gives the canoe to whoever hasn't had it for the longest, and takes turns with a crab", () => {
    const had: (string | null)[] = [], next = (...crew: string[]) => { const id = whoseTurn(crew, had); had.push(id); return id; };
    expect([next("ana", "ben", "cam"), next("ana", "ben", "cam"), next("ana", "ben", "cam"), next("ana", "ben", "cam")]).toEqual(["ana", "ben", "cam", "ana"]);
    // Somebody new gets it first, and somebody who was away hasn't lost their turn.
    expect([next("ana", "ben", "dee"), next("ana", "ben"), next("ana", "cam")]).toEqual(["dee", "ben", "cam"]);
    expect([next("ana"), next("ana"), next("ana")]).toEqual([null, "ana", null]);
    expect(withCrew(waiting(1, "r", ["ana"], ["ana"]), ["ana", "ben"], ["ana"])).toMatchObject({ crew: ["ana", "ben"], canoe: "ben" });
  });
});

describe("the crabs", () => {
  for (const canoe of [false, true]) it(`all get there and can be beaten, ${canoe ? "with the first of them in the canoe" : "all on rafts"}`, () => {
    const took = CRABS.map((_, i) => SEEDS.map((x) => crabRun(x, i, canoe).took)), wait = 0.34;
    for (const all of took) for (const x of all) expect(x).toBeLessThan(LONGEST / 1000);
    const wins = SEEDS.filter((x, n) => out(canoe ? "raft" : "canoe", x, wait, steered)! < Math.min(...took.map((all) => all[n])));
    expect([wins.length > SEEDS.length / 2, wins.length < SEEDS.length]).toEqual([true, true]);
  });
  it("don't start where the person does", () => {
    for (const canoe of [false, true]) {
      const all = [canoe ? ALONE : CANOE_AT, ...CRABS.map((_, i) => crabRun(1, i, canoe).at[0])];
      expect(new Set(all.map((c) => `${c.x} ${c.y}`)).size).toBe(4);
      expect(all.filter((c) => c.kind === "canoe").length).toBe(1);
    }
  });
});

describe("a race", () => {
  const race = (crew: string[], more: Partial<Race> = {}): Race => ({ ...waiting(7, "r", crew, []), ...more });
  it("is on from the start until somebody gets there, or nobody has for a long time", () => {
    const r = start(race(["ana", "ben"]), 1000);
    expect([r.startsAt, r.crabs, start(race(["ana"]), 0).crabs]).toEqual([1000 + COUNT, false, true]);
    const got = { ...r, got: { by: "ben", crab: null, took: 30 } };
    expect([isOn(race([]), 0), isOver(race([]), 0), isOn(r, 1000), isOver(r, 1000), isOn(got, 60_000), isOver(got, 60_000)]).toEqual([false, false, true, false, false, true]);
    expect([isOn(r, r.startsAt! + LONGEST), isOver(r, r.startsAt! + LONGEST)]).toEqual([false, true]);
  });
  it("only takes a place that makes sense from a phone", () => {
    const spot: Spot = { x: 1, y: 2, turn: 0.1, speed: 9, side: -1, paddled: 1, bumped: -9, loose: 0, apart: 0, s: 3 };
    expect(readSpot({ ...spot, more: "words" })).toEqual(spot);
    for (const x of [null, 5, {}, { ...spot, x: "1" }, { ...spot, y: NaN }, { ...spot, s: null }, { ...spot, side: 2 }, { ...spot, apart: "5" }, { ...spot, side: undefined }]) expect(readSpot(x)).toBeNull();
    expect(readSpot({ ...spot, y: 1e9, speed: -1e9 })).toMatchObject({ y: FAR + 10, speed: -200 });
  });
  it("guesses where a canoe has got to since its phone last said, but not for long", () => {
    const spot: Spot = { x: 0, y: 100, turn: 0, speed: 30, side: 0, paddled: 0, bumped: -9, loose: 0, apart: 0, s: 10 };
    const at = (s: number) => since(spot, s).y;
    expect([at(9), at(10), at(10.2) > 105, at(11) === at(30), at(11) < 140]).toEqual([100, 100, true, true, true]);
  });
  it("says who's ahead in words", () => expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 103, 111].map(nth)).toEqual(["1st", "2nd", "3rd", "4th", "10th", "11th", "12th", "13th", "21st", "22nd", "103rd", "111th"]));

  /** Phones racing each other, each told what the others say `late` seconds after they say it. */
  function together(runs: Run[], names: string[], until: number, late = 0.1) {
    const post: { at: number; by: string; spot: Spot }[] = [], got: [string, unknown, number][] = [], next = runs.map(() => 0.2);
    for (let i = 0; i < until * 60; i++) {
      const s = i / 60;
      while (post.length && post[0].at <= s) { const { by, spot } = post.shift()!; runs.forEach((r, j) => names[j] !== by && r.hear(by, spot)); }
      runs.forEach((r, j) => {
        if (r.mine && s >= next[j]) { r.press(steer(r.mine, r.sea, s)); next[j] = s + 0.3 + j * 0.12; }
        const { spot, got: who } = r.go(s);
        if (spot) post.push({ at: s + late, by: names[j], spot });
        if (who !== null) got.push([names[j], who, s]);
      });
    }
    return got;
  }
  it("looks the same on both phones, near enough", () => {
    const names = ["ana", "ben"], r = race(names, { startsAt: 1 }), runs = names.map((n) => new Run(r, n));
    together(runs, names, 15);
    const [mine, theirs] = names.map((n) => runs.map((x) => x.boats().find((b) => b.by === n)!));
    for (const [a, b] of [mine, theirs]) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12);
    expect(new Set(runs.map((x) => x.order().map((b) => b.by).join())).size).toBe(1);
    // The first of them has the canoe.
    expect(runs.map((x) => x.boats().map((b) => [b.by, b.kind]))).toEqual([[["ben", "raft"], ["ana", "canoe"]], [["ana", "canoe"], ["ben", "raft"]]]);
  });
  it("tells the server once that somebody has got there", () => {
    const names = ["ana", "ben"], r = race(names, { startsAt: 1 }), runs = names.map((n) => new Run(r, n)), got = together(runs, names, 60);
    expect(got.map(([by, who]) => [by, who]).sort()).toEqual([["ana", "me"], ["ben", "me"]]);
    expect(runs[0].press(1)).toBe(false);
  });
  it("leaves out whoever's phone has gone quiet, and goes on without them", () => {
    const r = race(["ana", "ben"], { startsAt: 1 }), run = new Run(r, "ana");
    const by = () => run.boats().map((b) => b.by);
    run.go(0), run.go(0.1);
    expect(by()).toEqual(["ben", "ana"]);
    run.hear("ben", { x: 0, y: 5, turn: 0, speed: 0, side: 0, paddled: 0, bumped: -9, loose: 0, apart: 0, s: 0.1 });
    for (let s = 0.2; s < 6; s += 0.1) run.go(s);
    expect(by()).toEqual(["ana"]);
  });
  it("has crabs in it for one person, lined up before it starts, and never for two", () => {
    const alone = new Run(race(["ana"]), "ana"), two = new Run(race(["ana", "ben"]), "ana");
    expect([alone, two].map((r) => r.boats().map((b) => b.crab ?? b.by))).toEqual([[0, 1, 2, "ana"], ["ben", "ana"]]);
    // A crab that gets there first is told once as well.
    const run = new Run(race(["ana"], { startsAt: 1, crabs: true }), "ana"), got: unknown[] = [];
    for (let s = 0; s < 45; s += 1 / 30) { const { got: who } = run.go(s); if (who !== null) got.push(who); }
    expect(got[0]).toBe([0, 1, 2].sort((a, b) => crabRun(7, a, false).took - crabRun(7, b, false).took)[0]);
    expect(new Set(got).size).toBe(got.length);
  });
  it("can be watched by somebody who isn't in it", () => {
    const run = new Run(race(["ana", "ben"], { startsAt: 1 }), "cam");
    expect([run.mine, run.press(1), run.go(3).spot, run.boats().length]).toEqual([null, false, null, 2]);
  });
  it("doesn't let anybody paddle before the start", () => {
    const run = new Run(race(["ana", "ben"], { startsAt: 1 }), "ana");
    run.go(-1);
    expect([run.press(1), run.mine!.y, run.mine!.speed]).toEqual([false, 0, 0]);
  });
});

describe("racing on the server", () => {
  const on = async (watched = 5) => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched });
    const beach = (who: "Ana" | "Ben" | "Cam" | "Dee") => listen<Heard>(a[who], "/api/race/live");
    const raceIn = (heard: Heard[]) => heard.flatMap((x) => ("race" in x ? [x.race] : [])).at(-1)!;
    return { ...a, beach, raceIn };
  };
  const START = "2026-12-01T17:00:00Z", after = (seconds: number) => new Date(Date.parse(START) + COUNT + seconds * 1000).toISOString();
  const spot: Spot = { x: 1, y: 20, turn: 0, speed: 9, side: 1, paddled: 1, bumped: -9, loose: 0, apart: 0, s: 2 };

  it("is for whoever is at the beach when somebody starts it", async () => {
    const a = await on(), ana = await a.beach("Ana"), ben = await a.beach("Ben");
    const race = a.raceIn(await ben.sent());
    expect([race.crew, race.canoe, race.startsAt, a.raceIn(await ana.sent())]).toEqual([[a.ids.Ana, a.ids.Ben], a.ids.Ana, null, race]);
    await a.Ben.call("POST", "/api/race/start", {}), await a.Ana.call("POST", "/api/race/start", {});
    // Both tapped it, and it started once.
    const heard = await ana.sent();
    expect(heard).toEqual([{ race: { ...race, startsAt: Date.parse(START) + COUNT, crabs: false } }]);
    // Somebody who comes later watches.
    const cam = await a.beach("Cam");
    expect([a.raceIn(await cam.sent()).crew, (await a.Cam.call("POST", "/api/race/move", { id: race.id, spot })).status]).toEqual([race.crew, 409]);
    await Promise.all([ana, ben, cam].map((x) => x.close()));
  });
  it("tells the others where a canoe is, but not whoever is in it", async () => {
    const a = await on(), ana = await a.beach("Ana"), ben = await a.beach("Ben"), { id } = a.raceIn(await ben.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    await ana.sent(), await ben.sent();
    expect((await a.Ana.call("POST", "/api/race/move", { id, spot: { ...spot, note: "hello" } })).status).toBe(200);
    expect([await ana.sent(), await ben.sent()]).toEqual([[], [{ by: a.ids.Ana, spot }]]);
    for (const x of [{ id }, { id, spot: { ...spot, x: "left" } }]) expect((await a.Ana.call("POST", "/api/race/move", x)).status).toBe(400);
    expect((await a.Ana.call("POST", "/api/race/move", { id: "another", spot })).status).toBe(409);
    await ana.close(), await ben.close();
  });
  it("is won by whoever it hears from first, and by nobody too soon", async () => {
    const a = await on(), ana = await a.beach("Ana"), ben = await a.beach("Ben"), { id } = a.raceIn(await ben.sent());
    const got = (who: "Ana" | "Ben" | "Cam", more = {}) => a[who].call("POST", "/api/race/got", { id, ...more });
    await a.Ana.call("POST", "/api/race/start", {});
    a.go(after(3));
    expect((await got("Ben")).body.error).toBe("That's too soon.");
    a.go(after(28.36));
    // There are no crabs with two people in it, and somebody who isn't in it can't win it.
    expect([(await got("Ben", { crab: 0 })).status, (await got("Cam")).status]).toEqual([400, 409]);
    expect([(await got("Ben")).status, (await got("Ana")).status]).toEqual([200, 200]);
    expect(a.raceIn(await ana.sent()).got).toEqual({ by: a.ids.Ben, crab: null, took: 28.4 });
    // Nobody gets a message about any of it, and nothing about it is saved.
    for (const name of ["Ana", "Ben", "Cam"]) expect(a.told(name)).toEqual([]);
    await ana.close(), await ben.close();
  });
  it("can be won by a crab when somebody is by themselves", async () => {
    const a = await on(), ana = await a.beach("Ana"), { id } = a.raceIn(await ana.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    a.go(after(31));
    for (const crab of [3, -1, 0.5, "0", null]) expect((await a.Ana.call("POST", "/api/race/got", { id, crab })).status).toBe(400);
    await a.Ana.call("POST", "/api/race/got", { id, crab: 1 });
    expect(a.raceIn(await ana.sent())).toMatchObject({ crabs: true, got: { by: null, crab: 1, took: 31 } });
    await ana.close();
  });
  it("has another one afterwards, for whoever says so", async () => {
    const a = await on(), ana = await a.beach("Ana"), ben = await a.beach("Ben"), { id, seed } = a.raceIn(await ben.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    expect((await a.Ben.call("POST", "/api/race/again", {})).body.error).toBe("They're still racing.");
    a.go(after(30));
    await a.Ana.call("POST", "/api/race/got", { id });
    await a.Ben.call("POST", "/api/race/again", {});
    const next = a.raceIn(await ana.sent());
    expect([next.crew, next.startsAt, next.got, next.id === id, next.seed === seed]).toEqual([[a.ids.Ben], null, null, false, false]);
    await a.Ana.call("POST", "/api/race/again", {}), await a.Ana.call("POST", "/api/race/again", {});
    expect(a.raceIn(await ben.sent()).crew).toEqual([a.ids.Ben, a.ids.Ana]);
    // Ana had the canoe, so it's Ben's turn.
    expect(a.raceIn(await ana.sent()).canoe).toBe(a.ids.Ben);
    // Somebody who isn't at the beach can't be put in it, or start it.
    for (const what of ["again", "start"]) expect((await a.Cam.call("POST", `/api/race/${what}`, {})).status).toBe(409);
    await ana.close(), await ben.close();
  });
  it("says on Now who's waiting, only until it starts or they've gone", async () => {
    const a = await on(), now = await onNow(a.Cam);
    await now.sent();
    const waits = async () => (await a.Cam.state()).atRiver;
    expect(await waits()).toEqual([]);
    const ana = await a.beach("Ana");
    expect([await waits(), (await now.sent()).length]).toEqual([[a.ids.Ana], 1]);
    const ben = await a.beach("Ben");
    expect(await waits()).toEqual([a.ids.Ana, a.ids.Ben]);
    await ana.close();
    await now.sent();
    expect(await waits()).toEqual([a.ids.Ben]);
    await a.Ben.call("POST", "/api/race/start", {});
    expect([await waits(), (await now.sent()).length]).toEqual([[], 1]);
    // Everyone who was racing leaves, and the beach is there for the next person.
    await ben.close();
    const cam = await a.beach("Cam");
    expect(a.raceIn(await cam.sent())).toMatchObject({ crew: [a.ids.Cam], startsAt: null });
    await cam.close(), await now.close();
  });
  it("isn't there without the canoe", async () => {
    const a = await setup();
    const why = "There's nothing to race to right now.";
    expect((await a.Ana.call("GET", "/api/race/live")).body.error).toBe(why);
    await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide" });
    for (const what of ["again", "start", "move", "got"]) expect(await a.Ana.no(`/api/race/${what}`)).toBe(why);
    expect((await a.device().call("GET", "/api/race/live")).status).toBe(401);
  });
  it("is one race for each group", async () => {
    const a = await on(), b = await on(), ana = await a.beach("Ana"), other = await b.beach("Ana");
    expect(a.raceIn(await ana.sent()).id).not.toBe(b.raceIn(await other.sent()).id);
    await ana.close(), await other.close();
  });
});
