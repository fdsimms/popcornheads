import { type IdOf, type Outfit, PARTS, PART_NAMES, type Part, type ShowId, type Thing, nameOf, offered, outfitFrom, prizesOn } from "./outfit.ts";

// A short code for an outfit, to send to someone so they can wear the same thing. The code is the outfit itself, written as 15 letters and
// digits, or 20 when there's more to say, so nothing is saved, it never runs out, and the same outfit always has the same one. The color of
// somebody's own box isn't in it, because each is one person's alone.
//
// Each part is a number: where its id is in NUMBERS. Codes stay in messages for years, so a list here is only ever added to at its end, and
// what's in ROOM never changes (server/test/outfitCode.test.ts has what shipped). PARTS itself can be in any order. A new part goes at the end
// of ROOM: a code from before it has nothing there, which reads as the first in its list. What's here fills 15 up to the `dye`, so an outfit with
// that or shoes picked mostly takes 20, and there's room in those for a lot more parts.

/** What was taken out of the app for good (the owner's choice, 27 December 2026, over putting it away). Its number stays taken, and an old code with it puts on nothing there. */
export const GONE = ["binoculars", "grub"] as const;
const isGone = (id: string) => (GONE as readonly string[]).includes(id);

export const NUMBERS: { [P in Part]: readonly (IdOf<P> | (typeof GONE)[number])[] } = {
  print: ["stripes", "plain", "thin", "dots", "checks", "zigzag", "stars", "hearts", "jungle", "vines", "crabs", "eiffel-towers", "houndstooth"],
  ink: ["white", "yellow", "orange", "red", "pink", "purple", "blue", "teal", "green", "plum"],
  dye: ["own", "white", "yellow", "orange", "red", "pink", "purple", "blue", "teal", "green", "plum", "black"],
  clothes: ["none", "striped-shirt", "overalls", "tuxedo", "cape", "safari-vest", "bikini-top", "t-shirt", "hoodie", "sweater", "pajamas", "bathrobe", "tweed-jacket", "checked-trench", "striped-gown", "silk-scarf", "feather-boa", "chefs-jacket"],
  shape: ["mound", "big", "pigtails", "swoop", "tower", "flat", "slide", "buns", "long", "bangs", "ponytail", "mohawk"],
  flavor: ["butter", "cheddar", "caramel", "cheddar-caramel", "chocolate", "cotton-candy", "blue-raspberry", "sour-apple", "rainbow", "burnt"],
  eyes: ["dots", "big", "wide", "lashes", "sleepy", "smiling", "wink", "side-eye", "brows", "starry", "love", "one", "laughing", "teary", "crying", "worried", "scared", "angry", "suspicious", "doubtful", "eye-roll", "dizzy"],
  glasses: ["none", "round", "square", "cat-eye", "3d", "shades", "hearts", "stars", "visor", "mask", "monocle", "eye-patch", "binoculars", "cream-shades", "gold-shades", "oval-shades", "lace-mask"],
  mouth: ["happy", "smile", "toothy", "buck-teeth", "tongue", "smirk", "cat", "fangs", "braces", "lipstick", "ooh", "gum", "laughing", "kiss", "gasp", "serious", "wobbly", "gritted", "frown", "pout", "wailing", "grub"],
  face: ["none", "blush", "freckles", "beauty-mark", "whiskers", "bandage", "game-face", "stars", "mustache", "curled-mustache", "goatee", "beard", "mud", "camo", "bug-bites", "crabs", "full-beard", "stubble", "kiss-marks"],
  hat: ["none", "usher", "cap", "beanie", "party", "crown", "bow", "flower", "headphones", "cowboy", "top-hat", "wizard", "cat-ears", "horns", "halo", "propeller", "bush-hat", "bug-net", "headlamp", "banana-leaf", "tree-frog", "crabs", "beret", "pigeon", "bucket-hat", "big-black-hat", "earmuffs"],
  tint: ["red", "yellow", "teal", "blue", "pink", "white", "plum"],
  body: ["box", "tub", "paper-bag", "microwave-bag", "designer-bag"],
  hand: ["none", "soda", "popcorn", "pizza", "ticket", "remote", "controller", "clapperboard", "foam-finger", "balloon", "wand", "sword", "flare-gun", "torch", "machete", "toucan", "coconut", "money", "hermit-crab", "gold-flare-gun", "goblet", "just-married", "gold-key", "bow-and-arrow", "champagne", "perfume", "camera-phone", "croissant", "omelette-pan", "microphone", "macarons", "baguette"],
  hairColor: ["black", "brown", "ginger", "blond", "gray"],
  shoes: ["none", "sneakers", "striped-socks", "odd-socks", "bunny-slippers", "fluffy-slippers", "clogs", "flip-flops", "socks-and-slides", "platform-heels", "ankle-boots", "ballet-flats", "jungle-boots", "muddy-boots", "leaf-wraps", "river-sandals", "crabs", "stepped-in-it"],
};
/** How many of each part a code has room for. There's the most for what every show brings more of. */
export const ROOM: readonly (readonly [part: Part, most: number])[] = [
  ["print", 40], ["ink", 16], ["clothes", 60], ["shape", 24], ["flavor", 20], ["eyes", 40], ["glasses", 40], ["mouth", 40], ["face", 60], ["hat", 120], ["tint", 12], ["hand", 120], ["body", 20],
  ["dye", 20], ["hairColor", 12], ["shoes", 80],
];

/** Without I, L, O and U, which are easy to take for something else. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/**
 * The lengths a code can be, and an outfit gets the first that has room for it. So one without anything new in it has the code it always had.
 *
 * An outfit's number is multiplied by `mix`, and only what's left over from this prime is kept. So two outfits that are nearly the same have
 * nothing alike in their codes. Doing the same with `back` undoes it. All of ROOM multiplied together has to stay under the last prime.
 */
export const SIZES = [
  { length: 15, prime: 1021052212512355721833n, mix: 631044971620916552835n, back: 396024554906442887918n },
  { length: 20, prime: 34260827033195389229640627089n, mix: 28453499302118393202904547499n, back: 27649071464105375437195105688n },
] as const;
/** Every code is a multiple of this. As it's a prime over 32, getting one letter wrong or swapping two that are side by side never makes another. */
const CHECK = 37n;

export function codeOf(outfit: Outfit): string {
  const n = ROOM.reduceRight((n, [part, most]) => n * BigInt(most) + BigInt((NUMBERS[part] as readonly string[]).indexOf(outfit[part])), 0n);
  // One is added so that the first outfit isn't all zeros.
  const { length, prime, mix } = SIZES.find((size) => n + 1n < size.prime)!;
  let left = (((n + 1n) * mix) % prime) * CHECK, code = "";
  for (let i = 0; i < length; i++, left /= 32n) code = LETTERS[Number(left % 32n)] + (i && i % 5 === 0 ? "-" : "") + code;
  return code;
}

/** What somebody typed or pasted, as the letters of a code. It can be the whole message it came in. */
const lettersIn = (text: string) =>
  (/\b\w{5}(-\w{5}){2,3}\b/.exec(text)?.[0] ?? text).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
/** The outfit in a code. `"newer"` is a real code with something in it that this version of the app doesn't have, and null isn't a code. */
export function outfitIn(text: string): Outfit | "newer" | null {
  const letters = lettersIn(text);
  const size = SIZES.find(({ length }) => length === letters.length);
  if (!size) return null;
  const sent = [...letters].reduce((n, x) => n * 32n + BigInt(LETTERS.indexOf(x)), 0n);
  let n = (((sent / CHECK) * size.back) % size.prime) - 1n;
  if (sent % CHECK || sent / CHECK >= size.prime || n < 0n) return null;
  const ids: Partial<Record<Part, string>> = {};
  for (const [part, most] of ROOM) {
    const id = NUMBERS[part][Number(n % BigInt(most))];
    ids[part] = id && isGone(id) ? PARTS[part][0].id : id;
    n /= BigInt(most);
  }
  // Anything still left is a part that was added since.
  return (n === 0n && outfitFrom(ids)) || "newer";
}

const without = (outfit: Outfit, parts: readonly Part[]): Outfit => ({ ...outfit, ...Object.fromEntries(parts.map((part) => [part, PARTS[part][0].id])) });
/**
 * What of an outfit goes in the code somebody sends, which is all of it but a prize. Nobody else could put one on, and whoever got the code would
 * learn that its sender had won, maybe before they've looked at what happened. `kept` is what that was, to tell the sender.
 */
export function sendable(outfit: Outfit): { outfit: Outfit; kept: Thing[] } {
  const kept = prizesOn(outfit).map(({ part, id }) => ({ part, id, name: nameOf(part, id) }));
  return { outfit: without(outfit, kept.map((k) => k.part)), kept };
}
/**
 * What somebody can put on of an outfit from a code: only what they could pick (`offered`). Nobody new can pick something that's put away, however
 * they came by it, so it's left off unless they have it on already. `left` is what that was, to tell them.
 */
export function wearable(outfit: Outfit, theirs: (part: Part) => readonly string[], sets: readonly ShowId[]): { outfit: Outfit; left: Part[] } {
  const left = PART_NAMES.filter((part) => !offered(part, theirs(part), sets).some((c) => c.id === outfit[part]));
  return { outfit: without(outfit, left), left };
}
