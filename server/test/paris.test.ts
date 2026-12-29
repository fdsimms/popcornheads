import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { HAIR, type Outfit } from "../../shared/outfit.ts";
import { CRUMBS, LIVES, WAFTS, WISPS, wispOf } from "../../shared/paris.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { CLICKS, SPRAYS, TAKES, WHEN, aimOf } from "../../shared/tricks.ts";

// What comes of tapping the things from Emily in Paris.

const IDS = ["ana", "ben", "cam", "dee"];
interface Who { hand?: Outfit["hand"]; hat?: Outfit["hat"]; mood?: Mood }
const seated = (id: string, n: number, { hand = "none", hat = "none", mood = "in" }: Who): Seated => ({ id, hat, hand, body: "box", print: "plain", face: "none", flavor: "butter", shape: HAIR[n].id, mood });
/** Four people in a row on a phone, unless there are other places for them. */
function start(who: Record<string, Who>, { ids = IDS, still = false, seed = 3, boxes }: { ids?: string[]; still?: boolean; seed?: number; boxes?: Room["boxes"] } = {}) {
  const said: string[] = [], hits: string[] = [], t = new Toss({ random: seeded(seed), word: (_x, _y, word) => said.push(word), hit: (id) => hits.push(id) });
  t.still = still;
  t.catches = 0;
  t.seat(ids.map((id, i) => seated(id, i, who[id] ?? {})));
  t.place({ w: 390, floor: 700, shelf: null, boxes: boxes ?? new Map(ids.map((id, i) => [id, { x: 20 + i * 92, y: 330, k: 70 / WIDE }])) });
  const run = (seconds: number, each?: () => void) => { for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), each?.()); };
  const rest = () => { let s = 0; for (; s < 40 && !t.settled; s += 1 / 60) t.tick(1 / 60); return s; };
  return { t, said, hits, run, rest, tub: (id: string) => t.tubs.get(id)! };
}

describe("champagne", () => {
  /** Runs all of a tap, and answers who got wet. */
  const soaked = (a: ReturnType<typeof start>) => {
    const wet = new Set<string>();
    a.run(4.5, () => { for (const o of a.t.tubs.values()) if (o.soakedTill) wet.add(o.id); });
    return [...wet].sort();
  };
  it("gets everyone in the row but whoever sprays it, wherever they are in it", () => {
    for (const id of IDS) for (const seed of [1, 2, 3]) {
      const a = start({ [id]: { hand: "champagne" } }, { seed });
      expect(a.t.use(id)).toBe("on");
      expect(soaked(a), `${id}, ${seed}`).toEqual(IDS.filter((o) => o !== id));
      expect(a.said).toContain("Pop!");
      expect(a.hits).toEqual([]);
    }
  });
  it("leaves alone a row that happens to be beside theirs in a wide window", () => {
    const k = 0.97, boxes: Room["boxes"] = new Map([["ana", { x: 200, y: 334, k }], ["ben", { x: 332, y: 334, k }], ["cam", { x: 620, y: 305, k: 0.52 }], ["dee", { x: 714, y: 305, k: 0.52 }]]);
    const a = start({ ana: { hand: "champagne" } }, { boxes });
    a.t.place({ w: 1440, floor: 880, shelf: null, boxes });
    a.t.use("ana");
    expect(soaked(a)).toEqual(["ben"]);
  });
  it("makes popcorn limp for a few seconds, and never kernels, what's under a lid or what's kept dry", () => {
    const a = start({ ana: { hand: "champagne" }, ben: { mood: "out" }, cam: { mood: "wait" }, dee: {} });
    a.t.use("ana");
    const most = new Map(IDS.map((id) => [id, 0]));
    a.run(5, () => { for (const id of IDS) most.set(id, Math.max(most.get(id)!, a.tub(id).limp)); });
    expect(most.get("dee")).toBeGreaterThan(0.9);
    expect(IDS.slice(0, 3).map((id) => most.get(id))).toEqual([0, 0, 0]);
    a.run(4);
    expect(IDS.map((id) => [a.tub(id).limp, a.tub(id).soakedTill])).toEqual(IDS.map(() => [0, 0]));
    const dry = start({ ana: { hand: "champagne" }, ben: { hat: "banana-leaf" }, cam: { hand: "coconut" }, dee: {} });
    dry.t.use("ana");
    dry.run(3.5, () => expect([dry.tub("ben").limp, dry.tub("cam").limp]).toEqual([0, 0]));
  });
  it("is one stream without a gap in it, from the mouth of the bottle", () => {
    const a = start({ ben: { hand: "champagne" } });
    a.t.use("ben");
    let seen = 0;
    a.run(4, () => {
      for (const j of a.t.paris.streams) for (const f of a.t.paris.fingers(j)) {
        seen++;
        expect(f.wide.length).toBe(f.line.length);
        for (const [i, [x, y]] of f.line.entries()) {
          expect(Number.isFinite(x + y) && f.wide[i] > 0).toBe(true);
          if (i) expect(Math.hypot(x - f.line[i - 1][0], y - f.line[i - 1][1])).toBeLessThan(60);
        }
      }
    });
    expect(seen).toBeGreaterThan(300);
    expect(a.t.paris.streams).toEqual([]);
  });
  it("can't be stopped or started again once it's open, and there's a full one a while after", () => {
    const a = start({ ana: { hand: "champagne" } });
    a.t.use("ana");
    a.run(1.4);
    const { act } = a.tub("ana");
    a.t.use("ana");
    expect(a.tub("ana").act).toBe(act);
    expect(a.t.paris.streams.length).toBe(1);
    a.run(TAKES.spray - 1.4 + 0.1);
    a.t.use("ana");
    expect(a.tub("ana").act?.trick).toBe("raise");
    a.rest();
    a.t.use("ana");
    expect(a.tub("ana").act?.trick).toBe("spray");
  });
  it("only opens with less motion", () => {
    const a = start({ ana: { hand: "champagne" } }, { still: true });
    a.t.use("ana");
    a.run(3, () => expect([a.t.paris.streams.length, a.t.props.length]).toEqual([0, 0]));
    expect(a.said).toEqual(["Pop!"]);
  });
  it("is waved from the right to the left and back", () => {
    const at = (part: number) => aimOf(WHEN.spray + 2.5 * part);
    expect([at(0), at(0.5), at(1)].map(Math.round)).toEqual([50, -50, 50]);
    // Hardly at all to a side with nobody there.
    expect(Math.round(aimOf(WHEN.spray + 1.25, [0.16, 1]))).toBe(-8);
    expect(WHEN.spray).toBeLessThan(SPRAYS);
  });
});

describe("perfume", () => {
  it("is for whoever is beside them, on whichever side that is, and for themselves when nobody is", () => {
    for (const [ids, by, on, way] of [[IDS, "ana", "ben", 1], [IDS, "dee", "cam", -1], [["ana"], "ana", "ana", 1]] as const) {
      const a = start({ [by]: { hand: "perfume" } }, { ids: [...ids] });
      a.t.use(by);
      expect(a.t.paris.wayOf(a.tub(by))).toBe(way);
      a.run(1.4);
      expect(a.t.paris.scents.map((s) => s.on)).toEqual([on]);
    }
  });
  it("is for the same person on every phone", () => {
    const a = start({ ben: { hand: "perfume" } }), b = start({ ben: { hand: "perfume" } });
    a.t.use("ben");
    const on = a.t.landsOn("ben") ?? undefined;
    expect(on).toBeTruthy();
    for (const to of [on!, "ana", "cam"]) {
      b.t.follow("ben", true, to);
      b.run(1.4);
      expect(b.t.paris.scents.at(-1)?.on, to).toBe(to);
      b.rest();
    }
  });
  it("wafts for a while, less and less, and then it's gone", () => {
    const seen = (s: number) => WISPS.filter((w) => wispOf(s - w.at)).length;
    expect(seen(1.5)).toBe(5);
    expect(seen(4)).toBe(3);
    expect(seen(7.8)).toBeLessThan(3);
    expect(Math.max(...WISPS.map((w) => w.at)) + LIVES).toBeLessThanOrEqual(WAFTS + 1e-9);
    const a = start({ ana: { hand: "perfume" } });
    a.t.use("ana");
    a.run(WHEN.scent + 2);
    expect(a.t.settled).toBe(false);
    expect(a.rest()).toBeLessThan(WAFTS);
    expect(a.t.paris.scents).toEqual([]);
  });
});

describe("a camera phone", () => {
  it("takes three photos, all on the page, and whoever is beside them leans in", () => {
    for (const id of IDS) {
      const a = start({ [id]: { hand: "camera-phone" } }), i = IDS.indexOf(id), { t } = a, leaned = new Set<string>();
      t.use(id);
      let most = 0;
      a.run(TAKES.selfie, () => {
        most = Math.max(most, t.paris.photos.length);
        for (const o of t.tubs.values()) if (t.paris.leans(o)) (leaned.add(o.id), expect(t.paris.leans(o)).toBe(Math.sign(i - IDS.indexOf(o.id))));
      });
      expect(most, id).toBe(3);
      expect([...leaned], id).toEqual([IDS[i - 1], IDS[i + 1]].filter(Boolean));
      for (const p of t.paris.photos) {
        expect(p.who).toEqual([IDS[i - 1] ?? null, id, IDS[i + 1] ?? null]);
        expect(p.x - 42 * p.size, id).toBeGreaterThan(-1);
        expect(p.x + 42 * p.size, id).toBeLessThan(391);
      }
      a.rest();
      expect(t.paris.photos).toEqual([]);
    }
  });
  it("gets a different pose each time, and flashes less than three times a second", () => {
    const a = start({ ben: { hand: "camera-phone" } }), poses: string[] = [];
    for (let i = 0; i < 2; i++) {
      a.t.use("ben");
      a.run(CLICKS[2] + 0.3);
      poses.push(...a.t.paris.photos.slice(-3).map((p) => p.pose));
      a.rest();
    }
    expect(new Set(poses).size).toBe(6);
    expect(Math.min(CLICKS[1] - CLICKS[0], CLICKS[2] - CLICKS[1])).toBeGreaterThan(1 / 3);
  });
  it("takes no more once they've put it down", () => {
    const a = start({ ben: { hand: "camera-phone" } });
    a.t.use("ben");
    a.run(CLICKS[0] + 0.1);
    a.t.seat(IDS.map((id, i) => seated(id, i, {})));
    a.run(3);
    expect(a.t.paris.photos.length).toBeLessThan(2);
  });
});

describe("a croissant", () => {
  it("is gone in three bites, and a pigeon comes for the crumbs of the second", () => {
    const a = start({ ana: { hand: "croissant" } }), { t } = a;
    const bite = () => (t.use("ana"), a.run(1));
    bite();
    expect([a.tub("ana").bites, t.paris.visits.length]).toEqual([1, 0]);
    bite();
    expect([a.tub("ana").bites, t.paris.visits.length]).toEqual([2, 1]);
    const [pigeon] = t.paris.visits, did = new Set<string>();
    expect(pigeon.crumbs).toBe(CRUMBS);
    a.run(7, () => did.add(pigeon.doing));
    expect([...did]).toEqual(["comes", "walks", "pecks", "looks", "goes"]);
    expect([pigeon.crumbs, t.paris.visits.length]).toEqual([0, 0]);
    // There's another one a while after the third.
    bite();
    a.rest();
    expect(a.tub("ana").bites).toBe(0);
  });
  it("brings your own pigeon down off your head when you're wearing it, and it goes back", () => {
    const a = start({ ana: { hand: "croissant", hat: "pigeon" } }), { t } = a, worn = () => a.tub("ana").hat;
    t.use("ana"), a.run(1), t.use("ana");
    // It's on their head until it sets off.
    a.run(WHEN.croissant + 0.3);
    expect([t.paris.visits.map((v) => v.own), worn().on, a.tub("ana").look.off]).toEqual([[true], true, false]);
    const did = new Set<string>();
    let away = 0, end: [number, number] = [0, 0];
    a.run(7, () => {
      const [v] = t.paris.visits;
      if (!v) return;
      did.add(v.doing);
      end = [v.x, v.y];
      if (worn().out) (away++, expect([worn().on, a.tub("ana").look.off]).toEqual([false, true]));
    });
    expect([...did]).toEqual(["comes", "walks", "pecks", "looks", "goes"]);
    expect(away).toBeGreaterThan(200);
    const [x, y] = t.perchOf(a.tub("ana")).at;
    expect(Math.hypot(end[0] - x, end[1] - y)).toBeLessThan(6);
    expect([t.paris.visits.length, worn().on, a.tub("ana").look.off]).toEqual([0, true, false]);
  });
  it("waits for your pigeon to be back on your head, and lets the crumbs go if you take it off", () => {
    const a = start({ ana: { hand: "croissant", hat: "pigeon" } }), { t } = a;
    t.use("ana"), a.run(1), t.use("ana"), a.run(WHEN.croissant + 0.1);
    a.tub("ana").hat.knock([50, 300], 0, a.tub("ana").spot.k, [0, -600, 5]);
    a.run(1, () => { if (a.tub("ana").hat.loose) expect(a.tub("ana").hat.out).toBe(false); });
    a.run(5);
    expect([a.tub("ana").hat.out, t.paris.visits.length]).toEqual([true, 1]);
    t.seat(IDS.map((id, i) => seated(id, i, id === "ana" ? { hand: "croissant" } : {})));
    a.run(0.2);
    expect([t.paris.visits.length, a.tub("ana").hat.out]).toEqual([0, false]);
  });
  it("has one pigeon at a time, on the page, and none with less motion", () => {
    for (const id of IDS) {
      const a = start({ [id]: { hand: "croissant" } });
      a.t.use(id), a.run(1), a.t.use(id), a.run(WHEN.croissant + 2.6);
      const { visits } = a.t.paris;
      expect(visits.length, id).toBe(1);
      expect(visits[0].x > 10 && visits[0].x < 380, `${id}: ${visits[0].x}`).toBe(true);
    }
    const a = start({ ana: { hand: "croissant" } }, { still: true });
    a.t.use("ana"), a.run(1), a.t.use("ana");
    a.run(2, () => expect(a.t.paris.visits).toEqual([]));
  });
});

it("goes when whoever it's from or on has gone, and everything comes to rest", () => {
  const all: Record<string, Who> = { ana: { hand: "champagne" }, ben: { hand: "perfume" }, cam: { hand: "camera-phone" }, dee: { hand: "croissant" } };
  for (const seed of [1, 2, 3, 4]) {
    const a = start(all, { seed });
    for (let i = 0; i < 2; i++) (IDS.forEach((id) => a.t.use(id)), a.run(1.2));
    expect(a.t.paris.busy).toBe(true);
    if (seed % 2) a.t.seat([seated("ana", 0, {})]);
    expect(a.rest(), `${seed}`).toBeLessThan(15);
    expect([a.t.paris.busy, a.t.props.length, a.hits]).toEqual([false, 0, []]);
  }
});
