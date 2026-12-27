import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { fresh, sceneIn } from "../../shared/scenery.ts";
import { type Bit, type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";

// Setting loose popcorn on fire with the ferro rod (shared/fire.ts), with four people in the camp on a phone.

const ROW = ["Ana", "Ben", "Cam", "Dee"], FLOOR = 780;
function camp(seed = 1, hand: Seated["hand"] = "none") {
  const hits: string[] = [], words: string[] = [], ash: number[] = [];
  let smoke = 0, sparks = 0;
  const t = new Toss({ random: seeded(seed), hit: (id) => hits.push(id), word: (_, __, text) => words.push(text), smoke: () => void smoke++, sparks: () => void sparks++, ash: (x) => ash.push(x) });
  t.seat(ROW.map((id): Seated => ({ outside: true, id, shape: "big", flavor: "butter", hat: "cap", body: "box", print: "plain", face: "none", hand, mood: "in" })));
  const k = 62 / WIDE, scenery = sceneIn({ x: 0, bottom: 470, width: 390, height: 350 }, [fresh("crab-tree")], false);
  t.place({ w: 390, h: 844, floor: FLOOR, shelf: null, scenery, boxes: new Map(ROW.map((id, i) => [id, { x: 30 + i * 85, y: 390, k }])) } as unknown as Room);
  const run = (seconds: number, each?: () => void) => { for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), each?.()); };
  /** Popcorn lying at the bottom of the page, at these places. */
  const lay = (...xs: number[]) => {
    const all = xs.map((x) => t["add"](true, "butter", x, FLOOR - 30));
    run(1.2);
    return all;
  };
  /** One stroke of the rod there, to the right and then to the left. */
  let way = 1;
  const strike = (x: number, y = FLOOR - 20) => t.flames.stroke(x, y, (way = -way) * 900, 0);
  const light = (x: number) => { let n = 0; while (!t.flames.lit.size && n < 20) (strike(x), n++, run(0.12)); return n; };
  return { t, hits, words, ash, run, lay, strike, light, has: (b: Bit) => t.flames.has(b), smoke: () => smoke, sparks: () => sparks };
}

describe("the ferro rod", () => {
  it("takes a few strikes", () => {
    const took = Array.from({ length: 30 }, (_, i) => { const c = camp(i + 1); c.lay(200); return c.light(200); });
    expect([Math.min(...took), Math.max(...took)]).toEqual([2, 3]);
  });
  it("throws sparks once for each stroke, and only when it's fast enough", () => {
    const c = camp(), { flames } = c.t;
    for (let i = 0; i < 10; i++) flames.stroke(200, 700, 900, 0);
    expect(c.sparks()).toBe(1);
    flames.stroke(200, 700, -900, 0);
    expect(c.sparks()).toBe(2);
    for (const v of [200, -200, 200]) flames.stroke(200, 700, v, 0);
    expect(c.sparks()).toBe(2);
  });
  it("only lights what it's near", () => {
    const c = camp(), [near, far] = c.lay(100, 340);
    c.light(100);
    expect([c.has(near), c.has(far)]).toEqual([true, false]);
  });
});

describe("popcorn on fire", () => {
  it("spreads to what's beside it, and burns to ash", () => {
    const c = camp(), all = c.lay(150, 172, 194, 216, 238);
    c.light(150);
    let most = 0;
    c.run(25, () => (most = Math.max(most, c.t.flames.lit.size)));
    expect(most).toBeGreaterThan(2);
    expect(c.t.bits.filter((b) => all.includes(b))).toEqual([]);
    expect(c.ash).toHaveLength(5);
    expect([c.t.flames.burning, c.t.flames.glow, c.t.settled]).toEqual([false, 0, true]);
  });
  it("makes one bigger fire when it's close together, and two when it isn't", () => {
    const all = (xs: number[]) => { const c = camp(); for (const b of c.lay(...xs)) c.t.flames.light(b); c.run(1); return c.t.flames.blazes; };
    const [one] = all([200]), together = all([180, 200, 220]);
    expect(together).toHaveLength(1);
    expect([together[0].many, together[0].k > one.k]).toEqual([3, true]);
    expect(all([80, 300])).toHaveLength(2);
    // Never one that's as wide as the page.
    for (const f of all(Array.from({ length: 16 }, (_, i) => 20 + i * 23))) expect(f.many).toBeLessThanOrEqual(6);
  });
  it("never burns what's in a box, or anybody's hat", () => {
    const c = camp(), had = ROW.map((id) => c.t.tubs.get(id)!.look.heap.length);
    for (const id of ROW) for (let i = 0; i < 12; i++) (c.strike(c.t.tubs.get(id)!.spot.x + 30, 385), c.run(0.1));
    expect([c.t.flames.burning, ROW.map((id) => c.t.tubs.get(id)!.look.heap.length)]).toEqual([false, had]);
    // One lying in it hops out of the way.
    c.t.blowOff("Ana", [0, -100, 0]);
    const { hat } = c.t.tubs.get("Ana")!;
    c.run(0.9);
    const [b] = c.lay(Math.round(hat.loose?.x ?? 60));
    c.t.flames.light(b);
    c.run(20);
    expect(hat.loose).toBeNull();
  });
  it("makes whoever it's thrown at cough, and is out after that", () => {
    const c = camp(), [b] = c.lay(200);
    c.t.flames.light(b);
    const { x, y, k } = c.t.tubs.get("Ben")!.spot;
    Object.assign(b, { x: x + 60 * k, y: y + 260, on: null });
    c.t["launch"](b, 0, -1500);
    c.run(1.5);
    expect([c.hits, c.words]).toEqual([["Ben"], ["Cough!"]]);
    expect(c.has(b)).toBe(false);
  });
  it("is put out by the rain", () => {
    const c = camp(), all = c.lay(100, 200, 300);
    for (const b of all) c.t.flames.light(b);
    c.t.touch({ id: "rain" });
    c.run(3);
    expect([c.t.flames.lit.size, c.t.bits.length > 0]).toEqual([0, true]);
  });
  it("makes the vacuum smoke", () => {
    const c = camp(), [b] = c.lay(200);
    c.t.flames.light(b);
    c.run(0.2);
    const had = c.smoke();
    for (let i = 0; i < 90 && c.t.bits.includes(b); i++) (c.t.vacuum(b.x + 4, b.y - 4), c.run(1 / 60));
    expect(c.t.bits).not.toContain(b);
    c.run(0.5);
    expect([c.smoke() - had >= 4, c.t.flames.lit.size]).toEqual([true, 0]);
  });
  it("pops a kernel", () => {
    const c = camp(), k = c.t["add"](false, "butter", 200, FLOOR - 20);
    c.run(1);
    c.t.flames.light(k);
    c.run(0.7);
    expect(k.popped).toBe(true);
  });
  it("stops with everything else when a remote is used, and can't be lit until it's going again", () => {
    const c = camp(1, "remote"), [b, o] = c.lay(120, 300);
    c.t.flames.light(b);
    c.run(1);
    c.t.use("Ana");
    c.run(0.2);
    expect(c.t.paused).toBeTruthy();
    for (let i = 0; i < 8; i++) (c.strike(300), c.run(0.1));
    c.run(20);
    expect([c.has(b), c.has(o)]).toEqual([true, false]);
    c.t.play();
    c.run(20);
    expect(c.t.bits).not.toContain(b);
  });
});
