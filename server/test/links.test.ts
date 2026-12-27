import { describe, expect, it } from "vitest";
import { actOf } from "../../shared/acting.ts";
import { parts, shortLink, tooLong } from "../../shared/links.ts";
import { MOST_WORDS } from "../../shared/talk.ts";

const hrefs = (words: string) => parts(words).flatMap((p) => (p.href ? [p.href] : []));

describe("links in the chat", () => {
  it("finds them, without the punctuation around them", () => {
    expect(hrefs("look: https://example.com/a?b=1&c=2!")).toEqual(["https://example.com/a?b=1&c=2"]);
    expect(hrefs("(see www.example.com.)")).toEqual(["https://www.example.com"]);
    expect(hrefs("https://en.wikipedia.org/wiki/Popcorn_(food)")).toEqual(["https://en.wikipedia.org/wiki/Popcorn_(food)"]);
    expect(parts("a https://example.com b").map((p) => p.text).join("")).toBe("a https://example.com b");
  });
  it("leaves alone what only looks a bit like one", () => {
    expect(hrefs("no way.He did not")).toEqual([]);
    expect(hrefs("javascript:alert(1) http://nodot")).toEqual([]);
  });
  it("counts a long one as short", () => {
    const long = `https://example.com/${"x".repeat(300)}`;
    expect(tooLong(`${"a".repeat(100)} ${long}`, MOST_WORDS)).toBe(false);
    expect(tooLong(`${"a".repeat(130)} ${long}`, MOST_WORDS)).toBe(true);
    expect(tooLong("a".repeat(141), MOST_WORDS)).toBe(true);
    expect(tooLong(`https://example.com/${"x".repeat(2000)}`, MOST_WORDS)).toBe(true);
  });
  it("is shown short, and never acted out", () => {
    expect(shortLink("https://www.example.com/")).toBe("example.com");
    expect(shortLink(`https://example.com/${"x".repeat(60)}`)).toHaveLength(34);
    expect(actOf("https://youtu.be/loool!!")).toBeNull();
  });
});
