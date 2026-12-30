import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { type Outfit, SHAPES } from "../../shared/outfit.ts";
import { type Placed, type ThingId, THINGS, WIDE as ACROSS, fresh } from "../../shared/scenery.ts";
import { ENOUGH, type Reading, SHAKEN, SPILLS, Swings } from "../../shared/shake.ts";
import { type Hooks, Toss } from "../../shared/toss.ts";

/** What a phone's sensor says, 60 times a second, for this long. */
const readings = (seconds: number, at: (s: number) => [x: number, y: number, z: number], from = 0): Reading[] =>
  Array.from({ length: Math.round(seconds * 60) }, (_, i) => { const [x, y, z] = at(i / 60); return { x, y, z, at: from + i / 60 }; });
const swingsIn = (all: Reading[], turn = 0) => {
  const swings = new Swings();
  return all.flatMap((r) => { const s = swings.feel(r, turn); return s ? [s] : []; });
};
const still = (seconds: number, from: number) => readings(seconds, () => [0, 0, 0], from);
/** Back and forth this many times a second. */
const back = (hard: number, often: number) => (s: number) => hard * Math.sin(s * 2 * Math.PI * often);

describe("what counts as a swing", () => {
  it("is each time a shake goes the other way", () => {
    for (const often of [2.5, 4, 5.5]) {
      const go = back(2.4, often), all = swingsIn([...readings(1, (s) => [go(s), 0, 0]), ...still(0.3, 1)]);
      expect(all.length).toBeGreaterThanOrEqual(Math.floor(often * 2));
      expect(all.length).toBeLessThanOrEqual(Math.ceil(often * 2) + 1);
      all.forEach(([x], i) => {
        expect(Math.sign(x)).toBe(i % 2 ? -1 : 1);
        expect(Math.abs(x)).toBeGreaterThan(2.2);
      });
    }
  });
  it("is nothing while somebody walks with it, or holds it", () => {
    const random = seeded(3), jitter = () => (random() - 0.5) * 0.3;
    expect(swingsIn(readings(20, (s) => [jitter(), 0.35 * Math.sin(s * 12) + jitter(), jitter()]))).toEqual([]);
  });
  it("is one when it's put down hard, however long the sensor goes on about it", () => {
    expect(swingsIn([...readings(0.4, (s) => [0, 0, 2 * Math.exp(-(((s - 0.1) / 0.02) ** 2))]), ...still(0.3, 0.4)])).toHaveLength(1);
    expect(swingsIn(readings(1, () => [1.6, 0, 0]))).toHaveLength(1);
  });
  it("is still found when the app stops saying anything once the phone hardly moves", () => {
    const go = back(2, 4), all = readings(1, (s) => [go(s), 0, 0]);
    let hard = false;
    const said = all.filter(({ x }) => { const was = hard; hard = Math.abs(x) > 0.4; return hard || was; });
    expect(swingsIn(said).length).toBeGreaterThanOrEqual(7);
  });
  it("never answers with more than counts, and only up or down when it's toward the front", () => {
    const one = (x: number, y: number, z: number, turn = 0) => swingsIn([...readings(0.05, () => [x, y, z]), ...still(0.2, 0.05)], turn)[0].map((v) => Math.round(v * 100) / 100 + 0);
    expect(one(9, 0, 0)).toEqual([3, 0]);
    // Toward the top of the phone is up the screen, which is less.
    expect(one(0, 2, 0)).toEqual([0, -2]);
    expect(one(0, -2, 0)).toEqual([0, 2]);
    expect(one(0, 0, 2)).toEqual([0, -2]);
    // Turned a quarter to the left, the phone's right side is at the top.
    expect(one(2, 0, 0, 90)).toEqual([0, -2]);
    expect(one(0, 2, 0, 90)).toEqual([-2, 0]);
  });
});

const person = (id: string, mood: Mood, rest: Partial<Outfit> & { me?: boolean } = {}) => ({ id, mood, hat: "none", shape: "mound", flavor: "butter", body: "box", print: "plain", face: "none", hand: "none", raised: 0, outside: true, ...rest }) as Parameters<Toss["seat"]>[0][number];
/** A phone with these people in the front row, and this in the scenery around them. */
function page(people: ReturnType<typeof person>[], ids: ThingId[] = [], hooks: Hooks = {}, seed = 1) {
  const t = new Toss({ random: seeded(seed), ...hooks }), k = 390 / ACROSS;
  t.catches = 0;
  t.seat(people);
  const things: Placed[] = ids.map(fresh);
  t.place({ w: 390, floor: 700, shelf: null, tray: null, boxes: new Map(people.map(({ id }, i) => [id, { x: 14 + i * 92, y: 180, k: 0.6 }])), scenery: { x: 0, y: 290, k, up: 0, things } });
  const run = (seconds: number) => { for (let s = 0; s < seconds; s += 1 / 60) t.tick(1 / 60); };
  /** So many swings, each the other way, as far apart as in a hand. */
  const shake = (many: number, hard: number) => { for (let i = 0; i < many; i++) (t.quake.swung(i % 2 ? -hard : hard, 0.2), run(0.12)); };
  const rest = () => { let s = 0; for (; s < 40 && !t.settled; s += 1 / 60) t.tick(1 / 60); return s; };
  return { t, run, shake, rest };
}
const full = (t: Toss, id: string) => t.tubs.get(id)!.pile;

describe("what a shake does", () => {
  it("throws what's lying about the other way, and leaves everyone as full as they were when it isn't hard", () => {
    const { t, shake, run, rest } = page([person("ana", "in", { hat: "beret" }), person("ben", "wait")]);
    for (let i = 0; i < 6; i++) (t.hop("ana"), run(0.2));
    rest();
    const had = full(t, "ana").pieces.length, lying = t.bits.map((b) => b.y);
    t.quake.swung(1, 0);
    expect(t.bits.every((b) => b.vx < 0 && b.vy < 0)).toBe(true);
    shake(6, 1);
    expect(lying.length).toBeGreaterThan(1);
    expect([full(t, "ana").pieces.length >= had, t.tubs.get("ana")!.hat.on, t.tubs.get("ana")!.dizzyTill]).toEqual([true, true, 0]);
  });
  it("knocks hats off and makes everyone dizzy after a few hard ones in a row, and not when they're far apart", () => {
    const { t, shake, run } = page([person("ana", "in", { hat: "beret" }), person("cam", "out", { hat: "beret" })]);
    for (let i = 0; i < 8; i++) (shake(1, 2.4), run(0.7));
    expect(t.tubs.get("ana")!.hat.on).toBe(true);
    shake(ENOUGH, 2.4);
    run(0.3);
    for (const id of ["ana", "cam"]) expect([t.tubs.get(id)!.hat.on, t.tubs.get(id)!.look.doing]).toEqual([false, "dizzy"]);
  });
  it("never takes more than a third of anybody's popcorn, and none from anyone who hasn't said or can't make it", () => {
    for (const { id: shape } of SHAPES) {
      const { t, shake, run } = page([person("ana", "in", { shape } as Partial<Outfit>), person("ben", "wait"), person("cam", "out")]);
      const [ben, cam] = ["ben", "cam"].map((id) => full(t, id).pieces.length);
      for (let i = 0; i < 6; i++) (shake(9, 2.6), run(1));
      expect(full(t, "ana").pieces.length).toBeGreaterThanOrEqual(full(t, "ana").whole * (1 - SPILLS) - 1e-9);
      expect(full(t, "ana").pieces.length).toBeLessThan(full(t, "ana").whole);
      expect(full(t, "ben").pieces.length).toBeGreaterThanOrEqual(ben);
      expect(full(t, "cam").pieces.length).toBe(cam);
    }
  });
  it("is never a hit on anybody, or told to anyone", () => {
    const said: string[] = [], tell = (what: string) => () => void said.push(what);
    const { shake, rest } = page([person("ana", "in", { me: true, hand: "champagne" }), person("ben", "in"), person("cam", "in")], ["sofa", "champagne-cart"], { hit: tell("hit"), blocked: tell("blocked"), caught: tell("caught"), soaked: tell("soaked"), bonked: tell("bonked") });
    for (let i = 0; i < 4; i++) (shake(8, 2.6), rest());
    expect(said).toEqual([]);
  });
  it("sets off what a shake could set off, and nothing else", () => {
    const all = THINGS.map((x) => x.id), { t, shake, run } = page([person("ana", "in")], all), went = new Set<ThingId>();
    shake(3, 2.4);
    expect(t.stirring).toBe(false);
    shake(1, 2.4);
    for (let i = 0; i < 180; i++) (run(1 / 60), all.forEach((id) => t.stirredFor(id) !== null && went.add(id)));
    expect([...went].sort()).toEqual(all.filter((id) => SHAKEN[id]).sort());
    for (const id of ["tv", "floor-lamp", "campfire", "ring-light", "model-in-red"] as const) expect(SHAKEN[id]).toBe(false);
  });
  it("only rocks the canoe, however long it goes on", () => {
    const { t, shake } = page([person("ana", "in")], ["canoe"]);
    for (let i = 0; i < 6; i++) (shake(8, 2.4), t.tick(0.7));
    expect(t.roundFor()).toBeNull();
  });
  it("sets off champagne in your own hand, and nobody else's", () => {
    const used: string[] = [], { t, shake, run } = page([person("ana", "in", { me: true, hand: "champagne" }), person("ben", "in", { hand: "champagne" }), person("cam", "in", { hand: "soda" })]), use = t.use.bind(t);
    t.use = (id) => (used.push(id), use(id));
    shake(8, 2.4);
    run(1);
    expect(used).toEqual(["ana"]);
  });
  it("gets whoever is in the lean-to out before its roof comes down", () => {
    let inside = true, asked = 0;
    const { t, shake, run } = page([person("ana", "in")], ["lean-to"], { wakes: () => (asked++, inside) });
    shake(1, 2.4);
    expect(asked).toBe(1);
    shake(ENOUGH, 2.4);
    run(0.5);
    expect(t.stirredFor("lean-to")).toBeNull();
    inside = false;
    run(1);
    shake(ENOUGH, 2.4);
    run(0.1);
    expect(t.stirredFor("lean-to")).not.toBeNull();
  });
  it("does nothing with less motion turned on, or while a remote has stopped everything", () => {
    for (const stop of [(t: Toss) => (t.still = true), (t: Toss) => (t.paused = "ana")]) {
      const { t, run } = page([person("ana", "in", { hat: "beret" })], ["palm"]);
      t.hop("ana");
      run(3);
      stop(t);
      const was = t.bits.map(({ x, y, vx, vy }) => [x, y, vx, vy]);
      for (let i = 0; i < 8; i++) t.quake.swung(i % 2 ? 2.5 : -2.5, 0);
      expect(t.bits.map(({ x, y, vx, vy }) => [x, y, vx, vy])).toEqual(was);
      expect([t.tubs.get("ana")!.hat.on, t.stirring]).toEqual([true, false]);
    }
  });
  it("leaves nothing in the air or off the page, whatever is there and however it's shaken", () => {
    const hats = ["beret", "pigeon", "tree-frog", "top-hat", "none"] as Outfit["hat"][], ids = THINGS.map((x) => x.id);
    for (let seed = 1; seed <= 25; seed++) {
      const random = seeded(seed), pick = <T,>(all: readonly T[]) => all[Math.floor(random() * all.length)];
      const { t, run, rest } = page(["ana", "ben", "cam", "dee"].map((id, i) => person(id, pick(["in", "in", "wait", "out"] as Mood[]), { me: !i, hat: pick(hats), hand: pick(["none", "champagne", "soda", "coconut"] as Outfit["hand"][]) })), ids.filter(() => random() < 0.4), {}, seed);
      for (let n = 0; n < 3; n++) {
        for (let i = 0; i < 9; i++) (t.quake.swung((i % 2 ? -1 : 1) * (0.8 + random() * 2.2), (random() - 0.5) * 3), run(0.06 + random() * 0.12));
        run(random() * 2);
      }
      expect(rest()).toBeLessThan(39);
      for (const b of t.bits) expect([b.on !== null, b.x > 0 && b.x < 390, b.y > 0 && b.y <= 700]).toEqual([true, true, true]);
      expect([...t.tubs.values()].every((x) => x.hat.on || x.worn === "none")).toBe(true);
    }
  });
});
