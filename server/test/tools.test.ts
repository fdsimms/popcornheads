import { describe, expect, it } from "vitest";
import { HOME } from "../../shared/scenery.ts";
import { HEAPED, type Out, SHAPES, Scoopful, TOOLS, toolsBySet, toolsIn } from "../../shared/tools.ts";

// What's in the scoop, as a hand carries it, stops short with it and flicks it. A phone draws 60 times a second, and some of them 120.

const FLAT = -10 * (Math.PI / 180);
type Leg = readonly [vx: number, vy: number, seconds: number];
/** A scoop with this many in it, moved like this, one leg after another. */
function carry(many: number, legs: readonly Leg[], fps = 60) {
  const s = new Scoopful(), out: Out[] = [];
  const go = (vx: number, vy: number, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / fps) out.push(...s.move(1 / fps, many - out.length, [vx, vy], FLAT));
  };
  go(0, 0, 0.3);
  for (const leg of legs) go(...leg);
  go(0, 0, 0.5);
  return { out, left: s.pieces };
}
const FULL = HEAPED.length;
/** Up to this speed and back to nothing, in this many seconds. */
const swing = (vx: number, vy: number, seconds: number): Leg[] =>
  Array.from({ length: 12 }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / 12)).map((k) => [vx * k, vy * k, seconds / 12]);

describe("popcorn in the scoop", () => {
  it("stays in it while it's carried about", () => {
    // Quick, but without stopping short. With only its real weight, all of it would be out.
    for (const fps of [60, 120]) for (const [vx, vy] of [[1100, 0], [-1100, 0], [0, 1100], [0, -1100], [770, -770]]) {
      const { out, left } = carry(FULL, [...swing(vx, vy, 0.3), [0, 0, 0.2], ...swing(-vx, -vy, 0.3)], fps);
      expect(out, `${vx}, ${vy} at ${fps}`).toEqual([]);
      expect(left).toHaveLength(FULL);
    }
  });
  it("goes on when a flick stops short, the way it was going", () => {
    for (const fps of [60, 120]) for (const [vx, vy] of [[0, -1900], [1900, 0], [-1900, 0], [1300, -1300], [-1300, -1300]]) {
      const { out } = carry(FULL, [[vx, vy, 0.1]], fps), about = `${vx}, ${vy} at ${fps}`;
      expect(out.length, about).toBeGreaterThan(FULL / 2);
      for (const o of out) {
        if (vx) expect(Math.sign(o.vx), about).toBe(Math.sign(vx));
        if (vy) expect(o.vy, about).toBeLessThan(0);
        expect(Math.hypot(o.vx, o.vy), about).toBeGreaterThan(600);
      }
    }
  });
  it("can't go through the bottom", () => {
    const { out, left } = carry(FULL, [[0, 1900, 0.1]]);
    // Pulled down hard it's left behind, but only as far as it jumps, and then the scoop has it again.
    expect(out.filter((o) => o.vy > 0 && o.y > 20)).toEqual([]);
    for (const p of left) expect(p.y).toBeLessThanOrEqual(0);
  });
  it("settles down again, with those above dropping into the places of those that left", () => {
    const { left } = carry(5, swing(700, -300, 0.4));
    for (const p of left) expect([Math.abs(p.x) < 1, Math.abs(p.y) < 1, Math.abs(p.u) < 20, Math.abs(p.v) < 60]).toEqual([true, true, true, true]);
  });
  it("starts over with an empty one", () => {
    const s = new Scoopful();
    s.move(1 / 60, 4, [800, 0], FLAT);
    s.empty();
    expect(s.pieces).toEqual([]);
    expect(s.move(1 / 60, 0, [0, 0], FLAT)).toEqual([]);
  });
});

describe("the tray", () => {
  it("has the ferro rod only in the jungle, champagne only in Paris, and the rest everywhere", () => {
    const usual = ["vacuum", "scoop", "duster", "paddle"];
    expect(toolsIn("jungle")).toEqual([...usual, "ferro"]);
    expect(toolsIn("paris")).toEqual([...usual, "champagne"]);
    for (const place of [null, HOME] as const) expect(toolsIn(place)).toEqual(usual);
    expect(Object.keys(SHAPES).sort()).toEqual([...TOOLS].sort());
  });
  it("says which show a tool is from, and has the everyday ones first", () => {
    const usual = ["vacuum", "scoop", "duster", "paddle"];
    expect(toolsBySet(toolsIn("jungle"))).toEqual([{ show: undefined, ids: usual }, { show: "outlast", ids: ["ferro"] }]);
    expect(toolsBySet(toolsIn("paris"))).toEqual([{ show: undefined, ids: usual }, { show: "emily-in-paris", ids: ["champagne"] }]);
    for (const place of [null, HOME] as const) expect(toolsBySet(toolsIn(place))).toEqual([{ show: undefined, ids: usual }]);
    // None is left out.
    expect(toolsBySet(TOOLS).flatMap((set) => set.ids).sort()).toEqual([...TOOLS].sort());
  });
});
