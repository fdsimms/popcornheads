import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { ENOUGH, type Feet, LIES, type Leg, OFTEN, STRETCH, type Step, TIPS, type Why, hutIn, napAt, runsIn, seenIn, standsIn, stepIn } from "../../shared/hut.ts";
import { plainOutfit } from "../../shared/outfit.ts";
import { fresh, sceneIn } from "../../shared/scenery.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { SHAKE, SHEDS } from "../../shared/wet.ts";

const ROW = ["Ana", "Ben", "Cam", "Dee"], DAY = 1_798_000_000;

describe("a nap in the lean-to", () => {
  const naps = (on: string, people = ROW, days = 20) => {
    const all = new Map<number, NonNullable<ReturnType<typeof napAt>>>();
    for (let s = DAY; s < DAY + days * 86400; s += 20) {
      const nap = napAt(on, people, s);
      if (nap) all.set(nap.n, nap);
    }
    return [...all.values()];
  };
  it("is the same one for everyone, in whatever order their phone has the group", () => {
    let asleep = 0;
    for (let s = DAY; s < DAY + 86400; s += 47) {
      const nap = napAt("a", ROW, s);
      expect(napAt("a", ["Dee", "Ben", "Ana", "Cam"], s)).toEqual(nap);
      asleep += nap ? 1 : 0;
    }
    // Now and then, not most of the time.
    expect(asleep / (86400 / 47)).toBeGreaterThan(0.15);
    expect(asleep / (86400 / 47)).toBeLessThan(0.4);
  });
  it("lasts a few minutes, is never cut short, and is everyone's turn as often", () => {
    const all = naps("a"), stretches = (20 * 86400) / STRETCH;
    expect(Math.abs(all.length / stretches - OFTEN)).toBeLessThan(0.05);
    for (const { n, from, to } of all) {
      expect(to - from).toBeGreaterThanOrEqual(180);
      expect(from).toBeGreaterThanOrEqual(n * STRETCH);
      expect(to).toBeLessThanOrEqual((n + 1) * STRETCH);
    }
    for (const id of ROW) expect(Math.abs(all.filter((x) => x.who === id).length / all.length - 0.25)).toBeLessThan(0.05);
  });
  it("isn't at the same times for everything that's on, and nobody has one by themselves", () => {
    const [a, b] = [naps("a"), naps("b")].map((all) => all.map((x) => `${x.n} ${x.who}`));
    expect(a.filter((x) => b.includes(x)).length).toBeLessThan(a.length / 4);
    expect(naps("a", ["Ana"], 2)).toEqual([]);
  });
});

describe("getting out of the rain", () => {
  it("is for one of whoever would get wet, or anyone when nobody would, but nobody who isn't there", () => {
    const random = seeded(3), who = (people: Parameters<typeof runsIn>[0]) => new Set(Array.from({ length: 200 }, () => runsIn(people, random)));
    const p = (id: string, dry = false, away = false) => ({ id, dry, away });
    expect(who([p("Ana"), p("Ben", true), p("Cam"), p("Dee", false, true)])).toEqual(new Set(["Ana", "Cam"]));
    expect(who([p("Ana", true), p("Ben", true), p("Cam", false, true)])).toEqual(new Set(["Ana", "Ben"]));
    expect(who([p("Ana", false, true)])).toEqual(new Set([undefined]));
    expect(who([])).toEqual(new Set([undefined]));
  });
  it("keeps them dry, so they have nothing to shake off, and everyone else gets wet", () => {
    const t = new Toss({ random: seeded(1) }), k = 62 / WIDE;
    t.seat(ROW.map((id): Seated => ({ ...plainOutfit(0), outside: true, id, shape: "big", print: "plain", face: "none", hat: "none", hand: "none", mood: "in" })));
    t.place({ w: 390, h: 844, floor: 780, shelf: null, scenery: sceneIn({ x: 0, bottom: 470, width: 390, height: 350 }, [fresh("lean-to")], false), boxes: new Map(ROW.map((id, i) => [id, { x: 30 + i * 85, y: 390, k }])) } as unknown as Room);
    const limp = () => ROW.map((id) => t.tubs.get(id)!.limp > 0), was = () => ROW.map((id) => JSON.stringify(t.tubs.get(id)!.look.heap));
    const before = was(), shook = new Set<string>();
    t.touch({ id: "rain" });
    t.indoors = "Cam";
    for (let s = 0; s < SHEDS + 4 * SHAKE + 6; s += 1 / 60) {
      t.tick(1 / 60);
      if (Math.abs(s - 4) < 1 / 120) expect(limp()).toEqual([true, true, false, true]);
      for (const id of ROW) if (t.tubs.get(id)!.shakeAt > 0) shook.add(id);
      if (t.rainedFor() !== null && t.rainedFor()! > SHEDS) t.indoors = null;
    }
    expect(shook.has("Cam")).toBe(false);
    expect(shook.size).toBe(3);
    expect(was()).toEqual(before);
  });
});

/** The lean-to and somebody's place on a phone, a laptop and in full screen, a frame at a time. */
const SCREENS: Record<string, { hut: Feet; seat: Feet }> = {
  phone: { hut: { x: 280, y: 190, k: 0.4 }, seat: { x: 60, y: 290, k: 0.5 } },
  "right beside it on a phone": { hut: { x: 280, y: 190, k: 0.4 }, seat: { x: 290, y: 290, k: 0.5 } },
  laptop: { hut: { x: 900, y: 300, k: 0.75 }, seat: { x: 340, y: 380, k: 0.9 } },
  "full screen": { hut: { x: 1100, y: 640, k: 1.5 }, seat: { x: 300, y: 860, k: 1.5 } },
};
const HALF = 40, SIZE = { half: HALF, raised: 0 };
const film = (why: Why, leg: Exclude<Leg, "in">, at: { hut: Feet; seat: Feet }, from: number): Step[] => {
  const out: Step[] = [];
  for (let s = 0; s < 12; s += 1 / 60) {
    out.push(stepIn(why, leg, s, { ...at, size: SIZE, over: 0, from }));
    if (out.at(-1)!.done) return out;
  }
  throw new Error("It never ends");
};
const middle = ({ x, y, k, turn, up }: Step) => [x + Math.sin(turn) * 74 * k, y - up - Math.cos(turn) * 74 * k];
const apart = (a: Step, b: Step) => Math.hypot(middle(a)[0] - middle(b)[0], middle(a)[1] - middle(b)[1]);

describe("the way to the lean-to and back", () => {
  for (const [name, at] of Object.entries(SCREENS))
    for (const why of ["nap", "rain"] as const)
      it(`never jumps, ${why === "nap" ? "for a nap" : "in the rain"}: ${name}`, () => {
        const there = film(why, "goes", at, 0), rest = Array.from({ length: 60 }, (_, i) => stepIn(why, "in", i / 60, { ...at, size: SIZE, over: 0, from: 1 }));
        const most = 0.05 * Math.hypot(at.hut.x - at.seat.x, at.hut.y - at.seat.y) + 6 * at.hut.k;
        for (const leg of ["woken", "back"] as const) {
          const all = [...there, ...rest, ...film(why, leg, at, 1)];
          for (let i = 1; i < all.length; i++) {
            expect(apart(all[i], all[i - 1])).toBeLessThan(most);
            expect(Math.abs(all[i].k - all[i - 1].k)).toBeLessThan(0.05 * at.seat.k);
            expect(Math.abs(all[i].turn - all[i - 1].turn)).toBeLessThan(0.35);
          }
          for (const end of [all[0], all.at(-1)!]) {
            expect([end.x, end.y, end.k, end.turn, end.way].map((v, i) => Math.abs(v - [at.seat.x, at.seat.y, at.seat.k, 0, 0][i]) < 1e-6)).toEqual([true, true, true, true, true]);
            expect(end.inside).toBe(false);
          }
        }
      });
  it("can be turned around anywhere along it", () => {
    for (const at of Object.values(SCREENS)) {
      const goes = film("nap", "goes", at, 0);
      for (const i of [150, 180, 220, 260].filter((i) => i < goes.length)) {
        const here = goes[i], back = film("nap", "woken", at, here.way);
        const again = stepIn("rain", "goes", 0, { ...at, size: SIZE, over: 0, from: here.way });
        expect(Math.hypot(back[0].x - here.x, back[0].y - here.y)).toBeLessThan(1);
        expect(back.at(-1)!.way).toBe(0);
        // The rain has them end up somewhere else in it, so there it only has to be close.
        expect(Math.hypot(again.x - here.x, again.y - here.y)).toBeLessThan(70 * at.hut.k);
      }
    }
  });
  it("leaps over the side of the canoe, and is only behind it from the top of that", () => {
    const { hut, seat } = SCREENS.phone, over = 40;
    for (const why of ["nap", "rain"] as const) {
      const steps = Array.from({ length: 600 }, (_, i) => stepIn(why, "goes", i / 120, { hut, seat, size: SIZE, over, from: 0 }));
      const first = steps.find((s) => s.behind)!;
      expect(first.up).toBeGreaterThan(over * 0.9);
      expect(steps.at(-1)).toMatchObject({ out: 1, inside: true });
    }
  });
  it("ends on their side for a nap, on what's on the ground there, and on their feet in the rain", () => {
    const { hut, seat } = SCREENS.laptop, nap = stepIn("nap", "in", TIPS + 1, { hut, seat, size: SIZE, over: 0, from: 1 }), rain = stepIn("rain", "in", 3, { hut, seat, size: SIZE, over: 0, from: 1 });
    expect([nap.turn, nap.asleep, nap.done, nap.inside]).toEqual([LIES, true, true, true]);
    // The side they're on is what's lowest.
    expect(nap.y + HALF * nap.k).toBeCloseTo(standsIn(hut, "nap", 0).y);
    expect(Math.abs(middle(nap)[0] - hut.x)).toBeLessThan(20 * hut.k);
    expect(rain).toMatchObject({ ...standsIn(hut, "rain", 0), turn: 0, asleep: false, inside: true });
  });
  it("has room for somebody with shoes on, without the leaves going over any more of them", () => {
    const { hut } = SCREENS.laptop;
    // The top of a box's popcorn is about 146 over its foot, which with shoes on is that much further down.
    for (const why of ["nap", "rain"] as const) {
      const [plain, shod] = [0, 27].map((raised) => standsIn(hut, why, raised));
      expect(shod.y).toBe(plain.y);
      expect((148 + 27) * shod.k).toBeCloseTo(148 * plain.k);
    }
  });
});

describe("who can be seen in there", () => {
  const { hut } = SCREENS.laptop, sides = [0, 1200] as const, at = (x: number): Feet => ({ x, y: 380, k: 0.9 });
  it("goes by who's in front of it", () => {
    for (const why of ["nap", "rain"] as const) {
      expect(seenIn(hut, why, SIZE, [], sides)).toBe(1);
      expect(seenIn(hut, why, SIZE, [at(300), at(500)], sides)).toBe(1);
      expect(seenIn(hut, why, SIZE, [at(hut.x - 25), at(hut.x + 25)], sides)).toBeLessThan(ENOUGH);
      // Past the edge of the picture.
      expect(seenIn(hut, why, SIZE, [], [0, hut.x - 60])).toBeLessThan(ENOUGH);
    }
  });
  it("is nowhere when there's no lean-to", () => {
    const scene = (id: "lean-to" | "palm") => sceneIn({ x: 10, bottom: 470, width: 390, height: 350 }, [fresh(id)], false);
    expect(hutIn(scene("palm"))).toBeNull();
    expect(hutIn(scene("lean-to"))!.k).toBeGreaterThan(0);
  });
});

describe("how it moves", () => {
  it("has a name of its own for every animation, because of two with the same one only the last is ever used", () => {
    const names = [...readFileSync(new URL("../../web/src/styles.css", import.meta.url), "utf8").matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(50);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});
