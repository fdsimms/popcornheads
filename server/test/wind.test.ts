import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { fresh, sceneIn } from "../../shared/scenery.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";

// The wind under the helicopter (shared/wind.ts), over four people in the camp on a phone. It came for Ben.

const ROW = ["Ana", "Ben", "Cam", "Dee"];
function camp(who: Partial<Seated>[] = [], seed = 1) {
  const hits: string[] = [];
  const t = new Toss({ random: seeded(seed), hit: (id) => hits.push(id) });
  t.seat(ROW.map((id, i): Seated => ({ outside: true, id, shape: "big", flavor: "butter", hat: "cap", body: "box", print: "plain", face: "none", hand: "none", mood: "in", ...who[i] })));
  const k = 62 / WIDE, scenery = sceneIn({ x: 0, bottom: 470, width: 390, height: 350 }, [fresh("crab-tree")], false);
  t.place({ w: 390, h: 844, floor: 780, shelf: null, scenery, boxes: new Map(ROW.map((id, i) => [id, { x: 30 + i * 85, y: 390, k }])) } as unknown as Room);
  /** It comes, blows for a while and leaves. */
  const blows = (seconds = 3, each?: () => void) => {
    for (let s = 0; s < seconds; s += 1 / 60) (t.wind.blow(Math.min(1, s * 2, (seconds - s) * 2), 0, 146, "Ben"), t.tick(1 / 60), each?.());
    t.wind.drops();
  };
  const rests = () => { let s = 0; for (; s < 30 && !t.settled; s += 1 / 60) t.tick(1 / 60); return s; };
  const popcorn = () => ROW.map((id) => t.tubs.get(id)!.look.heap.length);
  return { t, hits, blows, rests, popcorn };
}

describe("the wind", () => {
  it("blows everybody's hat off but whoever it came for, and they all come back", () => {
    const c = camp(), off = new Set<string>();
    c.blows(3, () => ROW.forEach((id) => c.t.tubs.get(id)!.hat.loose && off.add(id)));
    expect([...off].sort()).toEqual(["Ana", "Cam", "Dee"]);
    expect(c.rests()).toBeLessThan(25);
    expect(ROW.map((id) => c.t.tubs.get(id)!.hat.loose)).toEqual([null, null, null, null]);
  });
  it("leaves an animal where it is", () => {
    const c = camp([{ hat: "tree-frog" }]);
    let off = false;
    c.blows(3, () => (off ||= !!c.t.tubs.get("Ana")!.hat.loose));
    expect(off).toBe(false);
  });
  it("is never a hit, and a box is as full as it was", () => {
    for (let seed = 1; seed < 9; seed++) {
      const c = camp([], seed), had = c.popcorn();
      let most = 0;
      c.blows(3, () => (most = Math.max(most, c.t.bits.length)));
      expect(most).toBeGreaterThan(0);
      c.rests();
      expect(c.hits).toEqual([]);
      expect(c.popcorn()).toEqual(had);
    }
  });
  it("only takes popcorn from people who are coming", () => {
    const c = camp([{ mood: "wait" }, {}, { mood: "out" }, { mood: "wait" }]);
    c.blows();
    expect(c.t.bits).toEqual([]);
  });
  it("pushes away from where it comes down, hardest right under it", () => {
    const { wind } = camp().t;
    wind.blow(1, 0, 146, "Ben");
    expect([wind.pushAt(60) < 0, wind.pushAt(300) > 0]).toEqual([true, true]);
    expect([wind.forceAt(146) > wind.forceAt(300), wind.forceAt(300) > wind.forceAt(385)]).toEqual([true, true]);
  });
  it("is over when the helicopter is gone", () => {
    const c = camp();
    c.blows();
    expect([c.t.wind.blowing, c.t.wind.forceAt(146), c.t.wind.pushAt(300)]).toEqual([false, 0, 0]);
    c.rests();
    expect(ROW.every((id) => !c.t.tubs.get(id)!.hat.loose)).toBe(true);
  });
  it("blows nobody about when less motion is turned on", () => {
    const c = camp();
    c.t.still = true;
    c.blows();
    expect([c.t.bits.length, ROW.some((id) => c.t.tubs.get(id)!.hat.loose)]).toEqual([0, false]);
  });
});
