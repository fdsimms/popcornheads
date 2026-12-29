import { describe, expect, it } from "vitest";
import { listen, onNow, setup } from "./helpers.ts";
import { seeded } from "./seeded.ts";
import { BACKGROUNDS, HOME, LASTS, MOST_WORDS, PLACES, type PlaceId, type Placed, ROOF, ROUND, type Row, type Scene, THINGS, TREE_CRABS, type ThingId, backBy, backgroundIn, backgroundsIn, backgroundsOf, boat, covers, fresh, freshBeside, inFront, keelAt, placeOf, readPlaced, sceneIn, settled, signLines, sizeAt, startWith, stepped, thingFor, thingsFor } from "../../shared/scenery.ts";
import { type Pose, posesOf, rockAt, spinAt } from "../../shared/stir.ts";
import { type Bit, type Room, type Seated, Toss, WIDE } from "../../shared/toss.ts";
import type { Heard } from "../../shared/race.ts";
import type { State } from "../../shared/types.ts";
import { CAMP } from "../../web/src/camp.ts";
import { CANOE, canoeAt, riderAt } from "../../web/src/canoe.ts";

const IDS = THINGS.map((t) => t.id);
/** What's on in these: the season the crab tree and the canoe are from. */
const JUNGLE = { kind: "show", name: "Outlast: The Jungle", season: 1 } as const;
/** What there is for the jungle, and for when nothing is on. */
const CAMPING = thingsFor(JUNGLE).map((t) => t.id), INDOORS = thingsFor(null).map((t) => t.id);
const SHOW = { ...JUNGLE, episodes: 8, to: "now", watched: 5 };
/** What's there from the start, and once they've seen episode 3. The canoe comes with episode 4. */
const CAMPS = backgroundsOf("jungle").map((b) => b.id);
const EARLY: ThingId[] = ["lean-to", "campfire", "palm", "ferns", "camp-sign"], AFTER_3 = CAMPING.filter((id) => id !== "canoe");
/** What there is for the apartment in any season. */
const ROOM: ThingId[] = ["sofa", "clothes-rack", "dress-form", "champagne-cart", "dressing-table", "ring-light", "bouquet"];

describe("what's around everyone on Now", () => {
  const on = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", SHOW);
    return a;
  };
  const put = (more: Partial<Record<keyof Placed, unknown>> = {}) => ({ put: { id: "palm", x: 500, y: -150, flip: false, words: "", ...more } });

  it("is a camp while Outlast is on, and nothing for a show that has none", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide" });
    expect((await a.Ana.state()).scenery).toBeNull();
    const b = await on();
    expect((await b.Ana.state()).scenery).toEqual({ things: startWith(JUNGLE), background: "jungle", backgrounds: CAMPS, offered: CAMPING, later: null });
    // There's as much as there can be from the start, or it'd be nearly empty when a season is unveiled.
    expect(startWith(JUNGLE).map((p) => p.id)).toEqual(CAMPING);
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
    expect(s.scenery!.things.map((p) => p.id)).toEqual(["crab-tree", "lean-to", "canoe", "ferns", "camp-sign", "palm"]);
    expect(s.scenery!.things.at(-1)).toEqual({ id: "palm", x: 200, y: -150, flip: true, words: "" });
    expect((await a.Dee.state()).scenery).toEqual(s.scenery);
    // Taking everything away is up to them too, and so is taking away what's already gone.
    for (const id of [...CAMPING, "palm"]) await a.Dee.post("/api/scenery", { take: id });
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
    expect((await a.Ana.state()).scenery!.offered).toEqual(INDOORS);
    expect(await a.Ben.no("/api/scenery", put())).toBe("That doesn't go with what's on now.");
    const next = (await a.Ana.post("/api/titles", { ...SHOW, season: 2 })).now!.id;
    expect((await a.Ana.state()).scenery).toEqual({ things: [fresh("lean-to"), fresh("ferns"), fresh("camp-sign"), put().put], background: "jungle", backgrounds: CAMPS, offered: EARLY, later: null });
    expect(await a.Ben.no("/api/scenery", put({ id: "crab-tree" }))).toBe("That doesn't go with what's on now.");
    // It's all where it was if they go back to that one.
    await a.Ben.post("/api/scenery", put({ x: 300 }));
    finish(next);
    a.db.prepare("UPDATE titles SET status = 'now' WHERE id = ?").run(now!.id);
    expect((await a.Ana.state()).scenery).toEqual({ ...scenery, things: scenery!.things.map((p) => (p.id === "palm" ? { ...p, x: 300 } : p)) });
  });
  it("is a living room while nothing is on, which is as they left it the next time", async () => {
    const a = await setup(), [ana, ben] = [await onNow(a.Ana), await onNow(a.Ben)];
    await ana.sent(), await ben.sent();
    expect([placeOf(null), INDOORS, CAMPING.filter((id) => INDOORS.includes(id))]).toEqual([HOME, ["couch", "tv", "floor-lamp", "houseplant"], []]);
    // All of it is there from the start, and there's never anything in it to give away.
    expect((await a.Ana.state()).scenery).toEqual({ things: INDOORS.map(fresh), background: "living-room", backgrounds: ["living-room"], offered: INDOORS, later: null });
    expect(await a.Ben.no("/api/scenery", put())).toBe("That doesn't go with what's on now.");
    expect(await a.Ben.post("/api/popcorn/touch", { id: "couch" })).toEqual({ ok: true });
    expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], touched: { id: "couch" }, saved: null }]);
    // It never rains in there.
    expect(await a.Ben.post("/api/popcorn/touch", { id: "rain" })).toEqual({ ok: true });
    expect(await ana.sent()).toEqual([]);
    const tv = { ...fresh("tv"), x: 400, flip: true };
    await a.Ben.post("/api/scenery", { put: tv });
    await a.Cam.post("/api/scenery", { take: "houseplant" });
    const left = (await a.Ana.state()).scenery;
    expect(left).toEqual({ things: [fresh("couch"), fresh("floor-lamp"), tv], background: "living-room", backgrounds: ["living-room"], offered: INDOORS, later: null });
    // The camp has none of it, and neither has what's kept with that for History.
    await a.Ana.post("/api/titles", SHOW);
    expect((await a.Ana.state()).scenery!.things).toEqual(startWith(JUNGLE));
    expect(await a.Ben.no("/api/scenery", { take: "tv" })).toBe("That doesn't go with what's on now.");
    const s = await a.Ana.post("/api/finish");
    expect([s.now, s.scenery, s.history[0].scene!.things]).toEqual([null, left, startWith(JUNGLE)]);
    await Promise.all([ana.close(), ben.close()]);
  });
  it("has the same person go under the lean-to in the rain, and come out of it, on every phone", async () => {
    const a = await on(), ben = await onNow(a.Ben);
    await ben.sent();
    const hears = async (touched: Record<string, unknown>) => (await a.Ana.post("/api/popcorn/touch", touched), (await ben.sent())[0]?.touched);
    expect(await hears({ id: "rain", under: a.ids.Cam })).toEqual({ id: "rain", under: a.ids.Cam });
    expect(await hears({ id: "lean-to", out: 0 })).toEqual({ id: "lean-to", out: 0 });
    expect(await hears({ id: "lean-to", out: 4987412 })).toEqual({ id: "lean-to", out: 4987412 });
    // Only somebody in the group can, and only from the lean-to.
    expect(await hears({ id: "rain", under: "somebody" })).toEqual({ id: "rain" });
    expect(await hears({ id: "lean-to", under: a.ids.Cam, out: "0" })).toEqual({ id: "lean-to" });
    expect(await hears({ id: "palm", under: a.ids.Cam, out: 3 })).toEqual({ id: "palm" });
    await ben.close();
  });
  it("has the background that anyone picked behind it, for everyone, with everything where it was", async () => {
    const a = await on(), [ana, ben] = [await onNow(a.Ana), await onNow(a.Ben)];
    await a.Ben.post("/api/scenery", put());
    const { things } = (await a.Ana.state()).scenery!;
    await ana.sent(), await ben.sent();
    expect((await a.Ben.post("/api/scenery", { background: "beach" })).scenery).toMatchObject({ things, background: "beach" });
    // Everyone who has Now open looks again, and nobody gets a message.
    expect([await ana.sent(), await ben.sent(), a.told("Ana")]).toEqual([[{ by: a.ids.Ben, thrown: [], dressed: true, saved: null }], [], []]);
    expect((await a.Ana.state()).scenery).toMatchObject({ things, background: "beach" });
    for (const background of ["moon", "", null, 4]) expect(await a.Ana.no("/api/scenery", { background })).toBe("Pick a background.");
    expect(await a.Ana.no("/api/scenery", { background: "living-room" })).toBe("That doesn't go with what's on now.");
    // What was finished keeps the one it had, whatever is picked there later.
    const done = await a.Ana.post("/api/finish");
    expect([done.scenery!.background, done.history[0].scene]).toMatchObject(["living-room", { things, background: "beach" }]);
    expect(await a.Ana.no("/api/scenery", { background: "beach" })).toBe("That doesn't go with what's on now.");
    expect((await a.Ana.post("/api/titles", { ...SHOW, season: 2 })).scenery!.background).toBe("beach");
    const s = await a.Cam.post("/api/scenery", { background: "jungle" });
    expect([s.scenery!.background, s.history[0].scene!.background]).toEqual(["jungle", "beach"]);
    await Promise.all([ana.close(), ben.close()]);
  });
  it("doesn't count a background as a change to the things there", async () => {
    const a = await on();
    await a.Ana.post("/api/scenery", { background: "beach" });
    // Or what's drawn later wouldn't go there by itself.
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM scenery").get()).toEqual({ n: 0 });
  });
  it("has a background for everywhere", () => {
    const places: PlaceId[] = [HOME, ...PLACES.map((p) => p.id)];
    for (const place of places) {
      const all = backgroundsOf(place).map((b) => b.id);
      expect(all.length).toBeGreaterThan(0);
      // One that isn't there, or isn't there anymore, is the first.
      expect([null, "moon", ...all].map((id) => backgroundIn(backgroundsOf(place), id))).toEqual([all[0], all[0], ...all]);
    }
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
  /** The night of episode 4, which the canoe waits for. Ben and Cam are there, and Ana and Dee aren't. */
  const missed = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched: 3 });
    await a.agree();
    const night = (await a.Ana.state()).night!.id;
    for (const p of [a.Ana, a.Dee]) await p.post(`/api/nights/${night}/rsvp`, { can: false });
    a.go("2026-12-04T01:40:00Z");
    for (const p of [a.Ben, a.Cam]) await p.post("/api/together/ready", { ready: true, episode: 4, position: 0 });
    if ((await a.Ben.state()).together!.startsAt === null) await a.Ben.post("/api/together/start");
    return a;
  };
  const idsIn = async (p: { state: () => Promise<State> }) => (await p.state()).scenery!.things.map((x) => x.id);
  it("is an apartment or a flooded show in Venice for Emily in Paris, each with its own things, and each from its episode", async () => {
    const PARIS = { kind: "show", name: "Emily in Paris", season: 5, episodes: 12, to: "now" } as const;
    const a = await setup();
    await a.Ana.post("/api/titles", { ...PARIS, watched: 8 });
    const early = await a.Ana.state();
    expect(early.scenery).toMatchObject({ background: "apartment", backgrounds: ["apartment"], offered: ROOM, later: null });
    // Nothing tells of either one.
    for (const word of ["portrait", "venice", "model-in"]) expect(JSON.stringify(early)).not.toContain(word);
    expect(await a.Ana.no("/api/scenery", { background: "venice" })).toBe("Pick a background.");
    const nine = (await a.Ana.post("/api/progress", { watched: 9 })).scenery!;
    expect([nine.backgrounds, nine.things.map((p) => p.id)]).toEqual([["apartment"], ["portrait", "sofa", "clothes-rack", "dress-form"]]);
    await a.Ana.post("/api/progress", { watched: 10 });
    const there = (await a.Ben.post("/api/scenery", { background: "venice" })).scenery!;
    expect([there.background, there.backgrounds, there.things.map((p) => p.id)]).toEqual(["venice", ["apartment", "venice"], ["model-in-red", "model-in-teal", "model-in-yellow", "gondolier"]]);
    expect(await a.Ana.no("/api/scenery", { take: "portrait" })).toBe("Pick something to move or take away.");
    // Moving something there leaves the apartment as it was.
    await a.Ana.post("/api/scenery", { put: { ...fresh("model-in-red"), x: 300 } });
    expect((await a.Ana.post("/api/scenery", { background: "apartment" })).scenery!.things).toEqual(nine.things);
  });
  it("has neither of them from another season of Emily in Paris", () => {
    expect(thingsFor({ kind: "show", name: "Emily in Paris", season: 6 }).map((x) => x.id)).toEqual(ROOM);
    expect(backgroundsIn("paris", 6).map((b) => b.id)).toEqual(["apartment"]);
  });
  it("has what's in the apartment now instead of what was put away, and leaves that in what was finished with it", async () => {
    const PARIS = { kind: "show", name: "Emily in Paris", season: 5, episodes: 12, to: "now", watched: 9 } as const, OLD: Placed[] = (["cafe-table", "street-pigeon"] as const).map(fresh);
    const a = await setup(), ids = async () => (await a.Ana.state()).scenery!.things.map((p) => p.id);
    await a.Ana.post("/api/titles", PARIS);
    const save = (things: Placed[]) => a.db.prepare("INSERT OR REPLACE INTO scenery (group_id, place, things) VALUES (?, 'paris', ?)").run(a.group, JSON.stringify(things));
    // They had moved the table and taken the portrait away, and it stays away.
    save([fresh("bouquet"), ...OLD]);
    expect(await ids()).toEqual(["bouquet", "sofa", "clothes-rack", "dress-form"]);
    // Whoever takes one of them away doesn't get it back.
    await a.Ana.post("/api/scenery", { take: "sofa" });
    expect(await ids()).toEqual(["bouquet", "clothes-rack", "dress-form"]);
    for (const x of [{ put: OLD[0] }, { take: "street-pigeon" }]) expect(await a.Ana.no("/api/scenery", x)).toBe("That doesn't go with what's on now.");
    await a.Ana.post("/api/finish");
    a.db.prepare("UPDATE titles SET scene = ? WHERE scene IS NOT NULL").run(JSON.stringify(OLD));
    expect((await a.Ana.state()).history[0].scene!.things).toEqual(OLD);
  });
  it("keeps what's from an episode until the group has seen it", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched: 2 });
    const s = await a.Ana.state();
    // Nobody is told that there's more to come, either.
    expect(s.scenery).toEqual({ things: EARLY.map(fresh), background: "jungle", backgrounds: CAMPS, offered: EARLY, later: null });
    for (const word of ["crab-tree", "canoe"]) expect(JSON.stringify(s)).not.toContain(word);
    for (const x of [put({ id: "canoe" }), { take: "crab-tree" }]) expect(await a.Ana.no("/api/scenery", x)).toBe("Pick something to move or take away.");
    const three = await a.Ana.post("/api/progress", { watched: 3 });
    expect(three.scenery).toEqual({ things: AFTER_3.map(fresh), background: "jungle", backgrounds: CAMPS, offered: AFTER_3, later: null });
    expect(JSON.stringify(three)).not.toContain("canoe");
    await a.Ana.post("/api/progress", { watched: 4 });
    expect((await a.Ana.state()).scenery).toEqual({ things: startWith(JUNGLE), background: "jungle", backgrounds: CAMPS, offered: CAMPING, later: null });
  });
  it("keeps it from someone who missed that one, until they say they've caught up", async () => {
    const a = await missed();
    // While it's on, it's nobody's yet.
    for (const p of a.everyone) expect(await idsIn(p)).toEqual(AFTER_3);
    a.go("2026-12-04T03:20:00Z");
    await a.Ben.post("/api/progress", { watched: 4 });
    for (const p of [a.Ben, a.Cam]) expect((await p.state()).scenery).toEqual({ things: startWith(JUNGLE), background: "jungle", backgrounds: CAMPS, offered: CAMPING, later: null });
    const { now, scenery } = await a.Dee.state();
    expect([scenery!.things.map((x) => x.id), scenery!.offered, scenery!.later]).toEqual([AFTER_3, AFTER_3, 4]);
    // What Dee changes leaves what Dee can't see where it was.
    await a.Dee.post("/api/scenery", put());
    await a.Dee.post("/api/scenery", { take: "campfire" });
    expect(await idsIn(a.Dee)).toEqual(["crab-tree", "lean-to", "ferns", "camp-sign", "palm"]);
    expect(await idsIn(a.Cam)).toEqual(["crab-tree", "lean-to", "canoe", "ferns", "camp-sign", "palm"]);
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
    const s = await a.Dee.post(`/api/titles/${now!.id}/caught-up`, { episode: 4 });
    expect(s.scenery).toEqual({ things: (await a.Ben.state()).scenery!.things, background: "jungle", backgrounds: CAMPS, offered: CAMPING, later: null });
    // Ana missed it too, and hasn't said anything.
    expect((await a.Ana.state()).scenery!.later).toBe(4);
  });
  it("has nothing on the race's beach that's from after the race", () => {
    // They're drawn there for everybody who can race (web/src/sea.tsx).
    for (const id of ["crab-tree", "palm", "ferns"] as const) expect(thingFor(id).episode ?? 0).toBeLessThanOrEqual(thingFor("canoe").episode!);
  });
  it("keeps the race from someone who hasn't seen that one, as it does the canoe", async () => {
    const a = await missed();
    a.go("2026-12-04T03:20:00Z");
    await a.Ben.post("/api/progress", { watched: 4 });
    const [cam, dee] = [await onNow(a.Cam), await onNow(a.Dee)];
    await cam.sent(), await dee.sent();
    const ben = await listen<Heard>(a.Ben, "/api/race/live");
    // Cam is told that Ben is waiting. Dee's phone isn't told that anything has changed, and can't go there.
    expect([(await a.Cam.state()).atRiver, (await a.Dee.state()).atRiver]).toEqual([[a.ids.Ben], []]);
    expect([(await cam.sent()).length, await dee.sent()]).toEqual([1, []]);
    expect((await a.Dee.call("GET", "/api/race/live")).body.error).toBe("There's nothing to race to right now.");
    for (const what of ["again", "start", "move", "got"]) expect(await a.Dee.no(`/api/race/${what}`)).toBe("There's nothing to race to right now.");
    await a.Dee.post(`/api/titles/${(await a.Dee.state()).now!.id}/caught-up`, { episode: 4 });
    expect((await a.Dee.state()).atRiver).toEqual([a.ids.Ben]);
    await Promise.all([ben.close(), cam.close(), dee.close()]);
  });
  it("pours on every phone when somebody makes it rain, with nothing there to tap", async () => {
    const a = await on(), ana = await onNow(a.Ana);
    for (const id of CAMPING) await a.Ben.post("/api/scenery", { take: id });
    await ana.sent();
    await a.Ben.post("/api/popcorn/touch", { id: "rain" });
    expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], touched: { id: "rain" }, saved: null }]);
    await ana.close();
  });
  it("does the same on every phone when it's tapped, unless it's gone", async () => {
    const a = await on();
    await a.Cam.post("/api/scenery", { take: "palm" });
    const [ana, ben] = [await onNow(a.Ana), await onNow(a.Ben)];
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
  it("puts what's added to the apartment where there's room, whichever are added first", () => {
    const room = startWith({ kind: "show", name: "Emily in Paris", season: 6 }), more = ROOM.filter((id) => !room.some((p) => p.id === id));
    const clear = (things: Placed[]) => Math.max(...things.flatMap((a) => things.filter((b) => b !== a).map((b) => covers(a, b))));
    expect([more.length, clear(room) < 0.02]).toEqual([4, true]);
    for (const a of more) for (const b of more.filter((id) => id !== a)) {
      const one = [...room, freshBeside(a, room)], two = [...one, freshBeside(b, one)];
      expect(clear(two), `${a}, ${b}`).toBeLessThan(0.02);
      // With all of them there isn't room, but none is hidden, and nothing that was there is moved.
      const all = more.filter((id) => id !== a && id !== b).reduce((things, id) => [...things, freshBeside(id, things)], two);
      expect(clear(all), `${a}, ${b}, the rest`).toBeLessThan(0.75);
      expect([all.slice(0, 5), all.map(settled)]).toEqual([two, all]);
    }
  });
  it("puts everything else back in its own spot, whatever is there", () => {
    const camp = startWith(JUNGLE), home = startWith(null);
    for (const things of [camp, home]) for (const { id } of things) expect(freshBeside(id, things.filter((p) => p.id !== id))).toEqual(fresh(id));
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
  it("has a canoe that hides the feet of whoever is in it, however big they are for the picture", () => {
    // Two on a card in History, on a narrow phone and on a wider one, and one by themselves. The last is Now, which has always been as it is.
    for (const [mids, foot, size] of [[[252, 515], 40, 1.95], [[276, 492], 33, 1.56], [[384], 40, 1.95], [[286, 482], 9, 1.4]] as const) {
      const { x, k, lift } = boat(at("canoe", 384, -30), { mids, foot, size }), corner = Math.abs(mids[0] - x) + 44 * size;
      expect(corner).toBeLessThan(172 * k);
      expect(30 + keelAt(corner / (172 * k)) * k).toBeLessThan(foot + lift + 3 * size);
    }
    // On Now it has hardly changed.
    expect(boat(at("canoe", 384, -30), { mids: [287, 481], foot: 9.4, size: 1.4 }).k).toBeLessThan(1.05);
  });
  it("fits in any picture, on its bottom edge", () => {
    expect(sceneIn({ x: 10, bottom: 300, width: 384, height: 236 }, [], false)).toEqual({ x: 10, y: 300, k: 0.5, up: 0, things: [] });
    const wide = sceneIn({ x: 0, bottom: 210, width: 1000, height: 210 }, [], false);
    expect([wide.k, wide.x]).toEqual([0.5, 308]);
  });
  it("goes further back in one piece over the whole of an upright phone", () => {
    const things = [fresh("crab-tree"), fresh("lean-to"), at("canoe", 384, -30)];
    for (const [width, height] of [[320, 532], [393, 723], [430, 862]]) {
      const r = { x: 0, bottom: height, width, height }, flat = sceneIn(r, things, false), whole = sceneIn(r, things, true);
      // As big as ever, just as the group has put it, and everything as much further up.
      expect(whole).toEqual({ ...flat, y: height - whole.up * whole.k, up: whole.up });
      // Between a third and half of it is ground, and the leaves still have something to hang over.
      const ground = (178 + whole.up) * whole.k;
      expect([ground > height / 3, ground < height / 2]).toEqual([true, true]);
    }
    for (const [width, height] of [[1280, 757], [793, 357], [700, 700]]) expect(backBy({ width, height })).toBe(0);
    // Turned slowly, or on a tablet, it never jumps.
    for (let height = 700; height < 1600; height++) expect(Math.abs(backBy({ width: 700, height: height + 1 }) - backBy({ width: 700, height }))).toBeLessThan(4);
  });
  it("has a canoe as much bigger as the boxes are up front, and still clear of everyone beside them", () => {
    const row: Row = { mids: [184, 384, 584], foot: 9, size: 1.2, near: 1.34 };
    const [usual, big] = [boat(at("canoe", 384, -30), { ...row, near: 1 }), boat(at("canoe", 384, -30), row)];
    expect([big.k > usual.k, big.riders, big.x]).toEqual([true, usual.riders, usual.x]);
    expect(584 - 40 * row.size - big.x).toBeGreaterThan(172 * big.k);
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

describe("the canoe, as it goes around", () => {
  const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  /** How far one side of it goes to the left, to the right, up and down. */
  const edges = (d: string) => { const all = numbers(d), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };

  it("is the same shape from every side, and starts and ends as it's drawn", () => {
    const drawn = [CANOE.back, CANOE.front].map((svg) => [...svg.matchAll(/ d="([^"]*)"/g)].map(([, d]) => d));
    expect(Object.values(canoeAt(0))).toEqual(drawn);
    // All the way around, but for a hundredth here and there.
    for (const turn of [360, 720, -720]) expect(Object.values(canoeAt(turn)).flat().map(numbers)).toEqual(drawn.flat().map((d) => numbers(d).map((n) => expect.closeTo(n, 1))));
    let was = canoeAt(0);
    for (let turn = 3; turn <= 720; turn += 3) {
      const now = canoeAt(turn);
      // What turns it writes each of these over the last one, so there have to be as many.
      expect([now.back.length, now.front.length]).toEqual([was.back.length, was.front.length]);
      expect([...now.back, ...now.front].join("")).not.toMatch(/NaN|undefined|Infinity/);
      for (const [a, b] of [[was.back[0], now.back[0]], [was.front[0], now.front[0]]]) for (const [i, e] of edges(b).entries()) expect([turn, i, Math.abs(e - edges(a)[i]) < 12]).toEqual([turn, i, true]);
      was = now;
    }
  });
  it("is narrower end on, but never as thin as a picture of its side would be", () => {
    const wide = (turn: number) => { const [left, right] = edges(canoeAt(turn).front[0]); return right - left; };
    expect(wide(0)).toBeGreaterThan(330);
    expect([wide(90), wide(270)].every((w) => w > 130 && w < 200)).toBe(true);
  });
  it("takes whoever is in it around, one past the other, and leaves both where they were", () => {
    for (const from of [-90, 90]) {
      for (const turn of [0, 720]) expect(riderAt(from, turn, 1)).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0), near: false });
      // Half way around, they've changed places.
      expect(riderAt(from, 180, 1).x).toBeCloseTo(-2 * from);
    }
    for (const turn of [90, 270, 450, 630]) {
      const [a, b] = [riderAt(-90, turn, 1), riderAt(90, turn, 1)], [near, far] = a.near ? [a, b] : [b, a];
      expect([near.near, far.near]).toEqual([true, false]);
      // The one behind is far enough up to be seen over the other.
      expect(near.y - far.y).toBeGreaterThan(20);
    }
  });
});

describe("popcorn in the scenery", () => {
  const PEOPLE = ["ana", "ben", "cam", "dee"];
  const scene = (things: Placed[]): Scene => sceneIn({ x: 0, bottom: 330, width: 390, height: 236 }, things, false);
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
  /** The crabs that are off the tree. */
  const off = (t: Toss) => TREE_CRABS.flatMap((_, i) => (t.isOff(i) ? [i] : []));
  const loose = (t: Toss, i: number) => t.fallen.find((f) => f.key === `tree ${i}`)!.loose;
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
      run(t, 0.35, () => seen.push([b.x, b.y]));
      const fell = off(t).length;
      run(t, 25);
      expect([t.stirring, t.settled]).toEqual([false, true]);
      return { seen, fell };
    };
    const met = path([fresh("crab-tree")]), without = path([]);
    expect(met.fell).toBeGreaterThan(0);
    expect(met.fell).toBeLessThan(TREE_CRABS.length);
    expect(without.fell).toBe(0);
    expect(met.seen).toEqual(without.seen);
  });
  it("drops every crab to the bottom of the page when the tree is shaken, and each gets back to its place", () => {
    for (const flip of [false, true]) {
      // With nothing else for them to land on.
      const t = start([{ ...fresh("crab-tree"), flip }]), room = { ...now([{ ...fresh("crab-tree"), flip }]), shelf: null };
      t.place(room);
      const lay = new Set<number>(), from = new Map<number, [number, number]>(), last = new Map<number, [number, number]>();
      expect(t.touch({ id: "crab-tree" })).toEqual({ id: "crab-tree" });
      run(t, 8, () => {
        for (const i of off(t)) {
          const { x, y, on } = loose(t, i);
          if (!from.has(i)) from.set(i, [x, y]);
          last.set(i, [x, y]);
          expect([i, x > 0 && x < room.w && y < room.floor]).toEqual([i, true]);
          // The picture ends at 330, and the tabs are at 700.
          if (on) (lay.add(i), expect([i, on, room.floor - y < 14]).toEqual([i, "floor", true]));
        }
      });
      expect([lay.size, off(t), t.fallen, t.settled]).toEqual([TREE_CRABS.length, [], [], true]);
      for (const [i, [x, y]] of last) expect([i, Math.hypot(x - from.get(i)![0], y - from.get(i)![1]) < 24]).toEqual([i, true]);
    }
  });
  it("lands them on what's in the way, as it does with everything that's loose", () => {
    const t = start([fresh("crab-tree")]), on = new Set<string | null>();
    t.touch({ id: "crab-tree" });
    run(t, 1.4, () => t.fallen.forEach((f) => on.add(f.loose.on)));
    // The top of the ticket is under the whole tree here.
    expect(on.has("shelf")).toBe(true);
    // The page scrolls, and they go with what they're lying on.
    const lying = off(t).filter((i) => loose(t, i).on === "shelf"), was = lying.map((i) => loose(t, i).y), up = now([fresh("crab-tree")]);
    t.place({ ...up, shelf: { ...up.shelf!, y: up.shelf!.y - 30 } });
    expect(lying.length).toBeGreaterThan(0);
    expect(lying.map((i) => loose(t, i).y)).toEqual(was.map((y) => y - 30));
  });
  it("pours for a while when somebody makes it rain, and a remote stops it", () => {
    const t = start([]);
    expect(t.touch({ id: "rain" })).toEqual({ id: "rain" });
    run(t, 1);
    // Another tap in the middle of it doesn't start it over.
    expect([t.touch({ id: "rain" }), t.stirredFor("rain")! > 0.9]).toEqual([null, true]);
    t.paused = "Cam";
    run(t, LASTS.rain);
    expect(t.stirredFor("rain")! < 1.1).toBe(true);
    t.play();
    run(t, LASTS.rain);
    expect(t.stirredFor("rain")).toBeNull();
    // Everybody still has to dry off, and the fire to catch (rain.test.ts).
    run(t, 4);
    expect(t.settled).toBe(true);
  });
  it("lets a crab be pulled off by hand and taken anywhere on the page, and it falls from there", () => {
    const t = start([fresh("crab-tree")]), i = 9, [, , x, y] = TREE_CRABS[i], [px, py] = spot("crab-tree", x, -y);
    expect([t.crabNear(px + 3, py - 2), t.crabNear(px + 150, py)]).toEqual([i, null]);
    t.pullCrab(i, px, py, 0, false);
    expect(off(t)).toEqual([i]);
    run(t, 0.1);
    t.moveCrab(300, 560, 300);
    run(t, 0.1);
    expect(loose(t, i)).toMatchObject({ x: 300, y: 560 });
    // Everyone has their eyes on it.
    expect(t.tubs.get("ana")!.eyes[0]).toBeGreaterThan(1.5);
    // Shaking the tree doesn't take it out of the hand, nothing settles while it's there, and it's never off the page.
    t.touch({ id: "crab-tree" });
    t.moveCrab(-50, 900, 400);
    run(t, 12);
    expect([t.settled, off(t)]).toEqual([false, [i]]);
    expect([loose(t, i).x > 0, loose(t, i).y < 700]).toEqual([true, true]);
    t.moveCrab(200, 500, 19_000);
    run(t, 0.1);
    expect(t.dropCrab(20_000)).toEqual({ id: "crab-tree", crab: i });
    run(t, 0.1);
    // It was held still, so it falls straight down.
    expect([loose(t, i).x, loose(t, i).y > 503]).toEqual([expect.closeTo(200), true]);
    // One that's lying there can't be picked up again, and neither can a hat.
    run(t, 1);
    expect([loose(t, i).on, t.crabNear(loose(t, i).x, loose(t, i).y)]).toEqual(["floor", null]);
    run(t, 6);
    expect([t.settled, off(t), t.dropCrab(0)]).toEqual([true, [], null]);
    // On another phone it only comes off the tree.
    const other = start([fresh("crab-tree")]);
    other.touch({ id: "crab-tree", crab: i });
    expect(off(other)).toEqual([i]);
  });
  it("flings a crab as hard as a finger does, and never off the page", () => {
    for (const flip of [false, true]) for (const [vx, vy] of [[3000, -900], [-3000, -900], [0, 3000], [2000, 0]]) {
      const t = start([{ ...fresh("crab-tree"), flip }]);
      t.pullCrab(4, 100, 200, 0, true);
      for (let ms = 0; ms <= 80; ms += 16) (t.moveCrab(195 + vx * (ms - 80) / 1000, 300 + vy * (ms - 80) / 1000, ms), t.tick(1 / 60));
      t.dropCrab(84);
      expect(Math.sign(loose(t, 4).vx)).toBe(Math.sign(vx));
      let landed = false;
      run(t, 9, () => {
        if (!t.isOff(4)) return;
        const { x, y, on } = loose(t, 4);
        landed ||= on !== null;
        expect([x > 0, x < 390, y < 700]).toEqual([true, true, true]);
      });
      expect([landed, t.settled]).toEqual([true, true]);
    }
    // When the phone took the finger away, nobody meant to fling it.
    const t = start([fresh("crab-tree")]);
    t.pullCrab(4, 100, 200, 0, true);
    for (let ms = 0; ms <= 80; ms += 16) t.moveCrab(100 + ms * 2, 200, ms);
    t.dropCrab(84, true);
    expect([loose(t, 4).vx, loose(t, 4).vy]).toEqual([0, 0]);
  });
  it("has nowhere for a crab to go back to once the tree has been taken away", () => {
    const t = start([fresh("crab-tree")]);
    t.touch({ id: "crab-tree" });
    run(t, 0.8);
    t.pullCrab(4, 100, 200, 0, true);
    expect(off(t).length).toBe(TREE_CRABS.length);
    t.place(now([]));
    run(t, 1 / 60);
    expect([off(t), t.fallen, t.dropCrab(50)]).toEqual([[], [], null]);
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
  it("gets off the lean-to's roof on the other side when the roof goes to the edge of the page", () => {
    for (const edge of ["left", "right"]) for (let i = 0; i < 20; i++) {
      const [mid] = spot("lean-to", 0, 0), [x0] = spot("lean-to", -ROOF.half, 0), half = mid - x0;
      // Moved until its roof ends at that side of the page.
      const dx = (edge === "left" ? half : 390 - half) - mid, hut = { ...fresh("lean-to") };
      hut.x += dx / (spot("lean-to", 1, 0)[0] - mid) * sizeAt(hut.y);
      const t = start([hut], i), [, y] = spot("lean-to", 0, 230), top = spot("lean-to", 0, ROOF.up)[1];
      const b = drop(t, [mid + dx + (edge === "left" ? -1 : 1) * (i / 19) * half * 0.9, y]);
      run(t, 20);
      expect([edge, i, t.settled, b.y > top]).toEqual([edge, i, true, true]);
    }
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
  it("comes out of the couch when that's tapped, and all of it lands somewhere", () => {
    const t = start([fresh("couch")]), before = t.bits.length;
    expect([t.touch({ id: "couch" }), t.touch({ id: "couch" })]).toEqual([{ id: "couch" }, null]);
    run(t, 0.4);
    expect(t.bits.length).toBe(before + 4);
    run(t, 30);
    expect([t.settled, t.stirredFor("couch")]).toEqual([true, null]);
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
    expect(off(t)).toEqual([]);
    expect(t.bits).toHaveLength(0);
    expect(t.stirring).toBe(true);
    // One can still be pulled off, and it's back on the tree as soon as it's let go of.
    t.pullCrab(4, 100, 200, 0, true);
    t.moveCrab(200, 500, 100);
    run(t, 0.5);
    expect([off(t), loose(t, 4).x, loose(t, 4).turn]).toEqual([[4], 200, 0]);
    expect(t.dropCrab(700)).toEqual({ id: "crab-tree", crab: 4 });
    run(t, 1 / 60);
    expect(off(t)).toEqual([]);
    run(t, 10);
    expect(t.settled).toBe(true);
  });
});

describe("a scene in History", () => {
  const moved = { id: "palm", x: 500, y: -150, flip: false, words: "" };
  const finished = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", SHOW);
    await a.Ana.post("/api/scenery", { put: moved });
    await a.Ana.post("/api/finish");
    return a;
  };
  const past = async (d: { state(): Promise<State> }, season = 1) => (await d.state()).history.find((p) => p.title.season === season)!;

  it("is kept as it was when it was finished, whatever a later season there does", async () => {
    const a = await finished();
    const was = (await past(a.Ben)).scene!;
    expect(was.things.map((p) => p.id)).toEqual([...CAMPING.filter((id) => id !== "palm"), "palm"]);
    await a.Ana.post("/api/titles", { ...SHOW, season: 2, watched: 0 });
    await a.Ana.post("/api/scenery", { take: "palm" });
    expect((await past(a.Ben)).scene).toEqual(was);
  });
  it("is kept for one they stopped, without what's from further than they got", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, watched: 3 });
    await a.Ana.post("/api/finish", { quit: true });
    expect((await past(a.Ana)).scene!.things.map((p) => p.id)).toEqual(AFTER_3);
  });
  it("isn't there for what never had any", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide" });
    await a.Ana.post("/api/finish");
    await a.Ana.post("/api/titles", { ...SHOW, season: 2, to: "past" });
    expect((await a.Ana.state()).history.map((p) => p.scene)).toEqual([null, null]);
  });
});
