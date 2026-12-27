import { describe, expect, it } from "vitest";
import { listen, onNow, setup } from "./helpers.ts";
import { seeded } from "./seeded.ts";
import { ALONE, COUNT, CRABS, type Canoe, FAR, type Heard, LONGEST, ROOM, type Race, type River, SOONEST, type Spot, blockAt, crabRun, float, halfAt, isOn, isOver, lineUp, nth, paddle, reached, readSpot, riverOf, since, start, steer, waiting } from "../../shared/race.ts";
import { Run } from "../../shared/run.ts";

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const SHOW = { kind: "show", name: "Outlast: The Jungle", season: 1, episodes: 8, to: "now", watched: 5 };
type Pick = (c: Canoe, river: River, s: number, n: number) => -1 | 0 | 1;
/** Down a whole river by somebody who paddles every `wait` seconds. It answers with how long that took, or null when they never got there. */
function down(seed: number, wait: number, pick: Pick, each?: (c: Canoe, river: River, s: number) => void): number | null {
  const river = riverOf(seed);
  let c = lineUp(1, 4), next = 0.2;
  for (let i = 0, n = 0; i < (LONGEST / 1000) * 60; i++) {
    const s = i / 60;
    if (reached(c, river)) return s;
    if (s >= next) {
      const side = pick(c, river, s, n++);
      if (side) c = paddle(c, side, s);
      next = s + wait;
    }
    c = float(c, river, s, 1 / 60);
    each?.(c, river, s);
  }
  return null;
}
const middle = (all: number[]) => [...all].sort((a, b) => a - b)[all.length >> 1];
const eachSide: Pick = (_c, _r, _s, n) => (n % 2 ? 1 : -1);

describe("the river", () => {
  it("is the same on every phone, and another one the next time", () => {
    for (const x of SEEDS) expect(riverOf(x)).toEqual(riverOf(x));
    expect(new Set(SEEDS.map((x) => JSON.stringify(riverOf(x)))).size).toBe(SEEDS.length);
  });
  it("has the drop in the water at the end, and nothing on top of it or of the start", () => {
    for (const x of SEEDS) {
      const river = riverOf(x);
      expect(Math.abs(river.drop.x)).toBeLessThan(halfAt(river, FAR) - 20);
      expect(river.blocks.length).toBeGreaterThan(3);
      for (const b of river.blocks) expect(b.y - b.r > 40 && b.y + b.r < FAR - 40).toBe(true);
    }
  });
  it("always lets everyone get there, however they paddle", () => {
    const random = seeded(5), ways: [string, Pick][] = [["not at all", () => 0], ["only on the left", () => -1], ["only on the right", () => 1], ["on each side in turn", eachSide], ["anyhow", () => (random() < 0.5 ? 1 : -1)]];
    for (const [name, way] of ways) for (const x of SEEDS) expect(down(x, 0.3, way), `${name}, river ${x}`).not.toBeNull();
  });
  it("keeps everyone in the water, and never lets a canoe end up in a rock", () => {
    const random = seeded(9);
    // How far past a bank anybody got, and how far into a rock. It's thousands of moments, so only the worst are looked at.
    let past = -Infinity, into = -Infinity;
    for (const x of SEEDS) {
      down(x, 0.3, () => (random() < 0.5 ? 1 : -1), (c, river, s) => {
        past = Math.max(past, Math.abs(c.x) - halfAt(river, c.y));
        for (const b of river.blocks) if (b.kind === "rock") into = Math.max(into, b.r + ROOM - Math.hypot(c.x - blockAt(b, s), c.y - b.y));
      });
    }
    expect([past < 1, into < 3]).toEqual([true, true]);
  });
});

describe("paddling", () => {
  it("pushes the canoe on, and turns it to the other side", () => {
    const c = lineUp(0, 1), left = paddle(c, -1, 1), right = paddle(c, 1, 1);
    expect([left.speed > 0, left.spin > 0, right.spin < 0, right.speed]).toEqual([true, true, true, left.speed]);
  });
  it("is faster in an even rhythm than as fast as you can", () => {
    const [even, mad] = [0.3, 0.1].map((wait) => middle(SEEDS.map((x) => down(x, wait, eachSide)!)));
    expect(mad).toBeGreaterThan(even * 1.2);
  });
  it("is faster when you go around things", () => {
    const steering = middle(SEEDS.map((x) => down(x, 0.3, (c, river, s) => steer(c, river, s))!)), not = middle(SEEDS.map((x) => down(x, 0.3, eachSide)!));
    expect(steering).toBeLessThan(not);
    // About half a minute, and nobody can do it before the server believes them.
    expect([steering > 20, steering < 35]).toEqual([true, true]);
    for (const x of SEEDS) expect(down(x, 0.3, (c, river, s) => steer(c, river, s))).toBeGreaterThan(SOONEST);
  });
  it("starts with everyone side by side in the water", () => {
    for (const of of [1, 2, 4, 5, 9, 12]) {
      const all = Array.from({ length: of }, (_, i) => lineUp(i, of));
      for (const [i, a] of all.entries()) {
        expect(Math.abs(a.x)).toBeLessThan(42 - ROOM / 2);
        for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(ROOM * 2);
      }
    }
  });
});

describe("the crabs", () => {
  it("all get there, the first of them soonest, and can be beaten", () => {
    const took = CRABS.map((_, i) => SEEDS.map((x) => crabRun(x, i).took));
    for (const all of took) for (const x of all) expect(x).toBeLessThan(LONGEST / 1000);
    expect(took.map(middle)).toEqual([...took.map(middle)].sort((a, b) => a - b));
    const wins = SEEDS.filter((x, n) => down(x, 0.3, (c, river, s) => steer(c, river, s))! < Math.min(...took.map((all) => all[n])));
    expect(wins.length).toBeGreaterThan(SEEDS.length / 2);
  });
  it("don't start where the person does", () => {
    const mine = lineUp(ALONE, CRABS.length + 1), theirs = CRABS.map((_, i) => crabRun(1, i).at[0].x);
    expect(new Set([mine.x, ...theirs]).size).toBe(4);
  });
});

describe("a race", () => {
  const race = (crew: string[], more: Partial<Race> = {}): Race => ({ ...waiting(7, "r", crew), ...more });
  it("is on from the start until somebody gets there, or nobody has for a long time", () => {
    const r = start(race(["ana", "ben"]), 1000);
    expect([r.startsAt, r.crabs, start(race(["ana"]), 0).crabs]).toEqual([1000 + COUNT, false, true]);
    const got = { ...r, got: { by: "ben", crab: null, took: 30 } };
    expect([isOn(race([]), 0), isOver(race([]), 0), isOn(r, 1000), isOver(r, 1000), isOn(got, 60_000), isOver(got, 60_000)]).toEqual([false, false, true, false, false, true]);
    expect([isOn(r, r.startsAt! + LONGEST), isOver(r, r.startsAt! + LONGEST)]).toEqual([false, true]);
  });
  it("only takes a place that makes sense from a phone", () => {
    const spot: Spot = { x: 1, y: 2, turn: 0.1, speed: 9, side: -1, paddled: 1, bumped: -9, s: 3 };
    expect(readSpot({ ...spot, more: "words" })).toEqual(spot);
    for (const x of [null, 5, {}, { ...spot, x: "1" }, { ...spot, y: NaN }, { ...spot, s: null }, { ...spot, side: 2 }, { ...spot, side: undefined }]) expect(readSpot(x)).toBeNull();
    expect(readSpot({ ...spot, y: 1e9, speed: -1e9 })).toMatchObject({ y: FAR + 10, speed: -200 });
  });
  it("guesses where a canoe has got to since its phone last said, but not for long", () => {
    const spot: Spot = { x: 0, y: 100, turn: 0, speed: 30, side: 0, paddled: 0, bumped: -9, s: 10 };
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
        if (r.mine && s >= next[j]) { r.press(steer(r.mine, r.river, s)); next[j] = s + 0.3 + j * 0.12; }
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
    expect(runs.map((x) => x.order().map((b) => b.by))).toEqual([names, names]);
  });
  it("tells the server once that somebody has got there", () => {
    const names = ["ana", "ben"], r = race(names, { startsAt: 1 }), runs = names.map((n) => new Run(r, n)), got = together(runs, names, 60);
    expect(got.map(([by, who]) => [by, who])).toEqual([["ana", "me"], ["ben", "me"]]);
    expect(runs[0].press(1)).toBe(false);
  });
  it("leaves out whoever's phone has gone quiet, and goes on without them", () => {
    const r = race(["ana", "ben"], { startsAt: 1 }), run = new Run(r, "ana");
    const by = () => run.boats().map((b) => b.by);
    run.go(0), run.go(0.1);
    expect(by()).toEqual(["ben", "ana"]);
    run.hear("ben", { x: 0, y: 5, turn: 0, speed: 0, side: 0, paddled: 0, bumped: -9, s: 0.1 });
    for (let s = 0.2; s < 6; s += 0.1) run.go(s);
    expect(by()).toEqual(["ana"]);
  });
  it("has crabs in it for one person, lined up before it starts, and never for two", () => {
    const alone = new Run(race(["ana"]), "ana"), two = new Run(race(["ana", "ben"]), "ana");
    expect([alone, two].map((r) => r.boats().map((b) => b.crab ?? b.by))).toEqual([[0, 1, 2, "ana"], ["ben", "ana"]]);
    // A crab that gets there first is told once as well.
    const run = new Run(race(["ana"], { startsAt: 1, crabs: true }), "ana"), got: unknown[] = [];
    for (let s = 0; s < 45; s += 1 / 30) { const { got: who } = run.go(s); if (who !== null) got.push(who); }
    expect(got[0]).toBe([0, 1, 2].sort((a, b) => crabRun(7, a).took - crabRun(7, b).took)[0]);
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
    const river = (who: "Ana" | "Ben" | "Cam" | "Dee") => listen<Heard>(a[who], "/api/race/live");
    const raceIn = (heard: Heard[]) => heard.flatMap((x) => ("race" in x ? [x.race] : [])).at(-1)!;
    return { ...a, river, raceIn };
  };
  const START = "2026-12-01T17:00:00Z", after = (seconds: number) => new Date(Date.parse(START) + COUNT + seconds * 1000).toISOString();
  const spot: Spot = { x: 1, y: 20, turn: 0, speed: 9, side: 1, paddled: 1, bumped: -9, s: 2 };

  it("is for whoever is at the river when somebody starts it", async () => {
    const a = await on(), ana = await a.river("Ana"), ben = await a.river("Ben");
    const race = a.raceIn(await ben.sent());
    expect([race.crew, race.startsAt, a.raceIn(await ana.sent())]).toEqual([[a.ids.Ana, a.ids.Ben], null, race]);
    await a.Ben.call("POST", "/api/race/start", {}), await a.Ana.call("POST", "/api/race/start", {});
    // Both tapped it, and it started once.
    const heard = await ana.sent();
    expect(heard).toEqual([{ race: { ...race, startsAt: Date.parse(START) + COUNT, crabs: false } }]);
    // Somebody who comes later watches.
    const cam = await a.river("Cam");
    expect([a.raceIn(await cam.sent()).crew, (await a.Cam.call("POST", "/api/race/move", { id: race.id, spot })).status]).toEqual([race.crew, 409]);
    await Promise.all([ana, ben, cam].map((x) => x.close()));
  });
  it("tells the others where a canoe is, but not whoever is in it", async () => {
    const a = await on(), ana = await a.river("Ana"), ben = await a.river("Ben"), { id } = a.raceIn(await ben.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    await ana.sent(), await ben.sent();
    expect((await a.Ana.call("POST", "/api/race/move", { id, spot: { ...spot, note: "hello" } })).status).toBe(200);
    expect([await ana.sent(), await ben.sent()]).toEqual([[], [{ by: a.ids.Ana, spot }]]);
    for (const x of [{ id }, { id, spot: { ...spot, x: "left" } }]) expect((await a.Ana.call("POST", "/api/race/move", x)).status).toBe(400);
    expect((await a.Ana.call("POST", "/api/race/move", { id: "another", spot })).status).toBe(409);
    await ana.close(), await ben.close();
  });
  it("is won by whoever it hears from first, and by nobody too soon", async () => {
    const a = await on(), ana = await a.river("Ana"), ben = await a.river("Ben"), { id } = a.raceIn(await ben.sent());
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
    const a = await on(), ana = await a.river("Ana"), { id } = a.raceIn(await ana.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    a.go(after(31));
    for (const crab of [3, -1, 0.5, "0", null]) expect((await a.Ana.call("POST", "/api/race/got", { id, crab })).status).toBe(400);
    await a.Ana.call("POST", "/api/race/got", { id, crab: 1 });
    expect(a.raceIn(await ana.sent())).toMatchObject({ crabs: true, got: { by: null, crab: 1, took: 31 } });
    await ana.close();
  });
  it("has another one afterwards, for whoever says so", async () => {
    const a = await on(), ana = await a.river("Ana"), ben = await a.river("Ben"), { id, seed } = a.raceIn(await ben.sent());
    await a.Ana.call("POST", "/api/race/start", {});
    expect((await a.Ben.call("POST", "/api/race/again", {})).body.error).toBe("They're still racing.");
    a.go(after(30));
    await a.Ana.call("POST", "/api/race/got", { id });
    await a.Ben.call("POST", "/api/race/again", {});
    const next = a.raceIn(await ana.sent());
    expect([next.crew, next.startsAt, next.got, next.id === id, next.seed === seed]).toEqual([[a.ids.Ben], null, null, false, false]);
    await a.Ana.call("POST", "/api/race/again", {}), await a.Ana.call("POST", "/api/race/again", {});
    expect(a.raceIn(await ben.sent()).crew).toEqual([a.ids.Ben, a.ids.Ana]);
    // Somebody who isn't at the river can't be put in it, or start it.
    for (const what of ["again", "start"]) expect((await a.Cam.call("POST", `/api/race/${what}`, {})).status).toBe(409);
    await ana.close(), await ben.close();
  });
  it("says on Now who's waiting, only until it starts or they've gone", async () => {
    const a = await on(), now = await onNow(a.Cam);
    await now.sent();
    const waits = async () => (await a.Cam.state()).atRiver;
    expect(await waits()).toEqual([]);
    const ana = await a.river("Ana");
    expect([await waits(), (await now.sent()).length]).toEqual([[a.ids.Ana], 1]);
    const ben = await a.river("Ben");
    expect(await waits()).toEqual([a.ids.Ana, a.ids.Ben]);
    await ana.close();
    await now.sent();
    expect(await waits()).toEqual([a.ids.Ben]);
    await a.Ben.call("POST", "/api/race/start", {});
    expect([await waits(), (await now.sent()).length]).toEqual([[], 1]);
    // Everyone who was racing leaves, and the river is there for the next person.
    await ben.close();
    const cam = await a.river("Cam");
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
    const a = await on(), b = await on(), ana = await a.river("Ana"), other = await b.river("Ana");
    expect(a.raceIn(await ana.sent()).id).not.toBe(b.raceIn(await other.sent()).id);
    await ana.close(), await other.close();
  });
});
