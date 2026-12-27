import { describe, expect, it } from "vitest";
import { CATCHES, GOES_DOWN, NECK, SWALLOWS, THROAT, TIP, TOSSES, eating, enjoys, lumpOf, onBill, swallowing } from "../../shared/toucan.ts";

// How a toucan holds itself while it eats. What it does on Now is in tricks.test.ts.

describe("a toucan eating", () => {
  it("dips its head, throws it back as it lets go, and keeps its bill open until it has caught it", () => {
    expect(eating(0)).toMatchObject({ nod: 0, lean: 0 });
    expect(Math.max(...[0.3, 0.35, 0.4].map((s) => eating(s).nod))).toBeGreaterThan(15);
    // It holds on to the piece until then.
    for (let s = 0; s < TOSSES - 0.03; s += 0.02) expect(eating(s).open).toBeLessThan(0.5);
    for (let s = TOSSES + 0.04; s <= CATCHES; s += 0.02) expect(eating(s)).toMatchObject({ open: 1, nod: eating(CATCHES).nod });
    expect(eating(CATCHES).nod).toBeLessThan(-60);
  });
  it("goes on from there when it swallows, and ends the way it flies", () => {
    for (const part of ["nod", "lean"] as const) expect(swallowing(0)[part]).toBeCloseTo(eating(CATCHES)[part]);
    for (const part of ["nod", "lean", "open"] as const) expect(swallowing(SWALLOWS)[part]).toBeCloseTo(0);
  });
  it("has a lump that only goes down, and nothing is left of it", () => {
    let was = 0;
    for (let s = 0; s < 2; s += 0.02) (expect(lumpOf(s).down).toBeGreaterThanOrEqual(was), (was = lumpOf(s).down));
    expect(lumpOf(GOES_DOWN / 2).size).toBe(1);
    for (const s of [0, 2, Infinity]) expect(lumpOf(s)).toMatchObject({ size: 0, full: 0 });
    expect([enjoys(0.1), enjoys(Infinity)]).toEqual([true, false]);
  });
  it("has its bill where it's drawn, whichever way it's facing", () => {
    expect(onBill(TIP, { nod: 0, turn: 0, face: 1 })).toEqual([...TIP]);
    expect(onBill(TIP, { nod: 0, turn: 0, face: -1 })).toEqual([-TIP[0], TIP[1]]);
    // With its head back, up over its neck on both sides.
    const [right, left] = ([1, -1] as const).map((face) => onBill(TIP, { nod: -90, turn: 0, face }));
    expect(right[0]).toBeCloseTo(-left[0]);
    expect(right[0]).toBeCloseTo(NECK[0]);
    expect(right[1]).toBeCloseTo(NECK[1] - (TIP[0] - NECK[0]));
    expect(onBill(THROAT, { nod: 0, turn: Math.PI, face: 1 })[0]).toBeCloseTo(-THROAT[0]);
  });
});
