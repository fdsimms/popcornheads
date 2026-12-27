import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Most of CLAUDE.md's rules are in `.claude/rules/`, one file for each area, and each is only read along with the code its `paths:` match
// (CLAUDE.md, "Rules that load by path"). This keeps that working.

const ROOT = new URL("../../", import.meta.url), RULES = new URL(".claude/rules/", ROOT);
const read = (file: string, from = ROOT) => readFileSync(new URL(file, from), "utf8");

/** How long CLAUDE.md can be, because every session reads all of it, whatever it's about. */
const CLAUDE_MOST = 20_000;
/** How long a rules file can be: a little under the 40,000 characters past which a session sees only the start of one. */
const RULES_MOST = 38_000;

/** What a rules file says it's for. */
const pathsOf = (source: string) => [...(/^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? "").matchAll(/^\s+-\s+"([^"]+)"\s*$/gm)].map((m) => m[1]!);
/** Whether a file is one of those: `**` is any number of folders, and `*` is part of one name. */
const matches = (glob: string, file: string) =>
  new RegExp(`^${glob.split(/(\*\*\/|\*\*|\*)/).map((bit) => ({ "**/": "(?:.*/)?", "**": ".*", "*": "[^/]*" })[bit] ?? bit.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("")}$`).test(file);

describe("a path in a rules file", () => {
  it("is any depth with **, and one name with *", () => {
    expect(matches("phone/**", "phone/modules/card/index.ts")).toBe(true);
    expect(matches("**/*.css", "web/src/styles.css")).toBe(true);
    expect(matches("web/src/screens/Settings*.tsx", "web/src/screens/SettingsPages.tsx")).toBe(true);
    expect(matches("web/src/Settings*.tsx", "web/src/screens/SettingsPages.tsx")).toBe(false);
    expect(matches("shared/hat.ts", "shared/hat-ts")).toBe(false);
  });
});

describe("the rules for Claude", () => {
  const files = readdirSync(RULES).filter((f) => f.endsWith(".md"));
  const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);

  it("are short enough in CLAUDE.md for every session to read", () => {
    const size = read("CLAUDE.md").length;
    expect(size, `CLAUDE.md is ${size} characters. Move what's about one area to its file in .claude/rules/.`).toBeLessThanOrEqual(CLAUDE_MOST);
  });
  it.each(files)("are short enough in %s to be read whole", (file) => {
    const size = read(file, RULES).length;
    expect(size, `${file} is ${size} characters. Split it in two.`).toBeLessThanOrEqual(RULES_MOST);
  });
  it.each(files)("are for code that's there, in %s", (file) => {
    const paths = pathsOf(read(file, RULES));
    expect(paths.length, `${file} has no paths:, so every session would read it`).toBeGreaterThan(0);
    expect(paths.filter((p) => !tracked.some((t) => matches(p, t))), `${file}: no file matches these`).toEqual([]);
  });
  it("are all in CLAUDE.md's table", () => {
    const claude = read("CLAUDE.md");
    expect(files.filter((f) => !claude.includes(`| \`${f}\` |`))).toEqual([]);
  });
});
