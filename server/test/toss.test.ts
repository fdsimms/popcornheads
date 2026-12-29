import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import type { Mood } from "../../shared/boxes.ts";
import { HAIR, PARTS, type Outfit, SHAPES, halfOf, sitsOf } from "../../shared/outfit.ts";
import { HAT_STOPS, type Piece, MOST_ON_TOP, Pile, crest, fullHeap, seatOf } from "../../shared/pile.ts";
import { crabsOn } from "../../shared/crabs.ts";
import { HEAPED, TOOLS, type ToolId } from "../../shared/tools.ts";
import { ARMS, KNOCK, type Pose, poseOf, tallest } from "../../shared/hat.ts";
import { type Seated, type Bit, CLUTTER, type Came, GRIPS, type Room, Toss, WIDE, hitText } from "../../shared/toss.ts";

const MOODS: Mood[] = ["in", "in", "out", "wait"];
const BODIES = PARTS.body.map((b) => b.id);
/** Somebody whose popcorn is like nobody else's here. */
const seated = (id: string, n: number, mood: Mood, hat: Outfit["hat"] = "none", crabs = false, hand: Outfit["hand"] = "none", body: Outfit["body"] = "box") => ({ id, hat, hand, body, print: crabs ? ("crabs" as const) : ("plain" as const), face: crabs ? ("crabs" as const) : ("none" as const), shape: HAIR[n % HAIR.length].id, flavor: (["butter", "caramel", "cheddar", "rainbow"] as const)[n % 4], mood });
const TRICKY: Outfit["hand"][] = ["flare-gun", "machete", "remote", "coconut", "clapperboard", "toucan", "torch", "balloon", "foam-finger", "sword", "coconut", "soda", "money", "hermit-crab", "popcorn", "pizza", "controller", "bow-and-arrow", "champagne", "perfume", "camera-phone", "croissant", "omelette-pan", "microphone", "macarons", "baguette"];
const IDS = ["ana", "ben", "cam", "dee"];
/** A phone with four boxes on a ticket, scrolled so the ticket's top edge is at `y`. */
const phone = (y = 330): Room => ({
  w: 390, floor: 700, shelf: { y, left: 26, right: 364 },
  boxes: new Map(IDS.map((id, i) => [id, { x: 45 + i * 79, y: y + 170, k: 64 / WIDE }])),
});
const FRONT = IDS.map((id) => `front/${id}`);
/** The same, with a second row of smaller boxes further up, in front of the picture. */
const twoRows = (y = 330): Room => {
  const room = phone(y);
  FRONT.forEach((id, i) => room.boxes.set(id, { x: 75 + i * 63, y: y - 220, k: 52 / WIDE }));
  return room;
};
function start(random = seeded(1), moods = MOODS, room = phone(), hats: Outfit["hat"][] = [], heard?: (who: string, b: Bit, came: Came) => void, blocked?: (who: string) => void) {
  const hits: string[] = [];
  const t = new Toss({ random, blocked, hit: (who, b, came) => (hits.push(who), heard?.(who, b, came)) });
  // A frog that ate what was thrown would spoil what these are about. It has tests of its own.
  t.catches = 0;
  t.seat(IDS.map((id, i) => seated(id, i, moods[i], hats[i])));
  t.place(room);
  let at = 0;
  const run = (seconds: number) => {
    for (let s = 0; s < seconds; s += 1 / 60) t.tick(1 / 60);
    at += seconds * 1000;
  };
  /** Runs until nothing is moving. Answers how long that took, in seconds. */
  const rest = (most = 40) => {
    let s = 0;
    for (; s < most && !t.settled; s += 1 / 60) t.tick(1 / 60);
    at += s * 1000;
    return s;
  };
  const spot = (id: string, x: number, y: number): [number, number] => {
    const b = room.boxes.get(id)!;
    return [b.x + x * b.k, b.y + y * b.k];
  };
  /** Pulls one off somebody's heap, takes it to where the throw starts, and lets go of it at a place, moving at a speed. */
  const throwFrom = (id: string, to: [number, number], v: [number, number] = [0, 0]) => {
    const from = spot(id, 60, 10);
    t.press(1, ...from, at, false, { box: id });
    t.move(1, from[0], from[1] - 40, (at += 100));
    const start = [to[0] - v[0] * 0.064, to[1] - v[1] * 0.064], far = [start[0] - from[0], start[1] - from[1] + 40], steps = Math.ceil(Math.hypot(...far) / 7);
    for (let i = 1; i < steps; i++) {
      t.move(1, from[0] + (far[0] * i) / steps, from[1] - 40 + (far[1] * i) / steps, (at += 16));
      t.tick(1 / 60);
    }
    for (let i = 4; i >= 0; i--) {
      t.move(1, to[0] - v[0] * i * 0.016, to[1] - v[1] * i * 0.016, (at += 16));
      t.tick(1 / 60);
    }
    t.release(1, ...to, at);
  };
  const heap = (id: string) => t.tubs.get(id)!.pile.pieces;
  return { t, hits, run, rest, spot, throwFrom, heap };
}

/** What's in the air in a box: nothing under it, and above the rim. */
const floating = (all: Piece[]) => all.filter((p) => p.id >= 1000 && p.y < 56.8 && !all.some((o) => o !== p && o.y > p.y && Math.hypot(o.x - p.x, o.y - p.y) <= (o.r + p.r) * 0.72 + 0.3));
/** How far the outline around a loose piece goes past it. The floor and the tray hold that up as well. */
const rimOf = (t: Toss, b: Bit) => t.radius(b) * (t.reach - 1);
/** How far the middle of a piece is from the outline of what stands in the tray's corner, or less than 0 behind it. */
const offTray = ({ tray, floor }: Room, b: Bit): number => {
  const all = (tray ?? []).flatMap(([x, up], i, points) => {
    const [toX, toUp] = points[i + 1] ?? [x, up];
    return Array.from({ length: 101 }, (_, q) => [x + ((toX - x) * q) / 100, up + ((toUp - up) * q) / 100]);
  });
  const near = Math.min(Infinity, ...all.map(([x, up]) => Math.hypot(b.x - x, floor - b.y - up)));
  const over = all.filter(([x]) => Math.abs(x - b.x) < 1).map(([, up]) => up);
  return over.length && floor - b.y < Math.max(...over) ? -near : near;
};
/** The same for loose pieces: not on the floor, the ticket, a lid, the tray or another piece. One under a heap can be pressed a little way into the ticket. */
const hanging = (t: Toss, room: Room) =>
  t.bits.filter((b) => {
    const r = t.radius(b);
    const on = (y: number) => b.y + r > y - 2 && b.y + r < y + 5;
    const lid = [...t.tubs.values()].some((o) => o.mood === "out" && on(o.spot.y + 45 * o.spot.k));
    return !on(room.floor - rimOf(t, b)) && offTray(room, b) > r + rimOf(t, b) + 3 && !(room.shelf && on(room.shelf.y)) && !lid && !t.bits.some((o) => o !== b && o.y > b.y && Math.hypot(o.x - b.x, o.y - b.y) < r + t.radius(o) + 2);
  });

/** The tray's pull in the corner of a window this wide, and the end of a tool beside it unless that's out. */
const standing = (w: number, tool: "vacuum" | null): NonNullable<Room["tray"]> => [[w - 128, 0], [w - 128, 18], ...(tool ? [[w - 59, 18], [w - 59, 50], [w + 60, 50]] as const : [[w - 80, 18], [w - 80, 0]] as const)];
/** The toolbox that's there instead with the scenery over a whole phone, and the end of a tool out of it. */
const toolbox = (w: number): NonNullable<Room["tray"]> => [[w - 114, 0], [w - 114, 57], [w - 74, 57], [w - 74, 95], [w + 60, 95]];

describe("the heap in a box", () => {
  it("lets what landed on it fall when something under it is pulled out", () => {
    const p = new Pile("big", "in", "box");
    const id = p.land(60)!;
    const before = p.pieces.find((x) => x.id === id)!.y;
    for (const o of p.pieces) if (o.id !== id) p.take(o.id);
    for (let i = 0; i < 60; i++) p.settle(1 / 60);
    expect(p.pieces).toHaveLength(1);
    expect(p.pieces[0].y).toBeGreaterThan(before + 10);
    expect(floating(p.pieces)).toEqual([]);
  });
  it("keeps its kernels inside it, however narrow it is", () => {
    for (const body of BODIES) for (const p of fullHeap("mound", "wait", body)) expect(Math.abs(p.x - 60) + p.r, body).toBeLessThanOrEqual(halfOf(body));
  });
  it("never leaves a piece in the air, whatever is pulled, dropped and grown back", () => {
    const random = seeded(7);
    for (const { id: box } of HAIR) {
      const p = new Pile(box, "in", "box");
      for (let i = 0; i < 400; i++) {
        const what = random();
        if (what < 0.45) p.take(p.nearest(random() * 120, random() * 60)?.id ?? -1);
        else if (what < 0.8) p.land(random() * 120);
        else p.grow();
        let n = 0;
        while (p.settle(1 / 60).moving && n < 120) n++;
        expect(n, `${box}, move ${i}`).toBeLessThan(120);
        expect(floating(p.pieces), `${box}, move ${i}`).toEqual([]);
      }
    }
  });
  it("has room for a few on top, and gives a piece to only one finger", () => {
    const p = new Pile("mound", "in", "box");
    for (let i = 0; i < MOST_ON_TOP; i++) expect(p.land(60)).not.toBeNull();
    expect(p.land(60)).toBeNull();
    const { id } = p.nearest(60, 0)!;
    expect(p.take(id)).toMatchObject({ id });
    expect(p.take(id)).toBeNull();
  });
  it("lets a hat down when the popcorn under it goes, and lifts it back up", () => {
    const still = (p: Pile) => { for (let i = 0; i < 240 && p.settle(1 / 60).moving; i++); return p.hat; };
    for (const { id } of HAIR) {
      const p = new Pile(id, "in", "box");
      expect(still(p), id).toBe(0);
      const all = p.pieces.map((x) => x.id);
      for (const x of all) p.take(x);
      expect(still(p), id).toBeGreaterThan(4);
      while (p.grow() !== null);
      expect(Math.abs(still(p)), id).toBeLessThan(0.1);
    }
    // With nothing left, it's down on the rim and not over it, and one kernel under it holds it up.
    for (const [shape, mood] of [...HAIR.map(({ id }) => [id, "in"] as const), ["mound", "wait"] as const]) {
      const p = new Pile(shape, mood, "box"), y = seatOf(shape, mood)[1];
      const all = p.pieces.map((x) => x.id);
      if (mood === "wait") {
        for (const x of all.slice(1)) p.take(x);
        expect(y + still(p)).toBeLessThan(50);
      }
      for (const x of all) p.take(x);
      expect(y + still(p), `${shape} ${mood}`).toBeCloseTo(HAT_STOPS, 0);
      while (p.grow() !== null);
      expect(Math.abs(still(p)), `${shape} ${mood}`).toBeLessThan(0.1);
    }
    // Enough landing under it push it up.
    const p = new Pile("mound", "in", "box");
    for (let i = 0; i < MOST_ON_TOP; i++) p.land(60);
    expect(still(p)).toBeLessThan(-3);
  });
  it("is a new one when anything about the box changes, and the same one with something else in their hand", () => {
    const was: Seated = { id: "ana", hat: "none", hand: "none", body: "box", print: "plain", face: "none", shape: "mound", flavor: "butter", mood: "in" };
    const pileFor = (now: Partial<Seated>) => {
      const t = new Toss();
      t.seat([was]);
      const { pile } = t.tubs.get("ana")!;
      t.seat([{ ...was, ...now }]);
      const tub = t.tubs.get("ana")!;
      expect(tub).toMatchObject({ body: now.body ?? "box", hand: now.hand ?? "none", mood: now.mood ?? "in", covered: { body: now.body ?? "box" } });
      return tub.pile === pile;
    };
    for (const now of [{ hat: "cap" }, { print: "crabs" }, { face: "crabs" }, { shape: "bun" }, { flavor: "caramel" }, { mood: "wait" }, ...BODIES.filter((body) => body !== "box").map((body) => ({ body }))] as Partial<Seated>[]) expect(pileFor(now), JSON.stringify(now)).toBe(false);
    for (const now of [{}, { hand: "soda" }] as Partial<Seated>[]) expect(pileFor(now), JSON.stringify(now)).toBe(true);
  });
  it("stays as it is when they put shoes on, which leave the ground where it was", () => {
    const { t } = { t: new Toss() }, was: Seated = { id: "ana", hat: "cap", hand: "none", body: "box", print: "plain", face: "none", shape: "mound", flavor: "butter", mood: "in" }, k = 0.5, foot = 141.8;
    t.seat([was]);
    // Somebody with shoes on is drawn that much higher, so what's 27 further down in their drawing is where the ground is for everyone.
    const stand = (raised: number) => (t.seat([{ ...was, raised }]), t.place({ w: 390, floor: 700, shelf: null, boxes: new Map([["ana", { x: 20, y: 300 - raised * k, k }]]) }), t.tubs.get("ana")!);
    const { pile, hat, spot } = stand(0), ground = t.drawnAt(t.tubs.get("ana")!, 60, foot)[1], top = spot.y;
    const raised = stand(27);
    expect(raised.pile).toBe(pile);
    expect(raised.hat).toEqual(hat);
    expect(raised.spot.y).toBe(top - 27 * k);
    // However they lean or squash, their feet don't move.
    for (const [lean, squash] of [[0, 0], [0.12, 0], [0, 0.1], [-0.12, 0.1]]) {
      Object.assign(raised, { lean, squash });
      expect(t.drawnAt(raised, 60, foot + 27)[1], `${lean}, ${squash}`).toBeCloseTo(ground);
    }
  });
  it("keeps the flavor of what came from somebody else, until it's taken again", () => {
    const p = new Pile("mound", "in", "box");
    p.take(3);
    expect(p.land(60, "caramel")).toBe(3);
    expect(p.pieces.find((x) => x.id === 3)!.flavor).toBe("caramel");
    expect(p.take(3)!.flavor).toBe("caramel");
    p.grow();
    expect(p.pieces.find((x) => x.id === 3)!.flavor).toBeUndefined();
    const top = p.land(60, "rainbow");
    expect(p.pieces.find((x) => x.id === top)!.flavor).toBe("rainbow");
  });
  it("has nothing to pull when the lid is on", () => {
    expect(new Pile("mound", "out", "box").nearest(60, 0)).toBeNull();
  });
  it("has kernels all the way across when somebody hasn't said, and they stay lower than any popcorn", () => {
    const top = (all: Piece[]) => Math.min(...all.map((p) => p.y - p.r)), kernels = new Pile("mound", "wait", "box").pieces;
    for (let x = 26; x <= 94; x++) expect(crest(kernels, x), `${x}`).toBeLessThan(57);
    for (const { id } of HAIR) expect(top(kernels), id).toBeGreaterThan(top(fullHeap(id, "in", "box")) + 10);
  });
});

describe("throwing", () => {
  it("counts a hit on whoever was hit, once, and nothing for a piece that's only pulled off or dropped on the floor", () => {
    const a = start();
    a.throwFrom("ana", [200, 640]);
    a.rest();
    expect(a.hits).toEqual([]);
    a.throwFrom("ana", a.spot("cam", 20, -60), [500, 900]);
    a.run(0.4);
    expect(a.hits).toEqual(["cam"]);
  });
  /** Pulls one off ben and swings it at a place on cam, letting go after so much of the way: 1 is there, and more is past them. */
  const swing = (mood: Mood, [u, v]: [number, number], speed: number, letGo: number) => {
    const a = start(seeded(3), ["in", "in", mood, "in"]), [x0, y0] = a.spot("ben", 60, 20), [x1, y1] = a.spot("cam", u, v);
    a.t.press(1, x0, y0, 0, false, { box: "ben" });
    const far = Math.hypot(x1 - x0, y1 - y0), long = far * letGo, [dx, dy] = [(x1 - x0) / far, (y1 - y0) / far];
    let ms = 0, s = 0;
    for (let now = 0; s < long; ) {
      now = Math.min(speed, now + speed / 4);
      s = Math.min(long, s + now / 60);
      a.t.move(1, x0 + dx * s, y0 + dy * s, (ms += 1000 / 60));
      a.t.tick(1 / 60);
    }
    a.t.release(1, x0 + dx * s, y0 + dy * s, ms);
    a.run(0.5);
    return a;
  };
  it("never goes through a box when it's thrown hard, even when it's let go in front of them or past them", () => {
    for (const mood of ["in", "wait", "out"] as const) for (const to of [[60, mood === "in" ? 40 : 56], [60, 70], [60, 100]] as [number, number][]) for (const speed of [1200, 1800, 2600]) for (const letGo of [0.4, 0.8, 1, 1.3, 2])
      expect(swing(mood, to, speed, letGo).hits[0], `${mood} at ${to}, ${speed}, let go at ${letGo}`).toBe("cam");
  });
  it("goes in front of everyone when it's only being taken somewhere", () => {
    const a = start(), [x0, y0] = a.spot("ana", 60, 20), [x1, y1] = a.spot("dee", 60, 109);
    a.t.press(1, x0, y0, 0, false, { box: "ana" });
    for (let i = 1; i <= 36; i++) {
      // It speeds up and slows down, and takes just over half a second.
      const s = i / 36, q = s ** 3 * (10 - 15 * s + 6 * s * s);
      a.t.move(1, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, i * 16);
      a.t.tick(1 / 60);
    }
    expect(a.hits).toEqual([]);
    expect(a.t.bits.map((b) => b.held)).toEqual([true]);
  });
  it("grows back what was taken", () => {
    const a = start();
    const full = a.heap("ben").length;
    a.throwFrom("ben", [60, 640]);
    expect(a.heap("ben")).toHaveLength(full - 1);
    a.rest();
    expect(a.heap("ben")).toHaveLength(full);
    expect(a.t.bits).toHaveLength(1);
  });
  it("meets the side of a box where it's drawn, whatever its body is", () => {
    const room = phone();
    [0, 400, 800, 900].forEach((x, i) => (room.boxes.get(IDS[i])!.x = x + 20));
    room.w = 1000;
    for (const mood of ["wait", "out"] as const) {
      const met = BODIES.map((body) => {
        let came: Came | undefined;
        const a = start(seeded(3), ["in", mood, "in", "in"], room, [], (_who, _b, c) => (came ??= c));
        a.t.seat(IDS.map((id, i) => seated(id, i, i === 1 ? mood : "in", "none", false, "none", body)));
        a.throwFrom("ana", a.spot("ben", -60, 100), [900, 0]);
        a.run(0.3);
        expect(a.hits, `${body}, ${mood}`).toEqual(["ben"]);
        // How far it still was from the middle, without the piece itself.
        return 60 - came!.x - a.t.radius({ popped: true, half: 0 }) / a.t.tubs.get("ben")!.spot.k;
      });
      // It can be a little way into the side by the time that's noticed.
      for (const [i, body] of BODIES.entries()) expect(Math.abs(met[i] - halfOf(body) + 4), `${body}, ${mood}`).toBeLessThan(4.5);
    }
  });
  it("lands on popcorn that hangs over the side of a narrow bag, and falls past once that's gone", () => {
    const at = halfOf("paper-bag") - 2;
    for (const side of [-1, 1]) {
      const a = start();
      a.t.seat(IDS.map((id, i) => seated(id, i, "in", "none", false, "none", i === 1 ? "paper-bag" : "box")));
      const ben = a.t.tubs.get("ben")!, { pile } = ben, full = pile.pieces.length, drop = () => (a.throwFrom("ana", a.spot("ben", 60 + side * at, -90)), a.run(0.6));
      expect(pile.rest(60 + side * at, 8)).toBeLessThan(57);
      drop();
      expect(pile.pieces).toHaveLength(full + 1);
      // Nothing grows back in the meantime.
      for (const p of pile.pieces) pile.take(p.id);
      ben.growAt = Infinity;
      drop();
      expect(pile.pieces).toEqual([]);
      expect(a.t.bits).toHaveLength(1);
    }
  });
  it("feeds somebody a piece let go at their mouth, and never leaves popcorn in a box that hasn't said yes", () => {
    const a = start();
    a.throwFrom("ana", a.spot("ben", 60, 109));
    expect(a.t.bits).toHaveLength(0);
    a.throwFrom("ana", [a.spot("dee", 60, 0)[0], 420]);
    a.rest();
    expect(a.t.bits).toHaveLength(0);
    expect(a.heap("dee")).toEqual(fullHeap("mound", "wait", "box"));
  });
  it("pops a kernel that's thrown hard at an edge", () => {
    const a = start();
    a.throwFrom("dee", [300, 100], [1600, 0]);
    expect(a.t.bits[0].popped).toBe(false);
    a.run(0.3);
    expect(a.t.bits[0].popped).toBe(true);
  });
  it("lets what was resting on a piece fall when that one is picked up", () => {
    // So narrow that they have to lie on top of each other.
    const room: Room = { w: 90, floor: 700, shelf: null, boxes: new Map([["ana", { x: 13, y: 100, k: 64 / WIDE }]]) };
    const a = start(seeded(3), MOODS, room);
    for (let i = 0; i < 12; i++) {
      a.throwFrom("ana", [30 + (i % 3) * 14, 500]);
      a.run(0.5);
    }
    a.rest();
    const low = () => a.t.bits.reduce((p, q) => (q.y > p.y ? q : p));
    expect(Math.min(...a.t.bits.map((b) => b.y))).toBeLessThan(660);
    while (a.t.bits.length) {
      const { id, x, y } = low();
      a.t.press(1, x, y, 1e6, false, { bit: id });
      a.t.release(1, x, y, 1e6 + 50);
      a.rest();
      expect(hanging(a.t, room)).toEqual([]);
    }
  });
  it("sends what someone was hit with straight to their box, from outside the window, on a phone or a wide one", () => {
    const wide: Room = { w: 1440, floor: 900, shelf: { y: 330, left: 900, right: 1330 }, boxes: new Map(IDS.map((id, i) => [id, { x: 930 + i * 100, y: 500, k: 64 / WIDE }])) };
    for (const room of [phone(), phone(120), wide]) {
      for (const id of IDS) {
        const a = start(seeded(5), MOODS, room);
        for (let i = 0; i < 6; i++) {
          a.t.arrive(id, i, "butter");
          a.run(0.17);
        }
        a.run(0.4);
        // It reached them: the box is still moving from it, and nobody else's is.
        const moved = IDS.filter((o) => { const b = a.t.tubs.get(o)!; return Math.abs(b.rockV) + Math.abs(b.squashV) > 0.02; });
        expect(moved, `${id} at ${room.w}`).toContain(id);
        expect(a.hits).toEqual([]);
        expect(a.rest()).toBeLessThan(39);
        expect(hanging(a.t, room)).toEqual([]);
      }
    }
  });
  it("is easy to get hold of on a phone, and no bigger than what's in a box once the boxes are huge", () => {
    /** Everyone side by side in a window this wide, each with a box of this many pixels. */
    const wide = (w: number, box: number): Room => ({ w, floor: w * 0.6, shelf: null, boxes: new Map(IDS.map((id, i) => [id, { x: w / 2 + (i - 2) * box * 1.1, y: w * 0.6 - 36 - box * 1.2, k: box / WIDE }])) });
    const across = (box: number) => 2 * start(seeded(1), MOODS, wide(1440, box)).t.radius({ popped: true, half: 0 });
    expect([64, 88, 120].map((box) => across(box) / box)).toEqual([0.375, 0.375, 0.375]);
    expect([across(150), across(230)]).toEqual([across(120), across(120)]);
    // What landed on a box is as big as it was in the air.
    const p = new Pile("mound", "in", "box"), id = p.land(60)!, landed = p.pieces.find((o) => o.id === id)!;
    expect(across(400)).toBeCloseTo((2 * landed.r * 400) / WIDE, 5);
    // There it still hits whoever it's thrown at, lands on them, and comes to rest.
    for (const [w, box] of [[1440, 230], [2560, 400]]) for (const who of ["ben", "cam"]) {
      const room = wide(w, box), a = start(seeded(4), MOODS, room);
      a.throwFrom("ana", a.spot(who, 60, -70), [0, 900]);
      a.run(1);
      expect(new Set(a.hits), `${who} at ${w}`).toEqual(new Set([who]));
      for (let i = 0; i < 12; i++) a.throwFrom("ana", a.spot("ben", 60 + i * 4, -60));
      expect(a.t.tubs.get("ben")!.pile.extra.length, `ben at ${w}`).toBeGreaterThan(0);
      expect(a.rest()).toBeLessThan(39);
      expect(hanging(a.t, room)).toEqual([]);
      expect(floating(a.heap("ben"))).toEqual([]);
    }
  });
  it("leaves what's lying on the tabs where it is while the page goes by, and moves it with the tabs", () => {
    for (let run = 0; run < 20; run++) {
      const a = start(seeded(run), MOODS, phone(760));
      const { t } = a;
      // In piles, dropped where nobody's box is.
      for (let i = 0; i < 9; i++) a.throwFrom("ana", [40 + (i % 3) * 150 + i, 600]);
      a.rest();
      expect(t.bits).toHaveLength(9);
      const lay = t.bits.map((b) => [b.id, b.x, 700 - b.y]);
      for (let i = 0; i < 120; i++) {
        // Down the page and up again, four times. A phone's browser puts its own bars away and brings them back as it goes.
        const far = 1 - Math.abs(((i / 15) % 2) - 1), floor = 700 + 50 * far;
        // One being picked up nearby has them all check what's under them.
        if (i % 10 === 5) for (const b of t.bits) b.calm = 0;
        t.place({ ...phone(760 - 680 * far), floor });
        t.tick(1 / 60);
        const now = t.bits.map((b) => [b.id, b.x, floor - b.y]);
        expect(now.map(([id]) => id), `run ${run}, frame ${i}`).toEqual(lay.map(([id]) => id));
        for (const [n, [, x, up]] of now.entries()) expect(Math.hypot(x - lay[n][1], up - lay[n][2]), `run ${run}, frame ${i}`).toBeLessThan(3);
      }
    }
  });
  it("bounces what's lying on the tabs when the page moves, and it lands on them again", () => {
    const a = start();
    for (let i = 0; i < 6; i++) a.throwFrom("ana", [20 + i * 70, 650]);
    a.rest();
    const lying = a.t.bits.filter((b) => b.on === "floor");
    const was = lying.map((b) => b.y);
    expect(lying.length).toBeGreaterThan(2);
    a.t.jolt(-20);
    a.run(0.1);
    lying.forEach((b, i) => expect(b.y).toBeLessThan(was[i] - 10));
    // A long scroll keeps them going without sending them higher and higher.
    for (let s = 0; s < 240; s++) {
      a.t.jolt(60);
      a.t.tick(1 / 60);
      for (const b of lying) expect(b.y).toBeGreaterThan(700 - 130);
    }
    expect(a.rest()).toBeLessThan(20);
    for (const b of a.t.bits) expect(b.y).toBeGreaterThan(600);
    expect(a.hits).toEqual([]);
  });

  it("puts a piece straight back for someone who has asked for less motion", () => {
    const a = start();
    a.t.still = true;
    a.throwFrom("ana", [200, 100], [900, -900]);
    expect(a.t.bits).toHaveLength(0);
    a.run(0.1);
    expect(a.heap("ana")).toHaveLength(SHAPES[0].back.length);
    expect(a.hits).toEqual([]);
  });
  it("says who threw it and how much", () => {
    expect(hitText(["Eli"], 1)).toBe("Eli hit you with a piece of popcorn.");
    expect(hitText(["Ana", "Ben"], 5)).toBe("Ana and Ben hit you with 5 pieces of popcorn.");
  });
});

describe("when the boxes change size", () => {
  const sized = (times: number): Room => {
    const room = phone();
    for (const spot of room.boxes.values()) spot.k *= times;
    return room;
  };
  it("draws everything again, going into full screen and out of it", () => {
    const { t } = start();
    for (const times of [1.6, 1]) {
      t.stale = false;
      t.place(sized(times));
      expect(t.stale).toBe(true);
      t.stale = false;
      t.place(sized(times));
      expect(t.stale).toBe(false);
    }
  });
  it("sizes a frog that's off along with its box", () => {
    const { t } = start(undefined, undefined, phone(), ["tree-frog"]), ana = t.tubs.get("ana")!, k = ana.spot.k;
    ana.hat.knock([ana.spot.x + 60 * k, ana.spot.y + 40 * k], 0, k, [200, -600, 8]);
    t.place(sized(1.6));
    expect(ana.hat.loose!.k).toBeCloseTo(k * 1.6);
    t.place(sized(1));
    expect(ana.hat.loose!.k).toBeCloseTo(k);
  });
});

describe("hats", () => {
  const ids = (which: (id: Outfit["hat"]) => boolean) => PARTS.hat.map((h) => h.id).filter(which);
  const SIT = ids((id) => !!sitsOf(id).size), TIED = ids((id) => sitsOf(id).tied), REST = ids((id) => !sitsOf(id).size);
  /** Four boxes with popcorn in the same shape, the second one in a hat. */
  const wearing = (hat: Outfit["hat"], mood: Mood = "in") => start(seeded(2), ["in", mood, "in", "in"], phone(), ["none", hat, "none", "none"]);
  /** Throws a piece straight at the middle of ben's hat from one side, over the box next to it, or from above. */
  const at = (a: ReturnType<typeof start>, speed: number, above = false) => {
    const { shape, mood } = a.t.tubs.get("ben")!, [seat, brim] = seatOf(shape, mood), [x, y] = a.spot("ben", seat, brim - 12);
    a.throwFrom("dee", above ? [x + 3, y - 90] : [x + 40, y - 30], above ? [0, speed] : [-speed * 0.8, speed * 0.6]);
  };
  const hatOf = (a: ReturnType<typeof start>) => a.t.tubs.get("ben")!.hat;
  /** Waits until ben's hat has been lying somewhere that long, and answers where it is. */
  const lying = (a: ReturnType<typeof start>, seconds: number) => {
    for (let i = 0; i < 240 && !(hatOf(a).loose && hatOf(a).loose!.lain >= seconds); i++) a.run(1 / 60);
    return hatOf(a).loose!;
  };

  it("wobble when popcorn bounces off them, and stay on", () => {
    for (const mood of ["in", "wait", "out"] as const) for (const hat of SIT) {
      const a = wearing(hat, mood), about = `${hat} ${mood}`;
      at(a, 700);
      let most = 0;
      for (let i = 0; i < 30; i++) {
        a.run(1 / 60);
        most = Math.max(most, Math.abs(hatOf(a).tip));
        expect(hatOf(a).loose, about).toBeNull();
      }
      expect(most, about).toBeGreaterThan(0.04);
      expect(a.hits, about).toEqual(["ben"]);
      a.rest();
      expect(hatOf(a).tip, about).toBe(0);
    }
  });
  it("come off when they're hit hard, and are back on a few seconds later", () => {
    for (const above of [false, true]) for (const hat of SIT.filter((id) => !TIED.includes(id) && !sitsOf(id).flies)) {
      const a = wearing(hat), about = `${hat} ${above ? "from above" : "from the side"}`;
      at(a, KNOCK * 2, above);
      a.run(0.2);
      expect(hatOf(a).loose, about).not.toBeNull();
      expect(a.t.tubs.get("ben")!.look.off, about).toBe(true);
      expect(a.hits, about).toEqual(["ben"]);
      // It came down on something, the right way up.
      const l = lying(a, 1);
      expect(l.on, about).not.toBeNull();
      expect(Math.cos(l.turn), about).toBeGreaterThan(0.9);
      // An animal may have a few hops to go first.
      a.run(sitsOf(hat).hops ? 4 : 1.5);
      expect(hatOf(a).loose, about).toBeNull();
      a.rest();
      expect(a.t.tubs.get("ben")!.look).toMatchObject({ off: false, tip: 0 });
    }
  });
  it("hop back when they're an animal: along the ground until they're under their place, then all the way up, and never head over heels", () => {
    // From right beside its place, and from as far away as it can be, on both sides.
    for (const [away, most] of [[0, 0], [-60, 1], [130, 2], [300, 3]]) {
      const a = wearing("tree-frog"), about = `${away} away`;
      at(a, KNOCK * 2);
      const l = lying(a, 0.7), { floor } = phone(), home = a.spot("ben", 60, 0)[0];
      Object.assign(l, { on: "floor", x: home + away, y: floor - 1, vx: 0, vy: 0, turn: 0, spin: 0 });
      const poses: Pose[] = [];
      let highest = floor;
      for (let i = 0; i < 300 && hatOf(a).loose; i++) {
        a.run(1 / 60);
        const now = hatOf(a).loose;
        if (!now) break;
        if (poses.at(-1) !== poseOf(now)) poses.push(poseOf(now));
        if (!now.back) highest = Math.min(highest, now.y);
        expect(Math.cos(now.turn), about).toBeGreaterThan(0.7);
        expect(now.y, about).toBeLessThan(floor);
      }
      expect(hatOf(a).loose, about).toBeNull();
      // It crouches before each, and the last one is onto the box.
      expect(poses.filter((p) => p !== "sit"), about).toEqual(Array.from({ length: most + 1 }, () => ["crouch", "up", "down"]).flat());
      if (most) expect(floor - highest, about).toBeGreaterThan(35);
      expect(a.t.tubs.get("ben")!.hat.tip, about).toBe(0);
    }
  });
  it("never come off when they're tied on, and popcorn goes past the ones that are only part of a box", () => {
    expect(TIED).toEqual(["bug-net"]);
    for (const hat of [...TIED, ...REST]) {
      const a = wearing(hat);
      at(a, KNOCK * 2);
      for (let i = 0; i < 60; i++) {
        a.run(1 / 60);
        expect(hatOf(a).loose, hat).toBeNull();
        if (REST.includes(hat)) expect(hatOf(a).tip, hat).toBe(0);
      }
    }
  });
  it("go with what they're lying on when the page is scrolled, and find their way back", () => {
    for (const scrolled of [-180, 90]) {
      const a = wearing("cap");
      at(a, KNOCK * 2);
      const { on, y } = lying(a, 0.7);
      a.t.place(phone(330 + scrolled));
      expect(hatOf(a).loose!.y - y).toBeCloseTo(on === "shelf" ? scrolled : 0, 5);
      a.run(0.6);
      expect(hatOf(a).loose!.back).not.toBeNull();
      a.t.place(phone(330));
      a.run(1.5);
      expect(hatOf(a).loose).toBeNull();
    }
  });
  it("land on what they hopped along, also when that's scrolled in the middle of it", () => {
    const a = wearing("tree-frog");
    at(a, KNOCK * 2);
    const l = lying(a, 0.7), { shelf } = phone(), y = shelf!.y - 8;
    // What knocked it off is lying there too.
    a.t.bits = [];
    Object.assign(l, { on: "shelf", x: shelf!.right - 20, y, vx: 0, vy: 0, turn: 0, spin: 0 });
    for (let i = 0; i < 60 && !l.hop; i++) a.run(1 / 60);
    a.run(0.1);
    a.t.place(phone(330 + 40));
    for (let i = 0; i < 60 && l.hop; i++) a.run(1 / 60);
    expect(l).toMatchObject({ on: "shelf", hops: 1, back: null });
    expect(l.y - y).toBeGreaterThan(30);
    a.rest();
    expect(hatOf(a).loose).toBeNull();
  });
  describe("when it's a pigeon", () => {
    it("is knocked off by a hard throw, never lands, and flies home by itself with its feet down", () => {
      for (const above of [false, true]) {
        const a = wearing("pigeon"), poses = new Set<Pose>(), way: [number, number][] = [];
        at(a, KNOCK * 2, above);
        for (let i = 0; i < 60 * 6 && (i < 12 || hatOf(a).loose); i++) {
          a.run(1 / 60);
          const l = hatOf(a).loose;
          if (!l) continue;
          poses.add(poseOf(l));
          way.push([l.x, l.y]);
          expect([l.on, l.back, l.cling, l.kept], `${above}`).toEqual([null, null, null, false]);
          // It never leaves the page, and never jumps from one place to another.
          expect(l.x > 0 && l.x < 390 && l.y > 0, `${above}: ${l.x}, ${l.y}`).toBe(true);
        }
        expect([...poses], `${above}`).toEqual(["flail", "fly"]);
        expect(Math.max(...way.slice(1).map(([x, y], i) => Math.hypot(x - way[i][0], y - way[i][1]))), `${above}`).toBeLessThan(28);
        expect([hatOf(a).loose, hatOf(a).on, a.t.tubs.get("ben")!.look.off]).toEqual([null, true, false]);
        a.rest();
      }
    });
    /** Brings the vacuum right up to it. */
    const chased = () => {
      const a = wearing("pigeon"), { shape, mood } = a.t.tubs.get("ben")!, [seat, brim] = seatOf(shape, mood), [x, y] = a.spot("ben", seat, brim), mouth = { x: x + 25, y: y - 32 };
      const go = (to: { x: number; y: number }, seconds: number, each?: () => void) => {
        const from = { ...mouth }, n = Math.round(seconds * 60);
        for (let i = 1; i <= n; i++) {
          a.t.vacuum((mouth.x = from.x + ((to.x - from.x) * i) / n), (mouth.y = from.y + ((to.y - from.y) * i) / n));
          a.run(1 / 60);
          each?.();
        }
      };
      return { ...a, mouth, go };
    };
    it("flies from the vacuum as fast as it can and stays where it is, and is never taken in or hangs from it", () => {
      const a = chased(), { mouth, go } = a, away = () => { const l = hatOf(a).loose!; return Math.hypot(l.x - mouth.x, l.y - mouth.y) / l.k; };
      go(mouth, 1.2);
      expect(poseOf(hatOf(a).loose!)).toBe("race");
      const held: number[] = [];
      go(mouth, 6, () => {
        const l = hatOf(a).loose!;
        expect([poseOf(l), l.kept, l.cling]).toEqual(["race", false, null]);
        // It faces away from it.
        expect(l.face).toBe(Math.sign(l.x - mouth.x) || 1);
        held.push(away());
      });
      expect(Math.max(...held) - Math.min(...held)).toBeLessThan(30);
      expect(Math.min(...held)).toBeGreaterThan(30);
      expect([a.t.clinging, a.t.kept]).toEqual([[], []]);
      // Wherever that goes, if it isn't too fast.
      go({ x: 300, y: 260 }, 1.5, () => expect(away()).toBeLessThan(130));
      expect(poseOf(hatOf(a).loose!)).toBe("race");
      a.t.vacuumOff();
      a.run(0.6);
      expect(poseOf(hatOf(a).loose!)).toBe("fly");
      a.rest();
      expect([hatOf(a).loose, hatOf(a).on]).toEqual([null, true]);
    });
    it("gets away when that's swung hard", () => {
      const a = chased(), { mouth, go } = a;
      go({ x: 60, y: mouth.y }, 0.9);
      expect(poseOf(hatOf(a).loose!)).toBe("race");
      go({ x: 380, y: mouth.y }, 0.12);
      expect(hatOf(a).loose!.race).toBeNull();
      a.t.vacuumOff();
      a.rest();
      expect([hatOf(a).loose, hatOf(a).on]).toEqual([null, true]);
    });
  });
  describe("and the popcorn that's lying about", () => {
    const FALLS = SIT.filter((id) => !TIED.includes(id) && !sitsOf(id).flies);
    const heaps = new Map<string, Bit[]>();
    /** So many pieces of popcorn, dropped on the tabs around `x`. A few lie side by side, and a lot make a pile. */
    const heaped = (x: number, pieces: number) => {
      const key = `${x} ${pieces}`, a = wearing("none");
      if (!heaps.has(key)) {
        for (let i = 0; i < pieces; i++) (a.throwFrom(IDS[i % 4], [x + ((i * 17) % 50) - 25, 610]), a.run(0.3));
        a.rest();
        heaps.set(key, a.t.bits);
      }
      return heaps.get(key)!.map((b) => ({ ...b }));
    };
    /** Ben's hat is off, and nothing but that popcorn is lying about. */
    const piled = (hat: Outfit["hat"], x: number, pieces: number) => {
      const a = wearing(hat);
      at(a, KNOCK * 2);
      lying(a, 0);
      a.t.bits = heaped(x, pieces);
      const drop = (from: Partial<NonNullable<ReturnType<typeof hatOf>["loose"]>>) => Object.assign(hatOf(a).loose!, { on: null, vx: 0, vy: 0, turn: 0, spin: 0, lain: 0, gone: 0, hops: 0, hop: null, back: null }, from);
      const top = (from: number, to: number) => Math.min(...a.t.bits.filter((b) => b.on === "floor" && b.x > from && b.x < to).map((b) => b.y - a.t.radius(b)));
      return { ...a, drop, top };
    };
    /** How far down in the popcorn it is: how much higher than its lowest point anything comes that's right under it. */
    const inside = (a: ReturnType<typeof piled>) => {
      const { size, loose } = hatOf(a), l = loose!, low = l.y + ((Math.abs(Math.cos(l.turn)) * (size![1] + 6)) / 2 + Math.abs(Math.sin(l.turn)) * size![0]) * l.k;
      return Math.max(0, ...a.t.bits.filter((b) => b.on === "floor" && Math.abs(b.x - l.x) < size![0] * l.k * 0.4).map((b) => low - (b.y - a.t.radius(b))));
    };

    it("land on top of it, and stay there until they go back", () => {
      for (const hat of FALLS) {
        const a = piled(hat, 200, 42);
        // It's a pile, not one layer.
        expect(700 - a.top(170, 230), hat).toBeGreaterThan(70);
        for (const x of [60, 150, 175, 200, 225, 250, 330]) {
          const l = a.drop({ x, y: 420, spin: 3 }), about = `${hat} at ${x}`;
          // It may still slide down into a dip, but it never goes into the popcorn.
          for (let i = 0; i < 150 && l.lain < 1; i++) (a.run(1 / 60), expect(inside(a), about).toBeLessThan(6));
          expect(l, about).toMatchObject({ on: "floor", back: null, hop: null });
          expect(inside(a), about).toBeLessThan(1);
          expect(Math.abs(l.vx), about).toBeLessThan(60);
          expect(700 - l.y, about).toBeGreaterThan(30);
        }
        a.run(6);
        expect(hatOf(a).loose, hat).toBeNull();
      }
    });
    it("bounce off the side of it, and come up out of it when they're in the middle", () => {
      const a = piled("cap", 250, 6), l = a.drop({ x: 120, y: 680, vx: 700 });
      let furthest = 0;
      for (let i = 0; i < 40; i++) (a.run(1 / 60), (furthest = Math.max(furthest, l.x)));
      expect(furthest).toBeGreaterThan(150);
      expect(inside(a)).toBeLessThan(2);
      expect(l.x).toBeLessThan(furthest - 5);
      const b = piled("tree-frog", 200, 42), m = b.drop({ x: 200, y: 690 });
      b.run(0.05);
      // It's pushed up, and doesn't jump there.
      expect(700 - m.y).toBeLessThan(60);
      b.run(0.4);
      expect(inside(b)).toBeLessThan(2);
      expect(700 - m.y).toBeGreaterThan(80);
    });
    it("fall when it's taken from under them", () => {
      const a = piled("tree-frog", 200, 42), l = a.drop({ x: 200, y: 560 });
      a.run(0.7);
      expect(700 - l.y).toBeGreaterThan(80);
      a.t.bits = [];
      let lowest = l.y;
      for (let i = 0; i < 30; i++) (a.run(1 / 60), (lowest = Math.max(lowest, l.y)));
      expect(700 - lowest).toBeLessThan(10);
    });
    it("are hopped over by an animal on its way, and hopped along", () => {
      // From the far side of the pile, where home is over the other one.
      const a = piled("tree-frog", 255, 42), l = a.drop({ x: 330, y: 680 });
      for (let i = 0; i < 420 && hatOf(a).loose; i++) {
        a.run(1 / 60);
        if (hatOf(a).loose && !l.back && l.gone > 0.4) expect(inside(a), `${l.x}, ${l.y}`).toBeLessThan(9);
      }
      expect(l.hops).toBeGreaterThan(1);
      expect(hatOf(a).loose).toBeNull();
    });
    it("fall past what a sword has just cut in half, and land on the halves once those are lying there", () => {
      const a = piled("tree-frog", 200, 0), l = a.drop({ x: 200, y: 400 });
      a.t.bits = heaped(200, 6).slice(0, 2).map((b, i) => Object.assign(b, { half: i ? 1 : -1, cutBy: "ana", jolted: true, on: null, calm: 0, x: 196 + i * 8, y: 425, vx: 0, vy: -200 }));
      for (let i = 0; i < 12; i++) (a.run(1 / 60), expect(l.on).toBeNull());
      const [half] = a.t.bits;
      for (let i = 0; i < 90 && half.calm < 0.1; i++) a.run(1 / 60);
      expect(half.on).toBe("floor");
      a.drop({ x: half.x, y: 600 });
      a.run(0.7);
      expect(l.on).toBe("floor");
      expect(inside(a)).toBeLessThan(2);
      expect(700 - l.y).toBeGreaterThan(15);
    });
    it("stay on what stands in the tray's corner until they hop back", () => {
      for (const tray of [standing(390, "vacuum"), standing(390, null), toolbox(390)]) {
        for (const hat of ["tree-frog", "cap"] as const) {
          // Onto the pull, and onto what's right of it.
          for (const x of [tray[0][0] + 24, 370]) {
            const a = piled(hat, 200, 0), about = `${hat} at ${x}, corner from ${tray[0][0]}`;
            a.t.place({ ...phone(), tray });
            const l = a.drop({ x, y: 560 }), half = hatOf(a).size![0] * l.k;
            for (let i = 0; i < 120 && !l.on; i++) a.run(1 / 60);
            // It's above the floor, on the ledge, and hasn't moved along it.
            expect([l.on, 700 - l.y > 18], about).toEqual(["floor", tallest(tray, x - half, x + half) > 0]);
            if (hat === "cap") expect(Math.abs(l.x - x), about).toBeLessThan(half);
            for (let i = 0; i < 420 && hatOf(a).loose; i++) a.run(1 / 60);
            expect(hatOf(a).loose, about).toBeNull();
          }
        }
      }
    });
    it("go into the vacuum with it, stay in there for as long as it's running, and are spat out when it's let go of", () => {
      for (const hat of FALLS.filter((id) => !sitsOf(id).hops)) {
        const a = piled(hat, 200, 42), l = a.drop({ x: 200, y: 560 });
        a.run(0.5);
        const { x, y } = l, pieces = a.t.bits.length;
        a.t.vacuum(x, y - 45);
        a.run(1 / 60);
        // It's pulled there, getting smaller, and doesn't jump there.
        expect(l.kept, hat).toBe(false);
        expect(Math.hypot(l.x - x, l.y - y), hat).toBeLessThan(15);
        a.run(0.5);
        expect(l.kept, hat).toBe(true);
        expect(l.small, hat).toBeLessThan(0.5);
        expect(a.t.kept, hat).toEqual([{ box: "ben", mood: "in" }]);
        expect(a.t.fallen, hat).toEqual([]);
        expect(a.t.bits.length, hat).toBeLessThan(pieces);
        // Longer than a hat is ever off its box otherwise, and wherever it goes.
        a.run(7);
        a.t.vacuum(300, 300);
        a.run(1 / 60);
        expect(l, hat).toMatchObject({ kept: true, x: 300, y: 300 });
        a.t.vacuumOff();
        a.run(1 / 60);
        expect(a.t.kept, hat).toEqual([]);
        expect(l, hat).toMatchObject({ kept: false, on: null, back: null });
        expect(l.vy, hat).toBeLessThan(-400);
        expect(l.vx, hat).toBeLessThan(0);
        a.run(0.4);
        expect(l.small, hat).toBeGreaterThan(0.95);
        a.rest();
        expect(hatOf(a), hat).toMatchObject({ loose: null, tip: 0 });
      }
    });
    it("fall again when the vacuum is taken away before they're in it", () => {
      const a = piled("cap", 200, 42), l = a.drop({ x: 200, y: 560 });
      a.run(0.5);
      const { x, y } = l;
      a.t.vacuum(x, y - 78);
      a.run(0.05);
      expect(l.y).toBeLessThan(y);
      expect(l.small).toBeLessThan(1);
      a.t.vacuum(x, y - 300);
      a.run(0.6);
      expect(l).toMatchObject({ kept: false, on: "floor" });
      expect(l.small).toBeGreaterThan(0.95);
    });
    describe("when they're an animal and the vacuum gets them", () => {
      /** The frog is lying on the pile, and the vacuum is brought to just above it. */
      const caught = () => {
        const a = piled("tree-frog", 200, 42), l = a.drop({ x: 200, y: 560 });
        a.run(0.7);
        const mouth = { x: l.x + 12, y: l.y - 45 };
        const go = (x: number, y: number, seconds: number, each?: () => void) => {
          const { x: fromX, y: fromY } = mouth, n = Math.round(seconds * 60);
          for (let i = 1; i <= n; i++) {
            a.t.vacuum((mouth.x = fromX + ((x - fromX) * i) / n), (mouth.y = fromY + ((y - fromY) * i) / n));
            a.run(1 / 60);
            each?.();
          }
        };
        const far = () => Math.hypot(l.x - mouth.x, l.y - mouth.y) / (ARMS * l.k);
        return { ...a, l, go, far, mouth };
      };
      it("catch hold of the rim, and hang on for as long as it's running, wherever it goes", () => {
        const a = caught(), { t, l, go, far, mouth, run } = a, { x, y } = l;
        t.vacuum(mouth.x, mouth.y);
        run(1 / 60);
        // It's pulled there, and doesn't jump there.
        expect(l.cling).toBeNull();
        expect(poseOf(l)).toBe("flail");
        expect(Math.hypot(l.x - x, l.y - y)).toBeLessThan(10);
        go(mouth.x, mouth.y, 0.5);
        expect(poseOf(l)).toBe("cling");
        expect(t.clinging).toEqual([{ along: 0, k: l.k }]);
        const held = () => {
          expect(l.cling).not.toBeNull();
          expect(far()).toBeGreaterThan(0.45);
          expect(far()).toBeLessThan(1.65);
        };
        go(mouth.x, mouth.y, 7, held);
        // It swings a little under a vacuum that's still, without trembling or being stretched, and goes out behind it when it isn't.
        const turns: number[] = [];
        go(mouth.x, mouth.y, 3, () => (turns.push(l.turn), expect(Math.abs(l.stretch - 1)).toBeLessThan(0.03)));
        expect(Math.min(...turns)).toBeLessThan(-0.1);
        expect(Math.max(...turns)).toBeGreaterThan(0.1);
        const ways = turns.slice(1).map((turn, i) => Math.sign(turn - turns[i]));
        expect(ways.slice(1).filter((way, i) => way !== ways[i]).length).toBeLessThan(6);
        expect(l.y).toBeGreaterThan(mouth.y + 10);
        expect(Math.abs(l.x - mouth.x)).toBeLessThan(8);
        go(mouth.x - 150, mouth.y, 0.5, held);
        expect(l.x).toBeGreaterThan(mouth.x + 6);
        go(300, 300, 0.6, held);
        go(300, 685, 0.8, () => (held(), expect(l.y).toBeLessThan(700)));
        go(250, 400, 0.5, held);
        run(0.5);
        t.vacuumOff();
        run(1 / 60);
        expect(l.cling).toBeNull();
        expect(t.clinging).toEqual([]);
        // Down on the popcorn again, and then home.
        expect(lying(a, 0.5)).toMatchObject({ on: "floor", back: null });
        a.rest();
        expect(hatOf(a).loose).toBeNull();
      });
      it("are shaken off when it's swung hard, and fall clear of it", () => {
        const { l, go, mouth } = caught();
        go(mouth.x, mouth.y, 1);
        expect(l.cling).not.toBeNull();
        go(40, mouth.y, 0.3);
        expect(l.cling).not.toBeNull();
        go(350, mouth.y, 0.15);
        expect(l.cling).toBeNull();
        go(350, mouth.y, 0.4, () => expect(l.cling).toBeNull());
        expect(l.y).toBeGreaterThan(mouth.y + 40);
      });
      it("drop again when it's moved away before they have hold of it", () => {
        const { l, go, mouth, run } = caught(), { y } = l;
        mouth.y = y - 75;
        go(mouth.x, mouth.y, 0.05);
        expect(l.y).toBeLessThan(y);
        go(mouth.x, mouth.y - 200, 0.05);
        run(1);
        expect(l.cling).toBeNull();
        expect(l.on).toBe("floor");
      });
      it("are pulled off their box when it's brought right up to them, and so are hats, which hold on for a moment", () => {
        for (const hat of ["tree-frog", "cap", ...TIED] as const) {
          const a = wearing(hat), { shape, mood } = a.t.tubs.get("ben")!, [seat, brim] = seatOf(shape, mood), [x, y] = a.spot("ben", seat, brim);
          a.t.vacuum(x, y - 70);
          a.run(0.5);
          expect(hatOf(a).loose, hat).toBeNull();
          a.t.vacuum(x + 25, y - 32);
          a.run(0.2);
          expect(!!hatOf(a).loose, hat).toBe(hat === "tree-frog");
          if (hat !== "tree-frog") {
            // It tips toward the vacuum, however hard it's shaken.
            let tip = 0;
            for (let i = 0; i < 6; i++) (a.run(1 / 60), (tip += hatOf(a).tip / 6));
            expect(tip, hat).toBeGreaterThan(0);
          }
          a.run(0.6);
          expect(!!hatOf(a).loose?.cling, hat).toBe(hat === "tree-frog");
          expect(!!hatOf(a).loose?.kept, hat).toBe(hat === "cap");
          a.t.vacuumOff();
          a.rest();
          expect(a.t.tubs.get("ben")!.look.off, hat).toBe(false);
        }
      });
      it("each get a place of their own on it, and nothing breaks however it's thrown about", () => {
        const random = seeded(5), a = start(seeded(4), ["in", "in", "in", "in"], phone(), Array.from({ length: 4 }, () => "tree-frog" as const));
        let [x, y, most] = [200, 400, 0];
        for (let i = 0; i < 80; i++) {
          const [toX, toY, n] = random() < 0.4 ? [...a.spot(IDS[i % 4], 60, 0), 25] : [random() * 390, random() * 700, 4 + Math.round(random() * 40)];
          for (let j = 1; j <= n; j++) {
            a.t.vacuum(x + ((toX - x) * j) / n, y + ((toY - y) * j) / n);
            a.run(1 / 60);
            const { clinging } = a.t;
            expect(new Set(clinging.map((c) => c.along)).size).toBe(clinging.length);
            most = Math.max(most, clinging.length);
            for (const { loose: l } of a.t.fallen) expect([l.x, l.y, l.turn, l.stretch].every(Number.isFinite) && l.y < 700 && l.stretch >= 0.5 && l.stretch <= 1.6).toBe(true);
          }
          [x, y] = [toX, toY];
          if (random() < 0.15) a.t.vacuumOff();
        }
        expect(most).toBe(GRIPS.length);
        a.t.vacuumOff();
        a.rest();
        expect(a.t.settled).toBe(true);
        expect(a.t.fallen).toEqual([]);
      });
    });
    it("all fit in the vacuum at once, and nothing breaks however it's waved about", () => {
      const random = seeded(8), a = start(seeded(7), ["in", "in", "in", "in"], phone(), ["cap", "wizard", "banana-leaf", "tree-frog"]);
      let [x, y, most] = [200, 400, 0];
      for (let i = 0; i < 80; i++) {
        const [toX, toY, n] = random() < 0.6 ? [a.spot(IDS[i % 4], 60, 0)[0], a.spot(IDS[i % 4], 60, 0)[1] - 25, 45] : [random() * 390, random() * 700, 4 + Math.round(random() * 40)];
        for (let j = 1; j <= n; j++) {
          const s = Math.min(1, j / 20);
          a.t.vacuum(x + (toX - x) * s, y + (toY - y) * s);
          a.run(1 / 60);
          most = Math.max(most, a.t.kept.length);
          for (const { loose: l } of a.t.fallen) expect([l.x, l.y, l.turn, l.stretch, l.small].every(Number.isFinite) && l.y < 700 && l.small > 0.3 && l.small <= 1).toBe(true);
        }
        [x, y] = [toX, toY];
        if (random() < 0.15) (a.t.vacuumOff(), a.run(random()));
      }
      expect(most).toBe(3);
      a.t.vacuumOff();
      a.rest();
      expect(a.t.settled).toBe(true);
      expect([...a.t.fallen, ...a.t.kept]).toEqual([]);
    });
    it("go along when it's bounced by the page moving, and aren't picked up by what flies past", () => {
      const a = piled("tree-frog", 200, 42), l = a.drop({ x: 200, y: 560 });
      a.run(0.7);
      const { y } = l;
      a.t.jolt(20);
      let highest = y;
      for (let i = 0; i < 20; i++) (a.run(1 / 60), (highest = Math.min(highest, l.y)));
      expect(y - highest).toBeGreaterThan(15);
      const b = piled("tree-frog", 330, 6), m = b.drop({ x: 244, y: 680 });
      b.run(0.4);
      const low = m.y;
      b.t.jolt(24);
      for (let i = 0; i < 20; i++) (b.run(1 / 60), expect(low - m.y).toBeLessThan(26));
    });
  });
  it("don't keep popcorn out, and one that bounces off a hat into the box is one hit", () => {
    const got = (hat: Outfit["hat"]) => {
      let landed = 0;
      for (let i = 0; i < 20; i++) {
        const a = wearing(hat), [x, y] = a.spot("ben", 60, 0), full = a.heap("ben").length;
        // Dropped from above, from one side of the box to the other.
        a.throwFrom("dee", [x + (i - 9.5) * 1.6, y - 150], [40, 0]);
        a.run(1.5);
        if (a.heap("ben").length > full) landed++;
        expect(a.hits.filter((id) => id === "ben").length, hat).toBeLessThan(2);
        expect(hatOf(a).loose, hat).toBeNull();
      }
      return landed;
    };
    const without = got("none");
    expect(without).toBeGreaterThan(9);
    for (const hat of SIT) expect(got(hat), hat).toBeGreaterThan(without * 0.75);
  });
  it("stay where they are for someone who has asked for less motion", () => {
    const a = wearing("cap");
    a.t.still = true;
    at(a, KNOCK * 2);
    a.run(0.3);
    expect(hatOf(a)).toMatchObject({ tip: 0, loose: null });
    for (const hat of ["tree-frog", "cap"] as const) {
      const b = wearing(hat), [x, y] = b.spot("ben", 60, 0);
      b.t.still = true;
      b.t.vacuum(x, y);
      b.run(0.8);
      expect(hatOf(b), hat).toMatchObject({ tip: 0, loose: null });
    }
  });
});

describe("crabs", () => {
  /** Four boxes, the second one covered in them. There's room to the right of it, so a hard throw doesn't hit cam on the way. */
  const covered = (mood: Mood = "in", n = 0, body: Outfit["body"] = "box") => {
    const wide = phone();
    wide.w += 400;
    for (const id of ["cam", "dee"]) wide.boxes.get(id)!.x += 400;
    const a = start(seeded(3), ["in", mood, "in", "in"], wide);
    a.t.seat(IDS.map((id, i) => (id === "ben" ? seated(id, n, mood, "crabs", true, "none", body) : seated(id, i, "in"))));
    a.t.place(wide);
    return { ...a, all: crabsOn(a.t.tubs.get("ben")!.covered, mood, a.heap("ben")), off: () => a.t.fallen.filter((f) => f.crab && f.box === "ben") };
  };
  /** Throws a piece at the side of ben's box. */
  const hit = (a: ReturnType<typeof covered>, speed: number) => {
    const [x, y] = a.spot("ben", 101, 100);
    a.throwFrom("dee", [x + 28, y], [-speed, -40]);
    a.run(0.1);
  };

  it("fall off when popcorn hits the box, more of them the harder it's hit, and never all at once", () => {
    for (const mood of ["in", "wait", "out"] as const) {
      const [soft, hard] = [420, 2200].map((speed) => { const a = covered(mood); hit(a, speed); expect(a.hits, mood).toEqual(["ben"]); return a; });
      expect(soft.off().length, mood).toBe(1);
      expect(hard.off().length, mood).toBe(3);
      // The ones that were nearest, and they aren't drawn on the box as well.
      const fell = hard.off().map(({ key }) => hard.all.find((c) => key === `ben ${c.id}`)!);
      for (const c of fell) expect(c.x, mood).toBeGreaterThan(60);
      const left = hard.t.tubs.get("ben")!.look.crabs!.map((c) => c.id);
      expect(left.length, mood).toBe(hard.all.length - 3);
      for (const c of fell) expect(left).not.toContain(c.id);
    }
  });
  it("fall off however the box is hit", () => {
    const thrown: [how: string, mood: Mood, at: [number, number], v: [number, number]][] = [
      ["on its popcorn", "in", [96, 20], [-1100, 700]], ["on its kernels", "wait", [80, 20], [-300, 1200]], ["on its lid", "out", [60, 10], [0, 1200]],
      ["on the rim", "wait", [125, 50], [-1300, 200]], ["by one still in a hand, on its way past", "in", [-60, 100], [-2200, 0]], ["by one let go in front of it", "in", [60, 100], [-700, 0]],
    ];
    for (const [how, mood, to, v] of thrown) {
      const a = covered(mood);
      a.throwFrom("dee", a.spot("ben", ...to), v);
      a.run(0.3);
      expect(a.hits[0], how).toBe("ben");
      expect(a.off().length, how).toBeGreaterThan(0);
      expect(a.off().length, how).toBeLessThanOrEqual(3);
    }
  });
  it("land on their feet, and climb back on a few seconds later", () => {
    const a = covered();
    hit(a, 2200);
    const fell = a.off().map((f) => f.key), stood = new Set<string>();
    for (let i = 0; i < 360; i++) {
      a.run(1 / 60);
      for (const { key, loose } of a.off()) if (loose.on && loose.lain > 0.6) {
        expect(Math.cos(loose.turn), key).toBeGreaterThan(0.9);
        stood.add(key);
      }
    }
    expect([...stood].sort()).toEqual(fell.sort());
    expect(a.off()).toEqual([]);
    a.rest();
    expect(a.t.tubs.get("ben")!.look.crabs).toBeNull();
  });
  it("fall off for what somebody was hit with while they were away", () => {
    const a = covered();
    a.t.arrive("ben", 0, "cheddar");
    a.run(1);
    expect(a.off().length).toBeGreaterThan(0);
  });
  it("hold on to a box that isn't hit, and for someone who has asked for less motion", () => {
    const a = covered();
    a.throwFrom("dee", a.spot("dee", 60, -60));
    a.run(1);
    expect(a.off()).toEqual([]);
    a.t.still = true;
    hit(a, 2200);
    expect(a.off()).toEqual([]);
  });
  it("never cover the kernels, which say that somebody hasn't answered", () => {
    for (const body of BODIES) {
      const { all, heap } = covered("wait", 0, body);
      for (const c of all) for (const p of heap("ben")) expect(Math.hypot(c.x - p.x, c.y - p.y), `${body} ${c.id}`).toBeGreaterThan(p.r + 10 * c.k);
    }
  });
  it("come down with the popcorn they're on", () => {
    for (let n = 0; n < HAIR.length; n++) {
      const { covered: worn, pile } = covered("in", n).t.tubs.get("ben")!, full = crabsOn(worn, "in", pile.pieces), none = crabsOn(worn, "in", []);
      expect(none.map((c) => c.id)).toEqual(full.map((c) => c.id));
      for (const [i, c] of none.entries()) {
        expect(c.y, c.id).toBeGreaterThanOrEqual(full[i].y);
        if (c.on === "hat") expect(c.y, c.id).toBeGreaterThan(50);
      }
    }
  });
});

describe("a throw on another phone", () => {
  /** Ana's phone, and one that's told what hits on hers. What each did to whom on the second is in `felt`. */
  const two = (moods: Mood[], hats: Outfit["hat"][] = [], room = phone(180), seed = 1) => {
    const b = start(seeded(seed + 100), moods, room, hats);
    const a = start(seeded(seed), moods, phone(), hats, (to, bit, { popped, ...hit }) => b.t.replay({ of: `ana ${bit.id}`, by: "ana", from: bit.from, to, popped, flavor: bit.flavor, hit }));
    const ouch = new Set<string>(), off = [new Set<string>(), new Set<string>()];
    const run = (seconds: number) => {
      for (let s = 0; s < seconds; s += 1 / 60) {
        a.run(1 / 60);
        b.run(1 / 60);
        for (const id of IDS) {
          if (b.t.tubs.get(id)!.look.doing === "ouch" && id !== "ana") ouch.add(id);
          for (const [i, x] of [a, b].entries()) if (x.t.tubs.get(id)!.look.off) off[i].add(id);
        }
      }
    };
    return { a, b, run, ouch, off };
  };
  const wide: Room = { w: 1440, floor: 900, shelf: { y: 330, left: 900, right: 1330 }, boxes: new Map(IDS.map((id, i) => [id, { x: 930 + i * 100, y: 500, k: 90 / WIDE }])) };

  it("hits the same person, takes a piece out of the same box, and doesn't count again", () => {
    for (const mood of ["in", "wait", "out"] as const) for (const room of [phone(180), wide]) for (const [x, y, vx, vy] of [[20, -60, 500, 900], [60, -70, 0, 1500], [95, -60, -700, 1300], [60, 175, 0, -1500], [70, 20, 900, 2000]]) {
      const { a, b, run, ouch } = two(["in", "in", mood, "in"], [], room);
      const full = b.heap("ben").length;
      a.throwFrom("ben", a.spot("cam", x, y), [vx, vy]);
      run(0.4);
      expect(a.hits, `${mood} at ${x}, ${y}`).toContain("cam");
      expect(b.heap("ben"), `${mood} at ${x}, ${y}`).toHaveLength(full - 1);
      run(1.2);
      expect([...ouch], `${mood} at ${x}, ${y}, ${room.w} wide`).toContain("cam");
      expect(b.hits).toEqual([]);
      expect(b.rest()).toBeLessThan(39);
      expect(hanging(b.t, room)).toEqual([]);
    }
  });
  it("knocks a hat off when it did there, and only then", () => {
    const hat = PARTS.hat.find((h) => { const { size, tied } = sitsOf(h.id); return size && !tied; })!.id;
    for (const speed of [700, 1000, 2000, 2500]) for (const seed of [1, 2, 3]) {
      const { a, run, off } = two(["in", "in", "in", "in"], [hat, hat, hat, hat], wide, seed);
      a.throwFrom("ana", a.spot("cam", 45, 0), [speed, 0]);
      run(1.5);
      expect(off[1].has("cam"), `${speed}`).toBe(off[0].has("cam"));
    }
  });
  it("goes on to the next one when it bounced off one person and hit another", () => {
    const { b, run, ouch } = two(["in", "in", "out", "out"]);
    const hit = (x: number, vx: number) => ({ x, y: 100, vx, vy: 0 });
    for (const [to, x, vx] of [["cam", 20, 1500], ["dee", 20, 900], ["cam", 100, -500]] as const) b.t.replay({ of: "ana 7", by: "ana", from: "ana", to, popped: true, flavor: "butter", hit: hit(x, vx) });
    expect(b.t.bits).toHaveLength(1);
    run(0.4);
    expect([...ouch]).toEqual(["cam"]);
    run(0.6);
    expect([...ouch]).toEqual(["cam", "dee"]);
    expect(b.t.bits).toHaveLength(1);
    expect(b.rest()).toBeLessThan(39);
  });
  it("comes from off the screen when the thrower's box isn't on it, and can be caught on its way", () => {
    const { b, run, ouch } = two(["in", "in", "in", "in"]);
    b.t.replay({ of: "eli 1", by: null, from: null, to: "ben", popped: true, flavor: "cheddar", hit: null });
    expect(b.t.bits[0].x < 0 || b.t.bits[0].x > 390).toBe(true);
    run(1.5);
    expect(Math.abs(b.t.tubs.get("ben")!.rock) + b.heap("ben").filter((p) => p.flavor).length + b.t.bits.length).toBeGreaterThan(0);
    b.t.replay({ of: "eli 2", by: "ana", from: "ana", to: "dee", popped: true, flavor: "butter", hit: { x: 20, y: 100, vx: 1500, vy: 0 } });
    run(0.1);
    const caught = b.t.bits.at(-1)!;
    b.t.press(1, caught.x, caught.y, 1e6, false, { bit: caught.id });
    run(1);
    expect(caught.held).toBe(true);
    expect([...ouch]).not.toContain("dee");
  });
  it("does nothing for someone who has asked for less motion", () => {
    const { b, run, ouch } = two(["in", "in", "in", "in"]);
    b.t.still = true;
    b.t.replay({ of: "ana 1", by: "ana", from: "ana", to: "ben", popped: true, flavor: "butter", hit: { x: 20, y: 100, vx: 1500, vy: 0 } });
    run(0.5);
    expect(b.t.bits).toEqual([]);
    expect([...ouch]).toEqual([]);
  });
  it("stays with a box that moves while it's on its way", () => {
    const { b, run, ouch } = two(["in", "in", "in", "in"]);
    b.t.replay({ of: "ana 1", by: "ana", from: "ana", to: "dee", popped: true, flavor: "butter", hit: { x: 20, y: 100, vx: 1500, vy: 0 } });
    run(0.1);
    const [{ y }] = b.t.bits;
    b.t.place(phone(60));
    expect(b.t.bits[0].y).toBeCloseTo(y - 120, 5);
    run(0.6);
    expect([...ouch][0]).toBe("dee");
  });
});

describe("what somebody is holding", () => {
  /** Two phones, each told what's tapped on the other. */
  const two = (hand: Outfit["hand"]) => {
    const phones = [1, 2].map((n) => { const a = start(seeded(n), ["in", "in", "in", "in"], phone(n === 1 ? 330 : 180)); a.t.seat(IDS.map((id, i) => seated(id, i, "in", "none", false, id === "ben" ? hand : "none"))); return a; });
    const tap = (who: 0 | 1) => { const did = phones[who].t.use("ben"); if (did) phones[1 - who].t.follow("ben", did === "on"); return did; };
    const run = (s: number) => phones.forEach((a) => a.run(s));
    return { phones, tap, run, is: <T>(what: (t: Toss) => T) => phones.map((a) => what(a.t)) };
  };
  it("does the same on every phone, whoever's it is", () => {
    const flare = two("flare-gun");
    expect(flare.tap(0)).toBe("on");
    flare.run(0.5);
    expect(flare.is((t) => t.lights.map((l) => l.kind))).toEqual([["flare"], ["flare"]]);
    const balloon = two("balloon");
    for (const who of [0, 1, 0] as const) (balloon.tap(who), balloon.run(0.6));
    expect(balloon.is((t) => t.tubs.get("ben")!.puff.gone > 0)).toEqual([true, true]);
    const torch = two("torch");
    torch.tap(1), torch.run(1);
    expect(torch.is((t) => t.bits.length > 0)).toEqual([true, true]);
    const money = two("money");
    money.tap(0), money.run(1);
    expect(money.is((t) => t.props.length)).toEqual([21, 21]);
    const pizza = two("pizza");
    for (const who of [1, 0, 1] as const) (pizza.tap(who), pizza.run(0.6));
    pizza.run(0.6);
    expect(pizza.is((t) => t.props.map((p) => p.kind))).toEqual([["crust"], ["crust"]]);
    const controller = two("controller");
    controller.tap(1), controller.run(0.25), controller.tap(0), controller.run(0.15);
    expect(controller.is((t) => IDS.every((id) => t.tubs.get(id)!.leap.twice))).toEqual([true, true]);
  });
  it("is told to the others once when it's tapped twice in a row", () => {
    const { tap, run } = two("flare-gun");
    expect([tap(0), tap(0)]).toEqual(["on", null]);
    run(1);
    expect(tap(0)).toBe("on");
  });
  it("stops everything on every phone when it's a remote, and any of them starts it again", () => {
    const { phones, tap, run, is } = two("remote");
    phones.forEach((a) => a.t.hop("ana"));
    run(0.1), tap(0), run(0.5);
    expect(is((t) => t.paused)).toEqual(["ben", "ben"]);
    expect(tap(1)).toBe("off");
    expect(is((t) => t.paused)).toEqual([null, null]);
    run(0.5);
    expect(is((t) => t.paused)).toEqual([null, null]);
    expect(phones.map((a) => a.rest() < 39)).toEqual([true, true]);
  });
});

describe("popcorn that's kept off somebody", () => {
  /** Ana's, Ben's and Cam's phones, each told what happens on the others as they are by the server, a moment later. Ben holds something, and his own phone decides about his box. */
  const three = (hand: Outfit["hand"], hands: Outfit["hand"][] = ["none", hand, "none", "none"]) => {
    const names = ["ana", "ben", "cam"], sent: { by: string; to: string; blocked: boolean }[] = [], due: { at: number; go: () => void }[] = [];
    let clock = 0;
    const later = (go: () => void) => due.push({ at: clock + 0.2, go });
    const phones = names.map((me, n) => {
      const tell = (blocked: boolean) => (to: string, b: Bit, { popped, ...hit }: Came) => {
        if (to === me) return;
        sent.push({ by: me, to, blocked });
        const { from, half } = b;
        later(() => phones.forEach((o) => o.me !== me && o.came.push(o.t.replay({ of: `${me} ${b.id}`, by: me, from, to, popped, half: half !== 0, flavor: b.flavor, hit, blocked }))));
      };
      const t = new Toss({ random: seeded(n + 1), hit: tell(false), blocked: tell(true) }), room = phone(n ? 180 : 330), ouch: string[] = [];
      t.seat(IDS.map((id, i) => ({ ...seated(id, i, "in", "none", false, hands[i]), me: id === me })));
      t.place(room);
      return { me, t, room, ouch, came: [] as (Bit | undefined)[] };
    });
    const run = (seconds: number) => {
      for (let s = 0; s < seconds; s += 1 / 60) {
        clock += 1 / 60;
        for (const d of due.splice(0)) d.at <= clock ? d.go() : due.push(d);
        for (const { t, ouch } of phones) {
          t.tick(1 / 60);
          for (const id of IDS) if (t.tubs.get(id)!.look.doing === "ouch" && ouch.at(-1) !== id) ouch.push(id);
        }
      }
    };
    /** Someone taps what somebody is holding on their own phone, or what they hold themselves. */
    const up = (who: number, whose = names[who]) => {
      const did = phones[who].t.use(whose);
      if (did) later(() => phones.forEach((o, i) => i !== who && o.t.follow(whose, did === "on")));
    };
    /** Someone throws a piece out of their own box straight at somebody else's, on their own phone. */
    const toss = (who: number, to: string) => {
      const { t, me, room } = phones[who], p = room.boxes.get(me)!, q = room.boxes.get(to)!, b = t.hop(me), s = 0.4;
      // A box can run out for a moment.
      if (!b) return;
      Object.assign(b, { x: p.x + 60 * p.k, y: p.y - 20 * p.k, thrown: true });
      Object.assign(b, { vx: (q.x - p.x) / s, vy: (q.y + 90 * q.k - b.y) / s - 750 * s });
      phones.forEach((o) => (o.ouch.length = 0));
    };
    /** What a tap in the room where everyone gets ready does: it's on its way, and nobody has said whether it hits. */
    const tap = (by: string, to: string) => later(() => phones.forEach((o) => o.came.push(o.t.replay({ of: `${by} tap`, by, from: by, to, popped: true, flavor: "butter", hit: null }))));
    const rest = () => (run(12), phones.map((o) => o.t.settled));
    return { phones, sent, run, up, toss, tap, rest };
  };

  it("never hits them on anyone's phone", () => {
    for (const hand of ["machete", "coconut"] as const) {
      const { phones, sent, run, up, toss, rest } = three(hand);
      up(1);
      run(0.5);
      toss(0, "ben");
      run(1.5);
      expect(sent, hand).toEqual([{ by: "ana", to: "ben", blocked: true }]);
      for (const o of phones) expect(o.ouch.includes("ben"), `${hand} on the phone of ${o.me}`).toBe(false);
      expect(rest()).toEqual([true, true, true]);
      // Nothing that was only played again counted as a throw of its own.
      expect(sent).toHaveLength(1);
    }
  });
  it("stops while it's still in a hand that swings it at them", () => {
    for (const hand of ["machete", "coconut", "none"] as const) for (const [x, y, vx, vy] of [[25, 20, 1500, 1200], [60, 0, 0, 1800], [90, 0, -600, 1700]]) {
      const told: string[] = [], a = start(seeded(4), ["in", "in", "in", "in"], phone(), [], () => told.push("hit"), () => told.push("blocked"));
      a.t.seat(IDS.map((id, i) => ({ ...seated(id, i, "in", "none", false, id === "cam" ? hand : "none"), me: id === "ana" })));
      a.t.follow("cam", true);
      a.run(0.4);
      a.throwFrom("ana", a.spot("cam", x, y), [vx, vy]);
      a.run(0.6);
      expect(told[0], `${hand} at ${x}, ${y}`).toBe(hand === "none" ? "hit" : "blocked");
    }
  });
  it("is still seen to be when it gets to a phone after they've put it away", () => {
    for (const hand of ["machete", "coconut", "none"] as const) {
      const { phones, run } = three(hand);
      phones[2].t.replay({ of: "ana 9", by: "ana", from: "ana", to: "ben", popped: true, flavor: "butter", hit: { x: 20, y: 40, vx: 900, vy: 300 }, blocked: true });
      run(1.5);
      expect(phones[2].ouch, hand).not.toContain("ben");
    }
  });
  it("is up to their own phone when whoever threw it hadn't heard yet", () => {
    for (const hand of ["machete", "coconut"] as const) {
      const { phones, sent, run, up, tap, rest } = three(hand);
      up(1);
      run(0.3);
      tap("ana", "ben");
      run(1.5);
      expect(phones[1].came[0]!.fended, hand).toBe(true);
      expect(phones[1].ouch, hand).not.toContain("ben");
      expect(sent, hand).toEqual([]);
      expect(rest()).toEqual([true, true, true]);
    }
  });
  it("is in halves on every phone after a sword, and never turns into more and more", () => {
    const { phones, sent, run, up, toss, tap, rest } = three("sword", ["sword", "sword", "sword", "sword"]);
    up(1);
    run(0.3);
    toss(0, "ben");
    run(1);
    // Nobody's box is hit by them, whoever they fall past.
    phones.forEach((o) => (o.ouch.length = 0));
    run(3);
    for (const o of phones) expect([o.t.bits.map((b) => b.half).sort(), o.ouch], o.me).toEqual([[-1, 1], []]);
    for (let i = 0; i < 6; i++) {
      up(0), up(1);
      run(0.3);
      toss(0, "ben");
      tap("ana", "ben"), tap("ben", "ana");
      run(1);
    }
    expect(sent.length).toBeLessThan(9);
    for (const o of phones) expect(o.t.bits.length).toBeLessThan(44);
    expect(rest()).toEqual([true, true, true]);
  });
  it("can be thrown again as half a piece, and is that on every phone", () => {
    const { phones, sent, run, up, toss } = three("sword");
    up(1);
    run(0.3);
    toss(0, "ben");
    run(5);
    const { t, room } = phones[0], b = t.bits.find((o) => o.half)!, q = room.boxes.get("cam")!;
    Object.assign(b, { x: q.x + 60 * q.k, y: q.y - 90, vx: 0, vy: 500, thrown: true, calm: 0, on: null });
    run(1.5);
    expect(sent.at(-1)).toEqual({ by: "ana", to: "cam", blocked: false });
    for (const o of phones.slice(1)) expect(o.came.at(-1)!.half, o.me).not.toBe(0);
  });
  it("is kept off them whoever put it up", () => {
    // Cam taps Ben's umbrella, and Ana throws at it.
    const { phones, sent, run, up, toss, rest } = three("coconut");
    up(2, "ben");
    run(0.5);
    toss(0, "ben");
    run(1.5);
    expect(sent).toEqual([{ by: "ana", to: "ben", blocked: true }]);
    for (const o of phones) expect(o.ouch, o.me).not.toContain("ben");
    // Tapped again on another phone, it stays up for longer on all of them.
    up(0, "ben");
    run(4);
    for (const o of phones) expect(o.t.tubs.get("ben")!.act, o.me).not.toBeNull();
    run(2);
    for (const o of phones) expect(o.t.tubs.get("ben")!.act, o.me).toBeNull();
    expect(rest()).toEqual([true, true, true]);
  });
  it("keeps off what was waiting for them as well", () => {
    for (const hand of ["machete", "coconut"] as const) {
      const { phones, sent, run, up } = three(hand);
      up(1);
      run(0.4);
      const b = phones[1].t.arrive("ben", 0, "caramel")!;
      run(1.2);
      expect([b.fended, phones[1].ouch.includes("ben"), sent], hand).toEqual([true, false, []]);
      const late = (run(5), phones[1].t.arrive("ben", 0, "caramel")!);
      run(1.2);
      expect(late.fended, hand).toBe(false);
    }
  });
  it("goes past on its way to somebody else", () => {
    const { phones, run, up } = three("sword", ["none", "sword", "sword", "none"]);
    up(1), up(2);
    run(0.3);
    phones[2].ouch.length = 0;
    phones[2].t.replay({ of: "ana 1", by: "ana", from: "ana", to: "dee", popped: true, flavor: "butter", hit: { x: 20, y: 100, vx: 1500, vy: 0 } });
    run(0.7);
    expect(phones[2].ouch).toContain("dee");
  });
});

describe("what's lying about", () => {
  /** Drops this many between two places, one after another. */
  const drop = (a: ReturnType<typeof start>, many: number, from: number, to: number) => {
    const random = seeded(many);
    for (let i = 0; i < many; i++) {
      // It takes a moment for more to grow in a box that has none left.
      let b = a.t.hop(IDS[i % 2]);
      for (; !b; b = a.t.hop(IDS[i % 2])) a.run(0.2);
      Object.assign(b, { x: from + random() * (to - from), y: 560, vx: 0, vy: 0, past: null, popped: i % 3 > 0 });
      a.run(0.15);
    }
    expect(a.rest()).toBeLessThan(39);
  };
  it("is on top of the tabs, outline and all, so none of it hangs over them", () => {
    for (const room of [phone(), { ...phone(), tray: standing(390, "vacuum") }]) {
      const a = start(seeded(3), MOODS, room);
      drop(a, 6, 30, 230);
      const low = a.t.bits.map((b) => room.floor - b.y - a.t.radius(b) - rimOf(a.t, b));
      expect(low.length).toBeGreaterThan(3);
      expect(Math.min(...low)).toBeGreaterThan(-0.2);
      expect(Math.min(...low)).toBeLessThan(0.5);
    }
  });
  /** How near the edge of any of them is to the tray. Less than 0 is behind it. */
  const nearest = (t: Toss, room: Room) => Math.min(...t.bits.map((b) => offTray(room, b) - t.radius(b) - rimOf(t, b)));
  it("lands on the tray's pull and stays there, without sliding along", () => {
    for (const tray of [standing(390, "vacuum"), standing(390, null), toolbox(390)]) {
      const room = { ...phone(), tray }, a = start(seeded(5), MOODS, room), x = tray[0][0] + 20;
      drop(a, 1, x, x);
      const [b] = a.t.bits;
      expect([b.on, b.x > tray[0][0], room.floor - b.y > 18]).toEqual(["floor", true, true]);
    }
  });
  it("lies half over the end of the tray's pull, and comes to rest there too", () => {
    for (let x = 250; x <= 326; x += 2) {
      const a = start(seeded(5), MOODS, { ...phone(), tray: standing(390, null) }), b = a.t.hop("ana")!;
      Object.assign(b, { x, y: 640, vx: 0, vy: 0, past: null, popped: true });
      expect(a.rest(), `${x}`).toBeLessThan(10);
    }
  });
  it("is never behind the tray's pull or the tool beside it", () => {
    for (const w of [320, 390, 1440]) for (const many of [1, 2, 8]) for (const tray of [standing(w, "vacuum"), toolbox(w)]) {
      const room = { ...phone(), w, tray }, a = start(seeded(5), MOODS, room), left = tray[0][0], about = `${many} on ${w} from ${left}`;
      drop(a, many, left + 3, w - 15);
      expect(nearest(a.t, room), about).toBeGreaterThan(-1);

    }
  });
  it("can lie where a tool was, and is pushed out of there when that comes back", () => {
    const room = { ...phone(), tray: standing(390, null) }, a = start(seeded(6), MOODS, room), back = { ...room, tray: standing(390, "vacuum") };
    drop(a, 1, 345, 370);
    expect(a.t.bits.map((b) => [b.on, b.x > 310])).toEqual([["floor", true]]);
    a.t.place(back);
    expect(a.rest()).toBeLessThan(10);
    expect(nearest(a.t, back)).toBeGreaterThan(-1);
  });
  it("can be heaped against the tray, and still comes to rest", () => {
    const room = { ...phone(), tray: standing(390, "vacuum") }, a = start(seeded(7), MOODS, room);
    drop(a, 38, 180, 385);
    expect(a.t.bits.length).toBeGreaterThan(30);
    expect(hanging(a.t, room)).toEqual([]);
    // One at the bottom of a heap is pressed in a little.
    expect(nearest(a.t, room)).toBeGreaterThan(-5);
  });
  it("isn't thrown at whoever it lies in front of when a paddle or another piece hits it", () => {
    for (const how of ["paddle", "piece"] as const) {
      // Scrolled, so that somebody's box is behind what's on the tabs.
      const a = start(seeded(8), MOODS, phone(460)), [x] = a.spot("ben", 60, 0);
      drop(a, 1, 20, 21);
      const [b] = a.t.bits;
      Object.assign(b, { x, on: "floor", vx: 0, vy: 0, calm: 1, past: null });
      if (how === "paddle") expect(a.t.bat(x, b.y + 5, x, b.y + 45, 0, -900)).toBe(true);
      else Object.assign(b, { vx: 300, calm: 0, thrown: true });
      a.run(0.05);
      expect(a.hits, how).toEqual([]);
    }
  });
});

it("always comes to rest with nothing in the air and nothing outside the window, whatever is done to it", () => {
  for (let run = 0; run < 24; run++) {
    const random = seeded(100 + run);
    // Every other time, everyone is there twice.
    const [ids, layout] = run % 2 ? [[...IDS, ...FRONT], twoRows] : [IDS, phone];
    // The tray is in the corner for a third of them, and now and then its tool is taken out or put back.
    let out = false;
    const corner = () => (run % 3 === 1 ? { tray: standing(390, out ? null : "vacuum") } : {});
    let room: Room = { ...layout(), ...corner() };
    const a = start(random);
    const { t } = a;
    // Often there are frogs about, and they catch all they can.
    t.catches = 1;
    const hat = (n: number) => (run % 3 === 0 && n % 2 ? "tree-frog" : PARTS.hat[(n * 7 + run) % PARTS.hat.length].id);
    const hand = (n: number) => TRICKY[(n * 3 + run) % TRICKY.length];
    const me = (id: string) => ({ me: id.endsWith(IDS[run % 4]) }), body = (n: number) => BODIES[(n + run) % BODIES.length];
    t.seat(ids.map((id, n) => ({ ...me(id), ...seated(id, n + run, MOODS[n % 4], hat(n), (n + run) % 3 === 0, hand(n), body(n)) })));
    t.place(room);
    const any = (from: number, to: number) => from + random() * (to - from);
    // Now and then somebody has a tool out as well.
    const tooling = seeded(700 + run), some = (from: number, to: number) => from + tooling() * (to - from);
    const useTool = () => {
      const [x, y, vx, vy] = [some(0, 390), some(0, room.floor), some(-2400, 2400), some(-2400, 2400)], [wasX, wasY] = [x - vx / 60, y - vy / 60], what = tooling();
      if (what < 0.25) t.scoop(x, y, wasX, wasY);
      else if (what < 0.35) t.fling(x, y, vx, vy);
      else if (what < 0.45) t.tip(x, y);
      else if (what < 0.55) t.load.length && t.leaves({ i: Math.floor(tooling() * t.load.length), x, y, vx, vy });
      else if (what < 0.7) t.brush(x, y, vx / 4, vy / 4, 1 / 60);
      else if (what < 0.8) t.bat(x, y, wasX, wasY, vx, vy);
      else if (what < 0.9) t.strike("paddle", x, y, 20, vx, vy, new Set());
      else if (what < 0.95) t.bring(TOOLS[Math.floor(tooling() * TOOLS.length)], tooling() < 0.7 ? ids[0] : null, ids[Math.floor(tooling() * ids.length)], { x: some(0, 120), y: some(0, 143), vx, vy });
      else t.tickle(ids[Math.floor(tooling() * ids.length)]);
    };
    let at = 0;
    for (let i = 0; i < 40; i++) {
      const what = random(), pointer = 1 + Math.floor(random() * 2);
      if (what < 0.6) {
        const id = ids[Math.floor(random() * ids.length)], [x, y] = [any(0, 390), any(0, 700)];
        const bit = random() < 0.4 && t.bits[Math.floor(random() * t.bits.length)];
        if (bit) t.press(pointer, bit.x, bit.y, at, random() < 0.5, { bit: bit.id });
        else {
          const s = room.boxes.get(id)!;
          t.press(pointer, s.x + any(10, 50), s.y + any(0, 30), at, random() < 0.5, { box: id });
        }
        const v = [any(-2500, 2500), any(-2500, 2500)];
        if (random() < 0.85) for (let k = 5; k >= 0; k--) {
          t.move(pointer, x - v[0] * k * 0.016, y - v[1] * k * 0.016, (at += 16));
          t.tick(any(0.004, 0.034));
        }
        if (random() < 0.9) t.release(pointer, x, y, (at += 8), random() < 0.1);
      } else if (what < 0.7) {
        // Scrolled, and now and then the tabs move too.
        if (run % 3 === 1 && tooling() < 0.4) out = !out;
        t.place((room = { ...layout(any(-250, 660)), ...corner(), floor: random() < 0.3 ? any(640, 740) : room.floor }));
      } else if (what < 0.75) t.seat(ids.map((id, n) => ({ ...me(id), ...seated(id, n + run, (["in", "wait", "out"] as const)[Math.floor(random() * 3)], hat(n), (n + run) % 3 === 0, hand(n), body(n)) })));
      else if (what < 0.8) t.arrive(ids[Math.floor(random() * ids.length)], i, "cheddar");
      else if (what < 0.9) {
        const id = ids[Math.floor(random() * ids.length)];
        if (random() < 0.5) t.follow(id, random() < 0.8);
        else t.use(id);
      }
      else if (what < 0.935) t.sneeze(ids[Math.floor(random() * ids.length)], random() < 0.5 ? 1 : -1);
      else {
        const one = () => ids[Math.floor(random() * ids.length)], from = one();
        for (let k = any(0, 4); k > 0; k--) t.replay({ of: `eli ${i}`, by: random() < 0.8 ? one() : null, from: random() < 0.8 ? from : null, to: one(), popped: random() < 0.8, flavor: "caramel", hit: random() < 0.7 ? { x: any(10, 110), y: any(0, 143), vx: any(-2500, 2500), vy: any(-2500, 2500) } : null, ...((blocked) => ({ blocked, caught: blocked && random() < 0.5 }))(random() < 0.3) });
      }
      for (let k = any(0, 60); k > 0; k--) {
        t.tick(any(0.004, 0.034));
        if (run % 2 === 0 && tooling() < 0.3 && !t.paused) useTool();
        // Now and then something burns, or a helicopter comes by.
        if (run % 3 === 1 && t.bits.length && tooling() < 0.04) t.flames.light(t.bits[Math.floor(tooling() * t.bits.length)]);
        if (run % 4 === 2) tooling() < 0.98 ? t.wind.blow(t.wind.near ? Math.max(0, t.wind.near - 0.01) : 0, 0, t.wind.x, ids[1]) : t.wind.blow(1, 0, some(0, 390), ids[1]);
        // While a remote has everything stopped, the page can still be scrolled past what's in the air, and the tabs can move.
        if (t.paused) continue;
        // Nothing going fast is ever in the middle of a box it isn't meant to pass. Somebody else's throw can be, just as it gets there, because the
        // places it hits are made up here.
        for (const b of t.bits) for (const [id, s] of room.boxes) {
          if (b.of && b.awake < 0.035) continue;
          const [u, v] = [(b.x - s.x) / s.k, (b.y - s.y) / s.k];
          if (u > 30 && u < 90 && v > 75 && v < 130 && !b.held && b.past !== id && !b.to && !b.going && !b.jolted && Math.hypot(b.vx, b.vy) > 600) expect.fail(`run ${run}: in ${id} at ${u}, ${v}`);
        }
        for (const { key, loose: l } of t.fallen) if (l.x <= 0 || l.x >= room.w || (!l.back && l.y >= room.floor)) expect.fail(`run ${run}: ${key} at ${l.x}, ${l.y}`);
      }
    }
    for (const p of [1, 2]) t.release(p, any(0, 390), any(0, 700), at + 1000);
    while (t.tip(some(0, 390), some(0, 600)));
    t.wind.drops();
    t.play();
    let took = a.rest();
    // A remote pressed right at the end stops it all once more.
    if (t.play()) took = a.rest();
    const about = `run ${run}`;
    expect(took, about).toBeLessThan(39);
    for (const b of t.bits) expect(b.x > 0 && b.x < room.w && b.y > 0 && b.y < room.floor, `${about}: ${b.x}, ${b.y}`).toBe(true);
    expect(hanging(t, room).map((b) => [b.x, b.y, b.on]), about).toEqual([]);
    for (const o of t.tubs.values()) expect(floating(o.pile.pieces), about).toEqual([]);
    // Nobody's toucan or hermit crab is still out, nothing they hold is still up, and nothing that came off it is still about.
    for (const o of t.tubs.values()) expect([t.birds, t.walkers, t.props, o.act, o.away, o.puff.n, o.puff.gone, o.stock.gone, o.leap.y, o.lift], about).toEqual([[], [], [], null, false, 0, 0, 0, 0, 0]);
    // Every hat and crab is back where it was.
    expect(t.fallen, about).toEqual([]);
    for (const o of t.tubs.values()) expect(o.look.crabs, about).toBeNull();
    for (const o of t.tubs.values()) expect([o.hat.loose, o.look.off, o.look.tip], `${about}: ${o.worn}`).toEqual([null, false, 0]);
  }
});

describe("a frog or a pigeon that catches popcorn", () => {
  /** Everyone is in, and Cam has the frog or the pigeon, which catches this many of them. */
  const pond = (catches = 1, hand: Outfit["hand"] = "none", hat: Outfit["hat"] = "tree-frog") => {
    const caught: [string, Came][] = [], hits: string[] = [];
    const t = new Toss({ random: seeded(4), caught: (who, _, came) => caught.push([who, came]), hit: (who) => hits.push(who) }), room = phone();
    t.catches = catches;
    t.seat(IDS.map((id, i) => seated(id, i, "in", id === "cam" ? hat : "none", false, id === "cam" ? hand : "none")));
    t.place(room);
    const run = (seconds: number) => { for (let s = 0; s < seconds; s += 1 / 60) t.tick(1 / 60); };
    const rest = () => { for (let i = 0; i < 2400 && !t.settled; i++) t.tick(1 / 60); return t.settled; };
    const cam = () => t.tubs.get("cam")!, at = (x: number, y: number) => { const { k, ...s } = room.boxes.get("cam")!; return { x: s.x + x * k, y: s.y + y * k }; };
    /** One that Ana threw is right here, going this way. */
    const toss = (x: number, y: number, vx: number, vy: number) => Object.assign(t.hop("ana")!, { ...at(x, y), vx, vy, thrown: true, past: null });
    return { t, caught, hits, run, rest, cam, at, toss };
  };

  it("eats it before it hits them, from either side and from above", () => {
    for (const [x, y, vx, vy] of [[-40, -60, 900, 200], [160, -60, -900, 200], [60, -130, 0, 700]]) {
      const a = pond(), b = a.toss(x, y, vx, vy), about = `from ${x}, ${y}`;
      for (let i = 0; i < 60 && !a.caught.length; i++) a.run(1 / 60);
      expect(a.caught.map(([who]) => who), about).toEqual(["cam"]);
      a.run(0.08);
      const { side, long } = a.t.tongueOf(a.cam())!;
      if (vx) expect(side, about).toBe(Math.sign(-vx));
      expect(long, about).toBeGreaterThan(20);
      expect(a.cam().look.licks, about).toBe(side);
      a.run(0.5);
      expect(a.t.bits, about).not.toContain(b);
      expect([a.hits, a.t.tongueOf(a.cam()), a.cam().look.licks], about).toEqual([[], null, 0]);
      expect(a.rest(), about).toBe(true);
    }
  });
  it("is as often a pigeon, which takes it in its beak and turns to where it came from", () => {
    for (const [x, y, vx, vy] of [[-40, -60, 900, 200], [160, -60, -900, 200], [60, -130, 0, 700]]) {
      const a = pond(1, "none", "pigeon"), b = a.toss(x, y, vx, vy), about = `from ${x}, ${y}`;
      for (let i = 0; i < 60 && !a.caught.length; i++) a.run(1 / 60);
      expect(a.caught.map(([who]) => who), about).toEqual(["cam"]);
      a.run(0.05);
      if (vx) expect(a.cam().look.licks, about).toBe(Math.sign(-vx));
      a.run(0.6);
      expect(a.t.bits, about).not.toContain(b);
      expect([a.hits, a.cam().lick, a.cam().look.licks], about).toEqual([[], null, 0]);
      expect(a.rest(), about).toBe(true);
    }
  });
  it("only does it sometimes, and has one chance at each throw", () => {
    let caught = 0;
    const a = pond(new Toss().catches);
    for (let i = 0; i < 90; i++) {
      const before = a.caught.length;
      a.toss(60, -130, 0, 700);
      a.run(0.5);
      caught += a.caught.length - before;
      a.rest();
    }
    expect(caught).toBeGreaterThan(15);
    expect(caught).toBeLessThan(45);
    // What it doesn't catch hits them as it always did.
    expect(a.hits.filter((id) => id === "cam")).toHaveLength(90 - caught);
  });
  it("leaves it to a blade or an umbrella that's up, and catches nothing while it's off or nobody threw anything", () => {
    for (const hand of ["machete", "coconut"] as const) {
      const a = pond(1, hand);
      a.t.follow("cam", true);
      a.run(0.4);
      a.toss(-40, -60, 900, 200);
      a.run(1);
      expect(a.caught, hand).toEqual([]);
    }
    const b = pond();
    b.cam().hat.knock([200, 300], 0, 0.5, [0, -400, 3]);
    b.toss(-40, -60, 900, 200);
    b.run(0.5);
    const c = pond();
    c.toss(-40, -60, 900, 200).thrown = false;
    c.run(1);
    expect([b.caught, c.caught]).toEqual([[], []]);
  });
  it("gets one that's still in the hand that swings it", () => {
    const a = pond();
    a.t.press(1, ...Object.values(a.at(-300, 10)) as [number, number], 0, false, { box: "ana" });
    for (let i = 0; i <= 20; i++) {
      const { x, y } = a.at(-300 + i * 18, -60 + i * 3);
      a.t.move(1, x, y, 100 + i * 8);
      a.t.tick(1 / 120);
    }
    expect(a.caught.map(([who]) => who)).toEqual(["cam"]);
    expect(a.hits).toEqual([]);
    expect(a.rest()).toBe(true);
  });
  it("does the same on every other phone, whatever they'd have done there", () => {
    const hit = { x: 10, y: -40, vx: 900, vy: 200 };
    const a = pond(0);
    const b = a.t.replay({ of: "eli 1", by: "ana", from: "ana", to: "cam", popped: true, flavor: "butter", hit, blocked: true, caught: true })!;
    for (let i = 0; i < 90 && !a.cam().lick; i++) a.run(1 / 60);
    expect(a.cam().lick?.bit).toBe(b.id);
    a.run(0.5);
    expect(a.t.bits).not.toContain(b);
    expect([a.caught, a.hits, a.cam().ouchTill]).toEqual([[], [], 0]);
    // Its frog is off here, so it only falls past them.
    const o = pond();
    o.cam().hat.knock([200, 300], 0, 0.5, [0, -400, 3]);
    o.t.replay({ of: "eli 1", by: "ana", from: "ana", to: "cam", popped: true, flavor: "butter", hit, blocked: true, caught: true });
    o.run(1.5);
    expect([o.cam().lick, o.cam().ouchTill]).toEqual([null, 0]);
    expect(o.rest()).toBe(true);
  });
  it("drops it when the frog is knocked off, or its box is gone, with its tongue out", () => {
    for (const how of ["off", "gone", "new"] as const) {
      const a = pond(), b = a.toss(-40, -60, 900, 200);
      for (let i = 0; i < 60 && !a.caught.length; i++) a.run(1 / 60);
      if (how === "off") a.cam().hat.knock([200, 300], 0, 0.5, [0, -400, 3]);
      else a.t.seat(IDS.filter((id) => how === "new" || id !== "cam").map((id, i) => seated(id, i, how === "new" && id === "cam" ? "out" : "in", id === "cam" ? "tree-frog" : "none")));
      a.run(1 / 60);
      expect(b.beak, how).toBe(false);
      expect(a.rest(), how).toBe(true);
    }
  });
});

describe("the hand vacuum", () => {
  /** Pulls pieces off the boxes that are in until this many are lying about. Some drop straight back into a box. */
  function mess(many: number) {
    const s = start(seeded(3), ["in", "in", "in", "in"]);
    for (let i = 0; i < 300 && s.t.bits.length < many; i++) {
      s.t.hop(IDS[i % 4]);
      s.rest();
    }
    expect(s.t.bits).toHaveLength(many);
    return s;
  }
  /** Goes to each piece in turn until there's nothing left to go to. */
  const clean = (s: ReturnType<typeof mess>) => {
    for (let i = 0; i < 200 && s.t.bits.length; i++) {
      const b = s.t.bits[0];
      s.t.vacuum(b.x, b.y - 20);
      s.run(0.3);
    }
    s.t.vacuumOff();
    s.rest();
  };

  it("comes out when there's a lot lying about, and not before", () => {
    expect(mess(CLUTTER - 1).t.cluttered).toBe(false);
    expect(mess(CLUTTER).t.cluttered).toBe(true);
  });
  it("takes what it's brought near and leaves the rest", () => {
    const s = mess(20), first = s.t.bits[0], far = s.t.bits.filter((b) => Math.hypot(b.x - first.x, b.y - first.y) > 250);
    expect(far.length).toBeGreaterThan(0);
    s.t.vacuum(first.x, first.y - 10);
    s.run(0.5);
    expect(s.t.bits).not.toContain(first);
    for (const b of far) expect(s.t.bits).toContain(b);
  });
  it("goes away once everything is picked up, and the boxes fill up again", () => {
    const s = mess(20);
    clean(s);
    expect(s.t.bits).toHaveLength(0);
    expect(s.t.cluttered).toBe(false);
    expect(s.t.inside).toHaveLength(0);
    expect(s.t.settled).toBe(true);
    for (const t of s.t.tubs.values()) expect(t.pile.short).toBe(false);
  });
  it("stays in the hand after the last piece, until it's let go", () => {
    const s = mess(CLUTTER);
    for (let i = 0; i < 200 && s.t.bits.length; i++) {
      s.t.vacuum(s.t.bits[0].x, s.t.bits[0].y - 20);
      s.run(0.3);
    }
    expect(s.t.bits).toHaveLength(0);
    expect(s.t.cluttered).toBe(true);
    s.t.vacuumOff();
    s.run(0.1);
    expect(s.t.cluttered).toBe(false);
  });
  it("goes away when it's let go with only a hat in it", () => {
    const s = start(seeded(3), ["in", "in", "in", "in"], phone(), ["cap"]), [x, y] = s.spot("ana", 60, 0);
    for (let i = 0; i < 300 && !s.t.cluttered; i++) (s.t.hop(IDS[i % 4]), s.rest());
    s.t.vacuumAll();
    s.t.vacuum(x, y - 25);
    s.run(1);
    expect(s.t.kept).toHaveLength(1);
    expect(s.t.cluttered).toBe(true);
    s.t.vacuumOff();
    s.run(0.1);
    expect(s.t).toMatchObject({ cluttered: false, kept: [] });
    s.rest();
    expect(s.t.settled).toBe(true);
    expect(s.t.tubs.get("ana")!.look.off).toBe(false);
  });
  it("leaves what's lying still where it can settle again, when it's let go part way", () => {
    const s = mess(20), b = s.t.bits[0];
    s.t.vacuum(b.x + 60, b.y - 40);
    s.run(0.05);
    s.t.vacuumOff();
    s.rest();
    expect(s.t.settled).toBe(true);
    expect(hanging(s.t, phone())).toEqual([]);
    for (const o of s.t.bits) expect(o.scale).toBeCloseTo(1, 1);
  });
  it("can take everything at once", () => {
    const s = mess(15);
    s.t.vacuumAll();
    s.run(0.1);
    expect(s.t.bits).toHaveLength(0);
    expect(s.t.cluttered).toBe(false);
  });
});

describe("the tools in the tray", () => {
  type Did = [string, ToolId | "sneezed"];
  /** Four people, whose moods are these, with what the tools here did to them. */
  function tray(moods: Mood[] = ["in", "in", "in", "in"], hats: Outfit["hat"][] = [], hands: Outfit["hand"][] = []) {
    const hits: string[] = [], did: Did[] = [], achoo: string[] = [], words: string[] = [], caught: Bit[] = [];
    const t = new Toss({ random: seeded(6), hit: (who, b) => (hits.push(who), caught.push(b)), tickled: (who) => did.push([who, "sneezed"]), bonked: (who, tool) => did.push([who, tool]), achoo: (who) => achoo.push(who), word: (_x, _y, text) => words.push(text) }), room = phone();
    t.catches = 0;
    t.seat(IDS.map((id, i) => ({ ...seated(id, i, moods[i], hats[i], false, hands[i]), me: id === "ana" })));
    t.place(room);
    const run = (seconds: number) => { for (let s = 0; s < seconds; s += 1 / 60) t.tick(1 / 60); };
    const rest = () => { for (let i = 0; i < 2400 && !t.settled; i++) t.tick(1 / 60); return t.settled; };
    const at = (id: string, x: number, y: number): [number, number] => { const b = room.boxes.get(id)!; return [b.x + x * b.k, b.y + y * b.k]; };
    /** Lying on the floor, this many. */
    const litter = (many: number) => {
      for (let i = 0; i < many; i++) {
        const b = t.hop(IDS[i % 4])!;
        Object.assign(b, { x: 60 + i * 24, y: room.floor - 60, vx: 0, vy: 0, past: null });
      }
      rest();
      expect(t.bits).toHaveLength(many);
    };
    return { t, room, hits, did, achoo, words, caught, run, rest, at, litter };
  }
  const calm = (a: ReturnType<typeof tray>) => {
    expect(a.rest()).toBe(true);
    expect(hanging(a.t, a.room)).toEqual([]);
    for (const o of a.t.tubs.values()) expect(floating(o.pile.pieces)).toEqual([]);
  };

  describe("the scoop", () => {
    it("takes what it's pushed along to, and no more than it holds", () => {
      const a = tray();
      a.litter(12);
      a.t.scoop(200, 690, 40, 690);
      expect(a.t.load.length).toBeGreaterThan(3);
      const few = a.t.load.length;
      expect(a.t.bits).toHaveLength(12 - few);
      a.t.scoop(389, 690, 200, 690);
      expect(a.t.load).toHaveLength(12);
      a.litter(3);
      a.t.scoop(389, 690, 10, 690);
      expect([a.t.load.length, a.t.bits.length]).toEqual([HEAPED.length, 3]);
      calm(a);
    });
    it("gets some out of a box when it's empty, a few at a time, and none out of one with a lid on", () => {
      const a = tray(["in", "in", "out", "in"]), full = a.t.tubs.get("ben")!.pile.pieces.length;
      for (let i = 0; i < 90; i++) (a.t.scoop(...a.at("cam", 60, 30), ...a.at("cam", 60, 30)), a.run(1 / 60));
      expect(a.t.load).toEqual([]);
      for (let i = 0; i < 90; i++) (a.t.scoop(...a.at("ben", 60, 40), ...a.at("ben", 60, 40)), a.run(1 / 60));
      const got = a.t.load.length;
      expect(got).toBeGreaterThan(2);
      expect(got).toBeLessThanOrEqual(6);
      expect(a.t.load.every((p) => p.from === "ben")).toBe(true);
      expect(full - got).toBeGreaterThan(0);
      a.t.fling(200, 300, 0, -300);
      calm(a);
      a.run(12);
      expect(a.t.tubs.get("ben")!.pile.short).toBe(false);
    });
    it("throws all of it at whoever it's swung at, and it's a throw like any other", () => {
      const a = tray();
      a.litter(8);
      a.t.scoop(300, 690, 40, 690);
      const many = a.t.load.length, [x, y] = a.at("cam", 60, 90);
      expect(many).toBeGreaterThan(5);
      a.t.fling(x - 40, y - 10, 1300, 0);
      expect([a.t.load, a.t.bits.length >= many]).toEqual([[], true]);
      a.run(1);
      expect(a.hits).toContain("cam");
      expect(a.hits).not.toContain("ana");
      calm(a);
    });
    it("lets one go by itself, from where it was, and it can hit somebody too", () => {
      const a = tray();
      a.litter(4);
      a.t.scoop(200, 690, 40, 690);
      const many = a.t.load.length, [x, y] = a.at("dee", -60, 60);
      a.t.leaves({ i: 1, x, y, vx: 1300, vy: -60 });
      expect(a.t.load).toHaveLength(many - 1);
      expect(a.t.bits.at(-1)).toMatchObject({ x, y, thrown: true });
      a.run(0.5);
      expect(a.hits).toEqual(["dee"]);
      calm(a);
    });
    it("tips it out one at a time, into a box that it's held over", () => {
      const a = tray(["in", "in", "in", "in"]);
      a.litter(5);
      a.t.scoop(200, 690, 40, 690);
      const many = a.t.load.length, tipped = [...Array(many)].map(() => (a.run(0.06), a.t.tip(...a.at("ben", 60, -70))));
      expect(tipped).toEqual([...Array(many - 1).fill(true), false]);
      expect([a.t.load, a.t.tip(100, 100)]).toEqual([[], false]);
      a.run(1.2);
      expect(a.t.tubs.get("ben")!.pile.extra.length + a.hits.filter((x) => x === "ben").length).toBeGreaterThan(0);
      calm(a);
    });
    it("doesn't pick up what just left it", () => {
      const a = tray();
      a.litter(4);
      a.t.scoop(200, 690, 40, 690);
      a.t.fling(200, 640, 0, 0);
      a.run(0.1);
      a.t.scoop(210, 650, 190, 650);
      expect(a.t.load).toEqual([]);
    });
    it("only empties it when nothing moves", () => {
      const a = tray();
      a.litter(4);
      a.t.scoop(200, 690, 40, 690);
      const left = a.t.bits.length;
      a.t.still = true;
      a.t.fling(200, 400, 1500, 0);
      expect([a.t.load, a.t.bits.length]).toEqual([[], left]);
    });
  });

  describe("the duster", () => {
    /** Back and forth over a place for this long. */
    const dust = (a: ReturnType<typeof tray>, x: number, y: number, seconds: number, wide = 16) => {
      for (let i = 0; i < seconds * 60; i++) {
        const w = (i / 60) * 14;
        a.t.brush(x + Math.sin(w) * wide, y, Math.cos(w) * wide * 14, 0, 1 / 60);
        a.t.tick(1 / 60);
      }
    };
    it("pushes along what's lying about, the way it's going, and hits nobody with it", () => {
      const a = tray();
      a.litter(6);
      const was = new Map(a.t.bits.map((b) => [b.id, b.x]));
      for (let x = 40; x < 260; x += 8) (a.t.brush(x, 688, 480, 0, 1 / 60), a.run(1 / 60));
      a.run(0.3);
      expect(a.t.bits.filter((b) => b.x > was.get(b.id)! + 30).length).toBeGreaterThan(2);
      calm(a);
      expect(a.hits).toEqual([]);
    });
    it("takes what has landed off a box, and leaves its own popcorn", () => {
      const a = tray(), pile = () => a.t.tubs.get("ben")!.pile;
      for (let i = 0; i < 3; i++) pile().land(40 + i * 20, "caramel");
      a.rest();
      const own = pile().pieces.length - 3;
      expect(pile().extra).toHaveLength(3);
      dust(a, ...a.at("ben", 60, -10), 1.5, 26);
      expect(pile().extra).toEqual([]);
      expect(pile().pieces).toHaveLength(own);
      expect(a.t.bits.length).toBeGreaterThan(0);
      calm(a);
    });
    it("makes somebody sneeze when it stays on their face, and then leaves them alone for a while", () => {
      const a = tray(["in", "out", "in", "wait"]);
      dust(a, ...a.at("cam", 60, 102), 0.5);
      expect(a.did).toEqual([]);
      dust(a, ...a.at("cam", 60, 102), 2.5);
      // Their face does it, and the popcorn comes out of it then (`sneeze`).
      expect([a.did, a.achoo]).toEqual([[["cam", "sneezed"]], ["cam"]]);
      dust(a, ...a.at("cam", 60, 102), 3);
      expect(a.did).toHaveLength(2);
    });
    it("makes somebody sneeze whose box is shut or full of kernels as well, with nothing coming out", () => {
      for (const [who, i] of [["ben", 1], ["dee", 3]] as const) {
        const a = tray(["in", "out", "in", "wait"]), had = a.t.tubs.get(who)!.pile.pieces.length;
        dust(a, ...a.at(who, 60, 102), 1.4);
        expect([a.did, a.achoo, a.words], `${i}`).toEqual([[[who, "sneezed"]], [], ["Achoo!"]]);
        expect([a.t.tubs.get(who)!.pile.pieces.length, a.t.bits.length]).toEqual([had, 0]);
        calm(a);
      }
    });
    it("does nothing while it's held still", () => {
      const a = tray();
      for (let i = 0; i < 180; i++) (a.t.brush(...a.at("cam", 60, 102), 0, 0, 1 / 60), a.t.tick(1 / 60));
      expect(a.did).toEqual([]);
    });
  });

  describe("the paddle", () => {
    /** One that Ben threw, right here and going this way. */
    const from = (a: ReturnType<typeof tray>, x: number, y: number, vx: number, vy: number, more: Partial<Bit> = {}) => Object.assign(a.t.hop("ben")!, { x, y, vx, vy, thrown: true, past: null, ...more });
    it("hits back what comes at it, the way it's swung, as a throw from here", () => {
      const a = tray(), b = from(a, 200, 220, 0, 500);
      expect(a.t.bat(200, 250, 190, 260, 700, -900)).toBe(true);
      expect([b.vx > 200, b.vy < -500, b.thrown, b.from]).toEqual([true, true, true, "ben"]);
      calm(a);
    });
    it("can hit somebody with it", () => {
      const a = tray(), [x, y] = a.at("dee", -70, 80);
      from(a, x, y, -200, 0);
      expect(a.t.bat(x - 20, y, x - 60, y, 1500, 0)).toBe(true);
      a.run(0.5);
      expect(a.hits).toEqual(["dee"]);
      calm(a);
    });
    it("goes through nothing it's swung at, however fast", () => {
      const a = tray(), b = from(a, 200, 200, 0, 0);
      expect(a.t.bat(380, 200, 20, 200, 2400, 0)).toBe(true);
      expect(b.vx).toBeGreaterThan(600);
    });
    it("knocks away what's on its way to whoever is looking, so it never hit them, but not what's on its way to somebody else", () => {
      const a = tray(), hit = { x: 60, y: 80, vx: -900, vy: 0 };
      for (const [n, to] of [[1, "ana"], [2, "cam"]] as const) {
        a.t.replay({ of: `dee ${n}`, by: "dee", from: "dee", to, popped: true, flavor: "butter", hit });
        const b = a.t.bits.at(-1)!;
        a.run(0.05);
        expect(a.t.bat(b.x + 10, b.y, b.x - 30, b.y, 900, 0), to).toBe(to === "ana");
        expect([b.fended, b.to, b.of !== null], to).toEqual(to === "ana" ? [true, null, false] : [false, "cam", true]);
      }
      calm(a);
    });
    it("leaves alone what lies there while it's only carried past", () => {
      const a = tray();
      a.litter(4);
      expect(a.t.bat(200, 690, 180, 690, 90, 0)).toBe(false);
    });
  });

  describe("one that's thrown", () => {
    it("hits whoever is in the way once, and bounces off them", () => {
      const a = tray(), had = new Set<string>(), [x, y] = a.at("ben", -2, 80);
      const on = a.t.strike("paddle", x, y, 20, 900, 0, had)!;
      expect(on[0]).toBeLessThan(0);
      expect(a.t.strike("paddle", x, y, 20, 900, 0, had)).toBeNull();
      expect([a.did, a.words]).toEqual([[["ben", "paddle"]], ["Bonk!"]]);
      calm(a);
    });
    it("knocks off a hat when it's thrown hard, and not when it's only dropped", () => {
      for (const [fast, off] of [[500, false], [1200, true]] as const) {
        const a = tray(["in", "in", "in", "in"], ["none", "cap"]), t = a.t.tubs.get("ben")!;
        a.t.strike("scoop", ...a.at("ben", -2, 80), 20, fast, 0, new Set());
        a.run(0.1);
        expect(t.look.off, `${fast}`).toBe(off);
        calm(a);
        expect(t.look.off).toBe(false);
      }
      const a = tray();
      expect(a.t.strike("scoop", ...a.at("ben", -2, 80), 20, 150, 0, new Set())).toBeNull();
      expect(a.did).toEqual([]);
    });
    it("is kept off whoever has a blade or an umbrella up, and nobody else hears of it", () => {
      for (const hand of ["machete", "coconut"] as const) {
        const a = tray(["in", "in", "in", "in"], [], ["none", hand]);
        a.t.use("ben");
        a.run(0.4);
        expect(a.t.strike("duster", ...a.at("ben", -2, 80), 20, 900, 0, new Set()), hand).not.toBeNull();
        expect([a.did, a.words], hand).toEqual([[], []]);
      }
    });
    it("pushes what's loose out of its way, and none of that hits anybody", () => {
      const a = tray();
      a.litter(5);
      expect(a.t.strike("vacuum", 100, 688, 20, 700, 0, new Set())).toBeNull();
      a.run(0.05);
      expect(a.t.bits.some((b) => Math.hypot(b.vx, b.vy) > 60)).toBe(true);
      calm(a);
      expect(a.hits).toEqual([]);
    });
  });

  describe("one that's thrown on another phone", () => {
    const hit = { x: 10, y: 80, vx: 900, vy: -60 };
    it("flies out of the box of whoever threw it, hits the same person, falls, and goes back", () => {
      for (const by of ["ana", null]) for (const tool of TOOLS) {
        const a = tray(["in", "in", "in", "in"], ["none", "none", "none", "cap"]);
        a.t.bring(tool, by, "dee", hit);
        expect(a.t.props).toMatchObject([{ kind: "tool", v: TOOLS.indexOf(tool) }]);
        a.run(1);
        expect([a.words, a.t.tubs.get("dee")!.look.off]).toEqual([["Bonk!"], true]);
        a.run(1);
        expect(a.t.props[0].doing).toBe("lies");
        calm(a);
        // It was never thrown here, so nobody is told about it again.
        expect([a.t.props, a.did, a.hits]).toEqual([[], [], []]);
      }
    });
    it("goes on to the next one it hit", () => {
      const a = tray();
      a.t.bring("paddle", "ana", "cam", hit);
      a.t.bring("paddle", "ana", "ben", hit);
      expect(a.t.props).toHaveLength(1);
      a.run(2);
      expect(a.words).toEqual(["Bonk!", "Bonk!"]);
      calm(a);
    });
    it("isn't there with less motion, or for somebody who isn't here", () => {
      const a = tray();
      a.t.bring("paddle", "ana", "nobody", hit);
      a.t.still = true;
      a.t.bring("paddle", "ana", "ben", hit);
      expect(a.t.props).toEqual([]);
    });
    it("comes down when whoever it was going to hit has left", () => {
      const a = tray();
      a.t.bring("scoop", "ana", "dee", hit);
      a.run(0.05);
      a.t.seat(IDS.slice(0, 3).map((id, i) => seated(id, i, "in")));
      a.run(0.5);
      calm(a);
      expect([a.t.props, a.words]).toEqual([[], []]);
    });
  });
});

describe("a sneeze", () => {
  it("sends a few pieces out of the box, says so, hits nobody, and leaves them lying there", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const said: string[] = [], hits: string[] = [];
      const t = new Toss({ random: seeded(seed), word: (_x, _y, text) => said.push(text), hit: (who) => hits.push(who) });
      const room = seed % 2 ? twoRows() : phone();
      t.seat([...IDS, ...(seed % 2 ? FRONT : [])].map((id, i) => seated(id, i, MOODS[i % 4], i % 3 ? "cap" : "none")));
      t.place(room);
      const before = t.tubs.get("ben")!.pile.pieces.length;
      t.sneeze("ben", seed % 4 < 2 ? 1 : -1);
      expect(said).toEqual(["Achoo!"]);
      expect(t.bits.length).toBe(4);
      expect(t.tubs.get("ben")!.pile.pieces.length).toBe(before - 4);
      let s = 0;
      for (; s < 20 && !t.settled; s += 1 / 60) t.tick(1 / 60);
      expect(s).toBeLessThan(20);
      // None of it went back into the box it came out of.
      expect(t.bits.length, `seed ${seed}`).toBe(4);
      expect(hits).toEqual([]);
      expect(t.tubs.get("ben")!.hat.loose).toBeFalsy();
    }
  });
  it("is only for somebody with popcorn to lose", () => {
    const { t } = start();
    for (const id of ["cam", "dee", "nobody"]) t.sneeze(id, 1);
    expect(t.bits).toEqual([]);
  });
});

describe("where popcorn can't be left lying about", () => {
  /** During a show (web/src/fun.tsx): no ticket, and one piece at a time is tidied away. */
  const during = (hand: Outfit["hand"], seed: number) => {
    const { t, heap } = start(seeded(seed), ["in", "in", "in", "in"], { ...phone(), shelf: null });
    t.seat(IDS.map((id, i) => seated(id, i, "in", "none", false, i ? "none" : hand)));
    t.place({ ...phone(), shelf: null });
    const full = IDS.map((id) => heap(id).length);
    const run = (seconds: number) => {
      for (let i = 1; i <= seconds * 60; i++) {
        t.tick(1 / 60);
        if (i % 16 === 0) t.tidyAway();
      }
    };
    return { t, heap, full, run };
  };
  it("goes back to a box that's short of it, and what's too many is taken away", () => {
    for (const hand of ["torch", "popcorn", "clapperboard", "pizza", "controller", "money"] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const { t, heap, full, run } = during(hand, seed);
        t.use("ana");
        run(9);
        expect(t.bits, `${hand} ${seed}`).toEqual([]);
        IDS.forEach((id, i) => expect(heap(id).length, `${hand} ${seed} ${id}`).toBeGreaterThanOrEqual(full[i]));
      }
  });
  it("leaves nothing once it's been cut in half", () => {
    const { t, run, heap, full } = during("machete", 3);
    t.use("ana");
    for (let i = 0; i < 6; i++) t.sneeze("ben", -1), run(1);
    run(12);
    expect(t.bits).toEqual([]);
    IDS.forEach((id, i) => expect(heap(id).length, id).toBeGreaterThanOrEqual(full[i]));
  });
});
