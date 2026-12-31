import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { MOUTH, mouthAt } from "../../shared/bubbly.ts";
import { LOST, TOAST } from "../../shared/furniture.ts";
import { HAIR, type Outfit } from "../../shared/outfit.ts";
import type { Pt } from "../../shared/paris.ts";
import { LASTS, type Scene } from "../../shared/scenery.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";

// Champagne out of the tray, and what a tap on the sofa and on the bar cart does to everybody.

const IDS = ["ana", "ben", "cam", "dee"];
interface Who { hand?: Outfit["hand"]; hat?: Outfit["hat"]; mood?: Mood }
const seated = (id: string, n: number, { hand = "none", hat = "none", mood = "in" }: Who): Seated => ({ id, hat, hand, body: "box", print: "plain", face: "none", flavor: "butter", shape: HAIR[n % HAIR.length].id, mood });
const THINGS: Scene["things"] = [{ id: "sofa", x: 384, y: -130, flip: false, words: "" }, { id: "champagne-cart", x: 76, y: -150, flip: false, words: "" }];
/** People in a row on a phone, with the sofa and the bar cart behind them. */
function start({ who = {}, ids = IDS, still = false, seed = 3, w = 390, things = THINGS }: { who?: Record<string, Who>; ids?: string[]; still?: boolean; seed?: number; w?: number; things?: Scene["things"] } = {}) {
  const said: string[] = [], hits: string[] = [], soaked: string[] = [], t = new Toss({ random: seeded(seed), word: (_x, _y, word) => said.push(word), hit: (id) => hits.push(id), soaked: (id) => soaked.push(id) });
  t.still = still;
  t.catches = 0;
  t.seat(ids.map((id, i) => seated(id, i, who[id] ?? {})));
  const room = (things: Scene["things"]): Room => ({ w, floor: 700, shelf: null, boxes: new Map(ids.map((id, i) => [id, { x: 20 + i * 92, y: 330, k: 70 / WIDE }])), scenery: { things, x: 0, y: 420, k: 0.5, up: 0 } });
  t.place(room(things));
  const run = (seconds: number, each?: () => void) => { for (let s = 0; s < seconds; s += 1 / 60) (each?.(), t.tick(1 / 60)); };
  const rest = () => { let s = 0; for (; s < 40 && !t.settled; s += 1 / 60) t.tick(1 / 60); return s; };
  return { t, said, hits, soaked, run, rest, tub: (id: string) => t.tubs.get(id)!, clear: () => t.place(room([])) };
}
type A = ReturnType<typeof start>;
const LEFT: Pt = [-0.5, -Math.sqrt(0.75)];
/** Held there, and pointing that way. */
const spray = (a: A, at: Pt, way: Pt, seconds: number) => a.run(seconds, () => a.t.bubbly.spray(at, way, [0, 0]));
const wet = (a: A) => IDS.filter((id) => a.tub(id).soakedTill > 0);

describe("the champagne in the tray", () => {
  it("comes out of the bottle's mouth, the way it points", () => {
    // Upright, the mouth is right above the hand.
    const { at, way } = mouthAt(100, 300, Math.PI / 2, 1);
    expect(way[0]).toBeCloseTo(0);
    expect(way[1]).toBe(-1);
    expect(at[1]).toBeLessThan(300 - MOUTH + 10);
    expect(at[0]).toBeCloseTo(100);
  });
  it("gets whoever it comes down on wet, on this phone and the others, and it's never a hit", () => {
    const a = start();
    // From under them on the right, over to the left.
    spray(a, [330, 470], LEFT, 1.6);
    expect(wet(a).length).toBeGreaterThan(0);
    expect([...new Set(a.soaked)].sort()).toEqual(wet(a));
    expect(a.hits).toEqual([]);
    // Said again now and then for as long as it goes on, and not for every frame.
    const { length } = a.soaked;
    expect(length).toBeLessThan(IDS.length * 3);
    spray(a, [330, 470], LEFT, 3);
    expect(a.soaked.length).toBeGreaterThan(length);
  });
  it("washes a hat off after a moment, which comes back", () => {
    const a = start({ who: Object.fromEntries(IDS.map((id) => [id, { hat: "beret" }])) });
    let off = 0;
    a.run(3, () => { a.t.bubbly.spray([330, 470], LEFT, [0, 0]); off = Math.max(off, IDS.filter((id) => !a.tub(id).hat.on).length); });
    expect(off).toBeGreaterThan(0);
    a.rest();
    expect(IDS.filter((id) => !a.tub(id).hat.on)).toEqual([]);
  });
  it("leaves kernels and what's kept dry alone, and everybody is as they were after it", () => {
    const a = start({ who: { ana: { mood: "wait" }, ben: { mood: "out" }, cam: { hand: "coconut" }, dee: { hat: "banana-leaf" } } }), full = IDS.map((id) => a.tub(id).pile.pieces.length);
    a.run(4, () => { a.t.bubbly.spray([200 + Math.sin(a.t.clock) * 150, 640], LEFT, [0, 0]); expect(IDS.map((id) => a.tub(id).limp)).toEqual([0, 0, 0, 0]); });
    expect(a.rest()).toBeLessThan(20);
    expect(IDS.map((id) => [a.tub(id).limp, a.tub(id).soakedTill])).toEqual(IDS.map(() => [0, 0]));
    expect(IDS.map((id) => a.tub(id).pile.pieces.length)).toEqual(full);
  });
  it("is one stream without a gap in it, however the bottle is moved, and has all landed soon after", () => {
    const a = start();
    let seen = 0;
    a.run(2.4, () => {
      const s = a.t.clock;
      a.t.bubbly.spray([195 + Math.sin(s * 9) * 160, 420 + Math.cos(s * 7) * 200], [Math.sin(Math.sin(s * 5) * 1.2), -Math.cos(Math.sin(s * 5) * 1.2)], [Math.cos(s * 9) * 1400, 0]);
      for (const p of a.t.bubbly.pours) for (const f of a.t.bubbly.fingers(p)) {
        seen++;
        expect(f.wide.length).toBe(f.line.length);
        for (const [i, [x, y]] of f.line.entries()) {
          expect(Number.isFinite(x + y) && f.wide[i] > 0).toBe(true);
          if (i) expect(Math.hypot(x - f.line[i - 1][0], y - f.line[i - 1][1])).toBeLessThan(64);
        }
      }
    });
    expect(seen).toBeGreaterThan(100);
    a.run(2.6);
    expect(a.t.bubbly.busy).toBe(false);
    expect(a.t.bubbly.pours).toEqual([]);
  });
  it("washes loose popcorn along, and none of it goes missing or gets into a box", () => {
    const a = start();
    for (const id of IDS) a.t.blowOut(id, 1);
    a.rest();
    const full = IDS.map((id) => a.tub(id).pile.pieces.length), before = a.t.bits.length;
    expect(before).toBeGreaterThan(0);
    spray(a, [330, 470], LEFT, 2);
    expect(a.t.bits.length).toBe(before);
    a.rest();
    expect(IDS.map((id) => a.tub(id).pile.pieces.length)).toEqual(full);
  });
  it("is sprayed on the other phones by whoever it was, and stops when nothing more is said", () => {
    const a = start();
    a.t.bubbly.send("dee", "ana");
    const got = new Set<string>();
    a.run(1, () => wet(a).forEach((id) => got.add(id)));
    expect(got.has("ana")).toBe(true);
    expect(got.has("dee")).toBe(false);
    expect(a.t.props.filter((p) => p.kind === "tool" && p.doing === "pours")).toHaveLength(1);
    // Said again, it's still the same bottle.
    a.t.bubbly.send("dee", "ana");
    a.run(0.2);
    expect(a.t.props.filter((p) => p.kind === "tool")).toHaveLength(1);
    // They aren't told of it again, or it would never end.
    expect(a.soaked).toEqual([]);
    a.rest();
    expect(a.t.props).toEqual([]);
    // From somebody who isn't on this page.
    a.t.bubbly.send(null, "cam");
    a.run(1.2);
    expect(wet(a)).toContain("cam");
  });
  it("only makes them wet with less motion", () => {
    const a = start({ still: true }), t = a.tub("ben");
    a.run(0.5, () => { a.t.bubbly.spray(a.t.at(t, 60, 90) as Pt, LEFT, [0, 0]); expect([a.t.props, a.t.bubbly.pours]).toEqual([[], []]); });
    expect([...new Set(a.soaked)]).toEqual(["ben"]);
    a.t.bubbly.send("dee", "ana");
    expect(a.t.bubbly.busy).toBe(false);
  });
});

describe("the sofa", () => {
  it("throws its cushions and everything that was lost in it at everybody, and it all stays where it lands", () => {
    for (const seed of [1, 2, 3, 4, 5]) for (const w of [320, 390, 1440]) {
      const a = start({ seed, w });
      expect(a.t.touch({ id: "sofa" })).toEqual({ id: "sofa" });
      const flew = new Set<string>(), ouch = new Set<string>();
      a.run(LASTS.sofa, () => {
        for (const { kind, v, x, y } of [...a.t.props, ...a.t.litter.props]) {
          if (kind === "cushion" || kind === "lost") flew.add(kind + v);
          // It stays on the page.
          if (kind === "cushion" || kind === "lost") expect([x > -30 && x < w + 30, y < 702], `${kind} ${v} at ${x}, ${y}`).toEqual([true, true]);
        }
        for (const id of IDS) if (a.tub(id).ouchTill > a.t.clock) ouch.add(id);
        // What's in the air isn't on the sofa.
        expect(a.t.furniture.away("sofa").size).toBe([...a.t.props, ...a.t.litter.props].filter((p) => p.kind === "cushion" && p.left > 0).length);
      });
      expect(flew.size).toBe(2 + LOST.length);
      expect(ouch.size, `${seed}, ${w}`).toBeGreaterThan(0);
      expect(a.said).toContain("Boing!");
      a.rest();
      expect([a.hits, a.t.props, a.t.litter.lying.length, a.t.furniture.busy]).toEqual([[], [], 2 + LOST.length, false]);
      // All of it is down, on the floor.
      for (const p of a.t.litter.props) expect(Math.abs(p.y + a.t.litter.half(p) - 700)).toBeLessThan(1);
    }
  });
  it("has it all jump back at the next tap, and throws it again at the one after", () => {
    const a = start();
    a.t.touch({ id: "sofa" });
    a.run(LASTS.sofa), a.rest();
    a.t.touch({ id: "sofa" });
    a.run(1.5);
    expect([a.t.props, a.t.litter.lying, a.t.furniture.away("sofa").size]).toEqual([[], [], 0]);
    a.run(LASTS.sofa);
    a.t.touch({ id: "sofa" });
    a.run(1);
    expect(a.t.props.filter((p) => p.kind === "lost" || p.kind === "cushion").length).toBeGreaterThan(0);
  });
  it("has what's lying about jump back at the clapperboard, and drops it when the sofa is put away", () => {
    const a = start({ who: { ana: { hand: "clapperboard" } } });
    a.t.touch({ id: "sofa" });
    a.run(LASTS.sofa), a.rest();
    a.t.use("ana");
    a.run(2);
    expect([a.t.props.filter((p) => p.kind === "lost" || p.kind === "cushion"), a.t.litter.lying]).toEqual([[], []]);
    a.run(LASTS.sofa), a.rest();
    a.t.touch({ id: "sofa" });
    a.run(LASTS.sofa), a.rest();
    expect(a.t.litter.lying.length).toBe(2 + LOST.length);
    a.clear();
    expect(a.t.litter.lying).toEqual([]);
  });
  it("lets go of what's in the air when it's put away", () => {
    const a = start();
    a.t.touch({ id: "sofa" });
    a.run(1);
    a.clear();
    a.run(5);
    expect([a.t.props, a.t.litter.lying, a.t.furniture.busy]).toEqual([[], [], false]);
  });
});

describe("the bar cart", () => {
  const glasses = (a: A) => a.t.props.filter((p) => p.kind === "coupe");
  it("has a glass for everybody, who all drink, and gets them back", () => {
    for (const [ids, many] of [[["ana"], 2], [["ana", "ben"], 4], [IDS, 6], [[...IDS, "eve", "fay", "gil"], 7]] as [string[], number][]) {
      const a = start({ ids, w: 760 });
      expect(a.t.touch({ id: "champagne-cart" })).toEqual({ id: "champagne-cart" });
      a.run(TOAST.raises);
      expect(glasses(a)).toHaveLength(many);
      // Each is beside somebody, and it has all come from the tower.
      for (const g of glasses(a)) expect(Math.min(...ids.map((id) => Math.hypot(a.tub(id).spot.x - g.x, a.tub(id).spot.y - g.y)))).toBeLessThan(90);
      expect(a.t.furniture.away("champagne-cart").size).toBe(1 + Math.min(6, many));
      a.run(TOAST.empty - TOAST.raises + 0.1);
      expect(glasses(a).map((g) => g.v)).toEqual(Array(many).fill(1));
      expect(ids.filter((id) => a.tub(id).chewTill === 0)).toEqual([]);
      a.run(LASTS["champagne-cart"] - TOAST.empty + 0.2);
      expect([glasses(a), a.t.furniture.busy, a.t.furniture.away("champagne-cart").size]).toEqual([[], false, 0]);
      expect(a.said).toEqual(["Pop!", "Santé!", "Hic!"]);
      expect([a.hits, a.soaked]).toEqual([[], []]);
    }
  });
  it("pours into the tower, and gets nobody wet", () => {
    const a = start();
    a.t.touch({ id: "champagne-cart" });
    let most = 0;
    a.run(2.4, () => { most = Math.max(most, a.t.bubbly.pours.length); expect(wet(a)).toEqual([]); });
    expect(most).toBe(1);
  });
  it("is over when it's put away, or when somebody leaves", () => {
    for (const at of [0.3, 1, 2.2, 3.4, 4.5]) {
      const a = start();
      a.t.touch({ id: "champagne-cart" });
      a.run(at);
      a.clear();
      a.t.seat(IDS.slice(0, 2).map((id, i) => seated(id, i, {})));
      a.run(6);
      expect([a.t.furniture.busy, glasses(a)]).toEqual([false, []]);
    }
  });
  it("only moves in its drawing with less motion, as the sofa does", () => {
    const a = start({ still: true });
    a.t.touch({ id: "champagne-cart" });
    a.t.touch({ id: "sofa" });
    a.run(3, () => expect(a.t.props).toEqual([]));
    expect(a.t.furniture.busy).toBe(false);
  });
});
