import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { PARTS, type Outfit } from "../../shared/outfit.ts";
import { fullHeap } from "../../shared/pile.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { AJAR, APART, CLIMB, PUFFS, REACH, SHELLS, SHOWS, STAYS, TAKES, type Trick, WHEN, armOf, burning, bursting, liftOf, trickOf } from "../../shared/tricks.ts";

// What happens on Now when what someone's holding is tapped.

/** Four boxes in front of the picture on a phone, and the same four further down, holding whatever they're given. */
function start(hands: Outfit["hand"][], moods: Mood[] = ["in", "in", "in", "in"], still = false) {
  const said = { smoke: 0, words: [] as string[], hits: 0 };
  const t = new Toss({ random: seeded(1), smoke: () => said.smoke++, word: (_x, _y, text) => said.words.push(text), hit: () => said.hits++ });
  t.still = still;
  const ids = ["front", "night"].flatMap((row) => ["ana", "ben", "cam", "dee"].map((p) => `${row}/${p}`));
  const room: Room = { w: 390, floor: 770, shelf: null, boxes: new Map(ids.map((id, i) => [id, i < 4 ? { x: 20 + i * 90, y: 240, k: 81 / WIDE } : { x: 40 + (i - 4) * 79, y: 560, k: 64 / WIDE }])) };
  const seat = (m = moods) => t.seat(ids.map((id, i): Seated => ({ id, hand: hands[i % 4] ?? "none", mood: m[i % 4], hat: i % 2 ? "cap" : "none", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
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
    expect(t.tubs.get("front/ben")!.pile.pieces).toEqual(fullHeap("mound", "wait"));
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
    t.seat(ids.slice(1).map((id): Seated => ({ id, hand: "none", mood: "in", hat: "none", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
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
      else t.seat(ids.filter((id) => !id.endsWith("ana")).map((id): Seated => ({ id, hand: "none", mood: "in", hat: "none", shape: "mound", flavor: "butter", print: "plain", face: "none" })));
      run(0.1);
      expect(t.birds, change).toEqual([]);
      expect(t.bits.filter((b) => b.beak), change).toEqual([]);
      expect(rest(), change).toBeLessThan(39);
    }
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
