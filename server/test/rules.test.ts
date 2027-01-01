import { describe, expect, it } from "vitest";
import {
  addDays, byShow, countVotes, dayText, episodeCount, episodesText, firstThatWorks, gameDates, halfway, hasCome, isDay, isNews, dustyWeeks, isReady, listText, nearlyDone, nextEpisodeText, nextPicker, pickOptions, pickOrder, seasonDates, comingDays, timeText, upForVote, votingEarly, whereChoices, topOf, winnerOf,
takesAway,
} from "../../shared/rules.ts";
import type { Night, Title, Vote } from "../../shared/types.ts";
import { game, show } from "./helpers.ts";

const ballots = (o: Record<string, Vote[]>) => Object.entries(o).flatMap(([titleId, vs]) => vs.map((vote) => ({ titleId, vote })));

describe("the vote", () => {
  it("takes off anything vetoed, and anything two people would rather not", () => {
    const r = countVotes(["a", "b", "c", "d"], ballots({ a: ["want", "want", "want", "veto"], b: ["want", "want", "no", "no"], c: ["fine", "fine", "fine", "no"], d: ["want", "want", "want", "fine"] }));
    expect(r.vetoed).toEqual(["a"]);
    expect(r.dropped).toEqual(["b"]);
    expect(r.left.map((l) => l.id)).toEqual(["d", "c"]);
  });
  it("lets someone veto as many as they like, everything included", () => {
    expect(countVotes(["a", "b"], ballots({ a: ["veto", "want"], b: ["veto", "want"] }))).toEqual({ left: [], vetoed: ["a", "b"], dropped: [] });
  });
  it("counts one no as a no, not a veto", () => {
    expect(countVotes(["a"], ballots({ a: ["no", "want", "fine", "fine"] })).left).toEqual([{ id: "a", wants: 1, nos: 1 }]);
  });
});

describe("what a vote picks by itself", () => {
  const c = (id: string, wants: number, nos = 0) => ({ id, wants, nos });
  it("is the one that did better than every other", () => {
    expect(winnerOf([c("a", 2), c("b", 1)])?.id).toBe("a");
    expect(winnerOf([c("a", 1)])?.id).toBe("a");
  });
  it("is nothing on a tie, or when nobody wants the one in front", () => {
    expect(winnerOf([c("a", 1), c("b", 2, 1)])).toBeNull();
    expect(winnerOf([c("a", 0), c("b", 0, 1)])).toBeNull();
    expect(winnerOf([])).toBeNull();
    expect(topOf([c("a", 1), c("b", 2, 1), c("c", 0)]).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("a show with several seasons in History", () => {
  const p = (id: string, show: string | null = null) => ({ title: { id, show } });
  const ids = (list: ReturnType<typeof p>[]) => byShow(list).map((all) => all.map((x) => x.title.id));
  it("is one, where the first of its seasons is, with the rest in the order they were in", () => {
    expect(ids([p("lost6", "lost"), p("heat"), p("lost2", "lost"), p("silo1", "silo"), p("lost4", "lost")])).toEqual([["lost6", "lost2", "lost4"], ["heat"], ["silo1"]]);
  });
  it("leaves everything else by itself, even when a show is called what something's id is", () => {
    expect(ids([p("a"), p("b"), p("1923", null), p("x", "1923")])).toEqual([["a"], ["b"], ["1923"], ["x"]]);
    expect(ids([])).toEqual([]);
  });
});

describe("whose turn it is", () => {
  const p = (id: string, household: number) => ({ id, household });
  it("goes back and forth between households", () => {
    expect(pickOrder([p("a", 0), p("b", 0), p("c", 1), p("d", 1)]).map((x) => x.id)).toEqual(["a", "c", "b", "d"]);
    expect(pickOrder([p("a", 0), p("b", 1), p("c", 1), p("d", 1)]).map((x) => x.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("comes round again, and starts at the beginning", () => {
    const four = [p("a", 0), p("b", 0), p("c", 1), p("d", 1)];
    expect(nextPicker(four, null).id).toBe("a");
    expect(nextPicker(four, "a").id).toBe("c");
    expect(nextPicker(four, "d").id).toBe("a");
  });
});

describe("what goes to a vote", () => {
  const t = (id: string, addedBy: string | null, n: number) => ({ id, addedBy, createdAt: `2026-01-${String(n).padStart(2, "0")}` });
  it("takes everyone's newest idea before anyone's second", () => {
    const shelf = [t("a1", "a", 9), t("a2", "a", 8), t("a3", "a", 7), t("b1", "b", 1), t("new", null, 2)];
    expect(pickOptions(shelf, 4).map((x) => x.id)).toEqual(["new", "a1", "b1", "a2"]);
    expect(pickOptions(shelf, 10)).toHaveLength(5);
  });
});

describe("nights", () => {
  it("offers every day of the week to come", () => {
    expect(comingDays("2026-12-28", 2)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]);
  });
  it("finds the first one everybody can make", () => {
    const n = (on: string, answers: Record<string, boolean>) => ({ on, at: "20:30", answers });
    expect(firstThatWorks([n("2026-12-17", { a: true, b: true }), n("2026-12-10", { a: true, b: true }), n("2026-12-03", { a: true, b: false })], ["a", "b"])?.on).toBe("2026-12-10");
    expect(firstThatWorks([n("2026-12-17", { a: true })], ["a", "b"])).toBeNull();
    // It doesn't wait for an answer about a later one, but does for one about an earlier one, until somebody can't make that.
    expect(firstThatWorks([n("2026-12-10", { a: true, b: true }), n("2026-12-17", { a: true })], ["a", "b"])?.on).toBe("2026-12-10");
    expect(firstThatWorks([n("2026-12-03", { a: true }), n("2026-12-10", { a: true, b: true })], ["a", "b"])).toBeNull();
    expect(firstThatWorks([n("2026-12-03", { a: false }), n("2026-12-10", { a: true, b: true })], ["a", "b"])?.on).toBe("2026-12-10");
  });
});

describe("episodes", () => {
  const s = { kind: "show" as const, episodes: 8, perNight: 2 };
  it("says which ones are next", () => {
    expect(episodesText(s, 4)).toBe("Episodes 5 and 6");
    expect(episodesText(s, 7)).toBe("Episode 8");
    expect(episodesText({ ...s, perNight: 3 }, 0)).toBe("Episodes 1 to 3");
    expect(episodesText(s, 8)).toBe("");
    expect(episodesText({ ...s, kind: "game" }, 0)).toBe("");
  });
  it("says how far they are by the next one, as long as there is one", () => {
    expect(nextEpisodeText({ episodes: 8, watched: 0 })).toBe("Next up: episode 1 of 8");
    expect(nextEpisodeText({ episodes: 8, watched: 5 })).toBe("Next up: episode 6 of 8");
    expect(nextEpisodeText({ episodes: null, watched: 5 })).toBe("Next up: episode 6");
    expect(nextEpisodeText({ episodes: 5, watched: 5 })).toBe("All 5 episodes watched");
    expect(nextEpisodeText({ episodes: 1, watched: 1 })).toBe("1 episode watched");
  });
  it("knows halfway from nearly done", () => {
    expect([3, 4, 6, 8].map((n) => halfway(s, n))).toEqual([false, true, true, false]);
    expect([5, 6, 7, 8].map((n) => nearlyDone(s, n))).toEqual([false, true, true, false]);
  });
});

describe("dates in words", () => {
  it("is as exact as what's known", () => {
    expect(dayText("2027-01-07", "2026-12-25")).toBe("Thu, Jan 7");
    expect(dayText("2027-07-09", "2026-12-25")).toBe("Fri, Jul 9, 2027");
    expect(dayText("2027-05", "2026-12-25")).toBe("May 2027");
    expect(dayText("2028", "2026-12-25")).toBe("2028");
    expect([timeText("20:30"), timeText("00:05"), timeText("12:00")]).toEqual(["8:30 PM", "12:05 AM", "12:00 PM"]);
    expect(listText(["a", "b", "c"])).toBe("a, b, and c");
  });
  it("doesn't call a vague date here until it's over", () => {
    expect(hasCome("2026", "2026-12-25")).toBe(false);
    expect(hasCome("2026", "2027-01-01")).toBe(true);
    expect(hasCome("2026-12", "2026-12-25")).toBe(false);
    expect(hasCome("2026-12-25", "2026-12-25")).toBe(true);
  });
  it("knows a real day", () => {
    expect([isDay("2026-02-29"), isDay("2028-02-29"), isDay("2026-13-01"), isDay(5)]).toEqual([false, true, false, false]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

const season = (name: string, n: number, today: string) => {
  const s = show(name).seasons;
  return seasonDates(s.find((x) => x.number === n)!, s.find((x) => x.number === n - 1) ?? null, today);
};

describe("when a season is all out", () => {
  it("isn't on the day of the first episode, even when that's the only one listed", () => {
    // TVmaze gives The Pitt's third season the same start and end while only its first episode is listed.
    const before = season("pitt", 3, "2027-01-06");
    expect(before).toMatchObject({ state: "dated", startOn: "2027-01-07" });
    expect(season("pitt", 3, "2027-01-07").state).toBe("airing");
    expect(season("silo", 4, "2027-07-20").state).toBe("airing");
  });
  it("guesses the end from how the season before came out, and says it's a guess", () => {
    expect(season("pitt", 3, "2026-12-25")).toMatchObject({ endOn: "2027-04-15", endGuessed: true });
    expect(season("silo", 4, "2026-12-25")).toMatchObject({ endOn: "2027-09-10", endGuessed: true });
  });
  it("is once every announced episode has aired", () => {
    expect(season("pitt", 2, "2026-04-15").state).toBe("airing");
    expect(season("pitt", 2, "2026-04-16")).toMatchObject({ state: "out", endOn: "2026-04-16", endGuessed: false });
    expect(season("horses", 6, "2026-12-25").state).toBe("out");
  });
  it("doesn't count a special that came out early", () => {
    expect(season("bear", 5, "2026-06-01")).toMatchObject({ state: "dated", startOn: "2026-06-25" });
    expect(season("bear", 5, "2026-06-25").state).toBe("out");
  });
  it("has no date when nobody has said one", () => {
    expect(season("severance", 3, "2026-12-25")).toEqual({ state: "undated", startOn: null, endOn: null, endGuessed: false });
    expect(season("horses", 7, "2026-12-25").state).toBe("undated");
  });
  it("waits a week when nobody has said how many episodes there are", () => {
    const s = { number: 1, startOn: "2026-12-01", endOn: null, order: null, dates: ["2026-12-01", "2026-12-08"] };
    expect(seasonDates(s, null, "2026-12-15").state).toBe("airing");
    expect(seasonDates(s, null, "2026-12-16").state).toBe("out");
  });
  it("counts a season with double episodes as over, once nothing has come for a year", () => {
    // The Office, season 9: 27 announced, 25 listed.
    const s = { number: 9, startOn: "2012-09-20", endOn: "2013-05-16", order: 4, dates: ["2012-09-20", "2013-05-09", "2013-05-16"] };
    expect(seasonDates(s, null, "2013-09-01").state).toBe("airing");
    const over = seasonDates(s, null, "2026-12-25");
    expect(over).toEqual({ state: "out", startOn: "2012-09-20", endOn: "2013-05-16", endGuessed: false });
    expect([episodeCount(s, "airing"), episodeCount(s, over.state)]).toEqual([4, 3]);
  });
  it("goes on the shelf when the group asked", () => {
    expect([isReady("airing", "all"), isReady("airing", "start"), isReady("early", "start"), isReady("out", "all"), isReady("dated", "start")]).toEqual([false, true, true, true, false]);
  });
});

describe("games", () => {
  const dates = (id: string, today: string) => gameDates(game(id).full, game(id).early, today);
  it("keeps early access apart from the finished game", () => {
    const hades2 = game("Q115641620");
    expect(hades2.early).toBe("2024-05-06");
    expect(hades2.full! > hades2.early!).toBe(true);
    expect(dates("Q115641620", "2024-06-01").state).toBe("early");
    expect(dates("Q115641620", "2026-12-25").state).toBe("out");
  });
  it("leaves out a date that slipped", () => {
    // Grand Theft Auto VI's old dates are still on Wikidata, marked as replaced.
    expect(game("Q23648408").full).toBe("2026-11-19");
  });
});

it("an idea gets a cobweb after eight weeks of waiting, unless it isn't out", () => {
  expect(dustyWeeks({ addedOn: "2026-01-01", notOut: null }, "2026-02-25")).toBe(null);
  expect(dustyWeeks({ addedOn: "2026-01-01", notOut: null }, "2026-02-26")).toBe(8);
  expect(dustyWeeks({ addedOn: "2026-01-01", notOut: { on: null } }, "2026-06-01")).toBe(null);
});

describe("what's news on Now", () => {
  const r = { state: "out", startOn: "2026-10-01", endOn: "2026-11-26", when: "all", maybe: false, onShelf: false } as const;
  it("is a season that all came out in the last two months", () => {
    expect(isNews(r, "2026-12-28")).toBe(true);
    expect(isNews(r, "2027-01-25")).toBe(true);
    expect(isNews(r, "2027-01-26")).toBe(false);
  });
  it("isn't once it's on the shelf, where it's one of the ideas", () => {
    expect(isNews({ ...r, onShelf: true }, "2026-12-28")).toBe(false);
  });
  it("isn't something that may not be a sequel at all", () => {
    expect(isNews({ ...r, maybe: true }, "2026-12-28")).toBe(false);
  });
  it("is one that has only started when that's what they're waiting for", () => {
    const started = { ...r, state: "airing", startOn: "2026-12-20", endOn: "2027-02-01" } as const;
    expect(isNews(started, "2026-12-28")).toBe(false);
    expect(isNews({ ...started, when: "start" }, "2026-12-28")).toBe(true);
  });
  it("isn't one with only a month or a year for a date", () => {
    expect(isNews({ ...r, endOn: "2026-12" }, "2026-12-28")).toBe(false);
  });
});

describe("what a vote would be on", () => {
  const t = (id: string, notOut: Title["notOut"] = null) => ({ id, notOut }) as Title;
  const night = (id: string) => ({ instead: { id } }) as Night;
  const shelf = [t("a"), t("b"), t("c", { on: null })];
  it("is everything on the shelf that's out", () => {
    expect(upForVote({ shelf, coming: [] }).map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("leaves out what's already set for a night", () => {
    expect(upForVote({ shelf, coming: [night("a")] }).map((x) => x.id)).toEqual(["b"]);
    expect(upForVote({ shelf, coming: [night("b")] }).map((x) => x.id)).toEqual(["a"]);
  });
});

describe("where something is", () => {
  it("lists what someone here has first, and keeps anything else it's on", () => {
    const services = [["Peacock", "Crunchyroll"], null, ["apple tv+"]];
    const c = whereChoices("Apple TV+", services);
    expect(c.had).toEqual(["Apple TV", "Peacock", "Crunchyroll"]);
    expect(c.others).toContain("Netflix");
    expect(c.others).not.toContain("Peacock");
    expect([c.picked, c.own]).toEqual(["Apple TV", ""]);
    expect(whereChoices("NBC", services)).toMatchObject({ picked: "NBC", own: "NBC" });
    expect(whereChoices("", services)).toMatchObject({ picked: "", own: "" });
  });
});

it("calls a vote early while there's more than a night left, or no telling", () => {
  const t = { kind: "show" as const, episodes: 8, perNight: 2, nights: 4 };
  expect(votingEarly(t, 5)).toBe(true);
  expect(votingEarly(t, 6)).toBe(false);
  expect(votingEarly({ ...t, episodes: null }, 0)).toBe(true);
  expect(votingEarly({ kind: "game", episodes: null, perNight: 1, nights: 3 }, 2)).toBe(false);
});

it("takes away the date that was set before for the same thing, and whatever else there is at that time", () => {
  const n = { of: "a", on: "2026-12-10", at: "20:30" };
  const x = (more: Partial<typeof n & { instead: boolean }>) => ({ of: "b", on: "2026-12-12", at: "19:00", instead: false, ...more });
  expect(takesAway(n, x({ of: "a" }))).toBe(true);
  expect(takesAway(n, x({ of: "a", instead: true }))).toBe(false);
  expect(takesAway(n, x({ on: n.on, at: n.at }))).toBe(true);
  expect(takesAway(n, x({ on: n.on }))).toBe(false);
  expect(takesAway(n, x({ on: n.on, instead: true }))).toBe(true);
  expect(takesAway(n, x({}))).toBe(false);
});
