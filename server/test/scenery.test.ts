import { describe, expect, it } from "vitest";
import { onNow, setup } from "./helpers.ts";
import { seeded } from "./seeded.ts";
import { LASTS, MOST_WORDS, PLACES, type Placed, ROOF, ROUND, type Row, type Scene, THINGS, TREE_CRABS, type ThingId, boat, fresh, inFront, placeOf, readPlaced, sceneIn, settled, signLines, sizeAt, startWith, stepped, thingsFor } from "../../shared/scenery.ts";
import { type Drop, type Pose, REST, crabAt, crabLasts, posesOf, rockAt, spinAt } from "../../shared/stir.ts";
import { type Bit, type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import type { State } from "../../shared/types.ts";
import { CAMP } from "../../web/src/camp.ts";

const IDS = THINGS.map((t) => t.id);
/** What's on in these: the season the crab tree and the canoe are from. */
const JUNGLE = { kind: "show", name: "Outlast: The Jungle", season: 1 } as const;
const SHOW = { ...JUNGLE, episodes: 8, to: "now", watched: 5 };

describe("what's around everyone on Now", () => {
  const on = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", SHOW);
    return a;
  };
  const put = (more: Partial<Record<keyof Placed, unknown>> = {}) => ({ put: { id: "palm", x: 500, y: -150, flip: false, words: "", ...more } });

  it("is a camp while Outlast is on, and nothing for a show that has none", async () => {
    const a = await setup();
    expect((await a.Ana.state()).scenery).toBeNull();
    await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide" });
    expect((await a.Ana.state()).scenery).toBeNull();
    const b = await on();
    expect((await b.Ana.state()).scenery).toEqual({ things: startWith(JUNGLE), offered: IDS, later: null });
    expect(startWith(JUNGLE).map((p) => p.id)).toEqual(["crab-tree", "lean-to", "canoe", "campfire"]);
    expect([placeOf(JUNGLE), placeOf({ kind: "show", name: "OUTLAST the jungle" }), placeOf({ kind: "show", name: "Outlast" }), placeOf({ kind: "game", name: JUNGLE.name })]).toEqual(["jungle", "jungle", null, null]);
  });
  it("can be changed by anyone, for everyone, one thing at a time", async () => {
    const a = await on(), [ana, cam] = [await onNow(a.Ana), await onNow(a.Cam)];
    await ana.sent(), await cam.sent();
    await a.Ben.post("/api/scenery", put());
    // Everyone who has Now open looks again, and nobody gets a message.
    for (const x of [ana, cam]) expect(await x.sent()).toEqual([{ by: a.ids.Ben, thrown: [], dressed: true, saved: null }]);
    expect(a.told("Ana")).toEqual([]);
    await a.Cam.post("/api/scenery", { take: "campfire" });
    const s = await a.Ana.post("/api/scenery", put({ x: 200, flip: true }));
    expect(s.scenery!.things.map((p) => p.id)).toEqual(["crab-tree", "lean-to", "canoe", "palm"]);
    expect(s.scenery!.things.at(-1)).toEqual({ id: "palm", x: 200, y: -150, flip: true, words: "" });
    expect((await a.Dee.state()).scenery).toEqual(s.scenery);
    // Taking everything away is up to them too, and so is taking away what's already gone.
    for (const id of [...IDS, "palm"]) await a.Dee.post("/api/scenery", { take: id });
    expect((await a.Ana.state()).scenery!.things).toEqual([]);
    await Promise.all([ana.close(), cam.close()]);
  });
  it("is still there for the next season in the same place, but for what was only from the last one", async () => {
    const a = await on();
    await a.Ben.post("/api/scenery", put());
    await a.Ben.post("/api/scenery", { take: "campfire" });
    const { now, scenery } = await a.Ana.state();
    const finish = (id: string) => a.db.prepare("UPDATE titles SET status = 'done' WHERE id = ?").run(id);
    finish(now!.id);
    expect((await a.Ana.state()).scenery).toBeNull();
    expect(await a.Ben.no("/api/scenery", put())).toBe("That doesn't go with what's on now.");
    const next = (await a.Ana.post("/api/titles", { ...SHOW, season: 2 })).now!.id;
    expect((await a.Ana.state()).scenery).toEqual({ things: [fresh("lean-to"), put().put], offered: ["lean-to", "campfire", "palm", "ferns", "camp-sign"], later: null });
    expect(await a.Ben.no("/api/scenery", put({ id: "crab-tree" }))).toBe("That doesn't go with what's on now.");
    // It's all where it was if they go back to that one.
    await a.Ben.post("/api/scenery", put({ x: 300 }));
    finish(next);
    a.db.prepare("UPDATE titles SET status = 'now' WHERE id = ?").run(now!.id);
    expect((await a.Ana.state()).scenery).toEqual({ ...scenery, things: scenery!.things.map((p) => (p.id === "palm" ? { ...p, x: 300 } : p)) });
  });
  it("isn't there for a season somewhere else, until that place is drawn", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, name: "Outlast" });
    expect((await a.Ana.state()).scenery).toBeNull();
    expect(await a.Ana.no("/api/scenery", { take: "campfire" })).toBe("That doesn't go with what's on now.");
    // What suits the show anywhere is ready for that, and nothing else is.
    expect([THINGS.filter((x) => x.from === "outlast").map((x) => x.id), thingsFor({ ...JUNGLE, season: null }).map((x) => x.id)]).toEqual([["lean-to", "campfire", "camp-sign"], ["lean-to", "campfire", "palm", "ferns", "camp-sign"]]);
    // An episode only means something with its season, and a season only in one place.
    for (const x of THINGS) if ("season" in x || "episode" in x) expect(["season" in x, PLACES.some((p) => p.id === x.from)]).toEqual([true, true]);
  });
  it("only takes what makes sense, and puts it where it can really go", async () => {
    const a = await on();
    for (const x of [{}, { take: "anvil" }, { put: null }, put({ id: "anvil" }), put({ x: "5" }), put({ y: null }), put({ flip: 1 }), put({ words: 4 })]) expect(await a.Ana.no("/api/scenery", x)).toBe("Pick something to move or take away.");
    const last = async (x: object) => (await a.Ana.post("/api/scenery", x)).scenery!.things.at(-1)!;
    expect(await last(put({ x: 9000, y: 9000, words: "Hello" }))).toEqual({ id: "palm", x: 738, y: -96, flip: false, words: "" });
    expect((await last(put({ id: "camp-sign", words: "  Camp   Snacks and more " }))).words).toBe("Camp Snacks an");
    expect((await last(put({ id: "camp-sign", words: "🦀".repeat(20) }))).words).toBe("🦀".repeat(MOST_WORDS));
    expect((await a.device().call("POST", "/api/scenery", put())).status).toBe(401);
  });
  /** The night of episode 5, which the crab tree and the canoe wait for. Ben and Cam are there, and Ana and Dee aren't. */
  const missed = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched: 4 });
    await a.agree();
    const night = (await a.Ana.state()).night!.id;
    for (const p of [a.Ana, a.Dee]) await p.post(`/api/nights/${night}/rsvp`, { can: false });
    a.go("2026-12-04T01:40:00Z");
    for (const p of [a.Ben, a.Cam]) await p.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    if ((await a.Ben.state()).together!.startsAt === null) await a.Ben.post("/api/together/start");
    return a;
  };
  const idsIn = async (p: { state: () => Promise<State> }) => (await p.state()).scenery!.things.map((x) => x.id);
  it("keeps what's from an episode until the group has seen it", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched: 4 });
    const s = await a.Ana.state();
    // Nobody is told that there's more to come, either.
    expect(s.scenery).toEqual({ things: [fresh("lean-to"), fresh("campfire")], offered: ["lean-to", "campfire", "palm", "ferns", "camp-sign"], later: null });
    for (const word of ["crab-tree", "canoe"]) expect(JSON.stringify(s)).not.toContain(word);
    for (const x of [put({ id: "canoe" }), { take: "crab-tree" }]) expect(await a.Ana.no("/api/scenery", x)).toBe("Pick something to move or take away.");
    await a.Ana.post("/api/progress", { watched: 5 });
    expect((await a.Ana.state()).scenery).toEqual({ things: startWith(JUNGLE), offered: IDS, later: null });
  });
  it("keeps it from someone who missed that one, until they say they've caught up", async () => {
    const a = await missed();
    // While it's on, it's nobody's yet.
    for (const p of a.everyone) expect(await idsIn(p)).toEqual(["lean-to", "campfire"]);
    a.go("2026-12-04T03:20:00Z");
    await a.Ben.post("/api/progress", { watched: 5 });
    for (const p of [a.Ben, a.Cam]) expect((await p.state()).scenery).toEqual({ things: startWith(JUNGLE), offered: IDS, later: null });
    const { now, scenery } = await a.Dee.state();
    expect([scenery!.things.map((x) => x.id), scenery!.offered, scenery!.later]).toEqual([["lean-to", "campfire"], ["lean-to", "campfire", "palm", "ferns", "camp-sign"], 5]);
    // What Dee changes leaves what Dee can't see where it was.
    await a.Dee.post("/api/scenery", put());
    await a.Dee.post("/api/scenery", { take: "campfire" });
    expect(await idsIn(a.Dee)).toEqual(["lean-to", "palm"]);
    expect(await idsIn(a.Cam)).toEqual(["crab-tree", "lean-to", "canoe", "palm"]);
    // Dee's phone isn't told that somebody rocked a canoe, and can't rock one.
    const [cam, dee] = [await onNow(a.Cam), await onNow(a.Dee)];
    await cam.sent(), await dee.sent();
    await a.Ben.post("/api/popcorn/touch", { id: "canoe" });
    expect([(await cam.sent()).length, await dee.sent()]).toEqual([1, []]);
    await a.Dee.post("/api/popcorn/touch", { id: "canoe" });
    expect(await cam.sent()).toEqual([]);
    await a.Ben.post("/api/popcorn/touch", { id: "palm" });
    expect([(await cam.sent()).length, (await dee.sent()).length]).toEqual([1, 1]);
    await Promise.all([cam.close(), dee.close()]);
    const s = await a.Dee.post(`/api/titles/${now!.id}/caught-up`, { episode: 5 });
    expect(s.scenery).toEqual({ things: (await a.Ben.state()).scenery!.things, offered: IDS, later: null });
    // Ana missed it too, and hasn't said anything.
    expect((await a.Ana.state()).scenery!.later).toBe(5);
  });
  it("does the same on every phone when it's tapped, unless it's gone", async () => {
    const a = await on(), [ana, ben] = [await onNow(a.Ana), await onNow(a.Ben)];
    await ana.sent(), await ben.sent();
    expect(await a.Ben.post("/api/popcorn/touch", { id: "canoe" })).toEqual({ ok: true });
    expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], touched: { id: "canoe" }, saved: null }]);
    expect(await ben.sent()).toEqual([]);
    expect(await a.Ben.post("/api/popcorn/touch", { id: "palm" })).toEqual({ ok: true });
    for (const x of [{ id: "anvil" }, {}, { id: "crab-tree", crab: 99 }, { id: "crab-tree", crab: "1" }, { id: "canoe", crab: 1 }]) expect(await a.Ben.no("/api/popcorn/touch", x)).toBe("Tap something that's there.");
    expect(await ana.sent()).toEqual([]);
    // One crab that was pulled off its tree, and a canoe that was tapped again while it rocked.
    for (const touched of [{ id: "crab-tree", crab: 3 }, { id: "canoe", round: true }]) {
      await a.Ben.post("/api/popcorn/touch", { ...touched, more: "than that" });
      expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], touched, saved: null }]);
    }
    await Promise.all([ana.close(), ben.close()]);
  });
});

describe("where things go", () => {
  const at = (id: ThingId, x: number, y: number): Placed => ({ ...fresh(id), x, y });
  it("keeps everything but the canoe behind the boxes", () => {
    for (const id of IDS) for (let y = -500; y <= 200; y += 7) for (const x of [-400, 100, 2000]) {
      const p = settled(at(id, x, y));
      expect(settled(p)).toEqual(p);
      expect(p.x).toBeGreaterThanOrEqual(30);
      expect(p.x).toBeLessThanOrEqual(738);
      if (id !== "canoe") expect(inFront(p)).toBe(false);
    }
    expect([inFront(settled(at("canoe", 300, -60))), inFront(settled(at("canoe", 300, -90)))]).toEqual([true, false]);
    for (const id of IDS) expect(settled(fresh(id))).toEqual(fresh(id));
  });
  it("takes the canoe past the boxes and back with the arrow keys", () => {
    let p = settled(at("canoe", 300, -300));
    const seen = new Set<boolean>();
    for (let i = 0; i < 12; i++) seen.add(inFront((p = stepped(p, 0, 16))));
    expect([p.y, inFront(p), seen.size]).toEqual([-26, true, 2]);
    for (let i = 0; i < 12; i++) p = stepped(p, 0, -16);
    expect(p.y).toBe(-182);
    expect(stepped(at("palm", 300, -96), 0, 16).y).toBe(-96);
  });
  it("stops the canoe between two people, clear of everyone beside them, with their mouths over its side", () => {
    // Boxes as they are on a phone, on a narrow one, on a wide window, and with a group of three or nine.
    for (const [n, size, foot] of [[4, 1.07, 9], [5, 1.02, 9], [5, 0.98, 12], [3, 1.35, 6], [9, 0.55, 8], [2, 1.35, 6]] as const) {
      const row: Row = { mids: Array.from({ length: n }, (_, i) => (WIDE / n + 640 / n) * (i + 0.5)), foot, size };
      for (let x = 30; x <= 738; x += 59) for (const y of [-58, -40, -26]) {
        const { x: mid, k, riders: [l, r], lift } = boat(at("canoe", x, y), row);
        expect([r - l, mid]).toEqual([1, (row.mids[l] + row.mids[r]) / 2]);
        expect(k).toBeGreaterThan(0);
        expect(lift).toBeGreaterThanOrEqual(0);
        // Its side is under the mouth of whoever is in it.
        expect(y * -1 + 54 * k).toBeLessThanOrEqual(foot + lift + 24 * size + 0.001);
        for (const [i, m] of row.mids.entries()) if (i !== l && i !== r) expect(Math.abs(m - mid) - 172 * k).toBeGreaterThan(0);
      }
    }
    expect(boat(at("canoe", 300, -30), { mids: [384], foot: 9, size: 1 }).riders).toEqual([0]);
  });
  it("fits in any picture, on its bottom edge", () => {
    expect(sceneIn({ x: 10, bottom: 300, width: 384, height: 236 }, [])).toEqual({ x: 10, y: 300, k: 0.5, things: [] });
    const wide = sceneIn({ x: 0, bottom: 210, width: 1000, height: 210 }, []);
    expect([wide.k, wide.x]).toEqual([0.5, 308]);
  });
  it("writes a sign in one line or two", () => {
    expect(["Camp", "Camp Snacks", "Oh no a crab", "Nomansland", ""].map(signLines)).toEqual([["Camp"], ["Camp", "Snacks"], ["Oh no", "a crab"], ["Nomansland"], [""]]);
    expect(readPlaced(fresh("camp-sign"))).toEqual(fresh("camp-sign"));
  });
});

describe("how it moves", () => {
  const far = (a: Pose, b: Pose) => Math.max(Math.abs(a.x - b.x) / 12, Math.abs(a.y - b.y) / 16, Math.abs(a.turn - b.turn) / 24, Math.abs(a.lean - b.lean) / 12);
  it("starts and ends as it was, and never jumps", () => {
    for (const id of IDS) {
      const rest = posesOf(id, null);
      expect(posesOf(id, LASTS[id])).toEqual(rest);
      for (const [i, [part]] of rest.entries()) {
        // The new coconut grows where the old one was, once that's out of sight.
        const pose = (s: number) => posesOf(id, s)[i][1];
        for (let s = 0; s < LASTS[id]; s += 1 / 60) if (pose(s).shows > 0.05 && pose(s + 1 / 60).wide > 0.05) expect([id, part, s, far(pose(s), pose(s + 1 / 60)) < 1]).toEqual([id, part, s, true]);
      }
    }
    const drops: (Drop | null)[] = [null, { x: 40, y: -30, vx: 0, vy: 0 }, { x: 420, y: 10, vx: 300, vy: -700 }, { x: -60, y: 400, vx: 0, vy: 200 }];
    for (const [i] of TREE_CRABS.entries()) for (const d of drops) {
      const all = crabLasts(i, d);
      expect([crabAt(i, -1, d), crabAt(i, 0, d), crabAt(i, all, d)]).toEqual([REST, REST, REST]);
      for (let s = 0.001; s < all; s += 1 / 60) expect([i, s, far(crabAt(i, s, d), crabAt(i, s + 1 / 60, d)) < 1.3]).toEqual([i, s, true]);
      // It starts where it was let go.
      expect(crabAt(i, 0.0001, d)).toMatchObject({ x: expect.closeTo(d?.x ?? 0, 0), y: expect.closeTo(d?.y ?? 0, 0) });
    }
    expect([spinAt(0, 1), spinAt(ROUND, 1), spinAt(null, 1)]).toEqual(Array(3).fill({ x: 0, y: 0, turn: 0 }));
    expect([spinAt(1.7, 1).x > 90, spinAt(1.7, -1).x < -90, spinAt(ROUND - 0.001, 1).turn > 719]).toEqual([true, true, true]);
    for (let s = 0; s < LASTS.canoe + 0.1; s += 1 / 60) expect(Math.abs(rockAt(s) - rockAt(s + 1 / 60))).toBeLessThan(1.5);
    expect([rockAt(null), rockAt(0), rockAt(LASTS.canoe), Math.abs(rockAt(0.2)) > 4]).toEqual([0, 0, 0, true]);
  });
  it("has a drawing for everything, with the parts that move in it", () => {
    expect(Object.keys(CAMP).sort()).toEqual([...IDS].sort());
    for (const id of IDS) {
      const { svg, back = "" } = CAMP[id];
      // A page doesn't allow a style in a drawing.
      expect(svg + back).not.toMatch(/style=|NaN|undefined/);
      // The board of a sign is put on it with what it says (scenery.tsx).
      for (const [part] of posesOf(id, null)) if (part !== "hangs") expect([id, part, svg.includes(`class="${part}"`)]).toEqual([id, part, true]);
    }
    expect(CAMP["crab-tree"].svg.split('class="crawl"')).toHaveLength(TREE_CRABS.length + 1);
    expect(CAMP.canoe.svg).toContain('class="spins"');
    expect(CAMP.canoe.back).toContain('class="spins"');
  });
});

describe("popcorn in the scenery", () => {
  const PEOPLE = ["ana", "ben", "cam", "dee"];
  const scene = (things: Placed[]): Scene => sceneIn({ x: 0, bottom: 330, width: 390, height: 236 }, things);
  const now = (things: Placed[]): Room => ({
    w: 390, floor: 700, shelf: { y: 420, left: 26, right: 364 },
    boxes: new Map(PEOPLE.map((id, i) => [id, { x: 45 + i * 79, y: 590, k: 64 / WIDE }])),
    scenery: scene(things),
  });
  const start = (things: Placed[] = startWith(JUNGLE), seed = 1) => {
    const t = new Toss({ random: seeded(seed), hit: () => {} });
    t.catches = 0;
    t.seat(PEOPLE.map((id): Seated => ({ id, shape: "big", flavor: "butter", hat: "none", body: "box", print: "plain", face: "none", hand: "none", mood: "out" })));
    t.place(now(things));
    return t;
  };
  const moved = (p: Pose) => p.x !== 0 || p.y !== 0;
  const run = (t: Toss, seconds: number, each?: () => void) => { for (let s = 0; s < seconds; s += 1 / 60) (t.tick(1 / 60), each?.()); };
  /** A place on something in the scenery, on the page. */
  const spot = (id: ThingId, x: number, up: number): [number, number] => {
    const s = scene([]), p = fresh(id), k = s.k * sizeAt(p.y);
    return [s.x + p.x * s.k + x * k, s.y + p.y * s.k - up * k];
  };
  const drop = (t: Toss, [x, y]: [number, number], v: [number, number] = [0, 0], popped = true) => {
    const b: Bit = t["add"](popped, "butter", x, y);
    Object.assign(b, { vx: v[0], vy: v[1] });
    return b;
  };

  it("knocks crabs off the tree, and flies on as if they weren't there", () => {
    const path = (things: Placed[]) => {
      const t = start(things), [x, y] = spot("crab-tree", -60, 146), b = drop(t, [x - 60, y], [700, -60]), seen: number[][] = [];
      let off = 0;
      run(t, 0.35, () => (seen.push([b.x, b.y]), (off = Math.max(off, TREE_CRABS.filter((_, i) => moved(t.crabPose(i))).length))));
      run(t, 25);
      expect([t.stirring, t.settled]).toEqual([false, true]);
      return { seen, off };
    };
    const met = path([fresh("crab-tree")]), without = path([]);
    expect(met.off).toBeGreaterThan(0);
    expect(met.off).toBeLessThan(TREE_CRABS.length);
    expect(without.off).toBe(0);
    expect(met.seen).toEqual(without.seen);
  });
  it("lets a crab be pulled off by hand, and it makes its own way back", () => {
    const t = start([fresh("crab-tree")]), i = 9, [, , x, y] = TREE_CRABS[i], [px, py] = spot("crab-tree", x, -y);
    expect([t.crabNear(px + 3, py - 2), t.crabNear(px + 150, py)]).toEqual([i, null]);
    t.pullCrab(i, px, py, 0, false);
    run(t, 0.1);
    t.moveCrab(px + 60, py - 40, 300);
    // It's drawn in front of everything for as long as it's held, and not on the tree.
    expect([t.crabPose(i).shows, t.crabPose(i, true).shows]).toEqual([0, 1]);
    const k = scene([]).k * sizeAt(fresh("crab-tree").y);
    expect([t.crabPose(i, true).x * k, t.crabPose(i, true).y * k]).toEqual([expect.closeTo(60), expect.closeTo(-40)]);
    // Shaking the tree doesn't take it out of the hand, and nothing settles while it's there.
    t.touch({ id: "crab-tree" });
    run(t, 12);
    expect([t.settled, t.crabPose(i).shows]).toEqual([false, 0]);
    expect(t.dropCrab(20_000)).toEqual({ id: "crab-tree", crab: i });
    expect(t.crabPose(i)).toMatchObject({ shows: 1 });
    run(t, 0.3);
    expect(moved(t.crabPose(i))).toBe(true);
    run(t, 8);
    expect([t.settled, t.crabPose(i), t.dropCrab(0)]).toEqual([true, REST, null]);
    // On another phone it only comes off the tree.
    const other = start([fresh("crab-tree")]);
    other.touch({ id: "crab-tree", crab: i });
    run(other, 0.2);
    expect(TREE_CRABS.map((_, j) => moved(other.crabPose(j))).flatMap((m, j) => (m ? [j] : []))).toEqual([i]);
  });
  it("keeps a crab in the picture, however hard it's flung", () => {
    for (const flip of [false, true]) for (const [vx, vy] of [[3000, -900], [-3000, -900], [0, 3000], [2000, 0]]) {
      const s = scene([]), t = start([{ ...fresh("crab-tree"), flip }]);
      t.pullCrab(4, 100, 200, 0, true);
      for (let ms = 0; ms <= 80; ms += 16) (t.moveCrab(195 + vx * (ms - 80) / 1000, 200 + vy * (ms - 80) / 1000, ms), t.tick(1 / 60));
      t.dropCrab(84);
      const tree = fresh("crab-tree"), k = s.k * sizeAt(tree.y), way = flip ? -1 : 1;
      run(t, 9, () => {
        const at = s.x + tree.x * s.k + (TREE_CRABS[4][2] + t.crabPose(4).x) * way * k;
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThanOrEqual(390);
      });
      expect(t.settled).toBe(true);
    }
  });
  it("rocks the canoe, and sends it around when it's tapped again before that's over", () => {
    const t = start();
    expect(t.touch({ id: "canoe" })).toEqual({ id: "canoe" });
    run(t, 0.5);
    expect(t.roundFor()).toBeNull();
    expect(t.touch({ id: "canoe" })).toEqual({ id: "canoe", round: true });
    run(t, 2.5);
    // It's still going around, and there's no hurrying it.
    expect([t.stirredFor("canoe"), t.roundFor()]).toEqual([null, expect.closeTo(2.5, 1)]);
    expect(t.touch({ id: "canoe" })).toBeNull();
    run(t, ROUND);
    expect(t.settled).toBe(true);
    expect(t.touch({ id: "canoe" })).toEqual({ id: "canoe" });
    // A phone that's told it went around has it go around, even if it's not rocking there anymore.
    const other = start();
    other.touch({ id: "canoe", round: true });
    run(other, 0.5);
    expect(other.roundFor()).toBeGreaterThan(0.4);
  });
  it("leaves the crabs alone when it only rolls past", () => {
    const t = start([fresh("crab-tree")]), [x, y] = spot("crab-tree", 8, 146);
    drop(t, [x, y], [20, 0]);
    run(t, 0.1);
    expect(t.stirring).toBe(false);
  });
  it("bounces off the lean-to, and none is ever left lying on it", () => {
    const top = spot("lean-to", 0, ROOF.up)[1];
    for (let i = 0; i < 40; i++) {
      const t = start([fresh("lean-to")], i), b = drop(t, spot("lean-to", (i / 39 - 0.5) * 200, 230));
      let highest = 0, bounced = false;
      run(t, 20, () => { if (b.vy < -100) bounced = true; if (bounced) highest = Math.max(highest, top - b.y); });
      expect([i, bounced]).toEqual([i, true]);
      expect(t.settled).toBe(true);
      expect(t.bits.filter((x) => Math.abs(x.y + t.radius(x) - top) < 4)).toEqual([]);
    }
    // While its roof is on the ground, what falls goes past.
    const t = start([fresh("lean-to")]);
    t.touch({ id: "lean-to" });
    run(t, 0.6);
    const b = drop(t, spot("lean-to", 0, 190));
    let up = false;
    run(t, 0.4, () => { if (b.y < top + 30 && b.vy < 0) up = true; });
    expect(up).toBe(false);
  });
  it("pops when it's a kernel that lands in the campfire, and the campfire pops some of its own", () => {
    const t = start([fresh("campfire")]), b = drop(t, spot("campfire", 0, 90), [0, 0], false);
    expect(b.popped).toBe(false);
    run(t, 1.2);
    expect(b.popped).toBe(true);
    const u = start([fresh("campfire")]);
    const before = u.bits.length;
    expect(u.touch({ id: "campfire" })).toEqual({ id: "campfire" });
    // Another tap in the middle of it does nothing, so there's no need to tell anyone.
    expect(u.touch({ id: "campfire" })).toBeNull();
    run(u, 0.6);
    expect(u.bits.length).toBe(before + 4);
    run(u, 30);
    expect(u.settled).toBe(true);
  });
  it("stands still while a remote has everything paused, and a tap starts it all again", () => {
    const t = start();
    t.touch({ id: "canoe" });
    run(t, 1);
    const at = t.stirredFor("canoe");
    t.paused = "ana";
    run(t, 1);
    expect(t.stirredFor("canoe")).toBe(at);
    expect(t.touch({ id: "canoe" })).toEqual({ id: "canoe", round: true });
    expect(t.paused).toBeNull();
    run(t, LASTS.canoe);
    expect(t.stirredFor("canoe")).toBeNull();
  });
  it("doesn't move at all for someone who asked for less motion", () => {
    const t = start();
    t.still = true;
    for (const id of IDS) t.touch({ id });
    run(t, 0.5);
    for (const id of IDS) expect(t.stirredFor(id)).toBeNull();
    expect(TREE_CRABS.some((_, i) => moved(t.crabPose(i)))).toBe(false);
    expect(t.bits).toHaveLength(0);
    expect(t.stirring).toBe(true);
    run(t, 10);
    expect(t.settled).toBe(true);
  });
});
