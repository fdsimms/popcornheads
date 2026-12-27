import { describe, expect, it } from "vitest";
import { readLinks } from "../src/busy.ts";
import { WEB, setup } from "./helpers.ts";

describe("how many episodes a night is for", () => {
  it("is the usual number unless the night says, and can be changed", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    let s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-03", at: "20:30", episodes: 3 }], agreed: true });
    expect(s.night).toMatchObject({ what: "Episodes 1 to 3", perNight: 3 });
    s = await a.Ben.post(`/api/nights/${s.night!.id}/episodes`, { episodes: 1 });
    expect(s.night!.what).toBe("Episode 1");
    s = await a.Ben.post(`/api/nights/${s.night!.id}/episodes`, { episodes: null });
    expect(s.night!.what).toBe("Episodes 1 and 2");
    expect(await a.Ben.no(`/api/nights/${s.night!.id}/episodes`, { episodes: 11 })).toBe("Pick from 1 to 10 episodes.");
  });
});

describe("a night on the calendar", () => {
  it("lasts as long as the group's usual night", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    await a.agree();
    const url = new URL((await a.Ana.state()).group.calendarUrl).pathname;
    const ends = async () => /DTEND:(\w+)/.exec(await (await a.Ana.raw("GET", url)).text())![1];
    // It starts at 8:30 in New York.
    expect(await ends()).toBe("20261204T033000Z");
    await a.Ana.post("/api/group", { nightMinutes: 180 });
    expect(await ends()).toBe("20261204T043000Z");
  });
});

/** An event at 7 PM in New York on Thursday, December 3, and one on Friday that repeats and is marked free. */
const ICS = [
  "BEGIN:VCALENDAR", "VERSION:2.0",
  "BEGIN:VEVENT", "UID:1", "SUMMARY:Dinner", "DTSTART;TZID=America/New_York:20261203T190000", "DTEND;TZID=America/New_York:20261203T210000", "END:VEVENT",
  "BEGIN:VEVENT", "UID:2", "SUMMARY:Gym", "DTSTART:20261102T190000Z", "DTEND:20261102T200000Z", "RRULE:FREQ=WEEKLY", "EXDATE:20261214T190000Z", "END:VEVENT",
  "BEGIN:VEVENT", "UID:3", "SUMMARY:Free", "DTSTART:20261204T230000Z", "DTEND:20261205T010000Z", "TRANSP:TRANSPARENT", "END:VEVENT",
  "BEGIN:VEVENT", "UID:4", "SUMMARY:Away", "DTSTART;VALUE=DATE:20261205", "DTEND;VALUE=DATE:20261206", "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
const LINK = "https://calendar.google.com/calendar/ical/someone/private-abc/basic.ics";

describe("what somebody has on", () => {
  const ready = async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    a.links.set(LINK, ICS);
    return a;
  };

  it("is named to them, and only said to be busy to everyone else, on nights put to the group", async () => {
    const a = await ready();
    let s = await a.Ana.post("/api/calendar/link", { url: LINK.replace("https:", "webcal:") });
    expect(s.calendar.link).toEqual({ failed: false });
    expect(s.calendar.events.filter((e) => e.from < "2026-12-10")).toEqual([
      // Yesterday's too, for a night that runs past midnight.
      { from: "2026-11-30T14:00", to: "2026-11-30T15:00", title: "Gym" },
      { from: "2026-12-03T19:00", to: "2026-12-03T21:00", title: "Dinner" },
      { from: "2026-12-05T00:00", to: "2026-12-06T00:00", title: "Away" },
      { from: "2026-12-07T14:00", to: "2026-12-07T15:00", title: "Gym" },
    ]);
    expect(s.calendar.events.some((e) => e.from.startsWith("2026-12-14"))).toBe(false);
    await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-03", at: "20:30" }, { on: "2026-12-04", at: "20:30" }] });
    const ben = await a.Ben.state();
    expect(ben.nights.map((n) => n.busy)).toEqual([[a.ids.Ana], []]);
    expect(ben.calendar).toEqual({ events: [], link: null, phone: false });
    expect(JSON.stringify(ben)).not.toMatch(/\b(Dinner|Gym|Away|private-abc)\b/);
    expect((await a.Ana.state()).nights[0].busy).toEqual([]);
  });

  it("can come from the iPhone app, which only says when", async () => {
    const a = await ready();
    const s = await a.Ben.post("/api/calendar/phone", { events: [{ start: "2026-12-04T01:00:00.000Z", end: "2026-12-04T02:00:00.000Z", title: "Secret" }, { start: "soon", end: "later" }] });
    expect(s.calendar.events).toEqual([{ from: "2026-12-03T20:00", to: "2026-12-03T21:00", title: "", key: "2026-12-04T01:00:00.000Z|2026-12-04T02:00:00.000Z" }]);
    expect(JSON.stringify(a.db.prepare("SELECT * FROM calendars").all())).not.toContain("Secret");
    expect((await a.Ben.post("/api/calendar/off", { source: "phone" })).calendar.phone).toBe(false);
  });

  it("is only read from a calendar's own addresses", async () => {
    const a = await ready();
    for (const url of ["http://calendar.google.com/x.ics", "https://localhost/x.ics", "https://calendar.google.com.example.com/x.ics", "https://calendar.google.com:8443/x.ics", "nonsense"])
      expect(await a.Ana.no("/api/calendar/link", { url })).toContain("isn't a calendar link");
    expect(await a.Ana.no("/api/calendar/link", { url: "https://calendar.google.com/nothing" })).toContain("Couldn't read a calendar");
  });

  it("is kept when the link stops working, and goes with the person", async () => {
    const a = await ready();
    await a.Ben.post("/api/calendar/link", { url: LINK });
    a.links.delete(LINK);
    a.go("2026-12-01T18:00:00Z");
    await readLinks(a.db, a.readLink, a.now, WEB);
    const s = await a.Ben.state();
    expect(s.calendar.link).toEqual({ failed: true });
    expect(s.calendar.events.length).toBeGreaterThan(0);
    await a.Ana.post(`/api/people/${a.ids.Ben}/remove`);
    expect(a.db.prepare("SELECT * FROM calendars").all()).toEqual([]);
  });
});
