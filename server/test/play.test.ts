import { describe, expect, it } from "vitest";
import { COUNTDOWN, begin, clockText, fresh, moveTo, offsetFrom, positionAt, readTime, homesWith, sayReady, stop, toEpisode, typing, waitingFor } from "../../shared/together.ts";
import type { Together } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

// Ana and Ben watch together, Cam and Dee watch together, and Eve is on her own.
const PEOPLE = [{ id: "a", household: 0 }, { id: "b", household: 0 }, { id: "c", household: 1 }, { id: "d", household: 1 }, { id: "e", household: 2 }];
const T = 1_000_000;
const MIN = 60_000;

describe("who it waits for", () => {
  it("is everyone in a home where nobody is ready", () => {
    expect(waitingFor(PEOPLE, [], ["a"]).map((p) => p.id)).toEqual(["c", "d", "e"]);
    expect(waitingFor(PEOPLE, ["d", "e"], ["a"]).map((p) => p.id)).toEqual(["c"]);
    expect(homesWith(PEOPLE, ["d"]).map((p) => p.id)).toEqual(["c", "d"]);
  });
  it("starts the countdown once every home is ready, and not before", () => {
    let p = sayReady(fresh(5), "a", true, PEOPLE, ["e"], false, T);
    expect(p).toMatchObject({ startsAt: null, ready: ["a"] });
    p = sayReady(p, "d", true, PEOPLE, ["e"], false, T);
    expect(p).toMatchObject({ startsAt: T + COUNTDOWN, ready: [], episode: 5 });
  });
  it("starts nothing by itself when someone counts down out loud", () => {
    const p = sayReady(sayReady(fresh(5), "a", true, PEOPLE, ["e"], true, T), "d", true, PEOPLE, ["e"], true, T);
    expect(p).toMatchObject({ startsAt: null, ready: ["a", "d"] });
    expect(begin(p, true, T).startsAt).toBe(T);
  });
  it("takes a whole home's back at once", () => {
    const p = sayReady(sayReady(sayReady(fresh(5), "a", true, PEOPLE, [], false, T), "b", true, PEOPLE, [], false, T), "c", true, PEOPLE, [], false, T);
    expect(sayReady(p, "b", false, PEOPLE, [], false, T).ready).toEqual(["c"]);
  });
});

describe("where everyone is", () => {
  const playing = begin({ ...fresh(5), position: 10 * MIN }, false, T);
  it("stays put until the countdown is over", () => {
    expect(positionAt(playing, T + 3000)).toBe(10 * MIN);
    expect(positionAt(playing, T + COUNTDOWN + 1500)).toBe(10 * MIN + 1500);
  });
  it("is kept to the second when somebody pauses, and nobody is ready anymore", () => {
    expect(stop(playing, "c", [], T + COUNTDOWN + 61_900)).toEqual({ episode: 5, position: 11 * MIN + 1000, startsAt: null, by: "c", ready: [] });
  });
  it("doesn't wait for a home that has finished it, also once the time changes", () => {
    const p = stop(playing, "c", ["a", "b"], T + COUNTDOWN + 61_900);
    expect(p.ready).toEqual(["a", "b"]);
    expect(moveTo({ ...p, ready: ["a", "b", "c"] }, 9 * MIN, ["a", "b"]).ready).toEqual(["a", "b"]);
  });
  it("goes by the first of two people who pause at once", () => {
    const first = stop(playing, "c", [], T + COUNTDOWN + 61_900);
    expect(stop(first, "a", [], T + COUNTDOWN + 62_100)).toBe(first);
  });
  it("needs everyone to be ready again when the time changes, but not when it's the same", () => {
    const p = { ...stop(playing, "c", [], T + COUNTDOWN), ready: ["a"] };
    expect(moveTo(p, 9 * MIN, [])).toMatchObject({ position: 9 * MIN, ready: [], by: "c" });
    expect(moveTo(p, p.position, [])).toBe(p);
  });
  it("moves to the next episode once, however many people tap it", () => {
    const next = toEpisode(playing, 6);
    expect(next).toEqual(fresh(6));
    expect(toEpisode({ ...next, ready: ["a"] }, 6).ready).toEqual(["a"]);
  });
});

describe("times as a TV shows them", () => {
  it("reads and writes them", () => {
    for (const [text, seconds] of [["0:00", 0], ["0:07", 7], ["12:41", 761], ["59:59", 3599], ["1:02:03", 3723]] as const) {
      expect(clockText(seconds * 1000)).toBe(text);
      expect(readTime(text)).toBe(seconds * 1000);
    }
    // Some show minutes past an hour.
    expect(readTime("72:05")).toBe(4325_000);
  });
  it("puts the colons in", () => {
    expect(["1", "12", "124", "1241", "10203", "12:41", "0012"].map(typing)).toEqual(["1", "12", "1:24", "12:41", "1:02:03", "12:41", "0:12"]);
    // As typed from the front, one digit at a time.
    let text = "";
    for (const d of "10203") text = typing(text + d);
    expect(text).toBe("1:02:03");
  });
  it("refuses what no TV would say", () => {
    for (const text of ["", "12:99", "1:75:00", "abc", "1:2:3:4", "99:00:00"]) expect(readTime(text)).toBeNull();
  });
});

it("goes by the quickest answer about the server's clock", () => {
  expect(offsetFrom([])).toBeNull();
  // Really 5000 ahead. The slow one took its time on the way back, which throws it off.
  expect(offsetFrom([{ asked: 0, answered: 900, server: 5050 }, { asked: 1000, answered: 1040, server: 6020 }])).toBe(5000);
});

describe("the night itself", () => {
  const night = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 4 });
    await a.agree();
    a.go("2026-12-04T01:20:00Z"); // 8:20 PM on December 3, ten minutes before
    return a;
  };
  const spot = (t: Together | null) => t && { episode: t.episode, position: t.position, startsAt: t.startsAt, by: t.by, ready: t.ready };
  const at = (t: Together | null) => ({ episode: t!.episode, position: t!.position });

  it("is there on the day, for what's on that night, and gone the next", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 4 });
    await a.agree();
    expect((await a.Ana.state()).together).toBeNull();
    expect(await a.Ana.no("/api/together/pause")).toContain("nothing to start together");
    a.go("2026-12-03T15:00:00Z");
    expect((await a.Ana.state()).together).toMatchObject({ episode: 5, position: 0, startsAt: null, here: [], out: [], title: { name: "Lantern Hill" } });
    a.go("2026-12-04T06:00:00Z"); // 1 AM, and still going
    expect((await a.Ana.state()).together).not.toBeNull();
    a.go("2026-12-04T15:00:00Z");
    expect((await a.Ana.state()).together).toBeNull();
  });
  it("isn't there for a game", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "game", name: "Lantern", to: "now" });
    await a.agree();
    a.go("2026-12-03T15:00:00Z");
    expect((await a.Ana.state()).together).toBeNull();
  });
  it("is there when everyone is in one home, and one of them being ready starts it", async () => {
    const a = await night();
    await a.Ana.post(`/api/people/${a.ids.Cam}/remove`);
    expect((await a.Ana.post(`/api/people/${a.ids.Dee}/remove`)).together).toMatchObject({ episode: 5 });
    expect((await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 })).together!.startsAt).toBe(a.now().getTime() + COUNTDOWN);
    a.go(new Date(a.now().getTime() + COUNTDOWN).toISOString());
    for (const d of [a.Ana, a.Ben]) await d.post("/api/talk/say", { words: "here we go", title: (await d.state()).together!.title.id, episode: 5 });
  });
  it("is for the movie when that night is for one instead", async () => {
    const a = await night();
    const s = await a.Ana.post("/api/titles", { kind: "movie", name: "Heat", to: "shelf" });
    const t = (await a.Ana.post(`/api/nights/${s.night!.id}/instead`, { title: s.shelf[0].id })).together;
    expect(t).toMatchObject({ episode: null, position: 0, title: { name: "Heat" } });
    await a.Ana.post("/api/together/ready", { ready: true, episode: null, position: 0 });
    expect((await a.Cam.post("/api/together/ready", { ready: true, episode: null, position: 0 })).together!.startsAt).toBe(a.now().getTime() + COUNTDOWN);
    expect(await a.Ana.no("/api/together/episode", { episode: 2 })).toContain("isn't in this season");
  });

  it("starts, pauses and starts again from the same spot", async () => {
    const a = await night();
    const start = { ready: true, episode: 5, position: 0 };
    expect(spot((await a.Ana.post("/api/together/ready", start)).together)).toMatchObject({ startsAt: null, ready: [a.ids.Ana] });
    // Dee speaks for Cam too.
    const going = (await a.Dee.post("/api/together/ready", start)).together!;
    expect(going.startsAt).toBe(a.now().getTime() + COUNTDOWN);

    a.go(new Date(going.startsAt! + 12 * MIN + 41_300).toISOString());
    const paused = (await a.Cam.post("/api/together/pause")).together!;
    expect(spot(paused)).toEqual({ episode: 5, position: 12 * MIN + 41_000, startsAt: null, by: a.ids.Cam, ready: [] });
    expect(await a.Cam.no("/api/together/time", { position: -5 })).toContain("Type the time your TV shows");
    const fixed = (await a.Cam.post("/api/together/time", { position: 12 * MIN + 33_000 })).together;

    // Ben was ready for where it was before Cam said what the TV says, so he isn't yet.
    expect((await a.Ben.post("/api/together/ready", { ready: true, ...at(paused) })).together!.ready).toEqual([]);
    await a.Ben.post("/api/together/ready", { ready: true, ...at(fixed) });
    expect((await a.Cam.post("/api/together/ready", { ready: true, ...at(fixed) })).together).toMatchObject({ position: 12 * MIN + 33_000, startsAt: a.now().getTime() + COUNTDOWN, by: null });
    expect(await a.Cam.no("/api/together/time", { position: 0 })).toContain("already playing");
  });
  it("waits for someone to say they pressed play, when they count down themselves", async () => {
    const a = await night();
    await a.Ana.post("/api/group", { ownCountdown: true });
    // Saving something else leaves it as it is.
    expect((await a.Ana.post("/api/group", { name: "Fridays" })).group.ownCountdown).toBe(true);
    const start = { ready: true, episode: 5, position: 0 };
    await a.Ana.post("/api/together/ready", start);
    expect((await a.Cam.post("/api/together/ready", start)).together).toMatchObject({ startsAt: null, ownCountdown: true });
    const going = (await a.Ben.post("/api/together/start")).together!;
    expect(going).toMatchObject({ startsAt: a.now().getTime(), ready: [] });
  });
  it("takes back that somebody can't make it once they say they're ready", async () => {
    const a = await night();
    const { id } = (await a.Ana.state()).night!;
    await a.Ana.post(`/api/nights/${id}/rsvp`, { can: false });
    await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    await a.Ana.post("/api/together/start");
    const s = await a.Ana.post("/api/together/pause");
    expect(s.together!.out).toEqual([]);
    expect(s.coming[0].answers[a.ids.Ana]).toBe(true);
  });
  it("doesn't wait for a home that can't make it, or for one they start without", async () => {
    const a = await night();
    const { id } = (await a.Ana.state()).night!;
    expect(await a.Ana.no("/api/together/start")).toContain("Nobody is ready");
    await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    expect((await a.Ana.post("/api/together/start")).together!.startsAt).not.toBeNull();
    // Stopping the countdown isn't news to anyone who isn't looking.
    await a.Ana.post("/api/together/pause");
    expect(a.push.sent).toEqual([]);
    await a.Cam.post(`/api/nights/${id}/rsvp`, { can: false });
    await a.Dee.post(`/api/nights/${id}/rsvp`, { can: false });
    expect((await a.Ben.post("/api/together/ready", { ready: true, episode: 5, position: 0 })).together!.startsAt).not.toBeNull();
  });
  it("goes on to the next episode, and doesn't go back to one they've logged", async () => {
    const a = await night();
    expect(at((await a.Ana.post("/api/together/episode", { episode: 6 })).together)).toEqual({ episode: 6, position: 0 });
    expect(await a.Ana.no("/api/together/episode", { episode: 4 })).toContain("isn't in this season");
    expect(await a.Ana.no("/api/together/episode", { episode: 11 })).toContain("isn't in this season");
    a.go("2026-12-04T02:30:00Z");
    // Logged between episodes, it's still there for the rest of the night.
    expect(at((await a.Ana.post("/api/progress", { watched: 5 })).together)).toEqual({ episode: 6, position: 0 });
    expect(at((await a.Ana.post("/api/together/episode", { episode: 7 })).together)).toEqual({ episode: 7, position: 0 });
  });
  it("says which episode is the last one that night, until somebody says how far they got", async () => {
    const a = await night();
    const last = async () => (await a.Ben.state()).together!.last;
    expect(await last()).toBe(6);
    await a.Ana.post("/api/together/episode", { episode: 6 });
    expect(await last()).toBe(6);
    a.go("2026-12-04T02:30:00Z");
    expect((await a.Ana.post("/api/progress", { watched: 5 })).together).toMatchObject({ episode: 6, last: null });
  });
  it("doesn't say that a night is for more episodes than there are left, or for any of a movie", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 9 });
    await a.agree();
    a.go("2026-12-04T01:20:00Z");
    expect((await a.Ana.state()).together).toMatchObject({ episode: 10, last: 10 });
    const { shelf, night } = await a.Ana.post("/api/titles", { kind: "movie", name: "Night Kite" });
    expect((await a.Ana.post(`/api/nights/${night!.id}/instead`, { title: shelf[0].id })).together).toMatchObject({ title: { name: "Night Kite" }, episode: null, last: null });
  });
  it("tells the other homes when someone pauses, and only by notification", async () => {
    const a = await night();
    for (const name of ["Ana", "Ben", "Dee"] as const) {
      await a[name].post("/api/push/on", { endpoint: `https://push.example/${name}`, keys: { p256dh: "p", auth: "a" } });
    }
    a.db.exec("UPDATE people SET emails = 1");
    await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    await a.Cam.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    a.go(new Date(a.now().getTime() + COUNTDOWN + 65_000).toISOString());
    // Cam isn't watching tonight after all, so Dee is the only one who hears.
    await a.Cam.post("/api/push/on", { endpoint: "https://push.example/Cam", keys: { p256dh: "p", auth: "a" } });
    await a.Cam.post(`/api/nights/${(await a.Cam.state()).night!.id}/rsvp`, { can: false });
    a.push.sent.length = 0;
    await a.Ana.post("/api/together/pause");
    await a.Ben.post("/api/together/pause");
    expect(a.push.sent).toEqual([{ to: "https://push.example/Dee", push: { title: "Ana paused at 1:05", body: "Pause your TV too. Open this to start again together.", url: `${WEB}/together` } }]);
    // Only that the night was set, from before.
    expect(a.told("Cam")).toEqual(["Thu, Dec 3 at 8:30 PM"]);
  });

  it("reaches everyone looking at it right away", async () => {
    const a = await night();
    const open = async (d: typeof a.Ana) => {
      const res = await d.raw("GET", "/api/together/live");
      expect(res.headers.get("content-type")).toBe("text/event-stream");
      const reader = res.body!.getReader();
      let text = "";
      return {
        /** The next thing it's sent. */
        next: async () => {
          while (!text.includes("\n\n")) text += new TextDecoder().decode((await reader.read()).value);
          const [first, ...rest] = text.split("\n\n");
          text = rest.join("\n\n");
          return JSON.parse(first.replace("data: ", "")) as { together: Together };
        },
        close: () => reader.cancel(),
      };
    };
    const ana = await open(a.Ana);
    expect((await ana.next()).together.here).toEqual([a.ids.Ana]);
    const cam = await open(a.Cam);
    expect((await ana.next()).together.here).toEqual([a.ids.Ana, a.ids.Cam]);
    expect((await cam.next()).together.here).toEqual([a.ids.Ana, a.ids.Cam]);
    await a.Ana.post("/api/together/ready", { ready: true, episode: 5, position: 0 });
    expect((await cam.next()).together.ready).toEqual([a.ids.Ana]);
    await ana.next();
    await cam.close();
    expect((await ana.next()).together.here).toEqual([a.ids.Ana]);
    await ana.close();
    expect((await a.device().raw("GET", "/api/together/live")).status).toBe(401);
  });
});
