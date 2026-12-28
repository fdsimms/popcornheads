import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { setup } from "./helpers.ts";
import { MIGRATIONS, openDb } from "../src/db.ts";
import { type Placed, TALL, PLACES, backgroundsOf, goesIn, isAway, THINGS, WIDE, fresh, startWith } from "../../shared/scenery.ts";
import { COMES_UP, KNOCKING, KNOCKS, lookAt, partsOf, planOf } from "../../shared/unveil.ts";
import { ACROSS, DRAPE, VALANCE, WAYS } from "../../web/src/ways.ts";

const SHOW = { kind: "show", name: "Outlast: The Jungle", season: 1, episodes: 8, to: "now", watched: 0 };
const EARLY = ["lean-to", "campfire", "palm", "ferns", "camp-sign"];

describe("unveiling what's on", () => {
  const on = async (more: object = {}) => {
    const a = await setup();
    expect((await a.Ana.state()).unveil).toBeNull();
    const title = (await a.Ana.post("/api/titles", { ...SHOW, ...more })).now!.id;
    /** Unveils it, or looks at what's new, as the app does: with what was there. */
    const saw = async (p: typeof a.Ana) => p.post("/api/unveiled", { title, things: (await p.state()).scenery?.things.map((x) => x.id) ?? [] });
    return { ...a, title, saw };
  };
  const put = (id: string) => ({ put: { ...fresh("palm"), id } });

  it("is up to each person, and nobody hears about the others", async () => {
    const a = await on();
    for (const p of a.everyone) expect((await p.state()).unveil).toEqual({ covered: true, fresh: [] });
    expect((await a.saw(a.Ben)).unveil).toEqual({ covered: false, fresh: [] });
    for (const p of [a.Ana, a.Cam, a.Dee]) expect((await p.state()).unveil).toEqual({ covered: true, fresh: [] });
    expect(a.told("Ana").filter((x) => !x.startsWith("Get the drawings"))).toEqual([]);
    expect((await a.device().call("POST", "/api/unveiled", { title: a.title, things: [] })).status).toBe(401);
  });
  it("is for anything that's put on, with scenery or without, and again for its next season", async () => {
    const a = await on({ name: "Low Tide" });
    expect((await a.Ana.state()).unveil).toEqual({ covered: true, fresh: [] });
    expect((await a.saw(a.Ana)).unveil).toEqual({ covered: false, fresh: [] });
    expect((await a.Ana.post("/api/finish")).unveil).toBeNull();
    const s = await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide", season: 2 });
    expect(s.unveil).toEqual({ covered: true, fresh: [] });
    // One that was on before says nothing about this one, and neither does something that isn't there.
    expect((await a.saw(a.Ana)).unveil!.covered).toBe(true);
    expect((await a.Ana.post("/api/unveiled", {})).unveil!.covered).toBe(true);
  });
  it("has whatever is put there later come up for everyone but whoever put it there", async () => {
    const a = await on();
    await a.Ben.post("/api/scenery", { take: "palm" });
    for (const p of [a.Ana, a.Ben]) await a.saw(p);
    await a.Ben.post("/api/scenery", put("palm"));
    expect((await a.Ben.state()).unveil!.fresh).toEqual([]);
    expect((await a.Ana.state()).unveil!.fresh).toEqual(["palm"]);
    // Cam hasn't unveiled any of it yet, so all of it comes up then.
    expect((await a.Cam.state()).unveil).toEqual({ covered: true, fresh: [] });
    expect((await a.saw(a.Ana)).unveil!.fresh).toEqual([]);
    // Moving it isn't news.
    await a.Ben.post("/api/scenery", { put: { ...fresh("palm"), x: 200 } });
    expect((await a.Ana.state()).unveil!.fresh).toEqual([]);
  });
  it("never tells of something from an episode somebody hasn't seen", async () => {
    const a = await on({ watched: 2 });
    // Even a phone that says it was there doesn't have it kept as seen.
    const s = await a.Ana.post("/api/unveiled", { title: a.title, things: [...EARLY, "crab-tree", "canoe", "anvil"] });
    expect(s.unveil).toEqual({ covered: false, fresh: [] });
    expect(JSON.stringify(s)).not.toContain("canoe");
    await a.Ana.post("/api/progress", { watched: 3 });
    expect((await a.Ana.state()).unveil!.fresh).toEqual(["crab-tree"]);
    await a.Ana.post("/api/progress", { watched: 4 });
    expect((await a.Ana.state()).unveil!.fresh).toEqual(["crab-tree", "canoe"]);
    expect((await a.saw(a.Ana)).unveil!.fresh).toEqual([]);
  });
  it("is covered up again once a place is drawn for something they'd only seen the picture of", async () => {
    const a = await on();
    a.db.prepare("INSERT INTO unveiled (person_id, title_id, place, things) VALUES (?, ?, '', '[]')").run(a.ids.Ana, a.title);
    expect((await a.Ana.state()).unveil!.covered).toBe(true);
  });
  it("counts what was on before there was any of this as seen, but not what's there by itself since", () => {
    const dir = mkdtempSync(join(tmpdir(), "popcornheads-")), path = join(dir, "old.db"), old = new DatabaseSync(path);
    const before = MIGRATIONS.findIndex((m) => m.includes("CREATE TABLE unveiled"));
    for (const m of MIGRATIONS.slice(0, before)) old.exec(m);
    old.exec(`PRAGMA user_version = ${before};
      INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', 'America/Chicago', 'i', 'c', ''), ('h', 'H', 'America/Chicago', 'j', 'd', ''), ('k', 'K', 'America/Chicago', 'k', 'e', '');
      INSERT INTO people (id, group_id, name, household, seat, box, email, emails, joined_at, guest) VALUES ('ana', 'g', 'Ana', 0, 0, 0, '', 0, '', 0), ('visitor', 'g', 'V', 0, 0, -1, '', 0, '', 1), ('ben', 'h', 'Ben', 0, 0, 0, '', 0, '', 0), ('cam', 'k', 'Cam', 0, 0, 0, '', 0, '', 0);
      INSERT INTO titles (id, group_id, kind, name, status, watched, created_at) VALUES
        ('now', 'g', 'show', 'Outlast: The Jungle', 'now', 5, ''), ('idea', 'g', 'show', 'Heat', 'shelf', 0, ''), ('early', 'h', 'show', 'OUTLAST the jungle', 'now', 2, ''), ('plain', 'k', 'show', 'Heat', 'now', 3, '');
      INSERT INTO scenery (group_id, place, things) VALUES ('g', 'jungle', '[{"id":"canoe","x":300,"y":-30,"flip":false,"words":""},{"id":"palm","x":600,"y":-150,"flip":false,"words":""}]');`);
    old.close();
    const db = openDb(path);
    expect(db.prepare("SELECT person_id, title_id, place, things FROM unveiled ORDER BY person_id").all().map((x) => Object.values(x as object))).toEqual([["ana", "now", "jungle", '["canoe","palm"]'], ["ben", "early", "jungle", '["lean-to","campfire"]'], ["cam", "plain", "", "[]"]]);
    db.close();
    rmSync(dir, { recursive: true });
  });
});

describe("what happens when", () => {
  const all = THINGS.map((t) => fresh(t.id)), some = (n: number): Placed[] => all.slice(0, n);
  it("fits itself to how much is there", () => {
    // As many as one background can have in front of it.
    const most = Math.max(...PLACES.flatMap((p) => backgroundsOf(p.id).map((b) => THINGS.filter((t) => (t.from === p.id || t.from === p.show) && goesIn(t.id, b.id) && !isAway(t.id)).length)));
    for (const way of ["in", "curtain"] as const) for (let n = 0; n <= most; n++) for (const people of [1, 4, 12]) {
      const p = planOf(way, some(n), people), ups = [...p.up.values()];
      expect(p.up.size).toBe(n);
      for (const at of ups) expect(at > p.opens && at + COMES_UP < p.cheers).toBe(true);
      for (const at of p.inside) expect(at > p.opens && at < p.cheers).toBe(true);
      // Everybody has gone in before the leaves part.
      for (const at of p.leaves) expect(at + 0.56).toBeLessThan(p.opens);
      p.stops.reduce((was, s) => (expect(s.at).toBeGreaterThan(was), expect(s.until).toBeGreaterThan(s.at), s.until), p.opens);
      expect(p.opens < p.back + 0.01 && p.back < p.cheers && p.cheers < p.shrinks && p.shrinks < p.ends).toBe(true);
      expect(p.ends).toBeLessThan(15);
      if (n > 1) expect(p.ends).toBeGreaterThanOrEqual(planOf(way, [], people).ends);
    }
    expect(planOf("curtain", [], 4).ends).toBeLessThan(8);
    // Somebody knocking first only puts it all off.
    const straight = planOf("in", some(3), 4), knocked = planOf("in", some(3), 4, KNOCKING);
    expect(knocked.ends).toBeCloseTo(straight.ends + KNOCKING);
    expect(knocked.leaves[0]).toBeGreaterThan(KNOCKS.at(-1)!);
    // With nothing there yet, they still have a look around.
    expect(planOf("in", [], 4).stops).toHaveLength(2);
  });
  it("shows everything that's there, one part after the other", () => {
    const JUNGLE = startWith({ kind: "show", name: SHOW.name, season: 1 });
    for (const things of [JUNGLE, JUNGLE.filter((p) => EARLY.includes(p.id)), some(1), some(2)]) {
      const parts = partsOf(things);
      expect(parts.flatMap((p) => p.ids).sort()).toEqual(things.map((p) => p.id).sort());
      expect(parts.length).toBe(Math.min(3, things.length));
      for (const p of parts) expect(p.ids.length).toBeGreaterThan(0);
    }
  });
  it("never looks past the edge of the picture, and has all of a part in view when it can", () => {
    for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1024, 768], [1440, 900]]) for (const things of [[], some(1), all.slice(0, 7)]) for (const part of partsOf(things)) for (const closer of [1, 1.25]) {
      const { x, y, z } = lookAt(part, w, h, closer), k = Math.min(w / WIDE, h / TALL);
      expect(z).toBeGreaterThanOrEqual(1);
      expect(x <= 0 && x + w * z >= w - 1e-6 && y <= 0 && y + h * z >= h - 1e-6).toBe(true);
      // The middle of it is on the screen, whatever the shape of the window.
      const mid = x + (w / 2 + ((part.left + part.right) / 2 - WIDE / 2) * k) * z;
      expect(mid > 0 && mid < w).toBe(true);
    }
  });
  it("has nothing in its drawings that a page here won't show", () => {
    for (const wide of [false, true]) for (const way of Object.values(WAYS)) {
      const rows = way.rows(wide);
      expect(way.rows(wide)).toBe(rows);
      for (const art of [...rows.flat(), DRAPE, VALANCE]) expect(art).not.toMatch(/style=|NaN|undefined/);
    }
    expect(ACROSS).toBe(320);
  });
});
