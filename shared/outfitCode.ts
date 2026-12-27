import { type IdOf, type Outfit, PARTS, PART_NAMES, type Part, offered, outfitFrom } from "./outfit.ts";

// A short code for an outfit, to send to someone so they can wear the same thing. The code is the outfit itself, written as 12 letters and
// digits, so nothing is saved, it never runs out, and the same outfit always has the same one. A color isn't in it, because each is
// one person's alone.
//
// Each part is a number: where its id is in NUMBERS. Codes stay in messages for years, so a list here is only ever added to at its end, and
// ROOM never changes (server/test/outfitCode.test.ts has what shipped). PARTS itself can be in any order. A list that outgrows its room, or
// a new part, needs a longer code, and the ones there are have to go on working beside it.

export const NUMBERS: { [P in Part]: readonly IdOf<P>[] } = {
  print: ["stripes", "plain", "thin", "dots", "checks", "zigzag", "stars", "hearts", "striped-shirt", "overalls", "tuxedo", "cape", "jungle", "vines", "safari-vest", "crabs"],
  shape: ["mound", "big", "pigtails", "swoop", "tower", "flat", "slide", "buns", "long", "bangs", "ponytail", "mohawk"],
  flavor: ["butter", "cheddar", "caramel", "cheddar-caramel", "chocolate", "cotton-candy", "blue-raspberry", "sour-apple", "rainbow"],
  eyes: ["dots", "big", "wide", "lashes", "sleepy", "smiling", "wink", "side-eye", "brows", "starry", "love", "one", "laughing", "teary", "crying", "worried", "scared", "angry", "suspicious", "doubtful", "eye-roll", "dizzy"],
  glasses: ["none", "round", "square", "cat-eye", "3d", "shades", "hearts", "stars", "visor", "mask", "monocle", "eye-patch", "binoculars"],
  mouth: ["happy", "smile", "toothy", "buck-teeth", "tongue", "smirk", "cat", "fangs", "braces", "lipstick", "ooh", "gum", "laughing", "kiss", "gasp", "serious", "wobbly", "gritted", "frown", "pout", "wailing", "grub"],
  face: ["none", "blush", "freckles", "beauty-mark", "whiskers", "bandage", "game-face", "stars", "mustache", "curled-mustache", "goatee", "beard", "mud", "camo", "bug-bites", "crabs"],
  hat: ["none", "usher", "cap", "beanie", "party", "crown", "bow", "flower", "headphones", "cowboy", "top-hat", "wizard", "cat-ears", "horns", "halo", "propeller", "bush-hat", "bug-net", "headlamp", "banana-leaf", "tree-frog", "crabs"],
  tint: ["red", "yellow", "teal", "blue", "pink", "white", "plum"],
  hand: ["none", "soda", "popcorn", "pizza", "ticket", "remote", "controller", "clapperboard", "foam-finger", "balloon", "wand", "sword", "flare-gun", "torch", "machete", "toucan", "coconut", "money", "hermit-crab"],
};
/** How many of each part a code has room for, in the order they're written. There's the most for what every show brings more of. */
export const ROOM: readonly (readonly [part: Part, most: number])[] = [["print", 90], ["shape", 20], ["flavor", 16], ["eyes", 40], ["glasses", 40], ["mouth", 40], ["face", 90], ["hat", 120], ["tint", 10], ["hand", 120]];

/** Without I, L, O and U, which are easy to take for something else. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", LENGTH = 12;
/** How many outfits there's room for. */
const ALL = ROOM.reduce((n, [, most]) => n * BigInt(most), 1n);
/**
 * An outfit's number is multiplied by MIX, and only what's left over from a prime a bit bigger than ALL is kept. So two outfits that are nearly
 * the same have nothing alike in their codes. Doing the same with BACK undoes it.
 */
const PRIME = 31160040665049917n, MIX = 19257964221829728n, BACK = 3620219438974225n;
/** Every code is a multiple of this. As it's a prime over 32, getting one letter wrong or swapping two that are side by side never makes another. */
const CHECK = 37n;

export function codeOf(outfit: Outfit): string {
  const n = ROOM.reduce((n, [part, most]) => n * BigInt(most) + BigInt((NUMBERS[part] as readonly string[]).indexOf(outfit[part])), 0n);
  let left = (((n + 1n) * MIX) % PRIME) * CHECK, code = "";
  for (let i = 0; i < LENGTH; i++, left /= 32n) code = LETTERS[Number(left % 32n)] + (i && i % 4 === 0 ? "-" : "") + code;
  return code;
}

/** What somebody typed or pasted, as the letters of a code. It can be the whole message it came in. */
const lettersIn = (text: string) =>
  (/\b\w{4}-\w{4}-\w{4}\b/.exec(text)?.[0] ?? text).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
/** The outfit in a code. `"newer"` is a real code with something in it that this version of the app doesn't have, and null isn't a code. */
export function outfitIn(text: string): Outfit | "newer" | null {
  const letters = lettersIn(text);
  if (letters.length !== LENGTH) return null;
  const sent = [...letters].reduce((n, x) => n * 32n + BigInt(LETTERS.indexOf(x)), 0n);
  // The number it was, before one was added so that the first outfit isn't all zeros.
  let n = (((sent / CHECK) * BACK) % PRIME) - 1n;
  if (sent % CHECK || sent / CHECK >= PRIME || n < 0n || n >= ALL) return null;
  const ids: Partial<Record<Part, string>> = {};
  for (const [part, most] of [...ROOM].reverse()) {
    ids[part] = NUMBERS[part][Number(n % BigInt(most))];
    n /= BigInt(most);
  }
  return outfitFrom(ids) ?? "newer";
}

/**
 * What somebody can put on of an outfit from a code. Nobody new can pick something that's put away, however they came by it, so it's left
 * off unless they have it on already. `left` is what that was, to tell them.
 */
export function wearable(outfit: Outfit, worn: (part: Part) => readonly string[]): { outfit: Outfit; left: Part[] } {
  const left = PART_NAMES.filter((part) => !offered(part, worn(part)).some((c) => c.id === outfit[part]));
  return { outfit: { ...outfit, ...Object.fromEntries(left.map((part) => [part, PARTS[part][0].id])) }, left };
}
