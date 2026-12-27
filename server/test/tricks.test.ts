import { describe, expect, it } from "vitest";
import type { Mood } from "../../shared/boxes.ts";
import { PARTS, type Outfit } from "../../shared/outfit.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { AJAR, TAKES, type Trick, WHEN, armOf, burning, liftOf, trickOf } from "../../shared/tricks.ts";

// What happens on Now when what someone's holding is tapped.

/** Four boxes in front of the picture on a phone, and the same four further down, holding whatever they're given. */
function start(hands: Outfit["hand"][], moods: Mood[] = ["in", "in", "in", "in"], still = false) {
  const said = { smoke: 0, words: [] as string[], hits: 0 };
  const t = new Toss({ smoke: () => said.smoke++, word: (_x, _y, text) => said.words.push(text), hit: () => said.hits++ });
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
    expect(t.tubs.get("front/ben")!.pile.pieces.every((p) => p.flavor === undefined && p.id < 6)).toBe(true);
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
