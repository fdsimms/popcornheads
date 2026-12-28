import { describe, expect, it } from "vitest";
import { onNow, setup } from "./helpers.ts";
import { BACKGROUNDS, type BackgroundId, THINGS, thingFor } from "../../shared/scenery.ts";
import { BEGINS, LIGHTS, lastsFor, lightAt, nextLight } from "../../shared/daylight.ts";
import { WAYS_OUT } from "../../shared/exile.ts";
import { CAMP, behindIn, thingIn } from "../../web/src/camp.ts";

const SHOW = { kind: "show", name: "Outlast: The Jungle", season: 1, episodes: 8, to: "now", watched: 5 };
/** A time in New York, where the group is, in December. */
const AT = (time: string, day = "01") => new Date(Date.parse(`2026-12-${day}T${time}:00Z`) + 5 * 3_600_000).toISOString();
const minutes = (time: string) => +time.slice(0, 2) * 60 + +time.slice(3);

describe("the light the scenery is in", () => {
  const on = async (time: string) => {
    const a = await setup(AT(time));
    await a.Ana.post("/api/titles", SHOW);
    return a;
  };

  it("goes from each to the next and around again", () => {
    expect(LIGHTS.map(nextLight)).toEqual(["sunset", "night", "day"]);
  });
  it("goes by the clock, all the way around it", () => {
    expect(["00:00", "05:59", "06:00", "16:59", "17:00", "19:59", "20:00", "23:59"].map((t) => lightAt(minutes(t)))).toEqual(["night", "night", "day", "day", "sunset", "sunset", "night", "night"]);
  });
  it("gives the clock back one that somebody picked when it would change next, but never within the hour", () => {
    const until = (time: string) => { const at = (minutes(time) + lastsFor(minutes(time))) % 1440; return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`; };
    expect(["12:00", "16:00", "16:01", "19:30", "21:00", "03:00", "05:30", "06:00"].map(until)).toEqual(["17:00", "17:00", "20:00", "06:00", "06:00", "06:00", "17:00", "17:00"]);
    for (let m = 0; m < 1440; m++) {
      expect(lastsFor(m)).toBeGreaterThanOrEqual(60);
      expect(Object.values(BEGINS)).toContain((m + lastsFor(m)) % 1440);
    }
  });

  it("is what the clock says where the group is", async () => {
    const a = await on("16:58");
    expect((await a.Ana.state()).light).toBe("day");
    a.go(AT("17:00"));
    expect((await a.Ben.state()).light).toBe("sunset");
    a.go(AT("20:00"));
    expect((await a.Ben.state()).light).toBe("night");
    a.go(AT("06:00", "02"));
    expect((await a.Ben.state()).light).toBe("day");
  });
  it("can be changed by anyone, for everyone, until the clock has it back", async () => {
    const a = await on("13:00"), [ana, ben] = [await onNow(a.Ana), await onNow(a.Ben)];
    await ana.sent(), await ben.sent();
    expect((await a.Ben.post("/api/scenery", { light: "night" })).light).toBe("night");
    // Everyone who has Now open looks again, and nobody gets a message.
    expect([await ana.sent(), await ben.sent(), a.told("Ana")]).toEqual([[{ by: a.ids.Ben, thrown: [], dressed: true, saved: null }], [], []]);
    a.go(AT("16:59"));
    expect((await a.Ana.state()).light).toBe("night");
    a.go(AT("17:00"));
    expect((await a.Ana.state()).light).toBe("sunset");
    // Back at what the clock says, it's the clock's again.
    await a.Ana.post("/api/scenery", { light: "day" });
    await a.Cam.post("/api/scenery", { light: "sunset" });
    expect(a.db.prepare("SELECT light, light_until FROM groups").get()).toEqual({ light: null, light_until: null });
    a.go(AT("20:00"));
    expect((await a.Ana.state()).light).toBe("night");
    await Promise.all([ana.close(), ben.close()]);
  });
  it("only takes what there is, where there's scenery for it to be in", async () => {
    const a = await on("13:00");
    for (const light of ["noon", "", null, 2]) expect(await a.Ana.no("/api/scenery", { light })).toBe("Pick day, sunset or night.");
    const { scenery } = await a.Ana.state();
    expect((await a.Ana.post("/api/scenery", { light: "sunset" })).scenery).toEqual(scenery);
    // The living room has a window, so it's there with nothing on.
    expect((await a.Ana.post("/api/finish")).light).toBe("sunset");
    expect((await a.Ana.post("/api/scenery", { light: "night" })).light).toBe("night");
    await a.Ana.post("/api/titles", { ...SHOW, name: "Low Tide" });
    expect(await a.Ana.no("/api/scenery", { light: "day" })).toBe("That doesn't go with what's on now.");
  });
  it("stays in History as it was when something was finished", async () => {
    const a = await on("13:00");
    await a.Ana.post("/api/scenery", { light: "night" });
    await a.Ana.post("/api/finish");
    a.go(AT("12:00", "09"));
    const s = await a.Ben.state();
    expect([s.light, s.history[0].scene!.light]).toEqual(["day", "night"]);
    // It was always day before there was anything else.
    a.db.prepare("UPDATE titles SET scene_light = NULL").run();
    expect((await a.Ben.state()).history[0].scene!.light).toBe("day");
  });

  it("has a drawing of everything for each, all of them different", () => {
    for (const { id } of BACKGROUNDS) {
      const all = LIGHTS.map((light) => behindIn(id, light));
      for (const { far, near, water, high, floor, sea, over } of all) expect(far + near + water + high + floor(0) + floor(237) + (sea ?? "") + (over ?? "")).not.toMatch(/style=|NaN|undefined/);
      expect(new Set(all.map((b) => b.far)).size, id).toBe(LIGHTS.length);
    }
    for (const { id } of THINGS) for (const light of LIGHTS) {
      const { svg, back } = thingIn(id, light);
      // Only the colors are different, or it would jump as the light changes.
      const shape = (s = "") => s.replace(/#[0-9a-f]{6}/gi, "");
      expect([shape(svg), shape(back)], id).toEqual([shape(CAMP[id].svg), shape(CAMP[id].back)]);
      // The water over the models in Venice is the one thing there that changes, or it wouldn't be the water around them.
      const { from, background } = thingFor(id);
      expect(svg === CAMP[id].svg, id).toBe(light === "day" || id === "campfire" || (["living-room", "paris"].includes(from) && background !== "venice"));
    }
  });
  it("never gives two lights a name in common, because both are on the page while one becomes the other", () => {
    const names = (id: BackgroundId) => LIGHTS.flatMap((light) => { const { sea, far } = behindIn(id, light); return [...new Set([...(sea ?? far).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))]; });
    for (const { id } of BACKGROUNDS) {
      expect(new Set(names(id)).size, id).toBe(names(id).length);
      if (WAYS_OUT[id]) expect(names(id).length).toBeGreaterThan(0);
      for (const light of LIGHTS) for (const [, to] of (behindIn(id, light).sea ?? "").matchAll(/url\(#([^)]+)\)/g)) expect(names(id)).toContain(to);
    }
  });
});
