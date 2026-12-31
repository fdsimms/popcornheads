import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { HAIR, type Outfit } from "../../shared/outfit.ts";
import { CRUMBS, LANDS_ON, LIVES, MISSES, RESTS, WAFTS, WISPS, wispOf } from "../../shared/paris.ts";
import { type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import { CLICKS, SPRAYS, TAKES, TURNS, WHEN, aimOf } from "../../shared/tricks.ts";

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
  it("goes all the way over to the other one in the chat, where two boxes are far apart", () => {
    const boxes: Room["boxes"] = new Map([["ana", { x: 60, y: 330, k: 52 / WIDE }], ["ben", { x: 270, y: 330, k: 52 / WIDE }]]);
    const a = start({ ben: { hand: "perfume" } }, { ids: ["ana", "ben"], boxes });
    a.t.oneRow = true;
    a.t.use("ben");
    let nearest = Infinity;
    a.run(1.4, () => { for (const j of a.t.paris.streams) for (const f of a.t.paris.fingers(j)) nearest = Math.min(nearest, ...f.line.map(([x]) => x - a.t.at(a.tub("ana"), 106, 0)[0])); });
    // It stops just short of her side, as it does on Now.
    expect(nearest).toBeLessThan(20);
    expect(a.t.paris.scents.map((s) => s.on)).toEqual(["ana"]);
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
    // Higher up than their feet, which are just behind the edge of the picture.
    expect(pigeon.mid[1]).toBeLessThan(t.at(a.tub("ana"), 60, 138)[1]);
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

describe("an omelette pan", () => {
  const up = (a: ReturnType<typeof start>) => a.t.props.find((p) => p.kind === "omelette");
  it("sends the omelette up, turning over, and it comes back down into the pan", () => {
    const a = start({ ben: { hand: "omelette-pan" } }), { t } = a, flat: number[] = [];
    let top = 999;
    t.use("ben");
    expect(t.landsOn("ben")).toBeUndefined();
    a.run(WHEN.flip + 0.05);
    const from = up(a)!.y, { act } = a.tub("ben");
    expect(t.paris.flipping(a.tub("ben"))).toBe(true);
    a.run(TURNS - 0.1, () => { const p = up(a); if (p) (flat.push(p.flat), (top = Math.min(top, p.y))); });
    expect(from - top).toBeGreaterThan(30);
    expect([Math.min(...flat) < -0.9, Math.max(...flat) > 0.9, flat.every((f) => Math.abs(f) > 0.1)]).toEqual([true, true, true]);
    // There's nothing in it to flip until then.
    t.use("ben");
    expect(a.tub("ben").act).toBe(act);
    a.run(0.2);
    expect([t.props.length, t.paris.flipping(a.tub("ben")), a.tub("ben").stock.gone]).toEqual([0, false, 0]);
    t.use("ben");
    expect(a.tub("ben").act).not.toBe(act);
  });
  it("lands on whoever is beside them now and then, and there's a new one after that", () => {
    const on = new Map<string, number>(), many = 600, a = start({ ben: { hand: "omelette-pan" } });
    for (let i = 0; i < many; i++) {
      a.t.use("ben");
      const to = a.t.landsOn("ben") ?? "pan";
      on.set(to, (on.get(to) ?? 0) + 1);
      a.t.seat(IDS.map((id, n) => seated(id, n, {})));
      a.t.seat(IDS.map((id, n) => seated(id, n, id === "ben" ? { hand: "omelette-pan" } : {})));
    }
    expect([...on.keys()].sort()).toEqual(["ana", "cam", "pan"]);
    expect(Math.abs(1 - on.get("pan")! / many - 1 / MISSES)).toBeLessThan(0.05);
    // By themselves, there's nobody for it to land on.
    const alone = start({ ana: { hand: "omelette-pan" } }, { ids: ["ana"] });
    for (let i = 0; i < 40; i++) (alone.t.use("ana"), expect(alone.t.landsOn("ana")).toBeUndefined(), alone.run(1.5));
  });
  it("lands on the same person on every phone, lies there, and slides off", () => {
    for (const to of ["ana", "cam"]) {
      const a = start({ ben: { hand: "omelette-pan" } }), { t } = a;
      t.follow("ben", true, to);
      a.run(WHEN.flip + LANDS_ON + 0.05);
      expect([a.said, up(a)?.doing, a.tub(to).look.doing]).toEqual([["Splat!"], "lies", "ouch"]);
      expect(Math.abs(up(a)!.x - t.at(a.tub(to), 60, 0)[0])).toBeLessThan(20);
      // The pan is empty, so it's only held up.
      t.use("ben");
      expect(a.tub("ben").act?.trick).toBe("raise");
      a.run(RESTS + 0.1);
      expect(up(a)?.doing).toBe("down");
      expect(a.rest()).toBeLessThan(10);
      expect([a.hits, t.props.length, a.tub("ben").stock.gone]).toEqual([[], 0, 0]);
    }
  });
  it("is kept off by a blade, and falls when whoever it was for has gone", () => {
    const a = start({ ben: { hand: "omelette-pan" }, cam: { hand: "sword" } });
    a.t.use("cam");
    a.t.follow("ben", true, "cam");
    a.run(WHEN.flip + LANDS_ON + 0.05);
    expect([a.said, up(a)?.doing]).toEqual([[], "down"]);
    const b = start({ ben: { hand: "omelette-pan" } });
    b.t.follow("ben", true, "cam");
    b.run(0.5);
    b.t.seat(["ana", "ben"].map((id, i) => seated(id, i, id === "ben" ? { hand: "omelette-pan" } : {})));
    b.run(0.1);
    expect(up(b)?.doing).toBe("down");
    expect(b.rest()).toBeLessThan(10);
  });
});

describe("a microphone", () => {
  it("has everyone in the row sway together while somebody sings, and then stand still", () => {
    const a = start({ ben: { hand: "microphone" } }), leaned = new Map(IDS.map((id) => [id, [0, 0]]));
    a.t.use("ben");
    let notes = 0;
    a.run(TAKES.sing, () => {
      notes = Math.max(notes, a.t.props.filter((p) => p.kind === "note").length);
      for (const id of IDS) { const { rock } = a.tub(id), l = leaned.get(id)!; [l[0], l[1]] = [Math.min(l[0], rock), Math.max(l[1], rock)]; }
      const signs = new Set(IDS.map((id) => Math.abs(a.tub(id).rock) > 0.03 && Math.sign(a.tub(id).rock)).filter(Boolean));
      expect(signs.size).toBeLessThan(2);
    });
    for (const [id, [left, right]] of leaned) expect([left < -0.06, right > 0.06, Math.max(-left, right) < 0.2], id).toEqual([true, true, true]);
    expect(notes).toBeGreaterThan(4);
    expect(a.rest()).toBeLessThan(4);
    expect(a.t.props).toEqual([]);
  });
  it("leaves alone a row that's beside theirs", () => {
    const k = 0.97, boxes: Room["boxes"] = new Map([["ana", { x: 200, y: 334, k }], ["ben", { x: 332, y: 334, k }], ["cam", { x: 620, y: 305, k: 0.52 }], ["dee", { x: 714, y: 305, k: 0.52 }]]);
    const a = start({ ana: { hand: "microphone" } }, { boxes });
    a.t.use("ana");
    a.run(3, () => expect([a.t.paris.leans(a.tub("cam")), a.t.paris.leans(a.tub("dee"))]).toEqual([0, 0]));
  });
  it("opens their mouth again and again, but never the mouth of somebody who can't make it", () => {
    for (const mood of ["in", "wait", "out"] as const) {
      const a = start({ ana: { hand: "microphone", mood } });
      let opened = 0, was = false;
      a.t.use("ana");
      a.run(TAKES.sing, () => { const is = a.tub("ana").look.doing === "open"; if (is && !was) opened++; was = is; });
      expect(opened > 5, mood).toBe(mood !== "out");
      expect(opened, mood).toBeLessThan(12);
      expect(was).toBe(false);
    }
  });
});

describe("macarons", () => {
  it("are eaten one at a time from the top, and there are more a while after the last", () => {
    const a = start({ ana: { hand: "macarons" } }), { t } = a;
    for (const [left, v] of [[2, 2], [1, 1], [0, 0]]) {
      t.use("ana");
      a.run(WHEN.macaron + 0.03);
      expect([3 - a.tub("ana").bites, t.props.map((p) => [p.kind, p.v]), a.tub("ana").look.doing]).toEqual([left, [["macaron", v]], "open"]);
      a.run(0.4);
      expect([t.props.length, ["bite", "chew"].includes(a.tub("ana").look.doing!)]).toEqual([0, true]);
    }
    t.use("ana");
    expect(a.tub("ana").act?.trick).toBe("raise");
    a.rest();
    expect(a.tub("ana").bites).toBe(0);
  });
});

describe("a baguette", () => {
  it("bops whoever is beside them on the head, and nobody else", () => {
    for (const [by, on] of [["ana", "ben"], ["dee", "cam"], ["ben", "cam"]]) {
      const a = start({ [by]: { hand: "baguette" }, [on]: { hat: "beret" } });
      a.t.use(by);
      expect(a.t.landsOn(by)).toBe(on);
      a.run(WHEN.bop - 0.05);
      expect(a.said).toEqual([]);
      a.run(0.1);
      expect([a.said, IDS.filter((id) => a.tub(id).look.doing === "ouch"), a.tub(on).hat.on, a.hits]).toEqual([["Bonk!"], [on], false, []]);
      expect(a.rest()).toBeLessThan(15);
      expect(a.tub(on).hat.on).toBe(true);
    }
  });
  it("is for the person the phone it was tapped on says, and for themselves when nobody is there", () => {
    const a = start({ ben: { hand: "baguette" } });
    a.t.follow("ben", true, "ana");
    a.run(WHEN.bop + 0.05);
    expect(a.tub("ana").look.doing).toBe("ouch");
    expect(a.t.paris.reachOf(a.tub("ben"))[2]).toBe(-1);
    const alone = start({ ana: { hand: "baguette" } }, { ids: ["ana"] });
    alone.t.use("ana");
    alone.run(WHEN.bop + 0.05);
    expect([alone.said, alone.tub("ana").look.doing]).toEqual([["Bonk!"], "ouch"]);
  });
  it("is kept off by an umbrella", () => {
    const a = start({ ana: { hand: "baguette" }, ben: { hand: "coconut" } });
    a.t.use("ben");
    a.run(0.5);
    a.t.use("ana");
    a.run(0.5);
    expect([a.said, a.tub("ben").look.doing]).toEqual([[], null]);
  });
});

it("does what it can with less motion, and nothing moves", () => {
  const a = start({ ana: { hand: "omelette-pan" }, ben: { hand: "microphone" }, cam: { hand: "macarons" }, dee: { hand: "baguette" } }, { still: true }), { t } = a;
  t.follow("ana", true, "ben");
  t.use("cam"), t.use("dee");
  a.run(0.5);
  const lies = t.props.map((p) => [p.kind, p.x, p.y]);
  expect([lies.map(([kind]) => kind), a.said, a.tub("cam").bites]).toEqual([["omelette"], ["Bonk!"], 1]);
  a.run(1, () => expect(t.props.map((p) => [p.kind, p.x, p.y])).toEqual(lies));
  a.rest();
  t.use("ben");
  a.run(WHEN.sing + 0.1);
  const notes = t.props.map((p) => [p.x, p.y]);
  expect(notes.length).toBe(3);
  a.run(1, () => expect([t.props.map((p) => [p.x, p.y]), IDS.map((id) => a.tub(id).rock)]).toEqual([notes, [0, 0, 0, 0]]));
  expect(a.rest()).toBeLessThan(5);
  expect(t.props).toEqual([]);
});

it("goes when whoever it's from or on has gone, and everything comes to rest", () => {
  const all: Record<string, Who> = { ana: { hand: "champagne" }, ben: { hand: "perfume" }, cam: { hand: "camera-phone" }, dee: { hand: "croissant" } };
  const more: Record<string, Who> = { ana: { hand: "omelette-pan" }, ben: { hand: "microphone" }, cam: { hand: "macarons" }, dee: { hand: "baguette" } };
  for (const seed of [1, 2, 3, 4]) for (const who of [all, more]) {
    const a = start(who, { seed });
    for (let i = 0; i < 2; i++) (IDS.forEach((id) => a.t.use(id)), a.run(1.2));
    expect(who === all ? a.t.paris.busy : a.t.props.length > 0).toBe(true);
    if (seed % 2) a.t.seat([seated("ana", 0, {})]);
    expect(a.rest(), `${seed}`).toBeLessThan(15);
    expect([a.t.paris.busy, a.t.props.length, a.hits]).toEqual([false, 0, []]);
  }
});
