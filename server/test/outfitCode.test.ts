import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { type Outfit, PARTS, PART_NAMES, type Part, SHOWS, choicesOf, plainOutfit, prizeOf, setsOut, surpriseOutfit } from "../../shared/outfit.ts";
import { GONE, NUMBERS, ROOM, SIZES, codeOf, outfitIn, sendable, wearable } from "../../shared/outfitCode.ts";

// Codes are in messages from long ago, so what's in NUMBERS never changes place. This is how many of each part there were the last time
// something was added, and a hash of their ids in order. Add yours at the end of its list in NUMBERS. If the failing test says that what's there
// already has moved, put it back. If it only says there's more now, copy the new line here.
const SHIPPED: Record<Part, [count: number, hash: string]> = {
  print: [13, "2b9bb38a727e"],
  ink: [10, "fb7c86ef4075"],
  dye: [12, "2bca9d0adafe"],
  clothes: [18, "cfd973e467fe"],
  shape: [12, "ebc173724cc5"],
  flavor: [10, "c6fcfc5d42f9"],
  eyes: [22, "63084bdcc330"],
  glasses: [17, "69dfc83a192d"],
  mouth: [22, "b0ca4e39a1a1"],
  face: [19, "2cddde50a4c1"],
  hairColor: [5, "72e408b544f8"],
  hat: [27, "ad2e8147c60d"],
  tint: [7, "56a425936ee6"],
  hand: [32, "c31872bf13d6"],
  body: [5, "2b71c5c680be"],
  shoes: [18, "c78fcf981c52"],
};
const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12);

const plain = plainOutfit(0), sets = setsOut([]);
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("an outfit's code", () => {
  it("is the same outfit again, whatever's in it", () => {
    const some = Array.from({ length: 2000 }, () => surpriseOutfit(sets, random));
    for (const outfit of [plain, ...PART_NAMES.flatMap((part) => choicesOf(part).map(({ id }) => ({ ...plain, [part]: id }) as Outfit)), ...some]) {
      const code = codeOf(outfit);
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){2,3}$/);
      expect(outfitIn(code)).toEqual(outfit);
    }
  });
  it("is only longer with shoes on, or when a color for clothes has been picked", () => {
    const length = (outfit: Outfit) => codeOf(outfit).replaceAll("-", "").length;
    expect(length({ ...plain, clothes: "pajamas" })).toBe(15);
    expect(length({ ...plain, clothes: "pajamas", dye: "black" })).toBe(20);
    expect(length({ ...plain, shoes: "sneakers" })).toBe(20);
  });
  it("is read however it's typed, and out of the message it came in", () => {
    for (const dye of ["own", "purple"] as const) {
      const outfit: Outfit = { ...plain, hat: "tree-frog", hand: "torch", print: "vines", dye }, code = codeOf(outfit);
      for (const text of [code.toLowerCase(), ` ${code} `, code.replaceAll("-", ""), code.replaceAll("-", " "), code.replaceAll("-", "–"), `To dress your popcorn box like mine, use this code: ${code}`, `${code}.\nSee you at 8:30!`])
        expect(outfitIn(text), text).toEqual(outfit);
    }
    // Letters that aren't in any code are read as what they look like.
    for (const [is, looks] of ["0O", "0o", "1I", "1l", "VU"]) {
      const other = Array.from({ length: 200 }, () => surpriseOutfit(sets, random)).find((o) => codeOf(o).includes(is))!;
      expect(outfitIn(codeOf(other).replaceAll(is, looks)), looks).toEqual(other);
    }
  });
  it("is refused with one letter wrong, or two side by side swapped", () => {
    for (const outfit of [plain, { ...plain, dye: "black" } as Outfit, surpriseOutfit(sets, random), surpriseOutfit(sets, random)]) {
      const code = codeOf(outfit).replaceAll("-", "");
      for (let i = 0; i < code.length; i++) {
        for (const x of "0123456789ABCDEFGHJKMNPQRSTVWXYZ") if (x !== code[i]) expect(outfitIn(code.slice(0, i) + x + code.slice(i + 1))).toBeNull();
        if (i && code[i] !== code[i - 1]) expect(outfitIn(code.slice(0, i - 1) + code[i] + code[i - 1] + code.slice(i + 1))).toBeNull();
      }
    }
  });
  it("is nothing else somebody might put there", () => {
    for (const text of ["", "0", "123456", "hello", "00000-00000-00000", "ZZZZZ-ZZZZZ-ZZZZZ", "ana@example.com", "https://popcornheads.example/guest/0123456789ab", codeOf(plain) + "7", "🍿🍿🍿🍿🍿🍿🍿🍿"]) expect(outfitIn(text), text).toBeNull();
  });
  it("says when it has something this version doesn't, instead of putting on the rest", () => {
    const hats = NUMBERS.hat as unknown as string[];
    hats.push("made-later");
    const code = codeOf({ ...plain, hat: "made-later" as Outfit["hat"] });
    hats.pop();
    expect(outfitIn(code)).toBe("newer");
  });
  it("still works once there's a new part, which it has nothing of", () => {
    const outfit: Outfit = { ...plain, hat: "bush-hat", clothes: "safari-vest", ink: "teal" }, before = codeOf(outfit);
    const rooms = ROOM as unknown as [string, number][], numbers = NUMBERS as unknown as Record<string, string[]>;
    rooms.push(["gloves", 4]);
    numbers.gloves = ["none", "mittens"];
    const [without, mittens] = ["none", "mittens"].map((gloves) => codeOf({ ...outfit, gloves } as Outfit));
    rooms.pop();
    delete numbers.gloves;
    expect(without).toBe(before);
    // And whoever's app doesn't have the new part yet is told so.
    expect(outfitIn(mittens)).toBe("newer");
  });
});

describe("the numbers in a code", () => {
  it("are there for everything there is, with room for more", () => {
    expect(ROOM.map(([part]) => part).sort()).toEqual([...PART_NAMES].sort());
    for (const [part, most] of ROOM) {
      expect(NUMBERS[part].filter((id) => !(GONE as readonly string[]).includes(id)).sort(), part).toEqual(choicesOf(part).map((c) => c.id).sort());
      expect(NUMBERS[part].length, part).toBeLessThanOrEqual(most);
    }
    expect(ROOM.reduce((n, [, most]) => n * BigInt(most), 1n)).toBeLessThan(SIZES[SIZES.length - 1].prime);
    for (const { prime, mix, back } of SIZES) expect((mix * back) % prime).toBe(1n);
  });
  it("never change once they've shipped", () => {
    for (const part of PART_NAMES) expect(hash(NUMBERS[part].slice(0, SHIPPED[part][0]).join()), `${part}: what was there already has moved`).toBe(SHIPPED[part][1]);
    expect(Object.fromEntries(PART_NAMES.map((part) => [part, [NUMBERS[part].length, hash(NUMBERS[part].join())]])), "there's more now").toEqual(SHIPPED);
  });
  it("put on nothing where an old code has what's gone", () => {
    const code = codeOf({ ...plain, glasses: "binoculars" as Outfit["glasses"] });
    expect(outfitIn(code)).toEqual(plain);
  });
  it("still read codes that were sent before", () => {
    expect(outfitIn("KRVQK-EBZ99-ZX1QF")).toEqual(plain);
    expect(outfitIn("8DXWC-A7TM7-07APZ")).toEqual({ ...plain, print: "dots", ink: "yellow", clothes: "cape", shape: "bangs", flavor: "caramel", eyes: "wink", hat: "wizard", hand: "sword" });
  });
});

describe("putting on an outfit from a code", () => {
  const none = () => [];
  it("never brings a prize, whoever sends it, unless they've won it too", () => {
    for (const { id } of SHOWS) {
      const prize = prizeOf(id);
      if (!prize) continue;
      const on: Outfit = { ...plain, hat: "bush-hat", [prize.part]: prize.id }, off: Outfit = { ...plain, hat: "bush-hat" };
      // The code that's sent doesn't have it, so it doesn't say that its sender was right.
      expect(sendable(on)).toEqual({ outfit: off, kept: [prize] });
      expect(sendable(off)).toEqual({ outfit: off, kept: [] });
      expect(wearable(on, none, [id, "outlast"])).toEqual({ outfit: off, left: [prize.part] });
      expect(wearable(on, () => [prize.id], ["outlast"])).toEqual({ outfit: on, left: [] });
    }
  });
  it("leaves off what's from a show that waits until it's on", () => {
    const sent: Outfit = { ...plain, hand: "goblet" };
    expect(wearable(sent, none, sets)).toEqual({ outfit: plain, left: ["hand"] });
    expect(wearable(sent, none, ["outlast", "love-is-blind"])).toEqual({ outfit: sent, left: [] });
  });
  it("puts on all of it when there's nothing in it that's put away", () => {
    const outfit: Outfit = { ...plain, hat: "bug-net", hand: "machete", face: "mud" };
    expect(wearable(outfit, none, sets)).toEqual({ outfit, left: [] });
  });
  it("leaves off what's put away, and says so, unless they have it on", () => {
    const sent: Outfit = { ...plain, clothes: "cape", hat: "wizard", hand: "sword", eyes: "wink" };
    expect(wearable(sent, none, sets)).toEqual({ outfit: { ...plain, eyes: "wink" }, left: ["clothes", "hat", "hand"] });
    expect(wearable(sent, (part) => (part === "hat" ? ["none", "wizard"] : []), sets)).toEqual({ outfit: { ...plain, eyes: "wink", hat: "wizard" }, left: ["clothes", "hand"] });
    // Only what's put away, out of everything there is.
    for (const part of PART_NAMES) for (const { id, away, prize } of choicesOf(part)) expect(wearable({ ...plain, [part]: id }, none, SHOWS.map((x) => x.id)).outfit[part], `${part} ${id}`).toBe(away || prize ? PARTS[part][0].id : id);
  });
});
