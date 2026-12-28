import { describe, expect, it } from "vitest";
import { LIGHTS } from "../../shared/daylight.ts";
import { standsAt, WAYS_OUT } from "../../shared/exile.ts";
import { awayBy, clearAt, fireIn, inLight, isClear, isPast, liesBy, lightOf, loomsBy, ringsAt } from "../../shared/firelight.ts";
import { type BackgroundId, HOME, LASTS, type Placed, THINGS, fresh } from "../../shared/scenery.ts";
import { CAMP, MOONS } from "../../web/src/camp.ts";
import { outlineOf } from "../../web/src/draw.ts";

const at = (id: Placed["id"], x: number, y: number): Placed => ({ ...fresh(id), x, y });
const camp = THINGS.filter((t) => t.from !== HOME && t.from !== "paris").map((t) => fresh(t.id));
/** On a phone the scenery in full screen goes back about this far. */
const UPS = [0, 240, 480];

describe("what the fire lights at night", () => {
  it("is only there at night, and only with a fire", () => {
    expect(LIGHTS.filter((light) => fireIn(camp, light))).toEqual(["night"]);
    expect(fireIn(camp.filter((p) => p.id !== "campfire"), "night")).toBeNull();
    // The living room has a lamp instead.
    expect(fireIn(THINGS.filter((t) => t.from === HOME).map((t) => fresh(t.id)), "night")).toBeNull();
  });
  it("gets darker in rings, each one all the way inside the next", () => {
    for (const up of UPS) for (const side of ["across", "up", "down"] as const) {
      const sizes = ringsAt(up).map((r) => r[side]);
      expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
      expect(new Set(sizes).size).toBe(3);
    }
  });
  it("is as big as the fire: more when it's tapped, none when it's out, and never with a jump", () => {
    expect([lightOf(null, 1), lightOf(null, 0), lightOf(LASTS.campfire, 1)]).toEqual([1, 0, 1]);
    expect(lightOf(0.2, 1)).toBeGreaterThan(1.1);
    expect(ringsAt(480, lightOf(null, 0))).toEqual(ringsAt(480).map(() => ({ across: 0, up: 0, down: 0 })));
    const all = [...Array.from({ length: 100 }, (_, i) => lightOf(null, (i + 1) / 100)), ...Array.from({ length: 141 }, (_, i) => lightOf(i / 100, 1))];
    for (let i = 1; i < all.length; i++) expect(Math.abs(all[i] - all[i - 1])).toBeLessThan(0.05);
  });
  it("reaches somebody less the further out they are, down to nothing", () => {
    for (const up of UPS) {
      expect(clearAt(0, 0, up)).toBe(1);
      const out = Array.from({ length: 40 }, (_, i) => clearAt(i * 60, 20, up));
      expect(out).toEqual([...out].sort((a, b) => b - a));
      expect(out.at(-1)).toBe(0);
    }
  });
});

describe("a shadow", () => {
  const around = [-400, -120, -8, 0, 8, 120, 400];
  it("falls away from the fire, over the ground in front of it and up what's behind it", () => {
    for (const x of around) for (const y of [-40, -15, -14, 0, 30, 500]) {
      if (isPast(y)) {
        const loom = loomsBy(x, y);
        expect(Math.sign(loom.x)).toBe(Math.sign(x));
        expect(loom.y).toBeLessThan(0);
        expect(loom.k).toBeGreaterThan(1);
      } else {
        const lies = liesBy(x, y);
        expect(Math.sign(lies.along)).toBe(Math.sign(x));
        // Never so thin that it can't be seen.
        expect(lies.down).toBeGreaterThan(0.2);
      }
    }
  });
  it("is bigger the closer something is to the fire", () => {
    expect(loomsBy(20, -30).k).toBeGreaterThan(loomsBy(200, -30).k);
  });
  it("turns bit by bit as things are moved, right by the fire too", () => {
    for (let x = -300; x < 300; x += 2) {
      const [a, b] = [liesBy(x, 20), liesBy(x + 2, 20)];
      expect(Math.abs(a.along - b.along) + Math.abs(a.down - b.down)).toBeLessThan(0.15);
    }
  });
  it("is on the side of somebody that's turned away from the fire, bit by bit as they're further to the side, and never all over them", () => {
    expect(awayBy(0)).toBe(0);
    let last = -1;
    for (let dx = -768; dx <= 768; dx += 4) {
      const now = awayBy(dx);
      expect(now).toBeGreaterThan(last);
      expect(Math.abs(now)).toBeLessThan(0.9);
      expect(Math.sign(now)).toBe(Math.sign(dx));
      if (dx > -768) expect(now - last).toBeLessThan(0.05);
      last = now;
    }
  });
  it("isn't there for what's far out in the dark", () => {
    const fire = at("campfire", 100, -100);
    expect([inLight(at("palm", 200, -100), fire, 0), inLight(at("palm", 730, -100), fire, 0)]).toEqual([true, false]);
  });
  it("can be drawn of everything there is, all in one color", () => {
    for (const [id, { svg, back = "", casts = svg }] of Object.entries(CAMP)) {
      const shape = outlineOf(back + casts, 3, "#123456");
      expect(shape, id).toContain("<path");
      expect(new Set(shape.match(/#[0-9A-Fa-f]{6}/g)), id).toEqual(new Set(["#123456"]));
    }
  });
});

describe("the moon", () => {
  it("is as bright as ever where nothing is in front of it", () => {
    for (const moon of Object.values(MOONS)) {
      expect(isClear(camp, moon)).toBe(true);
      expect(isClear([at("palm", moon[0], -140)], moon)).toBe(false);
    }
  });
  it("is over the island, wherever somebody can be sent to one", () => {
    for (const [id, way] of Object.entries(WAYS_OUT)) if (way) {
      const [x, y] = MOONS[id as BackgroundId]!, [stands, foot] = standsAt(way);
      expect(Math.abs(x - stands)).toBeLessThan(80);
      expect(y).toBeLessThan(foot);
    }
  });
});
