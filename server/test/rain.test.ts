import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { type Outfit, PARTS, plainOutfit } from "../../shared/outfit.ts";
import { type Placed, fresh, sceneIn, sizeAt } from "../../shared/scenery.ts";
import { type Bit, type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { type Takes, SHAKE, SHEDS, driedBy, flameOf, sag, shakeGap, shakeOf, takesRain } from "../../shared/wet.ts";
import { EYES } from "../../web/src/parts.ts";
import { wetMoves } from "../../web/src/wet.ts";

const wears = (more: Partial<Outfit> = {}): Outfit => ({ ...plainOutfit(0), ...more });
const ROW = ["Ana", "Ben", "Cam", "Dee"];
const THINGS: Placed[] = [fresh("campfire"), fresh("ferns")];

/** The four of them in a row on a phone, in the scenery, with what each of them has. */
function camp(who: Partial<Seated>[] = [], seed = 1) {
  const smoked: number[] = [], words: string[] = [], hits: string[] = [];
  const t = new Toss({ random: seeded(seed), hit: (id) => hits.push(id), smoke: () => smoked.push(t.rainedFor() ?? -1), word: (_, __, text) => words.push(text) });
  t.catches = 0;
  t.seat(ROW.map((id, i): Seated => ({ outside: true, id, shape: "big", flavor: "butter", hat: "none", body: "box", print: "plain", face: "none", hand: "none", mood: "in", ...who[i] })));
  const k = 62 / WIDE, scenery = sceneIn({ x: 0, bottom: 470, width: 390, height: 350 }, THINGS, false);
  t.place({ w: 390, h: 844, floor: 780, shelf: null, scenery, boxes: new Map(ROW.map((id, i) => [id, { x: 30 + i * 85, y: 390, k }])) } as unknown as Room);
  const run = (seconds: number, each?: () => void) => { for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), each?.()); };
  const top = (id: string) => Math.min(...t.tubs.get(id)!.look.heap.map((p) => p.y - p.r));
  const fire = () => { const p = THINGS[0]; return { x: scenery.x + p.x * scenery.k, y: scenery.y + p.y * scenery.k, k: scenery.k * sizeAt(p.y) }; };
  /** Drops a kernel in the campfire. Whether it pops. */
  const pops = () => {
    const { x, y } = fire(), b: Bit = t["add"](false, "butter", x, y - 60);
    Object.assign(b, { vx: 0, vy: 30 });
    run(0.6);
    return b.popped;
  };
  return { t, run, top, pops, smoked, words, hits };
}
const rain = (c: ReturnType<typeof camp>) => c.t.touch({ id: "rain" });

describe("a fire in the rain", () => {
  it("goes out, smokes until it's over, and catches again by itself", () => {
    const c = camp();
    expect(c.t.burning).toBe(1);
    rain(c);
    c.run(1.6);
    expect([c.t.burning, c.words]).toEqual([0, ["Tsss!"]]);
    c.run(4);
    expect([c.t.burning, c.t.embers]).toEqual([0, 0]);
    c.run(5);
    expect([c.t.burning, c.words]).toEqual([1, ["Tsss!"]]);
    // From when it goes out, all through the rain, and not long after.
    expect(Math.min(...c.smoked)).toBeGreaterThan(0.5);
    for (let s = 2; s < 7; s++) expect(c.smoked.some((x) => x >= s && x < s + 1)).toBe(true);
    expect(Math.max(...c.smoked)).toBeLessThan(10);
  });
  it("pops nothing while it's out", () => {
    const c = camp();
    expect(c.pops()).toBe(true);
    rain(c);
    c.run(2);
    expect(c.pops()).toBe(false);
    c.run(12);
    expect(c.pops()).toBe(true);
  });
  it("only hisses when it's tapped in the rain, and catches at once when it's tapped after it", () => {
    const [left, tapped] = [camp(), camp()];
    for (const c of [left, tapped]) (rain(c), c.run(3));
    const before = tapped.smoked.length;
    // It's told to the other phones, as any other tap on it is.
    expect(tapped.t.touch({ id: "campfire" })).toEqual({ id: "campfire" });
    expect(tapped.smoked.length).toBe(before + 3);
    tapped.run(1), left.run(1);
    expect([tapped.t.burning, tapped.t.stirredFor("campfire")]).toEqual([0, null]);
    for (const c of [left, tapped]) c.run(2.9);
    tapped.t.touch({ id: "campfire" });
    for (const c of [left, tapped]) c.run(1);
    expect([left.t.burning, tapped.t.burning]).toEqual([0, 1]);
  });
  it("is a torch, too, which can only be held up until it burns again", () => {
    const c = camp([{ hand: "torch" }, { hand: "torch", outside: false }]);
    rain(c);
    c.run(2);
    for (const id of ["Ana", "Ben"]) c.t.use(id);
    expect(["Ana", "Ben"].map((id) => c.t.tubs.get(id)!.act?.trick)).toEqual(["raise", "torch"]);
    c.run(12);
    c.t.use("Ana");
    expect(c.t.tubs.get("Ana")!.act?.trick).toBe("torch");
  });
  it("never flares up or goes below nothing as it sputters", () => {
    for (let left = 0; left <= 1; left += 0.05) for (let s = 0; s < 1; s += 0.03) (expect(flameOf(left, s)).toBeGreaterThanOrEqual(0), expect(flameOf(left, s)).toBeLessThan(1.1));
  });
});

describe("everyone who's out in the rain", () => {
  it("has limp popcorn until it's shaken dry, and never less of it", () => {
    const c = camp(), was = ROW.map(c.top), many = c.t.tubs.get("Ana")!.look.heap.length;
    rain(c);
    c.run(5);
    ROW.forEach((id, i) => {
      expect(c.top(id)).toBeGreaterThan(was[i] + 5);
      // It's still well over the rim, or a full one would look like it wasn't.
      expect(c.top(id)).toBeLessThan(35);
      expect(c.t.tubs.get(id)!.look.heap).toHaveLength(many);
    });
    c.run(8);
    expect(ROW.map(c.top)).toEqual(was);
    expect([c.t.settled, c.hits, c.t.bits.length]).toEqual([true, [], 0]);
  });
  it("keeps every piece in the same order as it sags", () => {
    for (let y = -10; y < 80; y++) for (const limp of [0, 0.5, 1]) (expect(sag(y + 1, limp)).toBeGreaterThan(sag(y, limp)), expect(sag(y, limp)).toBeGreaterThanOrEqual(y));
  });
  it("stays dry under an umbrella that opens by itself, or a leaf, or a lid", () => {
    const c = camp([{ hand: "coconut" }, { hat: "banana-leaf" }, { mood: "out" }, {}]), was = c.top("Ana");
    rain(c);
    const open = new Set<number>(), shook = new Set<string>();
    c.run(5, () => c.t.tubs.get("Ana")!.act?.trick === "umbrella" && open.add(Math.floor(c.t.rainedFor()!)));
    for (const s of [0, 1, 2, 3, 4]) expect(open.has(s), `${s} seconds in`).toBe(true);
    expect(c.top("Ana")).toBe(was);
    c.run(6, () => ROW.forEach((id) => Math.abs(c.t.tubs.get(id)!.rock) > 0.12 && shook.add(id)));
    expect([...shook]).toEqual(["Dee"]);
  });
  it("leans in under an umbrella beside them, and nobody else does", () => {
    const c = camp([{}, { hand: "coconut" }, {}, {}]);
    rain(c);
    c.run(2);
    const [ana, , cam, dee] = ROW.map((id) => c.t.tubs.get(id)!.rock);
    expect(ana).toBeGreaterThan(0.08);
    expect(cam).toBeLessThan(-0.08);
    expect(Math.abs(dee)).toBeLessThan(0.02);
  });
  it("shakes it off one after another, and it's only water that comes off", () => {
    const c = camp(), first = new Map<string, number>();
    rain(c);
    let water = 0;
    c.run(11, () => {
      water = Math.max(water, c.t.props.length);
      for (const p of c.t.props) expect(p.kind).toBe("water");
      for (const id of ROW) if (!first.has(id) && Math.abs(c.t.tubs.get(id)!.rock) > 0.1) first.set(id, c.t.rainedFor()!);
    });
    expect([...first.keys()]).toEqual(ROW);
    expect(first.get("Ana")).toBeGreaterThan(SHEDS);
    expect(water).toBeGreaterThan(20);
    expect([c.t.props.length, c.t.bits.length, c.hits]).toEqual([0, 0, []]);
  });
  it("is done in a few seconds, however many there are", () => {
    for (let n = 1; n <= 12; n++) expect(driedBy(n)).toBeLessThan(12);
    expect(shakeGap(12) * 11).toBeCloseTo(shakeGap(6) * 5, 0);
    expect([shakeOf(0), shakeOf(SHAKE)]).toEqual([0, 0]);
  });
  it("is only everyone who's in the scenery", () => {
    const c = camp([{}, { outside: false }]), was = c.top("Ben");
    rain(c);
    c.run(5);
    expect([c.t.soaked("Ana")?.done! < 0, c.t.soaked("Ben"), c.top("Ben"), c.t.tubs.get("Ben")!.look.wets, c.t.tubs.get("Ana")!.look.wets]).toEqual([true, null, was, false, true]);
  });
  it("is stopped by a remote with everything else, and by having less motion turned on", () => {
    const c = camp();
    rain(c);
    c.run(3);
    const was = [c.t.rainedFor(), c.t.burning, c.top("Ana")];
    c.t.paused = "Ana";
    c.run(6);
    expect([c.t.rainedFor(), c.t.burning, c.top("Ana")]).toEqual(was);
    c.t.play();
    c.run(12);
    expect(c.t.settled).toBe(true);
    const calm = camp();
    calm.t.still = true;
    rain(calm);
    calm.run(3);
    expect([calm.t.rainedFor(), calm.t.burning, calm.t.props.length, calm.smoked]).toEqual([null, 1, 0, []]);
  });
  it("brings out the frog in the ferns", () => {
    const c = camp();
    rain(c);
    c.run(2);
    expect(c.t.stirredFor("ferns")).toBeGreaterThan(0.5);
  });
});

describe("a face in the rain", () => {
  const takes = (outfit: Partial<Outfit>, mood: Mood = "in") => takesRain({ outfit: wears(outfit), mood });
  it("takes it the way its eyes say, or else its mouth", () => {
    expect([takes({}), takes({ eyes: "angry" }), takes({ eyes: "scared", mouth: "gum" }), takes({ mouth: "gum" }), takes({ eyes: "starry", mouth: "frown" })]).toEqual(["catches", "glares", "shivers", "enjoys", "glares"]);
    expect([takes({ eyes: "angry", hand: "coconut" }), takes({ hat: "banana-leaf" }), takes({ eyes: "angry" }, "wait"), takes({ hand: "coconut" }, "out")]).toEqual(["dry", "dry", "waits", "lid"]);
  });
  const ALL: Takes[] = ["catches", "enjoys", "glares", "shivers", "dry", "waits", "lid"];
  const FACES = ALL.flatMap((how) => ([-1, 1] as const).flatMap((side) => [0, 0.35].map((lag) => ({ how, side, lag }))));
  /** Everything about a face that moves, with where it is when nothing is going on. */
  const placed = (how: Takes, m: ReturnType<typeof wetMoves>) => {
    const [x, y] = how === "waits" ? [0.625, -0.9375] : [0, 0];
    return { x: (m.x ?? x) - x, y: (m.y ?? y) - y, lean: m.lean ?? 0, down: m.down ?? 0, size: ((m.mouthSize ?? 1) - 1) * 4, mx: m.mx ?? 0, lid: m.lid ?? 0, brow: m.brow ?? 0, droop: m.droop ?? 0, peek: m.peek ?? 0 };
  };
  /** From the first drop to when they're dry. */
  const through = ({ how, side, lag }: (typeof FACES)[number], done = SHEDS + SHAKE) => Array.from({ length: Math.round((done + 1.75) * 60) }, (_, i) => wetMoves(how, i / 60, i / 60 - done, side, lag, wears()));
  it("starts and ends the way it always is", () => {
    for (const f of FACES) for (const m of [through(f)[0], through(f).at(-1)!]) {
      for (const [what, v] of Object.entries(placed(f.how, m))) expect(Math.abs(v), `${f.how}: ${what}`).toBeLessThan(0.02);
      expect([m.mouth, m.squeezed, m.off || undefined], f.how).toEqual([undefined, undefined, undefined]);
    }
  });
  it("never has its eyes shut for long, because that's how somebody says they can't make it", () => {
    for (const f of FACES.filter((f) => f.how !== "lid")) {
      let shut = 0;
      for (const m of through(f)) (shut = m.squeezed || (m.lid ?? 0) > 0.85 ? shut + 1 : 0), expect(shut / 60, f.how).toBeLessThan(0.55);
    }
  });
  it("only opens one eye when it has a lid on, because that's somebody who can't make it", () => {
    const seen = FACES.filter((f) => f.how === "lid").flatMap((f) => through(f));
    for (const m of seen) expect([m.mouth, m.squeezed, m.off]).toEqual([undefined, undefined, undefined]);
    expect(Math.max(...seen.map((m) => m.peek!))).toBe(1);
  });
  it("draws every moment of it on every kind of eyes and mouth", () => {
    const drawn = new Set<Takes>();
    for (const { id: eyes } of PARTS.eyes) for (const { id: mouth } of PARTS.mouth) for (const mood of ["in", "wait", "out"] as Mood[]) for (const hand of ["none", "coconut"] as const) {
      const outfit = wears({ eyes, mouth, hand }), how = takesRain({ outfit, mood });
      drawn.add(how);
      for (let s = 0; s < 9; s += 0.37) {
        const m = wetMoves(how, s, s - 7.4, -1, 0.1, outfit), face = { ...m, mood, x: m.x ?? 0, y: m.y ?? 0, skin: "#E04A45" };
        expect([EYES[eyes](face, false), m.mouth, m.off].join(""), how).not.toMatch(/NaN|undefined|Infinity|e-\d/);
      }
    }
    expect([...drawn].sort()).toEqual([...ALL].sort());
  });
});
