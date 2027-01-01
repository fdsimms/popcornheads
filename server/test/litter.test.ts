import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { HAIR, type Outfit } from "../../shared/outfit.ts";
import { MOST_LITTER } from "../../shared/litter.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";

// What comes off things and stays at the bottom of the page.

const IDS = ["ana", "ben", "cam", "dee"];
function start(hand: Outfit["hand"] = "money", { tray = null as Room["tray"], keeps = true } = {}) {
  const hits: string[] = [], t = new Toss({ random: seeded(4), hit: (id) => hits.push(id) });
  t.keeps = keeps;
  t.catches = 0;
  t.seat(IDS.map((id, i): Seated => ({ id, hat: "none", hand: i ? "none" : hand, body: "box", print: "plain", face: "none", flavor: "butter", shape: HAIR[i % HAIR.length].id, mood: "in" })));
  const room: Room = { w: 390, floor: 700, shelf: null, tray, boxes: new Map(IDS.map((id, i) => [id, { x: 20 + i * 92, y: 330, k: 70 / WIDE }])) };
  t.place(room);
  const run = (seconds: number) => { for (let s = 0; s < seconds; s += 1 / 60) t.tick(1 / 60); };
  const rest = () => { let s = 0; for (; s < 40 && !t.settled; s += 1 / 60) t.tick(1 / 60); return s; };
  return { t, room, hits, run, rest };
}
/** Prize money that has all come down. */
function rained(...args: Parameters<typeof start>) {
  const a = start(...args);
  a.t.use("ana");
  a.run(1), a.rest();
  return a;
}

describe("what has come to stay", () => {
  it("lies flat on the floor until somebody clears it up", () => {
    const { t, run } = rained();
    expect([t.props, t.litter.lying.length]).toEqual([[], 21]);
    run(10);
    for (const p of t.litter.props) expect([Math.abs(p.y + t.litter.half(p) - 700) < 1, p.flat, p.left]).toEqual([true, 0.38, 1]);
    expect(t.settled).toBe(true);
  });
  it("goes away by itself where there's no keeping it", () => {
    const { t } = rained("money", { keeps: false });
    expect([t.props, t.litter.lying]).toEqual([[], []]);
  });
  it("includes a pizza crust and a hermit crab's old shell", () => {
    const pizza = start("pizza");
    for (let i = 0; i < 3; i++) (pizza.t.use("ana"), pizza.run(0.7));
    pizza.run(2), pizza.rest();
    expect(pizza.t.litter.props.map((p) => p.kind)).toEqual(["crust"]);
    const crab = start("hermit-crab");
    crab.t.use("ana"), crab.run(2), crab.rest();
    expect(crab.t.litter.props.map((p) => p.kind)).toEqual(["shell"]);
  });
  it("lies on what's in the tray's corner, never behind it", () => {
    const tray: Room["tray"] = [[280, 40], [390, 40]], { t } = rained("money", { tray }), over = t.litter.props.filter((p) => p.x > 285);
    expect(over.length).toBeGreaterThan(0);
    for (const p of over) expect(p.y + t.litter.half(p)).toBeLessThanOrEqual(661);
  });
  it("comes back from past the edge of the page, also beside what's in the corner, and when the page gets narrower", () => {
    const tray: Room["tray"] = [[280, 40], [390, 40]], { t, run, rest, room } = start("money", { tray });
    for (const x of [384, 300, 6]) t.prop({ kind: "cork", x, y: 300, size: 1, vx: (x - 100) * 2, vy: -500, spin: 10 });
    const inside = (w: number) => t.litter.props.map((p) => p.x >= t.litter.half(p) && p.x <= w - t.litter.half(p));
    run(3), rest();
    expect(inside(390)).toEqual([true, true, true]);
    t.place({ ...room, w: 320, tray: [[210, 40], [320, 40]] });
    run(3), rest();
    expect([inside(320), t.settled]).toEqual([[true, true, true], true]);
  });
  it("can be picked up and thrown, stays on the page, and is never a hit", () => {
    const { t, run, rest, hits } = rained(), p = t.litter.props[0];
    t.press(1, p.x, p.y, 0, false, { prop: p.id });
    for (let i = 1; i <= 6; i++) (t.move(1, p.x + i * 30, p.y - i * 60, i * 16), t.tick(1 / 60));
    expect(p.y).toBeLessThan(500);
    t.release(1, p.x + 210, p.y - 420, 112);
    expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(1000);
    run(0.3), rest();
    expect([t.litter.lying.length, p.x > 0 && p.x < 390, Math.abs(p.y + t.litter.half(p) - 700) < 1, hits]).toEqual([21, true, true, []]);
  });
  it("hops when it's tapped", () => {
    const { t, rest } = rained(), p = t.litter.props[0], low = p.y;
    t.press(1, p.x, p.y, 0, true, { prop: p.id });
    t.release(1, p.x, p.y, 100);
    t.tick(1 / 60);
    expect(p.y).toBeLessThan(low);
    rest();
    expect(t.litter.lying.length).toBe(21);
  });
  it("is taken by the vacuum", () => {
    const { t, run } = rained();
    for (let x = 0; x <= 390; x += 8) (t.vacuum(x, 690), run(0.1));
    expect(t.litter.lying).toEqual([]);
  });
  it("moves with the floor", () => {
    const { t, room, rest } = rained();
    t.place({ ...room, floor: 760 });
    rest();
    for (const p of t.litter.props) expect(Math.abs(p.y + t.litter.half(p) - 760)).toBeLessThan(1);
  });
  it("doesn't pile up forever", () => {
    const { t, run, rest } = start();
    for (let i = 0; i < 5; i++) (t.use("ana"), run(8));
    rest();
    expect(t.litter.lying.length).toBe(MOST_LITTER);
  });
});
