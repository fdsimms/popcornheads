import { describe, expect, it } from "vitest";
import { cast, credits, roomEach, seats } from "../../shared/credits.ts";
import { AFTER, type Line } from "../../shared/talk.ts";

const line = (id: string, by: string, at: number, pieces = 0, to: string | null = null): Line => ({ id, by, at, words: pieces ? "" : id, pieces, to });
const at = (ms: number) => String(ms / 60_000);

describe("credits", () => {
  it("names who threw the most, got hit the most and said the most, and the loudest minute", () => {
    const lines = [line("a", "ana", 0), line("b", "ana", 1000), line("c", "ben", 600_000, 5, "cam"), line("d", "ben", 610_000, 4, "cam"), line("e", "cam", 620_000, 2)];
    expect(credits(lines, at)).toEqual([
      { head: "Most popcorn thrown", who: ["ben"], detail: "9 pieces" },
      { head: "Hit the most", who: ["cam"], detail: "9 pieces" },
      { head: "Said the most", who: ["ana"], detail: "2 messages" },
      { head: "The loudest minute", who: [], detail: "10" },
    ]);
  });
  it("gives a tie to everyone level, and leaves out what nobody did", () => {
    expect(credits([line("a", "ana", 0), line("b", "ben", 0)], at)).toEqual([{ head: "Said the most", who: ["ana", "ben"], detail: "1 message" }]);
    expect(credits([], at)).toEqual([]);
    // A time of 0:00 would look as if nothing was.
    expect(credits([line("a", "ana", 0), line("b", "ben", 0), line("c", "ana", 9 * 60_000)], at).at(-1)).toMatchObject({ head: "The loudest minute", detail: "The first one" });
  });
  it("is about what went on during it, and not what anyone says afterward", () => {
    const during = [line("a", "ana", 0)], after = [line("b", "ben", AFTER), line("c", "ben", AFTER)];
    expect(credits([...during, ...after], at)).toEqual(credits(during, at));
    expect(cast([...during, ...after], "ana")).toEqual(["ana"]);
  });
  it("stars whoever is watching first, then anyone who did or caught something", () => {
    expect(cast([line("a", "ben", 0, 1, "cam")], "ana")).toEqual(["ana", "ben", "cam"]);
  });
  // Eight in the group and four guests.
  it.each([1, 2, 3, 4, 5, 8, 12])("puts %i people down the sides without anyone over somebody else, on the way down to Skip, or late for their name", (n) => {
    const all = seats(n);
    expect(all).toHaveLength(n);
    expect(all.at(-1)!.right).toBe(false);
    for (const side of [true, false]) {
      const tops = all.filter((s) => s.right === side).map((s) => s.top);
      tops.slice(1).forEach((top, i) => expect(top - tops[i]).toBeGreaterThanOrEqual(roomEach(n) - 1e-9));
    }
    for (const { top, after } of all) {
      expect(top).toBeLessThan(75.01);
      expect(after).toBeLessThan(3.61);
    }
  });
});
