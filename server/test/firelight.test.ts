import { describe, expect, it } from "vitest";
import { LIGHTS } from "../../shared/daylight.ts";
import { standsAt, WAYS_OUT } from "../../shared/exile.ts";
import { BODY, DARKEST, awayBy, clearAt, darkBy, darkOn, fireIn, inLight, isClear, isPast, liesBy, lightOf, loomsBy, reaches, ringsAt, shadeOn, skyLean, skyOf, walledOff, wallOf } from "../../shared/firelight.ts";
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
    const fire = at("campfire", 400, -170);
    for (const x of around) for (const y of [-40, -15, -14, 0, 30, 500]) {
      if (isPast(at("ferns", fire.x + x, fire.y + y), fire)) {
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
  it("is never on the ground on the side that's toward the fire", () => {
    const fire = at("campfire", 400, -130);
    // The fire is right in front of it, however close.
    expect(isPast(at("lean-to", 400, -131), fire)).toBe(true);
    expect(isPast(at("lean-to", 400, -130), fire)).toBe(false);
    // Beside the fire it falls to the side, so there it's on the ground.
    expect(isPast(at("lean-to", 700, -131), fire)).toBe(false);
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
    for (const [id, { svg, back = "", front, whole = svg, casts = whole }] of Object.entries(CAMP)) for (const of of [back + casts, back + whole, front ?? whole]) {
      const shape = outlineOf(of, 3, "#123456");
      expect(shape, id).toContain("<path");
      expect(new Set(shape.match(/#[0-9A-Fa-f]{6}/g)), id).toEqual(new Set(["#123456"]));
    }
  });
});

describe("how dark something in front of the fire is", () => {
  const fire = at("campfire", 384, -170), dark = (p: Placed, ...others: Placed[]) => darkOn(p, fire, [fire, p, ...others], 0);
  it("is all dark when it's right in front, because the light is behind it", () => {
    for (const p of [at("lean-to", 384, -110), at("ferns", 384, -110), at("camp-sign", 384, -110)]) expect(dark(p)).toBeCloseTo(DARKEST);
  });
  it("is less dark the further to the side it is, until it's out of the light", () => {
    expect(shadeOn(at("ferns", 600, -160), fire, [fire])).toBeLessThan(shadeOn(at("ferns", 450, -160), fire, [fire]));
    expect(dark(at("camp-sign", 520, -168))).toBeLessThan(DARKEST / 2);
    const corner = at("campfire", 60, -170), far = at("palm", 740, -160);
    expect(darkOn(far, corner, [corner, far], 0)).toBeCloseTo(DARKEST);
  });
  it("is never less than nothing, or more than where no light gets to, wherever it is and however far back", () => {
    for (const t of THINGS.filter((x) => x.id !== "campfire")) for (const up of UPS) for (let x = 0; x <= 768; x += 48) for (let y = -170; y <= -90; y += 20) {
      const p = at(t.id, x, y), now = darkOn(p, fire, [fire, p], up);
      expect(now).toBeGreaterThan(-1e-9);
      expect(now).toBeLessThan(DARKEST + 1e-9);
    }
  });
  it("changes bit by bit as it's moved along in front of the fire", () => {
    for (let x = 0; x < 768; x += 2) expect(Math.abs(dark(at("lean-to", x, -140)) - dark(at("lean-to", x + 2, -140)))).toBeLessThan(0.04);
  });
  it("is none for the fire itself", () => expect(darkOn(fire, fire, [fire], 0)).toBe(0));
  it("goes with the size of the light, and is all there is when the fire is out", () => {
    expect([darkBy(0.2, 1), darkBy(0.2, 0.5), darkBy(0.2, 0)]).toEqual([expect.closeTo(0.2), expect.closeTo((0.2 + DARKEST) / 2), DARKEST]);
  });
});

describe("the lean-to, which is a wall", () => {
  const fire = at("campfire", 632, -172), leanTo = at("lean-to", 626, -107);
  it("lets no light past when it's in front of the fire", () => {
    const wall = wallOf(leanTo, fire)!;
    expect(wall.from).toBeLessThan(-90);
    expect(wall.to).toBeGreaterThan(80);
    // Right in front of it, and as far as anybody stands from it.
    for (const y of [80, 160, 600]) expect(walledOff(0, y, BODY, fire, [leanTo])).toBe(1);
    // A fern in there is dark, and so is one that's further to the side the closer it is to whoever is looking.
    expect(shadeOn(at("ferns", 626, -70), fire, [leanTo])).toBe(1);
  });
  it("gets wider on the way, and has two ends", () => {
    const wide = (y: number) => Array.from({ length: 400 }, (_, i) => walledOff(i * 10 - 2000, y, 5, fire, [leanTo])).filter((h) => h === 1).length;
    expect(wide(300)).toBeGreaterThan(wide(100));
    expect(walledOff(-700, 100, BODY, fire, [leanTo])).toBe(0);
  });
  it("keeps nothing out when it's behind the fire, and nothing else is a wall", () => {
    expect(wallOf(at("lean-to", 626, -180), fire)).toBeNull();
    expect(walledOff(0, 100, BODY, fire, [at("ferns", 626, -107), at("camp-sign", 626, -107), at("palm", 626, -107)])).toBe(0);
  });
});

describe("the moon", () => {
  it("is as bright as ever where nothing is in front of it", () => {
    for (const moon of Object.values(MOONS)) {
      expect(isClear(camp, moon)).toBe(true);
      expect(isClear([at("palm", moon[0], -140)], moon)).toBe(false);
      // A shadow is bigger than what it's of, so it can get there when that doesn't.
      expect([1, 3].map((k) => reaches("ferns", moon[0], -140, k, moon))).toEqual([false, true]);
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

describe("a flare in the sky", () => {
  it("is nothing once it has burned out", () => {
    expect(skyOf([])).toBeNull();
    expect(skyOf([{ x: 10, y: 10, left: 0 }])).toBeNull();
  });
  it("is between the ones that burn, more toward the brighter one", () => {
    expect(skyOf([{ x: 0, y: 100, left: 1 }, { x: 100, y: 200, left: 0.25 }])).toEqual({ x: 20, y: 120, left: 1 });
  });
  it("casts shadows away from itself, longer the lower it is, and only so long", () => {
    expect(skyLean(-100, 300)).toBeGreaterThan(0);
    expect(skyLean(100, 300)).toBeLessThan(0);
    expect(skyLean(-100, 150)).toBeGreaterThan(skyLean(-100, 300));
    expect(skyLean(-4000, 100)).toBe(1.8);
    expect(skyLean(100, -50)).toBe(skyLean(100, 60));
  });
});
