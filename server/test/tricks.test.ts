import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { PARTS, type Outfit } from "../../shared/outfit.ts";
import { fullHeap } from "../../shared/pile.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { AIMS, AJAR, APART, CLIMB, HEARTS, LANDS, MEET, PUFFS, REACH, SHELLS, SHOWS, SPLITS, STAYS, TAKES, TIP_AT, type Trick, WHEN, WHOLE, armOf, burning, bursting, liftOf, popIn, trickOf } from "../../shared/tricks.ts";

// What happens on Now when what someone's holding is tapped.

/** Four boxes in front of the picture on a phone, and the same four further down, holding whatever they're given. */
function start(hands: Outfit["hand"][], moods: Mood[] = ["in", "in", "in", "in"], still = false) {
  const said = { smoke: 0, words: [] as string[], hits: 0 };
  const t = new Toss({ random: seeded(1), smoke: () => said.smoke++, word: (_x, _y, text) => said.words.push(text), hit: () => said.hits++ });
  t.still = still;
  const ids = ["front", "night"].flatMap((row) => ["ana", "ben", "cam", "dee"].map((p) => `${row}/${p}`));
  const room: Room = { w: 390, floor: 770, shelf: null, boxes: new Map(ids.map((id, i) => [id, i < 4 ? { x: 20 + i * 90, y: 240, k: 81 / WIDE } : { x: 40 + (i - 4) * 79, y: 560, k: 64 / WIDE }])) };
  const seat = (m = moods) => t.seat(ids.map((id, i): Seated => ({ id, hand: hands[i % 4] ?? "none", mood: m[i % 4], hat: i % 2 ? "cap" : "none", body: "box", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
  seat();
  t.place(room);
  const run = (seconds: number, each?: () => void) => {
    for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), each?.());
  };
  const rest = () => {
    let s = 0;
    for (; s < 40 && !t.settled; s += 1 / 60) (t.tick(1 / 60), (t.stale = false));
    return s;
  };
  /** Popcorn, kernels and hats all over the place. */
  const mess = () => {
    for (const id of ids) for (let i = 0; i < 3; i++) t.hop(id);
    for (const b of t.bits) b.vx *= 3;
    for (const [i, o] of [...t.tubs.values()].entries()) if (i % 2) o.hat.knock([o.spot.x + 40, o.spot.y], 0, o.spot.k, [120, -600, 5]);
  };
  const where = () => JSON.stringify([t.bits.map((b) => [b.x, b.y, b.turn]), t.fallen.map(({ loose: l }) => [l.x, l.y]), t.lights.map((l) => [l.x, l.y, l.left])]);
  return { t, ids, run, rest, mess, seat, said, where, box: (id: string) => t.tubs.get(id)! };
}

describe("the arm", () => {
  const tricks = Object.keys(TAKES) as Trick[];
  it.each(tricks)("of a %s starts and ends where it rests, and never jumps", (trick) => {
    const at = (s: number) => armOf(trick, s, false), part = trick === "clap" ? AJAR : trick === "torch" ? 1 : 0;
    for (const s of [0, TAKES[trick]]) {
      expect(at(s).turn).toBeCloseTo(0, 1);
      expect(at(s).up).toBeCloseTo(0, 1);
      expect(at(s).part).toBeCloseTo(part, 1);
    }
    // What it kicks back by, all at once, is on purpose. Nothing else is.
    for (let s = 0; s < TAKES[trick]; s += 0.01) if (Math.abs(s - WHEN[trick]) > 0.02) expect(Math.abs(at(s + 0.01).up - at(s).up), `${s}`).toBeLessThan(3);
  });
  it("stays put with less motion", () => {
    for (const trick of tricks) for (let s = 0; s < TAKES[trick]; s += 0.05) expect(armOf(trick, s, true)).toMatchObject({ turn: 0, up: 0 });
  });
  it("shuts a clapperboard when it claps, and only then", () => {
    expect(armOf("clap", WHEN.clap, false).part).toBeCloseTo(0, 1);
    expect(armOf("clap", WHEN.clap - 0.08, false).part).toBeLessThan(AJAR - 20);
  });
});

it("everything there is to hold does something when it's tapped, and it's over in a moment", () => {
  for (const { id } of PARTS.hand) {
    const { t, rest, box } = start([id]);
    t.use("front/ana");
    expect(box("front/ana").act?.trick, id).toBe(trickOf(id));
    if (trickOf(id) === "remote") t.tick(0.2), t.play();
    expect(rest(), id).toBeLessThan(12);
    expect(box("front/ana").act, id).toBeNull();
    expect(t.lights, id).toEqual([]);
  }
});

describe("a flare gun", () => {
  it("sends one up that stays on the page, goes off, and burns out", () => {
    for (const id of ["front/ana", "front/dee", "night/dee"]) {
      const { t, run, said, box } = start(["flare-gun", "none", "none", "flare-gun"]);
      t.use(id);
      run(WHEN.flare + 0.05);
      const [flare] = t.lights, from = flare.y;
      expect(box(id).rock).not.toBe(0);
      run(1.1, () => t.lights.length && expect(t.lights[0].x > 40 && t.lights[0].x < 350 && t.lights[0].y > 40).toBe(true));
      expect(flare.lit).toBe(true);
      expect(flare.y).toBeLessThan(from - 100);
      expect(said.smoke).toBeGreaterThan(5);
      run(3);
      expect(t.lights).toEqual([]);
    }
  });
  it("always goes up, even from a box right at the top of the window", () => {
    const { t, run } = start(["flare-gun"]);
    t.place({ w: 390, floor: 770, shelf: null, boxes: new Map([...t.tubs.keys()].map((id) => [id, { x: 20, y: -30, k: 0.6 }])) });
    t.use("front/ana");
    run(0.2);
    const from = t.lights[0].from[1];
    expect(t.lights[0].to[1]).toBeLessThan(from);
  });
  it("doesn't go off in the same place every time", () => {
    const { t, run } = start(["flare-gun"]), ends: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      t.use("front/ana");
      run(WHEN.flare + 0.05);
      ends.push(t.lights[0].to);
      run(5);
    }
    for (const axis of [0, 1]) expect(new Set(ends.map((e) => Math.round(e[axis]))).size).toBeGreaterThan(3);
  });
  it("has everyone watch it", () => {
    const { t, run } = start(["flare-gun"]);
    t.use("front/ana");
    run(1.3);
    for (const o of t.tubs.values()) expect(o.eyes[1], o.id).toBeLessThan(-1);
  });
  it("only shows by the gun with less motion", () => {
    const { t, run, said, box } = start(["flare-gun"], undefined, true);
    t.use("front/ana");
    run(0.3);
    const { spot } = box("front/ana"), [flare] = t.lights;
    expect(Math.hypot(flare.x - (spot.x + 114 * spot.k), flare.y - (spot.y + 25 * spot.k))).toBeLessThan(1);
    expect(said.smoke).toBe(0);
    run(3);
    expect(t.lights).toEqual([]);
  });
  it("burns smaller and smaller at the end, and to nothing", () => {
    expect(burning(1).left).toBe(1);
    expect(burning(9).left).toBe(0);
  });
});

describe("a gold flare gun", () => {
  const GOLD = "gold-flare-gun";
  it("sets off fireworks one after another, all of them on the page, and none of them stays", () => {
    for (const w of [320, 390, 1440])
      for (const id of ["front/ana", "front/dee", "night/dee"]) {
        const { t, run } = start([GOLD, "none", "none", GOLD]);
        t.place({ w, floor: 770, shelf: null, boxes: new Map([...t.tubs.keys()].map((id, i) => [id, { x: 12 + (i % 4) * ((w - 90) / 3.2), y: i < 4 ? 240 : 560, k: 64 / WIDE }])) });
        t.use(id);
        const burst = new Map<number, { x: number; y: number; r: number }>();
        run(WHEN.fireworks + (SHELLS - 1) * APART + CLIMB + 0.1, () => {
          for (const l of t.lights) if (l.lit && !burst.has(l.id)) burst.set(l.id, { x: l.x, y: l.y, r: l.size * REACH });
        });
        const all = [...burst.values()].sort((a, b) => a.x - b.x);
        expect(all, `${id} at ${w}`).toHaveLength(SHELLS);
        // Room for all of each one, and between them.
        for (const [i, { x, y, r }] of all.entries()) {
          expect(Math.min(x, w - x, y)).toBeGreaterThanOrEqual(r);
          if (i) expect(x - all[i - 1].x).toBeGreaterThanOrEqual(r * 1.7);
        }
        run(SHOWS);
        expect(t.lights).toEqual([]);
      }
  });
  it("has everyone hop at each one, whatever they've answered, and nothing in their boxes changes", () => {
    const { t, run } = start([GOLD], ["in", "wait", "out", "in"]), had = JSON.stringify([...t.tubs.values()].map((o) => o.look.heap));
    t.use("front/ana");
    let hops = 0, was = 0;
    run(5, () => {
      const up = [...t.tubs.values()].map((o) => o.lift);
      expect(new Set(up).size).toBe(1);
      if (up[0] && !was) hops++;
      was = up[0];
    });
    expect(hops).toBe(SHELLS);
    expect(t.bits).toEqual([]);
    expect(JSON.stringify([...t.tubs.values()].map((o) => o.look.heap))).toBe(had);
  });
  it("does the same when it was tapped on another phone", () => {
    const { t, run } = start([GOLD]);
    t.follow("front/ana", true);
    run(WHEN.fireworks + 0.05);
    expect(t.lights.map((l) => l.kind)).toEqual(["firework"]);
  });
  it("waits while a remote has everything stopped", () => {
    const { t, run, where } = start([GOLD, "remote"]);
    t.use("front/ana");
    run(0.4);
    t.use("front/ben");
    run(0.3);
    const was = where();
    run(3);
    expect([where(), t.lights.length]).toEqual([was, 1]);
    t.use("front/ben");
    run(0.7);
    expect(t.lights).toHaveLength(SHELLS);
  });
  it("is one by the gun with less motion, and nobody hops", () => {
    const { t, run, said, box } = start([GOLD], undefined, true);
    t.use("front/ana");
    run(0.3);
    const { spot } = box("front/ana"), [one] = t.lights;
    expect([t.lights.length, one.lit, one.scale < 0.6, said.smoke, box("front/ben").lift]).toEqual([1, true, true, 0, 0]);
    expect(Math.hypot(one.x - (spot.x + 114 * spot.k), one.y - (spot.y + 25 * spot.k))).toBeLessThan(1);
    run(3);
    expect(t.lights).toEqual([]);
  });
  it("opens out, falls, and fades to nothing", () => {
    expect(bursting(0).scale).toBeLessThan(0.2);
    expect(bursting(0.5).scale).toBeGreaterThan(0.95);
    expect(bursting(1).down).toBeGreaterThan(bursting(0.5).down);
    expect([bursting(0.5).left, bursting(SHOWS).left]).toEqual([1, 0]);
  });
});

describe("a remote", () => {
  it("stops everything where it is, and starts it again", () => {
    const { t, run, rest, mess, where } = start(["remote", "flare-gun"]);
    mess();
    t.use("front/ben");
    run(0.2);
    t.use("front/ana");
    run(0.3);
    expect(t.paused).toBe("front/ana");
    expect(t.bits.length).toBeGreaterThan(5);
    t.stale = false;
    expect(t.settled).toBe(true);
    const was = where();
    run(3);
    expect(where()).toBe(was);
    t.use("front/ana");
    expect(t.paused).toBeNull();
    run(0.2);
    expect(where()).not.toBe(was);
    expect(rest()).toBeLessThan(20);
  });
  it("lets popcorn be moved meanwhile, which stays where it's put", () => {
    const { t, run, mess, where } = start(["remote"]);
    mess();
    t.use("front/ana");
    run(0.6);
    const b = t.bits[0];
    t.press(1, b.x, b.y, 0, false, { bit: b.id });
    t.move(1, b.x + 5, b.y + 5, 50);
    for (let i = 1; i <= 20; i++) (t.move(1, 200, 200 + i, 50 + i * 16), t.tick(1 / 60));
    t.release(1, 200, 220, 900);
    run(0.1);
    const was = where();
    expect(Math.hypot(b.x - 200, b.y - 220)).toBeLessThan(60);
    run(2);
    expect(where()).toBe(was);
    expect(t.paused).not.toBeNull();
  });
  it("gives way to anything else that's used", () => {
    const { t, run } = start(["remote", "foam-finger"]);
    t.use("front/ana");
    run(0.3);
    t.use("front/ben");
    expect(t.paused).toBeNull();
    let up = 0;
    run(1, () => (up = Math.max(up, t.tubs.get("front/ben")!.lift)));
    expect(up).toBeGreaterThan(20);
  });
});

describe("a clapperboard", () => {
  it("puts every hat and every piece back, and says so", () => {
    const { t, run, mess, said } = start(["clapperboard"], ["in", "in", "wait", "in"]);
    mess();
    run(1.2);
    expect(t.bits.length).toBeGreaterThan(8);
    expect(t.fallen.length).toBeGreaterThan(0);
    t.use("front/ana");
    run(2.6);
    expect(said.words).toEqual(["Cut!"]);
    expect(t.bits).toEqual([]);
    expect(t.fallen).toEqual([]);
    expect(said.hits).toBe(0);
  });
  it("never leaves popcorn in a box that hasn't said, whoever's it was", () => {
    const { t, run, seat } = start(["clapperboard"]);
    for (let i = 0; i < 6; i++) t.hop("front/ben");
    run(0.3);
    seat(["in", "wait", "in", "in"]);
    t.arrive("front/ana", 0, "caramel");
    run(0.2);
    t.use("front/ana");
    run(3);
    expect(t.bits).toEqual([]);
    expect(t.tubs.get("front/ben")!.pile.pieces).toEqual(fullHeap("mound", "wait", "box"));
  });
  it("leaves alone what somebody is holding", () => {
    const { t, run } = start(["clapperboard"]);
    t.press(1, 60, 245, 0, false, { box: "front/ana" });
    t.move(1, 150, 150, 100);
    run(0.2);
    expect(t.bits.length).toBe(1);
    t.use("front/ana");
    run(2);
    expect(t.bits[0]?.held).toBe(true);
  });
});

describe("a torch", () => {
  it("pops popcorn out of its own box", () => {
    const { t, run } = start(["torch"]);
    t.use("front/ana");
    run(1.2);
    expect(t.bits.length).toBeGreaterThan(3);
    expect(t.bits.every((b) => b.popped)).toBe(true);
  });
  it("pops every loose kernel, wherever it is", () => {
    const { t, run } = start(["torch", "none", "none", "none"], ["out", "wait", "wait", "wait"]);
    for (const id of ["front/ben", "front/cam", "night/dee"]) {
      const b = t.hop(id)!;
      b.vx = 700;
    }
    run(0.3);
    const kernels = t.bits.filter((b) => !b.popped).map((b) => b.id);
    expect(kernels.length).toBeGreaterThan(1);
    t.use("front/ana");
    run(1.6);
    expect(t.bits.filter((b) => kernels.includes(b.id) && !b.popped)).toEqual([]);
  });
  it("leaves a box that hasn't said full of kernels", () => {
    const { t, run, rest } = start(["torch"], ["wait", "in", "in", "in"]);
    let popped = false;
    t.use("front/ana");
    run(2, () => (popped ||= t.bits.some((b) => b.popped)));
    expect(popped).toBe(true);
    rest();
    run(6);
    expect(t.tubs.get("front/ana")!.pile.short).toBe(false);
  });
});

describe("a foam hand", () => {
  it("has everyone hop, one after another from the box it's in", () => {
    const { t, run, ids } = start(["foam-finger", "soda"]);
    const when = new Map<string, number>();
    let s = 0;
    t.use("front/ana");
    run(3, () => {
      s += 1 / 60;
      for (const o of t.tubs.values()) if (o.lift && !when.has(o.id)) when.set(o.id, s);
    });
    expect([...when.keys()].sort()).toEqual([...ids].sort());
    const [a, b, c, d] = ids.map((id) => when.get(id)!);
    expect(a < b && b < c && c < d).toBe(true);
    // One further down the page takes longer, and it's all over soon.
    expect(when.get("night/ana")!).toBeGreaterThan(a);
    expect(Math.max(...when.values())).toBeLessThan(1.5);
    for (const o of t.tubs.values()) expect(o.lift).toBe(0);
  });
  it("lands softly", () => {
    expect(liftOf(-1)).toBe(0);
    expect(liftOf(0.21)).toBeGreaterThan(25);
    expect(liftOf(5)).toBe(0);
  });
  it("keeps everyone on the ground with less motion", () => {
    const { t, run } = start(["foam-finger"], undefined, true);
    t.use("front/ana");
    run(2, () => { for (const o of t.tubs.values()) expect(o.lift).toBe(0); });
  });
});

/** Popcorn on its way to a box from somebody else's, thrown here. */
const throwAt = (t: Toss, from: string, to: string) => {
  t.hop(from);
  const b = t.bits.at(-1)!, { spot: p } = t.tubs.get(from)!, { spot: q } = t.tubs.get(to)!;
  Object.assign(b, { x: p.x + 60 * p.k, y: p.y - 20 * p.k, thrown: true, past: from });
  const s = 0.4;
  Object.assign(b, { vx: (q.x - p.x) / s, vy: (q.y + 90 * q.k - b.y) / s - 0.5 * 1500 * s });
  return b;
};

describe("a machete or a sword", () => {
  it("cuts what's thrown at them in half, and the halves fall past them on each side", () => {
    for (const [hand, popped] of [["machete", true], ["machete", false], ["sword", true]] as const) {
      const { t, run, rest, said, box } = start(["none", "none", hand]);
      t.use("front/cam");
      run(0.3);
      const b = throwAt(t, "front/dee", "front/cam"), cam = box("front/cam");
      b.popped = popped;
      let ouch = false, wide = 0;
      run(1.4, () => {
        ouch ||= cam.look.doing === "ouch";
        if (t.bits.length === 2) wide = Math.max(wide, Math.abs(t.bits[0].x - t.bits[1].x));
      });
      expect(t.bits.map((o) => [o.half, o.drawn, o.popped])).toEqual([[-1, b.id, popped], [1, b.id, popped]]);
      expect(wide).toBeGreaterThan(40);
      expect([ouch, said.hits]).toEqual([false, 0]);
      expect(rest()).toBeLessThan(39);
      // They lie on their flat side, or on their round one.
      for (const o of t.bits) expect(Math.abs(Math.cos(o.turn))).toBeLessThan(0.05);
    }
  });
  it("cuts half a piece into crumbs", () => {
    const { t, run, said } = start(["none", "none", "machete"]);
    t.use("front/cam");
    run(0.3);
    throwAt(t, "front/dee", "front/cam").half = 1;
    run(1.4);
    expect([t.bits, said.hits]).toEqual([[], 0]);
  });
  it("goes down again after a while, and then popcorn hits them", () => {
    const { t, run, said, box } = start(["none", "none", "machete"]);
    t.use("front/cam");
    run(TAKES.sword + 0.1);
    expect(box("front/cam").act).toBeNull();
    const b = throwAt(t, "front/dee", "front/cam");
    run(1);
    expect([b.half, said.hits]).toEqual([0, 1]);
  });
  it("leaves alone what's lying about, held, or going past somebody else", () => {
    const { t, run } = start(["none", "none", "machete"]);
    t.hop("front/ana");
    run(4);
    const lying = t.bits.map((b) => [b.x, b.y]);
    t.use("front/cam");
    run(1.5);
    expect(t.bits.map((b) => [b.x, b.y])).toEqual(lying);
  });
  it("only sparks with less motion", () => {
    const { t, run, rest, box } = start(["machete"], undefined, true);
    t.use("front/ana");
    run(0.1);
    expect(t.lights).toMatchObject([{ kind: "spark" }]);
    expect(armOf("sword", 1, true)).toMatchObject({ turn: 0, up: 0 });
    expect(box("front/ana").cut).toBeNull();
    expect(rest()).toBeLessThan(5);
  });
});

describe("an umbrella", () => {
  it("opens, keeps popcorn off, and shuts", () => {
    const { t, run, rest, said, box } = start(["none", "none", "coconut"]);
    t.use("front/cam");
    run(0.5);
    expect(t.shadeOf(box("front/cam")).open).toBeCloseTo(1);
    throwAt(t, "front/dee", "front/cam");
    let ouch = false, dent = 0;
    run(1, () => ((ouch ||= box("front/cam").look.doing === "ouch"), (dent = Math.max(dent, box("front/cam").shade.dent))));
    expect([ouch, said.hits]).toEqual([false, 0]);
    expect(dent).toBeGreaterThan(0.3);
    run(TAKES.umbrella);
    expect(t.shadeOf(box("front/cam")).open).toBe(0);
    throwAt(t, "front/dee", "front/cam");
    run(1);
    expect(said.hits).toBe(1);
    expect(rest()).toBeLessThan(39);
  });
  it("stays open longer when it's tapped again", () => {
    const { t, run, box } = start(["coconut"]);
    t.use("front/ana");
    for (let i = 0; i < 4; i++) (run(3), t.use("front/ana"), run(0.05), expect(t.shadeOf(box("front/ana")).open).toBeCloseTo(1));
    run(TAKES.umbrella);
    expect(box("front/ana").act).toBeNull();
  });
  it("goes over the hat, however full the box is", () => {
    const { t, run, box } = start(["none", "coconut"]);
    t.use("front/ben");
    run(0.5);
    const b = box("front/ben"), { y } = t.shadeOf(b);
    expect(y).toBeLessThan(Math.min(...b.pile.pieces.map((p) => p.y - p.r)));
  });
});

describe("a toucan", () => {
  it("takes what's lying about, eats it, and goes home", () => {
    const { t, run, rest, said, box } = start(["toucan"]);
    t.hop("front/dee");
    const [b] = t.bits;
    // In the open, so it lands on the tabs.
    Object.assign(b, { x: 200, y: 740, vx: 0, vy: 0 });
    run(2);
    t.use("front/ana");
    run(0.3);
    expect([t.birds.length, box("front/ana").away]).toEqual([1, true]);
    expect(said.words).toEqual(["Squawk!"]);
    rest();
    expect(t.bits.includes(b)).toBe(false);
    expect([t.birds.length, box("front/ana").away]).toEqual([0, false]);
  });
  it("takes one out of somebody else's box when there's nothing else, never their last or their kernels", () => {
    for (const mood of ["in", "wait", "out"] as const) {
      const { t, ids, rest, box } = start(["toucan"], ["in", mood, mood, mood]);
      const full = ids.map((id) => box(id).pile.pieces.length);
      t.use("front/ana");
      const taken = new Set<string>();
      for (let i = 0; i < 300; i++) (t.tick(1 / 60), ids.forEach((id, n) => box(id).pile.pieces.length < full[n] && taken.add(id.split("/")[1])));
      expect([...taken].filter((p) => p !== "ana").length, mood).toBe(mood === "in" ? 1 : 0);
      expect(rest()).toBeLessThan(39);
      expect(t.birds).toEqual([]);
    }
  });
  it("goes home when whatever it wanted is gone, and with its box when that is", () => {
    const { t, run, ids } = start(["toucan"], ["in", "out", "out", "out"]);
    t.use("front/ana");
    run(0.5);
    t.place({ w: 390, floor: 770, shelf: null, boxes: new Map([...t.tubs].map(([id, b]) => [id, { ...b.spot, y: b.spot.y - 200 }])) });
    run(8);
    expect(t.birds).toEqual([]);
    t.use("front/ana");
    run(0.5);
    t.seat(ids.slice(1).map((id): Seated => ({ id, hand: "none", mood: "in", hat: "none", body: "box", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
    run(0.1);
    expect(t.birds).toEqual([]);
  });
  it("drops what's in its beak when its box goes, or is a new one because they changed their answer", () => {
    for (const change of ["leaves", "answers"]) {
      const { t, ids, run, rest, seat } = start(["toucan"]);
      t.use("front/ana");
      for (let i = 0; i < 300 && !t.bits.some((b) => b.beak); i++) t.tick(1 / 60);
      expect(t.bits.some((b) => b.beak), change).toBe(true);
      if (change === "answers") seat(["out", "in", "in", "in"]);
      else t.seat(ids.filter((id) => !id.endsWith("ana")).map((id): Seated => ({ id, hand: "none", mood: "in", hat: "none", body: "box", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
      run(0.1);
      expect(t.birds, change).toEqual([]);
      expect(t.bits.filter((b) => b.beak), change).toEqual([]);
      expect(rest(), change).toBeLessThan(39);
    }
  });
  it("tosses each piece up and catches it in its throat, all of it on the page", () => {
    for (const x of [6, 200, 384]) {
      const { t, run, rest, box } = start(["toucan"]);
      t.hop("front/dee");
      const [b] = t.bits;
      Object.assign(b, { x, y: 740, vx: 0, vy: 0 });
      run(2);
      t.use("front/ana");
      run(0.2);
      const k = box("front/ana").spot.k, doing = new Set<string>();
      let high = Infinity, tipped = 0;
      while (!t.birds[0]?.fed) {
        t.tick(1 / 60);
        const [bird] = t.birds;
        doing.add(bird.doing);
        // It's picked up from where it was, and then it's never anywhere that the toucan couldn't have put it.
        if (bird.doing !== "eat" || !t.bits.includes(b)) continue;
        high = Math.min(high, b.y - bird.y);
        tipped = Math.min(tipped, bird.nod);
        expect(Math.hypot(b.x - bird.x, b.y - bird.y), `${x}`).toBeLessThan(110 * k);
      }
      expect([...doing]).toEqual(["out", "eat", "gulp"]);
      expect(t.bits.includes(b)).toBe(false);
      // Over its head, with the head back and the bill open.
      expect(high).toBeLessThan(-60 * k);
      expect(tipped).toBeLessThan(-60);
      const [{ x: at, y, open }] = t.birds;
      expect(open).toBeGreaterThan(0.9);
      expect(at > 40 * k && at < 390 - 40 * k && y > 90 * k, `${x}`).toBe(true);
      expect(rest()).toBeLessThan(6);
      expect(t.birds).toEqual([]);
    }
  });
  it("never jumps from one way of holding itself to another, even when its popcorn is taken out of the air", () => {
    for (const taken of [false, true]) {
      const { t } = start(["toucan"]);
      t.use("front/ana");
      let was: { nod: number; open: number; x: number; y: number } | null = null, took = false;
      for (let i = 0; i < 400; i++) {
        t.tick(1 / 60);
        const [bird] = t.birds, b = t.bits.find((o) => o.beak);
        if (taken && !took && b && bird.tossed) (t.press(1, b.x, b.y, 0, true, { bit: b.id }), (took = true), expect(b.beak).toBe(false));
        if (bird && was) {
          expect(Math.abs(bird.nod - was.nod), `${i}`).toBeLessThan(45);
          expect(Math.abs(bird.open - was.open), `${i}`).toBeLessThan(0.6);
          expect(Math.hypot(bird.x - was.x, bird.y - was.y), `${i}`).toBeLessThan(14);
        }
        was = bird ? { ...bird } : null;
      }
      expect(took).toBe(taken);
    }
  });
  it("eats one for every tap, up to three", () => {
    const { t, run, rest, mess } = start(["toucan"]);
    mess();
    let ate = 0, fed: number | null = null;
    for (let i = 0; i < 5; i++) (t.use("front/ana"), run(0.2));
    while (t.birds.length) {
      t.tick(1 / 60);
      const now: number | null = t.birds[0]?.fed ?? fed;
      if (now !== fed) [fed, ate] = [now, ate + 1];
    }
    expect(ate).toBe(3);
    expect(rest()).toBeLessThan(39);
  });
  it("only squawks with less motion", () => {
    const { t, run, said } = start(["toucan"], undefined, true);
    t.use("front/ana");
    run(0.5);
    expect([t.birds, said.words]).toEqual([[], ["Squawk!"]]);
  });
});

describe("a balloon", () => {
  it("gets bigger with every tap, bursts at the third, and is back a little later", () => {
    const { t, run, rest, said, box } = start(["balloon"]);
    const sizes = [1];
    for (let i = 0; i < 2; i++) {
      t.use("front/ana");
      run(0.7);
      sizes.push(box("front/ana").puff.size);
    }
    expect(sizes.map((s) => Math.round(s * 10) / 10)).toEqual(PUFFS.map((s) => Math.round(s * 10) / 10));
    expect(said.words).toEqual([]);
    t.use("front/ana");
    run(0.5);
    expect(said.words).toEqual(["BANG!"]);
    expect(t.bits.length).toBeGreaterThan(6);
    expect(t.fallen.length).toBeGreaterThan(0);
    expect(rest()).toBeLessThan(39);
    expect(box("front/ana").puff.size).toBeCloseTo(1, 1);
    expect(t.fallen).toEqual([]);
  });
  it("lets its air out when it's left alone", () => {
    const { t, run, said, box } = start(["balloon"]);
    t.use("front/ana");
    run(STAYS + 3);
    expect([Math.round(box("front/ana").puff.size * 10), said.words]).toEqual([10, []]);
  });
  it("throws no popcorn out of a box that hasn't said yes", () => {
    const { t, run, rest, box } = start(["balloon"], ["in", "wait", "out", "wait"]);
    for (let i = 0; i < 3; i++) (t.use("front/ana"), run(0.5));
    expect(t.bits.every((b) => b.popped)).toBe(true);
    rest();
    for (const id of ["front/ben", "night/dee"]) expect(box(id).pile.short).toBe(false);
  });
  it("bursts without moving anyone with less motion", () => {
    const { t, run, said } = start(["balloon"], undefined, true);
    for (let i = 0; i < 3; i++) (t.use("front/ana"), run(0.4));
    expect(said.words).toEqual(["BANG!"]);
    expect([t.bits, t.fallen]).toEqual([[], []]);
  });
});

describe("all four", () => {
  it("stop with everything else when a remote is pressed, and go on after", () => {
    const { t, run, rest, where, box } = start(["sword", "coconut", "toucan", "remote"]);
    for (const id of ["front/ana", "front/ben", "front/cam"]) t.use(id);
    run(0.3);
    t.use("front/dee");
    run(0.3);
    expect(t.paused).toBe("front/dee");
    const was = where(), all = () => JSON.stringify([t.birds, t.since(box("front/ana").act), t.shadeOf(box("front/ben"))]), now = all();
    run(3);
    expect([where(), all()]).toEqual([was, now]);
    t.play();
    expect(rest()).toBeLessThan(39);
    expect(t.birds).toEqual([]);
  });
  it("never leave popcorn in a box that hasn't said, or lying in the air", () => {
    for (const hand of ["sword", "coconut", "toucan", "balloon"] as const) {
      const { t, run, rest, mess, box } = start([hand, hand, "none", "none"], ["in", "wait", "out", "in"]);
      mess();
      for (let i = 0; i < 3; i++) (t.use("front/ana"), t.use("night/ben"), run(0.6));
      expect(rest(), hand).toBeLessThan(39);
      for (const id of ["front/ben", "night/ben"]) expect(box(id).pile.short, hand).toBe(false);
    }
  });
});

describe("something else in their hand", () => {
  it("leaves the rest of the box, and everything that's lying about, as it was", () => {
    const hands: Outfit["hand"][] = ["none", "none"], { t, box, run, seat, where } = start(hands);
    for (let i = 0; i < 4; i++) t.hop("front/ben");
    box("front/ben").hat.knock([200, 300], 0, box("front/ben").spot.k, [120, -600, 5]);
    run(0.4);
    const { pile, hat, squash } = box("front/ben"), left = pile.pieces.length, was = where();
    expect(left).toBeLessThan(fullHeap("mound", "in", "box").length);
    for (const { id } of [...PARTS.hand].reverse()) {
      hands[1] = id;
      seat();
      expect(box("front/ben"), id).toMatchObject({ hand: id, act: null, squash });
      expect(box("front/ben").pile, id).toBe(pile);
      expect(box("front/ben").hat, id).toBe(hat);
    }
    expect(pile.pieces).toHaveLength(left);
    expect(hat.loose).not.toBeNull();
    expect(where()).toBe(was);
  });
  it("lets go of nothing that's being pulled off", () => {
    const hands: Outfit["hand"][] = ["soda"], { t, box, seat } = start(hands), { x, y, k } = box("front/ana").spot;
    t.press(1, x + 60 * k, y + 40 * k, 0, true, { box: "front/ana" });
    t.move(1, x + 63 * k, y + 38 * k, 16);
    hands[0] = "torch";
    seat();
    expect(box("front/ana").tug).not.toBeNull();
    t.move(1, x + 60 * k, y - 60 * k, 32);
    expect(t.bits.filter((b) => b.held)).toHaveLength(1);
    expect(box("front/ana").pile.short).toBe(true);
  });
  it("stops the rest of the fireworks", () => {
    const shells = (swap: boolean) => {
      const hands: Outfit["hand"][] = ["gold-flare-gun"], { t, run, seat } = start(hands), seen = new Set<number>();
      t.use("front/ana");
      for (let i = 0; i < 200; i++) {
        run(0.02);
        for (const l of t.lights) if (l.kind === "firework") seen.add(l.id);
        if (swap && seen.size) (hands[0] = "soda", seat());
      }
      return seen.size;
    };
    expect([shells(false), shells(true)]).toEqual([SHELLS, 1]);
  });
  it.each(PARTS.hand.map(({ id }) => id))("can be picked in the middle of what a %s was doing, and nothing of that is left behind", (id) => {
    for (const s of [0.05, 0.3, 0.7, 1.5]) {
      const hands: Outfit["hand"][] = [id], { t, box, run, rest, seat } = start(hands), said = `${id} after ${s}`, next = id === "soda" ? "machete" : "soda";
      for (let i = 0; i < 4; i++) t.hop("front/ben");
      run(0.5);
      for (let i = 0; i < 3; i++) (t.use("front/ana"), run(s / 3));
      hands[0] = next;
      seat();
      expect(box("front/ana"), said).toMatchObject({ hand: next, act: null, away: false, bites: 0, shell: null, stock: { gone: 0 } });
      t.play();
      expect(rest(), said).toBeLessThan(39);
      expect([t.birds, t.walkers, t.props, t.lights, t.bits.filter((b) => b.beak)], said).toEqual([[], [], [], [], []]);
      // What it does now is up to what it's holding now.
      t.use("front/ana");
      expect(box("front/ana").act?.trick, said).toBe(trickOf(next));
    }
  });
});

it("tapped twice in a row, does it once", () => {
  const { t, run } = start(["flare-gun"]);
  t.use("front/ana");
  run(0.1);
  t.use("front/ana");
  run(0.6);
  expect(t.lights.length).toBe(1);
});

describe("popcorn somebody else is throwing", () => {
  const at = (t: Toss, popped: boolean) => t.replay({ of: "dee 1", by: "front/dee", from: "front/dee", to: "front/ana", popped, flavor: "caramel", hit: { x: 100, y: 90, vx: -900, vy: 100 } });
  it("goes back too when the clapperboard claps, and never gets there", () => {
    const { t, run, box } = start(["clapperboard"]);
    t.use("front/ana");
    run(WHEN.clap - 0.1);
    at(t, true);
    run(0.15);
    expect(t.bits).toMatchObject([{ of: null, aims: [], going: { id: "front/dee" } }]);
    let hit = false;
    run(3, () => (hit ||= box("front/ana").look.doing === "ouch"));
    expect(hit).toBe(false);
    expect(t.bits).toEqual([]);
  });
  it("waits while a remote has everything stopped, and gets there after", () => {
    const { t, run, box } = start(["remote"]);
    t.use("front/ana");
    run(0.5);
    expect(t.paused).toBe("front/ana");
    at(t, true);
    run(2);
    expect(t.bits).toMatchObject([{ aims: [{ to: "front/ana" }] }]);
    t.play();
    let hit = false;
    run(1.5, () => (hit ||= box("front/ana").look.doing === "ouch"));
    expect(hit).toBe(true);
  });
  it("isn't popped by a torch on its way, so it lands as it did for them", () => {
    const { t, run, box } = start(["none", "torch"]);
    let hit = false;
    t.use("front/ben");
    run(WHEN.torch - 0.05);
    at(t, false);
    run(1.5, () => (hit ||= box("front/ana").look.doing === "ouch"));
    expect(hit).toBe(true);
  });
});

/** One lying on the tabs, a way off to the side, where only a hermit crab goes. */
const lying = (t: Toss, x: number, from = "front/dee") => {
  const b = t.hop(from)!;
  Object.assign(b, { x, y: 740, wasX: x, wasY: 740, vx: 0, vy: 0, past: null });
  return b;
};

describe("prize money", () => {
  it("rains on everyone, all the way across, and then it's gone", () => {
    const { t, run, rest, box, ids } = start(["money"]);
    t.use("front/ana");
    run(1.2);
    expect(t.props.map((p) => p.kind)).toEqual(Array(21).fill("bill"));
    // Every quarter of the window gets some, and everyone's mouth is open.
    for (const n of [0, 1, 2, 3]) expect(t.props.filter((p) => Math.floor(p.x / 97.6) === n).length, `${n}`).toBeGreaterThan(1);
    for (const id of ids) expect(box(id).look.doing, id).toBe("open");
    let on = 0;
    run(4, () => {
      on = Math.max(on, t.props.filter((p) => p.on && p.doing === "lies").length);
      for (const p of t.props) expect(p.x > 0 && p.x < 390 && p.y < 770, `${p.x}, ${p.y}`).toBe(true);
    });
    expect(on).toBeGreaterThan(0);
    rest();
    expect(t.props).toEqual([]);
  });
  it("doesn't stay in the air when the popcorn under it goes", () => {
    const { t, run, seat, box } = start(["money"]);
    t.use("front/ana");
    let lay = 0;
    run(5, () => {
      const p = t.props.find((o) => o.doing === "lies" && o.on);
      if (!p || lay++) return;
      const top = p.y;
      seat(["out", "out", "out", "out"]);
      t.tick(1 / 60);
      expect([p.doing, p.y - top < 5, box("front/ana").mood]).toEqual(["down", true, "out"]);
    });
    expect(lay).toBeGreaterThan(0);
  });
  it("isn't thrown on top of itself forever", () => {
    const { t, run } = start(["money", "money", "money", "money"]);
    for (let i = 0; i < 8; i++) for (const p of ["ana", "ben", "cam", "dee"]) (t.use(`front/${p}`), run(0.1));
    run(1);
    expect(t.props.length).toBeLessThan(90);
  });
});

describe("a hermit crab", () => {
  it("leaves its shell for a piece of popcorn, and trades that for another next time", () => {
    const { t, run, rest, box } = start(["hermit-crab"]);
    const b = lying(t, 330);
    run(1.5);
    t.use("front/ana");
    run(0.5);
    expect([t.walkers.length, box("front/ana").away]).toEqual([1, true]);
    let shells = 0;
    run(3, () => (shells = Math.max(shells, t.props.filter((p) => p.kind === "shell").length)));
    expect(rest()).toBeLessThan(20);
    expect(shells).toBe(1);
    expect([t.walkers, t.bits.includes(b), box("front/ana").away]).toEqual([[], false, false]);
    expect(box("front/ana").shell).toEqual({ flavor: "butter", v: b.drawn, popped: true });
    const next = lying(t, 60);
    next.flavor = "caramel";
    run(1.5);
    t.use("front/ana");
    run(0.3), rest();
    expect(box("front/ana").shell).toEqual({ flavor: "caramel", v: next.drawn, popped: true });
    // The one it had on is there for somebody to throw.
    expect(t.bits.map((o) => [o.drawn, o.on])).toEqual([[b.drawn, "floor"]]);
  });
  it("takes one from its own box when nothing is lying about", () => {
    const { t, run, rest, box } = start(["hermit-crab"]);
    t.use("front/ana");
    // It's off after that as soon as it has fallen past it.
    run(1);
    expect(box("front/ana").away).toBe(true);
    expect(rest()).toBeLessThan(10);
    expect(box("front/ana").shell).not.toBeNull();
    expect(t.bits).toEqual([]);
  });
  it("goes for another when somebody takes what it wanted, and home when there's nothing", () => {
    for (const another of [true, false]) {
      const { t, run, rest, box } = start(["hermit-crab"]);
      const b = lying(t, 340), other = another ? lying(t, 200) : null;
      if (other) Object.assign(b, { x: 170 });
      run(1.5);
      t.use("front/ana");
      run(0.7);
      t.press(1, b.x, b.y, 0, false, { bit: b.id });
      t.release(1, b.x, b.y, 50);
      expect(t.bits.includes(b)).toBe(false);
      rest();
      expect(box("front/ana").shell?.v, `${another}`).toBe(other?.drawn);
      expect([t.walkers, box("front/ana").away]).toEqual([[], false]);
    }
  });
  it("never puts on half a piece, and can't be sent twice", () => {
    const { t, run, rest, box } = start(["hermit-crab"], ["out", "in", "in", "in"]);
    lying(t, 300).half = 1;
    run(1.5);
    t.use("front/ana");
    run(0.2);
    t.use("front/ana");
    run(0.5);
    expect(t.walkers.length).toBeLessThan(2);
    rest();
    expect(box("front/ana").shell).toBeNull();
  });
  it("goes with its box", () => {
    const { t, run, seat, ids, box } = start(["hermit-crab"]);
    lying(t, 330);
    run(1.5);
    t.use("front/ana");
    run(0.8);
    expect(t.walkers.length).toBe(1);
    seat(["out", "in", "in", "in"]);
    expect([t.walkers, box(ids[0]).away]).toEqual([[], false]);
  });
});

describe("a soda", () => {
  it("shoots what's lying about up over everyone's heads, and it can land in a box", () => {
    let landed = 0;
    for (const x of [70, 130, 200, 260, 330]) {
      const { t, run, rest, said } = start(["none", "none", "soda"]);
      const b = lying(t, x), more = [lying(t, x + 40), lying(t, x - 40)];
      run(1.5);
      t.use("front/cam");
      let high = 770;
      run(3, () => (high = Math.min(high, b.y)));
      expect(said.words).toEqual(["Fizz!"]);
      expect(high, `${x}`).toBeLessThan(240);
      expect(rest()).toBeLessThan(39);
      expect([t.props, said.hits]).toEqual([[], 0]);
      landed += [b, ...more].filter((o) => !t.bits.includes(o)).length;
    }
    expect(landed).toBeGreaterThan(0);
  });
  it("takes some of its own popcorn along when nothing is lying about", () => {
    const { t, run } = start(["soda"]);
    t.use("front/ana");
    run(1.5);
    expect(t.bits.length).toBeGreaterThan(1);
  });
  it("gives whoever is beside them a fright", () => {
    const { t, run, box } = start(["soda"]);
    t.use("front/ana");
    run(1);
    expect(["front/ben", "front/cam", "front/dee"].map((id) => box(id).look.doing)).toEqual(["bare", "bare", null]);
  });
  it("never sprays more than a phone can draw", () => {
    const { t, run } = start(["soda", "soda", "soda", "soda"]);
    for (const p of ["ana", "ben", "cam", "dee"]) t.use(`front/${p}`), t.use(`night/${p}`);
    run(4, () => expect(t.props.length).toBeLessThan(330));
  });
});

describe("popcorn that's held", () => {
  it("is thrown up all at once, comes down as popcorn anyone can throw, and there's more of it soon", () => {
    const { t, run, rest, box, said } = start(["popcorn"], ["out", "out", "out", "out"]);
    t.use("front/ana");
    run(0.5);
    expect(t.bits.length).toBe(8);
    expect(t.bits.every((b) => b.popped && b.from === "front/ana")).toBe(true);
    expect(box("front/ana").stock.gone).toBeGreaterThan(0);
    // An empty one is only held up.
    t.use("front/ana");
    expect(box("front/ana").act?.trick).toBe("raise");
    run(3);
    expect(box("front/ana").stock.gone).toBe(0);
    rest();
    expect([t.bits.length, said.hits]).toEqual([8, 0]);
    t.use("front/ana");
    run(0.5);
    expect(t.bits.length).toBe(16);
  });
  it("goes up past everyone, and some of it comes down on them", () => {
    let top = 770, inside = 0;
    for (const id of ["front/ana", "front/ben", "night/ben", "night/dee"]) {
      const { t, run, rest, box } = start(["popcorn", "popcorn", "none", "popcorn"]);
      const from = box(id).spot.y;
      t.use(id);
      run(0.7, () => (top = Math.min(top, ...t.bits.map((b) => b.y - from))));
      rest();
      inside += 8 - t.bits.length;
    }
    expect(top).toBeLessThan(-150);
    expect(inside).toBeGreaterThan(0);
  });
  it("never leaves popcorn in a box that hasn't said", () => {
    const { t, run, rest } = start(["popcorn", "popcorn", "popcorn", "popcorn"], ["wait", "wait", "wait", "wait"]);
    for (let i = 0; i < 4; i++) for (const p of ["ana", "ben", "cam", "dee"]) (t.use(`front/${p}`), run(0.8));
    rest();
    for (const o of t.tubs.values()) expect(o.pile.pieces.every((p) => p.flavor === undefined), o.id).toBe(true);
  });
});

describe("a slice of pizza", () => {
  it("is gone in three bites, and then the crust bounces off everyone beside them once", () => {
    const { t, run, rest, box, said } = start(["none", "pizza"]);
    for (const n of [1, 2]) {
      t.use("front/ben");
      run(0.7);
      expect([box("front/ben").bites, t.props]).toEqual([n, []]);
    }
    t.use("front/ben");
    run(0.8);
    // It's about to be thrown, so another tap changes nothing.
    t.use("front/ben");
    run(0.4);
    expect(t.props.map((p) => p.kind)).toEqual(["crust"]);
    const hats = new Set<string>();
    run(3, () => t.fallen.forEach((f) => hats.add(f.box)));
    expect(said.words).toEqual(["Bonk!", "Bonk!", "Bonk!"]);
    // Of those three, only one has a hat to lose.
    expect([...hats]).toEqual(["front/dee"]);
    run(2);
    expect([box("front/ben").bites, box("front/ben").stock.gone]).toEqual([0, 0]);
    expect(rest()).toBeLessThan(39);
    expect([t.props, said.hits]).toEqual([[], 0]);
  });
  it("only goes to boxes that are in view", () => {
    const { t, run, said, ids } = start(["pizza"]);
    t.place({ w: 390, floor: 770, shelf: null, boxes: new Map(ids.map((id, i) => [id, { x: 20 + (i % 4) * 90, y: i < 4 ? -200 : i < 6 ? 300 : 900, k: 0.6 }])) });
    for (let i = 0; i < 3; i++) (t.use("night/ana"), run(0.7));
    run(2);
    expect(said.words).toEqual(["Bonk!"]);
  });
  it("bounces off a blade and an umbrella without hurting anyone", () => {
    for (const hand of ["machete", "coconut"] as const) {
      const { t, run, box, said } = start(["pizza", hand, hand, hand]);
      let ouch = false;
      for (let i = 0; i < 3; i++) (t.use("front/ana"), run(0.7));
      for (const p of ["ben", "cam", "dee"]) t.use(`front/${p}`);
      run(2, () => (ouch ||= ["ben", "cam", "dee"].some((p) => box(`front/${p}`).look.doing === "ouch")));
      expect([ouch, said.words], hand).toEqual([false, []]);
    }
  });
});

describe("a controller", () => {
  it("has everyone jump at once, and all the popcorn with them", () => {
    const { t, run, rest, box, ids, said } = start(["controller"]);
    const loose = [lying(t, 60), lying(t, 200), lying(t, 330)];
    run(2);
    t.use("front/ana");
    const top = new Map<string, number>(), high = [770, 770, 770];
    run(0.8, () => {
      for (const id of ids) top.set(id, Math.max(top.get(id) ?? 0, box(id).lift));
      loose.forEach((b, i) => (high[i] = Math.min(high[i], b.y)));
    });
    for (const id of ids) expect(top.get(id), id).toBeGreaterThan(40);
    expect(new Set([...top.values()].map((x) => x.toFixed(3))).size).toBe(1);
    expect(said.smoke).toBeGreaterThan(0);
    for (const y of high) expect(y).toBeLessThan(700);
    for (const id of ids) expect([box(id).lift, t.flipOf(box(id))], id).toEqual([0, 0]);
    expect(rest()).toBeLessThan(39);
    expect(t.bits.length).toBe(3);
  });
  it("turns them all over once when it's tapped again in the air, and never a third time", () => {
    const { t, run, box, ids } = start(["controller"]);
    t.use("front/ana");
    run(0.3);
    expect(t.use("front/ana")).toBe("on");
    let most = 0, most3 = 0;
    run(0.2, () => (most = Math.max(most, t.flipOf(box("night/dee")))));
    expect(most).toBeGreaterThan(1);
    const { v } = box("front/ben").leap;
    t.use("front/ana");
    run(0.06, () => (most3 = Math.max(most3, box("front/ben").leap.v)));
    expect(most3).toBeLessThan(v);
    run(1);
    for (const id of ids) expect([box(id).lift, box(id).leap.twice, t.flipOf(box(id))], id).toEqual([0, false, 0]);
  });
  it("leaves no dust under boxes that are behind the tabs", () => {
    const { t, run, said, ids } = start(["controller"]);
    t.place({ w: 390, floor: 770, shelf: null, boxes: new Map(ids.map((id, i) => [id, { x: 20 + (i % 4) * 90, y: 720, k: 0.6 }])) });
    t.use("front/ana");
    run(1);
    expect(said.smoke).toBe(0);
  });
  it("leaves up what's keeping popcorn off somebody", () => {
    const { t, run, box } = start(["controller", "coconut"]);
    t.use("front/ben");
    run(0.5);
    t.use("front/ana");
    run(0.3);
    expect(box("front/ben").act?.trick).toBe("umbrella");
  });
});

it("with less motion, nothing that's tapped sends anything anywhere", () => {
  for (const hand of ["money", "hermit-crab", "soda", "popcorn", "pizza", "controller"] as const) {
    const { t, run, rest, box, said } = start([hand], undefined, true);
    for (let i = 0; i < 3; i++) (t.use("front/ana"), run(0.8, () => expect([t.props, t.walkers, t.bits, box("front/ana").lift], hand).toEqual([[], [], [], 0])));
    expect(said.words, hand).toEqual([]);
    expect(rest(), hand).toBeLessThan(6);
    // It still has its new shell, and it still ate its pizza.
    if (hand === "hermit-crab") expect(box("front/ana").shell).not.toBeNull();
  }
});

it("something new grows past its own size and back to it", () => {
  expect([popIn(0) < 0.2, popIn(0.15) > 1.1, popIn(0.3), popIn(1e6)]).toEqual([true, true, 1, 1]);
});

it("everything that can be held does something", () => {
  expect(PARTS.hand.map((h) => h.id).filter((id) => id !== "none" && trickOf(id) === "raise")).toEqual([]);
});

describe("a wand, a gold goblet, a room key and a ticket", () => {
  it("each say what happened, and the wand and the goblet reach everybody else", () => {
    for (const [hand, word] of [["wand", "Ting!"], ["goblet", "Cheers!"], ["gold-key", "Click!"], ["ticket", "Rip!"]] as const) {
      const { t, said, run, rest, box } = start([hand]);
      t.use("front/ana");
      run(WHEN[trickOf(hand)] + 0.1);
      expect(said.words).toContain(word);
      if (hand === "goblet") expect(box("front/ben").act?.trick).toBe("raise");
      if (hand === "wand") {
        let awed = false;
        run(1.5, () => (awed ||= box("front/dee").aweTill > 0));
        expect(awed).toBe(true);
      }
      expect(rest()).toBeLessThan(8);
      expect(said.hits).toBe(0);
    }
  });
});

describe("the Just-married goblets", () => {
  const MARRIED = "just-married";
  /** Everything there is of the big heart. */
  const hearts = (t: Toss) => t.props.filter((p) => p.kind === "heart");
  it("lean apart, touch once, and stand up again", () => {
    const at = (s: number) => armOf("clink", s, false).part;
    expect(at(WHEN.clink - 0.13)).toBeLessThan(-10);
    expect(at(WHEN.clink)).toBeCloseTo(MEET, 1);
    for (let s = WHEN.clink + 0.02; s < TAKES.clink; s += 0.01) expect(at(s), `${s}`).toBeLessThan(MEET);
  });
  it("make a big heart with room for all of it on the page, over everybody beside them", () => {
    for (const w of [320, 390, 1440])
      for (const [id, y] of [["front/ana", 240], ["front/dee", 240], ["night/dee", 560], ["front/ana", 10]] as const) {
        const { t, run, said } = start([MARRIED, "none", "none", MARRIED]), k = w > 1000 ? 1.4 : 64 / WIDE;
        const x = (i: number) => 12 + (i % 4) * ((w > 1000 ? 600 : w - 90) / 3.2);
        t.place({ w, floor: 900, shelf: null, boxes: new Map([...t.tubs.keys()].map((o, i) => [o, { x: x(i), y: i < 4 ? Math.min(y, 240) : 560, k }])) });
        t.use(id);
        run(WHEN.clink + WHOLE + 0.03);
        expect(said.words).toEqual(["Clink!"]);
        const all = hearts(t);
        expect(all, `${id} at ${w}`).toHaveLength(HEARTS);
        expect(all.every((p) => p.doing === "lies")).toBe(true);
        run(SPLITS - WHOLE - 0.1, () => {
          for (const p of hearts(t)) {
            const r = 10 * p.size * p.flat;
            expect(Math.min(p.x - r, w - p.x - r, p.y - r), `${id} at ${w}`).toBeGreaterThanOrEqual(0);
          }
        });
        // The same on both sides, with the middle of the row in the middle.
        const xs = hearts(t).map((p) => p.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
        expect(mid).toBeCloseTo((x(0) + x(3)) / 2 + 60 * k, 0);
      }
  });
  it("give everybody heart eyes, whatever they've answered, and nothing in their boxes changes", () => {
    const { t, run, rest } = start([MARRIED], ["in", "wait", "out", "in"]), all = [...t.tubs.values()], had = JSON.stringify(all.map((o) => o.look.heap));
    t.use("front/ana");
    const smitten = new Set<string>(), hopped = new Set<string>();
    run(WHEN.clink + SPLITS + 1.1, () => {
      for (const o of all) (o.look.doing === "love" && smitten.add(o.id), o.lift > 1 && hopped.add(o.id));
      // Not before it gets to them.
      if (hearts(t).some((p) => p.doing === "lies")) expect(smitten.size).toBe(0);
    });
    expect([smitten.size, hopped.size]).toEqual([8, 8]);
    rest();
    expect(all.map((o) => o.look.doing)).toEqual(all.map(() => null));
    expect([t.props, t.bits]).toEqual([[], []]);
    expect(JSON.stringify(all.map((o) => o.look.heap))).toBe(had);
  });
  it("make only one big heart when they're tapped again while it's there", () => {
    const { t, run, said } = start([MARRIED]);
    t.use("front/ana");
    run(1);
    t.use("front/ana");
    run(0.6);
    expect(said.words).toHaveLength(2);
    expect(hearts(t)).toHaveLength(HEARTS);
  });
  it("have whoever has a gold goblet hold it up, and nobody else", () => {
    const { t, run, box } = start([MARRIED, "goblet", "soda", "goblet"]);
    t.use("front/ana");
    run(WHEN.clink + 0.05);
    expect(["ben", "cam", "dee"].map((p) => box(`front/${p}`).act?.trick)).toEqual(["raise", undefined, "raise"]);
  });
  it("do the same when they were tapped on another phone, and wait while a remote has everything stopped", () => {
    const { t, run } = start([MARRIED, "remote"]);
    t.follow("front/ana", true);
    run(1);
    t.use("front/ben");
    run(0.3);
    const was = JSON.stringify(hearts(t).map((p) => [p.x, p.y, p.flat]));
    expect(hearts(t).length).toBeGreaterThan(5);
    run(3);
    expect(JSON.stringify(hearts(t).map((p) => [p.x, p.y, p.flat]))).toBe(was);
    t.use("front/ben");
    run(1);
    expect(hearts(t)).toHaveLength(HEARTS);
  });
  it("don't leave a heart behind for somebody who isn't there anymore", () => {
    const { t, run, rest } = start([MARRIED]);
    t.use("front/ana");
    run(WHEN.clink + SPLITS + 0.2);
    t.seat([...t.tubs.values()].slice(0, 2).map(({ id, hand, mood, shape, flavor }): Seated => ({ id, hand, mood, hat: "none", shape, flavor, body: "box", print: "plain", face: "none" })));
    expect(rest()).toBeLessThan(8);
    expect(t.props).toEqual([]);
  });
  it("show the big heart where it is with less motion, and nothing moves", () => {
    const { t, run, rest, box } = start([MARRIED], undefined, true);
    t.use("front/ana");
    run(WHEN.clink + 0.1);
    const was = hearts(t).map((p) => [p.x, p.y]);
    expect(was).toHaveLength(HEARTS);
    let love = 0;
    run(SPLITS, () => {
      if (hearts(t).length) expect(hearts(t).map((p) => [p.x, p.y])).toEqual(was);
      for (const o of t.tubs.values()) expect(o.lift).toBe(0);
      if (box("night/dee").look.doing === "love") love++;
    });
    expect(love).toBeGreaterThan(30);
    rest();
    expect(t.props).toEqual([]);
  });
});

describe("a bow", () => {
  const BOW: Outfit["hand"] = "bow-and-arrow", heaps = (t: Toss) => JSON.stringify([...t.tubs.values()].map((o) => [o.id, o.look.heap]));
  it("has a seagull land on somebody else's head, and hits it from behind with a plunger", () => {
    const heads = new Set<string>();
    for (const by of ["front/ana", "front/cam", "front/dee", "night/ben"]) {
      const { t, run, rest, said, box } = start([BOW, BOW, BOW, BOW]);
      for (let i = 0; i < 6; i++) {
        const had = heaps(t);
        t.use(by);
        const [g] = t.gulls, on = box(g.on);
        heads.add(g.on);
        expect(t.landsOn(by)).toBe(g.on);
        expect(g.on).not.toBe(by);
        expect(g.on.split("/")[0]).toBe(by.split("/")[0]);
        // It comes from where it can't be seen, and faces away from the bow.
        expect(g.y < -30 * g.k || g.x < -30 * g.k || g.x > 390 + 30 * g.k).toBe(true);
        expect(Math.sign(on.spot.x - box(by).spot.x)).toBe(g.face);
        run(LANDS + 0.1);
        expect(g.doing).toBe("sits");
        expect(on.look.doing).toBe("bare");
        expect(Math.abs(g.x - on.spot.x - 60 * on.spot.k)).toBeLessThan(16 * g.k);
        expect(g.stuck).toBeNull();
        run(WHEN.gull - LANDS + 0.5);
        expect(g.stuck).not.toBeNull();
        expect(g.doing).toBe("goes");
        const y = g.y;
        run(0.6);
        expect(g.y).toBeLessThan(y - 20 * g.k);
        expect(said.words.splice(0)).toEqual(["Squawk!", "Thwop!"]);
        expect(rest()).toBeLessThan(6);
        expect(t.gulls).toEqual([]);
        // It never gets any of their popcorn, and nobody was hit by any.
        expect([heaps(t), t.bits, said.hits]).toEqual([had, [], 0]);
      }
    }
    expect(heads.size).toBeGreaterThan(5);
  });
  it("aims at it the whole time, and its plunger leaves from the end of the arrow", () => {
    const { t, run, box } = start([BOW]);
    t.use("front/ana");
    const [g] = t.gulls, ana = box("front/ana");
    let was = 0;
    run(WHEN.gull + 0.04, () => {
      if (!g.shot) was = t.aimOf(ana)!;
    });
    expect(g.shot).not.toBeNull();
    const [x, y] = g.shot!.from, k = ana.spot.k, hand = [ana.spot.x + 101 * k, ana.spot.y + (113 - AIMS) * k];
    expect(Math.hypot(x - hand[0], y - hand[1])).toBeCloseTo(TIP_AT * k, 0);
    expect((Math.atan2(x - hand[0], hand[1] - y) * 180) / Math.PI).toBeCloseTo(was, 0);
  });
  it("has it stand on whatever somebody has on their head", () => {
    const { t, run, box } = start([BOW, "none", "coconut", "none"], ["in", "in", "in", "out"]);
    const feet = (to: string) => {
      t.follow("front/ana", true, to);
      const g = t.gulls.at(-1)!;
      run(LANDS + 0.35);
      const at = (g.y - box(to).spot.y) / box(to).spot.k;
      run(5);
      return at;
    };
    const bare = feet("front/cam"), lid = feet("front/dee");
    expect(lid).toBeLessThan(46);
    expect(feet("front/ben")).toBeLessThan(bare - 5);
    t.use("front/cam");
    run(1);
    expect(feet("front/cam")).toBeLessThan(bare - 10);
  });
  it("brings it to the same head on another phone, and to somebody else's when that one isn't there", () => {
    for (const to of ["front/ben", "front/cam", "front/dee"]) {
      const { t } = start([BOW]);
      t.follow("front/ana", true, to);
      expect(t.gulls.map((g) => g.on)).toEqual([to]);
    }
    const { t } = start([BOW]);
    t.follow("front/ana", true, "front/nobody");
    expect(t.gulls).toHaveLength(1);
    expect(t.gulls[0].on).not.toBe("front/ana");
  });
  it("brings it to their own head when they're by themselves", () => {
    const { t, rest, said } = start([BOW]);
    t.seat([{ id: "front/ana", hand: BOW, mood: "in", hat: "none", body: "box", shape: "mound", flavor: "butter", print: "plain", face: "none" }]);
    t.use("front/ana");
    expect(t.gulls[0].on).toBe("front/ana");
    rest();
    expect(said.words).toEqual(["Squawk!", "Thwop!"]);
  });
  it("brings one for each time, which all get hit and stack up when there are no heads left", () => {
    const { t, run, rest, said, box } = start([BOW, BOW, BOW, BOW]);
    for (const p of ["ana", "ben", "cam", "dee"]) t.follow(`front/${p}`, true, "front/ben");
    run(LANDS + 0.4);
    const ys = t.gulls.map((g) => (g.y - box("front/ben").spot.y) / g.k);
    expect(ys).toHaveLength(4);
    for (const [i, y] of ys.entries()) if (i) expect(y).toBeLessThan(ys[i - 1] - 20);
    run(1.2);
    expect(t.gulls.every((g) => g.stuck)).toBe(true);
    rest();
    expect([t.gulls, said.words.filter((w) => w === "Thwop!").length]).toEqual([[], 4]);
  });
  it("is left alone, and leaves by itself, when the bow is put down or whoever had it is gone", () => {
    for (const gone of [false, true]) {
      const { t, run, rest, said } = start([BOW]);
      t.follow("front/ana", true, "front/cam");
      run(1);
      t.seat([...t.tubs.values()].filter((o) => !gone || o.id !== "front/ana").map(({ id, mood, shape, flavor }): Seated => ({ id, hand: "none", mood, hat: "none", shape, flavor, body: "box", print: "plain", face: "none" })));
      expect(rest()).toBeLessThan(8);
      expect([t.gulls, said.words]).toEqual([[], ["Squawk!"]]);
    }
  });
  it("sends it away when the head it was on isn't there anymore", () => {
    const { t, run, rest } = start([BOW]);
    t.follow("front/ana", true, "front/cam");
    run(1);
    t.seat([...t.tubs.values()].filter((o) => o.id !== "front/cam").map(({ id, hand, mood, shape, flavor }): Seated => ({ id, hand, mood, hat: "none", shape, flavor, body: "box", print: "plain", face: "none" })));
    expect(rest()).toBeLessThan(8);
    expect(t.gulls).toEqual([]);
  });
  it("waits while a remote has everything stopped", () => {
    const { t, run, said } = start([BOW, "remote"]);
    t.follow("front/ana", true, "front/cam");
    run(0.5);
    t.use("front/ben");
    run(0.3);
    const where_ = () => JSON.stringify(t.gulls.map((g) => [g.x, g.y, g.aim])), was = where_();
    run(4);
    expect(where_()).toBe(was);
    expect(said.words).not.toContain("Thwop!");
    t.use("front/ben");
    run(2);
    expect(said.words).toContain("Thwop!");
  });
  it("isn't let down by a foam hand's wave or a controller's hop before it has shot", () => {
    for (const other of ["foam-finger", "controller"] as const) {
      const { t, run, box, said } = start([BOW, other]);
      t.use("front/ana");
      run(0.6);
      t.use("front/ben");
      run(0.8);
      expect(box("front/ana").act?.trick).toBe("gull");
      run(1);
      expect(said.words).toContain("Thwop!");
    }
  });
  it.each(["flare-gun", "gold-flare-gun"] as const)("sets it on fire when it flies off through what a %s fires, and it goes around in circles before it's gone", (gun) => {
    let burned = 0, all = 0;
    for (const to of ["front/ben", "front/cam", "front/dee"])
      for (const first of [0, 0.25, 0.5, 1.5, 2]) {
        const { t, run, rest, said } = start([BOW, "none", gun, gun]), had = heaps(t);
        t.follow("front/ana", true, to);
        const [g] = t.gulls, seen: [number, number, number][] = [];
        const look = () => {
          if (!g.fire) return;
          expect(g.doing).toBe("goes");
          seen.push([g.x, g.y, g.turn]);
        };
        run(first, look);
        t.use(first % 1 ? "front/cam" : "front/dee");
        run(5, look);
        all++;
        expect(rest()).toBeLessThan(6);
        expect([t.gulls, heaps(t), t.bits, said.hits]).toEqual([[], had, [], 0]);
        expect(said.words).toEqual(g.fire ? ["Squawk!", "Thwop!", "SQUAWK!"] : ["Squawk!", "Thwop!"]);
        if (!g.fire) continue;
        burned++;
        // All of the circles can be seen, and it turns the whole way around in them.
        const circles = seen.slice(0, 88);
        expect(circles).toHaveLength(88);
        for (const [x, y] of circles) expect(x > 0 && x < 390 && y > 10 && y < 400, `${x} ${y}`).toBe(true);
        expect(Math.abs(circles[87][2] - circles[0][2])).toBeGreaterThan(Math.PI * 3);
        expect(g.y).toBeLessThan(0);
      }
    // It takes some luck, and less of it with fireworks, which are bigger and come one after another.
    expect(burned).toBeGreaterThan(0);
    expect(burned).toBeLessThan(gun === "flare-gun" ? all / 2 : all);
  });
  it.each(["flare-gun", "gold-flare-gun"] as const)("leaves one that's only sitting there alone when what a %s fires goes by", (gun) => {
    const { t, run } = start([BOW, "none", "none", gun]);
    t.follow("front/ana", true, "front/cam");
    const [g] = t.gulls;
    t.use("front/dee");
    run(LANDS + 0.6, () => {
      for (const l of t.lights) Object.assign(l, { from: [g.x, g.y - 18 * g.k], to: [g.x, g.y - 18 * g.k] });
    });
    expect([g.doing, g.fire]).toEqual(["sits", null]);
  });
  it("has the seagull there and then not with less motion, and nothing moves", () => {
    const { t, run, rest, said, box } = start([BOW], undefined, true);
    t.use("front/ana");
    run(0.2);
    const [g] = t.gulls, was = [g.x, g.y, g.turn];
    let hit = 0;
    run(3, () => {
      if (t.gulls.length) expect([g.x, g.y, g.turn]).toEqual(was);
      if (g.stuck) hit++;
      expect(t.gulls.every((o) => !o.shot)).toBe(true);
      for (const o of t.tubs.values()) expect([o.lift, o.rock, o.squash]).toEqual([0, 0, 0]);
    });
    expect(hit).toBeGreaterThan(30);
    expect(said.words.filter((w) => w === "Thwop!")).toHaveLength(1);
    rest();
    expect([t.gulls, box("front/ana").act]).toEqual([[], null]);
  });
});
