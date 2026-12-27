import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { type Outfit, PARTS, PART_NAMES, type Part, choicesOf, plainOutfit, surpriseOutfit } from "../../shared/outfit.ts";
import { NUMBERS, ROOM, codeOf, outfitIn, wearable } from "../../shared/outfitCode.ts";

// Codes are in messages from long ago, so what's in NUMBERS never changes place. This is how many of each part there were the last time
// something was added, and a hash of their ids in order. Add yours at the end of its list in NUMBERS. If the failing test says that what's there
// already has moved, put it back. If it only says there's more now, copy the new line here.
const SHIPPED: Record<Part, [count: number, hash: string]> = {
  print: [16, "364f9d38cad5"],
  shape: [12, "ebc173724cc5"],
  flavor: [9, "e914dbc2022a"],
  eyes: [22, "63084bdcc330"],
  glasses: [13, "49af206e74a2"],
  mouth: [22, "b0ca4e39a1a1"],
  face: [16, "e60dad72756f"],
  hat: [22, "fa85bfa838f9"],
  tint: [7, "56a425936ee6"],
  hand: [19, "9379a876aee0"],
};
const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12);

const plain = plainOutfit(0);
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("an outfit's code", () => {
  it("is the same outfit again, whatever's in it", () => {
    const some = Array.from({ length: 2000 }, () => surpriseOutfit(random));
    for (const outfit of [plain, ...PART_NAMES.flatMap((part) => choicesOf(part).map(({ id }) => ({ ...plain, [part]: id }) as Outfit)), ...some]) {
      const code = codeOf(outfit);
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
      expect(outfitIn(code)).toEqual(outfit);
    }
  });
  it("is read however it's typed, and out of the message it came in", () => {
    const outfit: Outfit = { ...plain, hat: "tree-frog", hand: "torch", print: "vines" }, code = codeOf(outfit);
    for (const text of [code.toLowerCase(), ` ${code} `, code.replaceAll("-", ""), code.replaceAll("-", " "), code.replaceAll("-", "–"), `To dress your popcorn box like mine, use this code: ${code}`, `${code}.\nSee you at 8:30!`])
      expect(outfitIn(text), text).toEqual(outfit);
    // Letters that aren't in any code are read as what they look like.
    const zeros = codeOf(plain);
    expect(zeros).toContain("0");
    expect(outfitIn(zeros.replaceAll("0", "o"))).toEqual(plain);
  });
  it("is refused with one letter wrong, or two side by side swapped", () => {
    for (const outfit of [plain, surpriseOutfit(random), surpriseOutfit(random)]) {
      const code = codeOf(outfit).replaceAll("-", "");
      for (let i = 0; i < code.length; i++) {
        for (const x of "0123456789ABCDEFGHJKMNPQRSTVWXYZ") if (x !== code[i]) expect(outfitIn(code.slice(0, i) + x + code.slice(i + 1))).toBeNull();
        if (i && code[i] !== code[i - 1]) expect(outfitIn(code.slice(0, i - 1) + code[i] + code[i - 1] + code.slice(i + 1))).toBeNull();
      }
    }
  });
  it("is nothing else somebody might put there", () => {
    for (const text of ["", "0", "123456", "hello", "0000-0000-0000", "ZZZZ-ZZZZ-ZZZZ", "ana@example.com", "https://popcornheads.example/guest/0123456789ab", codeOf(plain) + "7", "🍿🍿🍿🍿🍿🍿"]) expect(outfitIn(text), text).toBeNull();
  });
  it("says when it has something this version doesn't, instead of putting on the rest", () => {
    const hats = NUMBERS.hat as unknown as string[];
    hats.push("made-later");
    const code = codeOf({ ...plain, hat: "made-later" as Outfit["hat"] });
    hats.pop();
    expect(outfitIn(code)).toBe("newer");
  });
});

describe("the numbers in a code", () => {
  it("are there for everything there is, with room for more", () => {
    expect(ROOM.map(([part]) => part).sort()).toEqual([...PART_NAMES].sort());
    for (const [part, most] of ROOM) {
      expect([...NUMBERS[part]].sort(), part).toEqual(choicesOf(part).map((c) => c.id).sort());
      expect(NUMBERS[part].length, part).toBeLessThanOrEqual(most);
    }
  });
  it("never change once they've shipped", () => {
    for (const part of PART_NAMES) expect(hash(NUMBERS[part].slice(0, SHIPPED[part][0]).join()), `${part}: what was there already has moved`).toBe(SHIPPED[part][1]);
    expect(Object.fromEntries(PART_NAMES.map((part) => [part, [NUMBERS[part].length, hash(NUMBERS[part].join())]])), "there's more now").toEqual(SHIPPED);
  });
  it("still read codes that were sent before", () => {
    expect(outfitIn("KRVQ-KEBZ-99Z0")).toEqual(plain);
    expect(outfitIn("513Z-4BFF-G486")).toEqual({ ...plain, print: "dots", shape: "bangs", flavor: "caramel", eyes: "wink", hat: "wizard", hand: "sword" });
  });
});

describe("putting on an outfit from a code", () => {
  const none = () => [];
  it("puts on all of it when there's nothing in it that's put away", () => {
    const outfit: Outfit = { ...plain, hat: "bug-net", hand: "machete", face: "mud" };
    expect(wearable(outfit, none)).toEqual({ outfit, left: [] });
  });
  it("leaves off what's put away, and says so, unless they have it on", () => {
    const sent: Outfit = { ...plain, print: "cape", hat: "wizard", hand: "sword", eyes: "wink" };
    expect(wearable(sent, none)).toEqual({ outfit: { ...plain, eyes: "wink" }, left: ["print", "hat", "hand"] });
    expect(wearable(sent, (part) => (part === "hat" ? ["none", "wizard"] : []))).toEqual({ outfit: { ...plain, eyes: "wink", hat: "wizard" }, left: ["print", "hand"] });
    // Only what's put away, out of everything there is.
    for (const part of PART_NAMES) for (const { id, away } of choicesOf(part)) expect(wearable({ ...plain, [part]: id }, none).outfit[part], `${part} ${id}`).toBe(away ? PARTS[part][0].id : id);
  });
});
