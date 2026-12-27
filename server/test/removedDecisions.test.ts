import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const { removedMarks } = createRequire(import.meta.url)("../../scripts/removed-decisions.cjs") as {
  removedMarks: (diff: string) => { file: string; text: string }[];
};

const diff = (...lines: string[]): string => ["diff --git a/src/a.ts b/src/a.ts", "--- a/src/a.ts", "+++ b/src/a.ts", "@@ -1 +1 @@", ...lines].join("\n");

describe("removedMarks", () => {
  it("finds a removed line that says the owner chose something, and its file", () => {
    expect(removedMarks(diff("-// Due, then new (the owner's choice, 25 December 2026).", "+// New, then due."))).toEqual([
      { file: "src/a.ts", text: "Due, then new (the owner's choice, 25 December 2026)." },
    ]);
  });

  it("finds the other ways it's said here", () => {
    const said = ["It's only there while somebody is on it (the owner's idea).", "Two did, and went at the owner's word.", "The owner said that it came too often.", "It rained in the living room, which the owner didn't want."];
    expect(removedMarks(diff(...said.map((l) => `-// ${l}`))).map((m) => m.text)).toEqual(said);
  });

  it("leaves out one that only moved or was indented", () => {
    expect(removedMarks(diff("-// The owner picked this one.", "+    // The owner picked this one."))).toEqual([]);
  });

  it("leaves out other removed lines, and one that asks rather than tells", () => {
    expect(removedMarks(diff("-// Sorted by name.", "-// Turning it off instead is the owner's call."))).toEqual([]);
  });
});
