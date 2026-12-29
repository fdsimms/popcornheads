import type { HatSize } from "./hat.ts";
import type { Kind } from "./types.ts";

// What a popcorn box can be dressed in: the names of everything, and which of it goes with one show. The drawings are web/src/parts.ts,
// which has to have one for every id here. An id is what's saved, so it never changes and none is ever taken out. A new one goes
// anywhere in its list, and at the end of the one in shared/outfitCode.ts, which gives it its number in a code.
//
// A pattern, its color, what's worn over it and what color that is are picked separately, so a box can have any pattern under its clothes (the owner's choice,
// 27 December 2026, over one list of patterns and clothes with every pattern in white).
//
// What holds the popcorn is a choice too: a box, a tub or one of two bags (the owner's choice, 27 December 2026), and a show can bring one of its own.
// "Your box" is what the app calls all of them.
//
// A show can have a set of its own. The owner asks for one when they start it, and it's drawn by hand, never made up by the app (the owner's
// choice, 26 December 2026). To add one, put the show at the front of SHOWS, give each new part `from`, and draw them and
// the show's title in a file of their own beside web/src/outlast.ts. Everyone can wear it, and it stays when the show is over.
//
// One thing in a set can be its `prize`. It's only for whoever had the closest guess on the question the group asked for it
// (shared/questions.ts). It's the only thing anyone has to win (the owner's choice, 27 December 2026). A show with no
// set, or a set with no prize yet, can still be won: it's saved, and they have the prize once it's drawn. A prize is something to hold: that's
// all that can be drawn by itself or in gray (`PrizeAlone`, web/src/asking.tsx; `gray`, web/src/parts.ts).
//
// A show can also wait (`waits`): its things are drawn, but they aren't anywhere in the app until the group has it on, that day or later.
// Love Is Blind does, until they watch it next (the owner's choice, 27 December 2026). Magnolia Motel is the show in the demo.
//
// Emily in Paris has no prize yet: the owner is keeping it a mystery until something in the season suits (the owner's choice, 28 December 2026, over a champagne
// tower). Nothing in its set is from the season that's on. What was added to it on 29 December 2026, and what was turned down, is at the top of web/src/paris.ts.
//
// Everything else is what somebody might really have on or be holding at home on a normal night. That's kept short, so a show's set is
// something special when it comes (the owner's choice, 27 December 2026, over a bit of everything for everyone). So most of the first
// things there were are `away`: nobody new can pick one, and each says what kind of show it would suit. When there's a show like that, one can come
// back as part of its set: give it `from` instead of `away`, and move its drawing to that show's file. Whoever has one on keeps it until they
// take it off, and it stays in any outfit they've saved. The shoes came later, and are only what's worn around the house or to the store (the owner's
// choice, 28 December 2026).

/** `starts` is what a name starts with for this set to go with it, when that's less than what the set is called. */
interface Show { id: string; kind: Kind; name: string; starts?: string; waits?: string }
/** The newest first. */
export const SHOWS = [
  { id: "emily-in-paris", kind: "show", name: "Emily in Paris", waits: "2026-12-28" },
  { id: "love-is-blind", kind: "show", name: "Love Is Blind", waits: "2026-12-27" },
  { id: "magnolia-motel", kind: "show", name: "Magnolia Motel", waits: "2026-12-27" },
  { id: "outlast", kind: "show", name: "Outlast: The Jungle", starts: "Outlast" },
] as const satisfies readonly Show[];
export type ShowId = (typeof SHOWS)[number]["id"];
const showWith = (id: ShowId): Show => SHOWS.find((s) => s.id === id)!;
export const showName = (id: ShowId) => showWith(id).name;
/** What it's called where there's only room for a word or two, whichever season it is. */
export const shortName = (id: ShowId) => { const { starts, name } = showWith(id); return starts ?? name; };
/** Lower case, with nothing but letters and numbers in it, so a colon or a capital doesn't matter. */
const plainName = (name: string) => name.normalize("NFKD").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Which set goes with something they watch or play. One made in another country counts ("Love Is Blind: UK"), and a game with a show's name doesn't. */
export const showFor = (t: { kind: Kind; name: string }): ShowId | null => SHOWS.find((s: Show) => s.kind === t.kind && startsAs(t.name, s.starts ?? s.name))?.id ?? null;
/** Whether a name is that one, or that one with more after it. */
export const startsAs = (name: string, start: string) => `${plainName(name)} `.startsWith(`${plainName(start)} `);
/** Which sets there are to pick from. `had` is what the group has on or has finished, and the day it was. */
export const setsOut = (had: { kind: Kind; name: string; on: string }[]): ShowId[] =>
  SHOWS.filter(({ id }) => { const { waits } = showWith(id); return !waits || had.some((t) => showFor(t) === id && t.on >= waits); }).map((s) => s.id);
/** The kind of show that something put away would suit. */
type Suits = "movies" | "fantasy" | "spooky" | "superheroes" | "space" | "western" | "costume drama" | "pirates" | "dating" | "talent" | "sports" | "cartoon";

/** Pieces of popcorn, back to front: x, y and size in the drawing. */
export type Pieces = [x: number, y: number, r: number][];
/** The popcorn is the hairdo. `hat` is where a hat sits on it, and how far it's turned. `front` hangs down over the box. */
interface Shape { id: string; name: string; hat: [x: number, y: number, turn: number]; back: Pieces; front?: Pieces }

/** The first eight are in the order of BOXES: before anyone could choose, each color came with one (`plainOutfit`). */
export const SHAPES = [
  { id: "mound", name: "Mound", hat: [61, 22, 0], back: [[45, 33, 12.5], [62, 25, 13.5], [78, 34, 12.5], [32, 47, 12.5], [88, 48, 12.5], [53, 41, 12.5], [70, 43, 12.5], [40, 57, 11.5], [60, 55, 12.5], [80, 58, 11.5]] },
  { id: "big", name: "Big hair", hat: [60, 10, 0], back: [[60, 15, 14], [42, 20, 13], [78, 21, 13], [27, 32, 13], [93, 33, 13], [52, 32, 13], [70, 32, 13], [22, 49, 12], [98, 50, 12], [38, 48, 14], [82, 48, 14], [60, 47, 14], [48, 58, 11], [72, 58, 11]] },
  { id: "pigtails", name: "Pigtails", hat: [61, 34, 0], back: [[29, 28, 12.5], [22, 18, 9.5], [91, 28, 12.5], [98, 18, 9.5], [46, 42, 12.5], [76, 42, 12.5], [61, 37, 13], [33, 50, 11.5], [88, 51, 11.5], [52, 54, 12], [70, 55, 12]] },
  { id: "swoop", name: "Swoop", hat: [75, 11, -8], back: [[80, 13, 12], [92, 20, 9.5], [66, 22, 13], [83, 32, 12], [51, 32, 13], [38, 48, 12.5], [68, 41, 13], [91, 47, 11], [55, 53, 12.5], [77, 54, 12]] },
  { id: "tower", name: "Tower", hat: [60, 9, 0], back: [[60, 1, 11.5], [51, 14, 12], [69, 16, 12], [60, 28, 12.5], [47, 37, 12], [74, 39, 12], [60, 47, 12.5], [35, 53, 11], [87, 54, 11], [49, 57, 11], [73, 58, 11]] },
  { id: "flat", name: "Flat top", hat: [60, 23, 0], back: [[28, 40, 12], [43, 32, 12], [60, 29, 13], [77, 32, 12], [92, 40, 12], [37, 50, 12], [51, 48, 12], [70, 48, 12], [84, 50, 12], [60, 57, 11.5]] },
  { id: "slide", name: "Slide", hat: [34, 17, 12], back: [[26, 19, 11.5], [37, 28, 13], [27, 38, 12], [51, 38, 13], [66, 42, 12.5], [81, 48, 11.5], [40, 49, 12.5], [56, 54, 12], [73, 57, 11.5], [92, 57, 9.5]] },
  { id: "buns", name: "Two buns", hat: [60, 28, 0], back: [[36, 20, 12], [27, 28, 10], [84, 20, 12], [93, 28, 10], [60, 32, 12.5], [44, 38, 12], [76, 38, 12], [33, 52, 11.5], [89, 52, 11.5], [52, 52, 12], [69, 53, 12]] },
  { id: "long", name: "Long", hat: [60, 22, 0], back: [[44, 33, 12.5], [60, 25, 13.5], [76, 33, 12.5], [29, 45, 12.5], [91, 45, 12.5], [52, 43, 12.5], [68, 43, 12.5], [60, 55, 11.5], [40, 56, 10.5], [80, 56, 10.5]], front: [[21, 60, 11.5], [99, 60, 11.5], [15, 76, 11.5], [105, 76, 11.5], [18, 92, 10.5], [102, 92, 10.5], [24, 106, 8.5], [96, 106, 8.5]] },
  { id: "bangs", name: "Bangs", hat: [60, 20, 0], back: [[42, 31, 13.5], [60, 24, 13.5], [78, 31, 13.5], [29, 45, 12.5], [91, 45, 12.5], [48, 44, 12.5], [72, 44, 12.5], [60, 49, 12]], front: [[30, 62, 10.5], [45, 66, 11], [60, 64, 10.5], [75, 66, 11], [90, 62, 10.5]] },
  { id: "ponytail", name: "Ponytail", hat: [57, 20, 0], back: [[113, 70, 8.5], [115, 57, 10], [109, 44, 11], [98, 34, 11], [56, 24, 13], [41, 31, 12.5], [74, 29, 12.5], [31, 48, 12], [88, 48, 12], [51, 43, 12.5], [69, 45, 12.5], [59, 56, 11.5], [43, 57, 11.5], [76, 57, 11.5]] },
  { id: "mohawk", name: "Mohawk", hat: [60, 9, 0], back: [[60, 0, 10], [54, 12, 10.5], [67, 14, 10.5], [60, 26, 11.5], [52, 37, 11], [69, 39, 11], [60, 50, 12], [44, 57, 8.5], [76, 58, 8.5], [30, 61, 6.5], [90, 61, 6.5]] },
] as const satisfies readonly Shape[];
export type ShapeId = (typeof SHAPES)[number]["id"];
/** Two that stick up where a hat goes, and how they hang beside one instead. */
const DOWN = [
  { id: "pigtails-down", name: "Pigtails", hat: [60, 29, 0], back: [[60, 32, 13.5], [44, 38, 12.5], [76, 38, 12.5], [32, 49, 11.5], [88, 49, 11.5], [47, 51, 12], [73, 51, 12], [60, 54, 11.5]], front: [[17, 57, 11], [103, 57, 11], [10, 72, 12], [110, 72, 12], [9, 86, 8.5], [111, 86, 8.5]] },
  { id: "buns-down", name: "Two buns", hat: [60, 28, 0], back: [[19, 43, 13], [101, 43, 13], [60, 32, 12.5], [44, 38, 12], [76, 38, 12], [33, 52, 11.5], [88, 52, 11.5], [52, 52, 12], [69, 53, 12]] },
] as const satisfies readonly Shape[];
/** Every shape popcorn can be in with everything on. */
export const HAIR = [...SHAPES, ...DOWN];
export type Hair = (typeof HAIR)[number]["id"];
export const shapeOf = (id: Hair): Shape => HAIR.find((s) => s.id === id) ?? SHAPES[0];
/** Someone's popcorn, pushed down if what's on it needs that. */
export const hairOf = ({ shape, hat }: Pick<Outfit, "shape" | "hat">): Hair => DOWN.find((d) => d.id === `${shape}-down` && choicesOf("hat").some((c) => c.id === hat && c.over))?.id ?? shape;

/**
 * `over` is for a hat that needs the middle of the popcorn, so anything that sticks up beside it is pushed down. `sits` is for one that
 * only sits there, so popcorn bounces off it and can knock it off (shared/hat.ts): how far it goes to each side of its middle, and how
 * tall it is. One that's `tied` too never comes off, one that `hops` is an animal, and goes back on its own legs, and one that `flies` is a bird, and goes
 * back on its wings. Without `sits`, a hat is part of the popcorn or strapped on, and nothing hits it. `away` is for what's put away until a show suits it, and `prize` for what
 * has to be won. `half` is for a body: how far it goes to each side of its middle, for popcorn to hit.
 */
interface Choice { id: string; name: string; from?: ShowId; prize?: true; away?: Suits; over?: true; sits?: HatSize; tied?: true; hops?: true; flies?: true; half?: number }
/** Everything to choose from, a list for each part of a box. The first is what a part is when nothing has been picked. */
export const PARTS = {
  /** What holds the popcorn. The drawings are web/src/bodies.ts. */
  body: [
    { id: "box", name: "Box", half: 41 }, { id: "tub", name: "Tub", half: 44 }, { id: "paper-bag", name: "Paper bag", half: 32 }, { id: "microwave-bag", name: "Microwave bag", half: 46 },
    { id: "designer-bag", name: "Designer bag", from: "emily-in-paris", half: 43 },
  ],
  print: [
    { id: "stripes", name: "Stripes" }, { id: "plain", name: "Plain" }, { id: "thin", name: "Thin stripes" }, { id: "dots", name: "Dots" }, { id: "checks", name: "Checks" }, { id: "zigzag", name: "Zigzag" },
    { id: "stars", name: "Stars", away: "talent" },
    { id: "jungle", name: "Jungle", from: "outlast" }, { id: "vines", name: "Vines", from: "outlast" }, { id: "crabs", name: "Crabs", from: "outlast" },
    { id: "eiffel-towers", name: "Eiffel Towers", from: "emily-in-paris" }, { id: "houndstooth", name: "Houndstooth", from: "emily-in-paris" }, { id: "hearts", name: "Hearts", from: "emily-in-paris" },
  ],
  /** What color the pattern is, for the patterns that come in colors. */
  ink: [
    { id: "white", name: "White" }, { id: "yellow", name: "Yellow" }, { id: "orange", name: "Orange" }, { id: "red", name: "Red" }, { id: "pink", name: "Pink" },
    { id: "purple", name: "Purple" }, { id: "blue", name: "Blue" }, { id: "teal", name: "Teal" }, { id: "green", name: "Green" }, { id: "plum", name: "Plum" },
  ],
  clothes: [
    { id: "none", name: "None" }, { id: "t-shirt", name: "T-shirt" }, { id: "hoodie", name: "Hoodie" }, { id: "sweater", name: "Sweater" }, { id: "pajamas", name: "Pajamas" }, { id: "bathrobe", name: "Bathrobe" },
    { id: "overalls", name: "Overalls", away: "cartoon" }, { id: "tuxedo", name: "Tuxedo", away: "costume drama" }, { id: "cape", name: "Cape", away: "superheroes" },
    { id: "safari-vest", name: "Safari vest", from: "outlast" }, { id: "bikini-top", name: "Bikini top", from: "outlast" },
    { id: "tweed-jacket", name: "Tweed jacket", from: "emily-in-paris" }, { id: "checked-trench", name: "Checked trench", from: "emily-in-paris" }, { id: "striped-gown", name: "Striped gown", from: "emily-in-paris" }, { id: "striped-shirt", name: "Striped shirt", from: "emily-in-paris" },
    { id: "silk-scarf", name: "Silk scarf", from: "emily-in-paris" }, { id: "feather-boa", name: "Feather boa", from: "emily-in-paris" }, { id: "chefs-jacket", name: "Chef's jacket", from: "emily-in-paris" },
  ],
  /** What color what it's wearing is. All of it comes in colors, and in its own until another is picked. */
  dye: [
    { id: "own", name: "Original" }, { id: "white", name: "White" }, { id: "yellow", name: "Yellow" }, { id: "orange", name: "Orange" }, { id: "red", name: "Red" }, { id: "pink", name: "Pink" },
    { id: "purple", name: "Purple" }, { id: "blue", name: "Blue" }, { id: "teal", name: "Teal" }, { id: "green", name: "Green" }, { id: "plum", name: "Plum" }, { id: "black", name: "Black" },
  ],
  shape: SHAPES,
  flavor: [
    { id: "butter", name: "Butter" }, { id: "cheddar", name: "Cheddar" }, { id: "caramel", name: "Caramel" }, { id: "cheddar-caramel", name: "Cheddar and caramel" }, { id: "chocolate", name: "Chocolate" },
    { id: "cotton-candy", name: "Cotton candy" }, { id: "blue-raspberry", name: "Blue raspberry" }, { id: "sour-apple", name: "Sour apple" }, { id: "rainbow", name: "Rainbow" }, { id: "burnt", name: "Burnt" },
  ],
  eyes: [
    { id: "dots", name: "Dots" }, { id: "big", name: "Big" }, { id: "wide", name: "Wide" }, { id: "lashes", name: "Lashes" }, { id: "sleepy", name: "Sleepy" }, { id: "smiling", name: "Smiling" },
    { id: "wink", name: "Wink" }, { id: "side-eye", name: "Side-eye" }, { id: "brows", name: "Eyebrows" }, { id: "starry", name: "Starry" }, { id: "love", name: "In love" }, { id: "one", name: "One eye", away: "space" },
    { id: "laughing", name: "Laughing" }, { id: "teary", name: "Teary" }, { id: "crying", name: "Crying" }, { id: "worried", name: "Worried" }, { id: "scared", name: "Scared" },
    { id: "angry", name: "Angry" }, { id: "suspicious", name: "Suspicious" }, { id: "doubtful", name: "Doubtful" }, { id: "eye-roll", name: "Eye roll" }, { id: "dizzy", name: "Dizzy" },
  ],
  glasses: [
    { id: "none", name: "None" }, { id: "round", name: "Round" }, { id: "square", name: "Square" }, { id: "cat-eye", name: "Cat-eye" }, { id: "3d", name: "3D", away: "movies" }, { id: "shades", name: "Shades" },
    { id: "stars", name: "Stars", away: "talent" }, { id: "visor", name: "Visor", away: "space" }, { id: "mask", name: "Mask", away: "superheroes" }, { id: "monocle", name: "Monocle", away: "costume drama" }, { id: "eye-patch", name: "Eye patch", away: "pirates" },
    { id: "cream-shades", name: "Cat-eye shades", from: "emily-in-paris" }, { id: "gold-shades", name: "Gold-edged shades", from: "emily-in-paris" }, { id: "oval-shades", name: "Oval shades", from: "emily-in-paris" }, { id: "hearts", name: "Hearts", from: "emily-in-paris" }, { id: "lace-mask", name: "Lace mask", from: "emily-in-paris" },
  ],
  mouth: [
    { id: "happy", name: "Happy" }, { id: "smile", name: "Smile" }, { id: "toothy", name: "Toothy" }, { id: "buck-teeth", name: "Buck teeth" }, { id: "tongue", name: "Tongue out" }, { id: "smirk", name: "Smirk" },
    { id: "cat", name: "Cat" }, { id: "fangs", name: "Fangs", away: "spooky" }, { id: "braces", name: "Braces" }, { id: "lipstick", name: "Lipstick" }, { id: "ooh", name: "Ooh" }, { id: "gum", name: "Bubble gum" },
    { id: "laughing", name: "Laughing" }, { id: "kiss", name: "Kiss" }, { id: "gasp", name: "Gasp" }, { id: "serious", name: "Serious" }, { id: "wobbly", name: "Wobbly" }, { id: "gritted", name: "Gritted teeth" }, { id: "frown", name: "Frown" },
    { id: "pout", name: "Pout" }, { id: "wailing", name: "Wailing" },
  ],
  face: [
    { id: "none", name: "Nothing" }, { id: "blush", name: "Blush" }, { id: "freckles", name: "Freckles" }, { id: "beauty-mark", name: "Beauty mark" }, { id: "whiskers", name: "Whiskers", away: "cartoon" }, { id: "bandage", name: "Bandage", away: "sports" },
    { id: "game-face", name: "Game face", away: "sports" }, { id: "stars", name: "Stars", away: "talent" }, { id: "mustache", name: "Mustache" }, { id: "curled-mustache", name: "Curled mustache", away: "costume drama" }, { id: "goatee", name: "Goatee" }, { id: "beard", name: "Popcorn beard" }, { id: "full-beard", name: "Full beard" }, { id: "stubble", name: "Stubble" },
    { id: "mud", name: "Mud", from: "outlast" }, { id: "camo", name: "Camo paint", from: "outlast" }, { id: "bug-bites", name: "Bug bites", from: "outlast" }, { id: "crabs", name: "Crabs", from: "outlast" },
    { id: "kiss-marks", name: "Kiss marks", from: "emily-in-paris" },
  ],
  /** What color a mustache, a full beard or stubble is (`HAIRY`). Black is first, which the mustaches were before there was a choice. */
  hairColor: [
    { id: "black", name: "Black" }, { id: "brown", name: "Brown" }, { id: "ginger", name: "Ginger" }, { id: "blond", name: "Blond" }, { id: "gray", name: "Gray" },
  ],
  hat: [
    { id: "none", name: "No hat" }, { id: "usher", name: "Usher", away: "movies", over: true, sits: [23, 26] }, { id: "cap", name: "Cap", over: true, sits: [27, 29] }, { id: "beanie", name: "Beanie", over: true, sits: [27, 40] },
    { id: "party", name: "Party", away: "cartoon", over: true, sits: [18, 50] }, { id: "crown", name: "Crown", away: "fantasy", over: true, sits: [27, 29] }, { id: "bow", name: "Bow" }, { id: "flower", name: "Flower", away: "dating" },
    { id: "headphones", name: "Headphones" }, { id: "cowboy", name: "Cowboy", away: "western", over: true, sits: [36, 33] }, { id: "top-hat", name: "Top hat", away: "costume drama", over: true, sits: [29, 43] }, { id: "wizard", name: "Wizard", away: "fantasy", over: true, sits: [31, 46] },
    { id: "cat-ears", name: "Cat ears", away: "cartoon", over: true }, { id: "horns", name: "Horns", away: "spooky", over: true }, { id: "halo", name: "Halo", away: "spooky" }, { id: "propeller", name: "Propeller", away: "cartoon", over: true, sits: [26, 38] },
    { id: "bush-hat", name: "Bush hat", from: "outlast", over: true, sits: [36, 25] }, { id: "bug-net", name: "Bug net", from: "outlast", over: true, sits: [31, 24], tied: true }, { id: "headlamp", name: "Headlamp", from: "outlast" },
    { id: "banana-leaf", name: "Banana leaf", from: "outlast", over: true, sits: [46, 34] }, { id: "tree-frog", name: "Tree frog", from: "outlast", sits: [21, 25], hops: true }, { id: "crabs", name: "Crabs", from: "outlast" },
    { id: "beret", name: "Beret", from: "emily-in-paris", over: true, sits: [34, 32] }, { id: "pigeon", name: "Pigeon", from: "emily-in-paris", over: true, sits: [24, 38], flies: true },
    { id: "bucket-hat", name: "Bucket hat", from: "emily-in-paris", over: true, sits: [34, 30] }, { id: "big-black-hat", name: "Big black hat", from: "emily-in-paris", over: true, sits: [44, 34] }, { id: "earmuffs", name: "Earmuffs", from: "emily-in-paris" },
  ],
  /** What color the hat is, for the hats that come in colors. */
  tint: [
    { id: "red", name: "Red" }, { id: "yellow", name: "Yellow" }, { id: "teal", name: "Teal" }, { id: "blue", name: "Blue" }, { id: "pink", name: "Pink" }, { id: "white", name: "White" }, { id: "plum", name: "Plum" },
  ],
  hand: [
    { id: "none", name: "Nothing" }, { id: "soda", name: "Soda" }, { id: "popcorn", name: "Popcorn" }, { id: "pizza", name: "Pizza" }, { id: "ticket", name: "Ticket", away: "movies" }, { id: "remote", name: "Remote" }, { id: "controller", name: "Controller" },
    { id: "clapperboard", name: "Clapperboard", away: "movies" }, { id: "foam-finger", name: "Foam hand", away: "sports" }, { id: "balloon", name: "Balloon", away: "cartoon" }, { id: "wand", name: "Wand", away: "fantasy" }, { id: "sword", name: "Sword", away: "fantasy" },
    { id: "flare-gun", name: "Flare gun", from: "outlast" }, { id: "torch", name: "Torch", from: "outlast" }, { id: "machete", name: "Machete", from: "outlast" }, { id: "toucan", name: "Toucan", from: "outlast" }, { id: "coconut", name: "Coconut", from: "outlast" }, { id: "money", name: "Prize money", from: "outlast" }, { id: "hermit-crab", name: "Hermit crab", from: "outlast" }, { id: "bow-and-arrow", name: "Bow and arrow", from: "outlast" },
    { id: "gold-flare-gun", name: "Gold flare gun", from: "outlast", prize: true },
    { id: "goblet", name: "Gold goblet", from: "love-is-blind" }, { id: "just-married", name: "Just-married goblets", from: "love-is-blind", prize: true },
    { id: "gold-key", name: "Gold room key", from: "magnolia-motel", prize: true },
    { id: "champagne", name: "Champagne", from: "emily-in-paris" }, { id: "perfume", name: "Perfume", from: "emily-in-paris" }, { id: "camera-phone", name: "Camera phone", from: "emily-in-paris" }, { id: "croissant", name: "Croissant", from: "emily-in-paris" },
    { id: "omelette-pan", name: "Omelette pan", from: "emily-in-paris" }, { id: "microphone", name: "Microphone", from: "emily-in-paris" }, { id: "macarons", name: "Macarons", from: "emily-in-paris" }, { id: "baguette", name: "Baguette", from: "emily-in-paris" },
  ],
  /** Anything but nothing puts them up on short legs (`raisedBy`). */
  shoes: [
    { id: "none", name: "None" }, { id: "sneakers", name: "Sneakers" }, { id: "striped-socks", name: "Striped socks" }, { id: "odd-socks", name: "Odd socks" }, { id: "bunny-slippers", name: "Bunny slippers" },
    { id: "fluffy-slippers", name: "Fluffy slippers" }, { id: "clogs", name: "Clogs" }, { id: "flip-flops", name: "Flip-flops" }, { id: "socks-and-slides", name: "Socks and slides" },
    { id: "jungle-boots", name: "Jungle boots", from: "outlast" }, { id: "muddy-boots", name: "Muddy boots", from: "outlast" }, { id: "leaf-wraps", name: "Banana leaf wraps", from: "outlast" }, { id: "river-sandals", name: "River sandals", from: "outlast" }, { id: "crabs", name: "Crabs", from: "outlast" },
    { id: "platform-heels", name: "Platform heels", from: "emily-in-paris" }, { id: "ankle-boots", name: "Ankle boots", from: "emily-in-paris" }, { id: "ballet-flats", name: "Ballet flats", from: "emily-in-paris" }, { id: "stepped-in-it", name: "Stepped in it", from: "emily-in-paris" },
  ],
} as const satisfies Record<string, readonly Choice[]>;

export type Part = keyof typeof PARTS;
export type IdOf<P extends Part> = (typeof PARTS)[P][number]["id"];
/** What someone's box is wearing: one of each part. */
export type Outfit = { [P in Part]: IdOf<P> };
export const PART_NAMES = Object.keys(PARTS) as Part[];

/** Everything there is for a part, put away or not: all of it can be drawn and saved. */
export const choicesOf = (part: Part): readonly Choice[] => PARTS[part];
/**
 * What someone can pick for a part. What's put away, what's from a show that isn't out (`sets`, from `setsOut`) and what has to be won are
 * only there for whoever has them already (`theirs`): they're wearing it, or they've won it.
 */
export const offered = (part: Part, theirs: readonly string[], sets: readonly ShowId[]) => choicesOf(part).filter((c) => theirs.includes(c.id) || (!c.away && !c.prize && (!c.from || sets.includes(c.from))));
/** The same, sorted: everyday things, with no `show`, then each show's. One with nothing for this part is left out. */
export const offeredBySet = (part: Part, theirs: readonly string[], sets: readonly ShowId[]) =>
  [undefined, ...SHOWS.map(({ id }) => id)].map((show) => ({ show, things: offered(part, theirs, sets).filter((c) => c.from === show) })).filter(({ things }) => things.length);
/** What popcorn hits when it hits someone's hat, or null for one it goes past. */
export const sitsOf = (hat: Outfit["hat"]) => { const { sits = null, tied = false, hops = false, flies = false } = choicesOf("hat").find((c) => c.id === hat) ?? {}; return { size: sits, tied, hops, flies }; };
/** How far a body goes to each side of its middle, which is 60 in the drawing. */
export const halfOf = (body: Outfit["body"]): number => PARTS.body.find((b) => b.id === body)!.half;
/** Everything is drawn to fit the box. This is how much less a narrower one goes to each side, at its top: by the time it's down where a hand is, a box is as narrow. */
export const tuckOf = (body: Outfit["body"]): number => Math.max(0, halfOf("box") - halfOf(body));
/** What's inside it or climbing on it is that much closer together, so none of it hangs in the air beside it. */
export const tuckedIn = (body: Outfit["body"], x: number): number => 60 + (x - 60) * Math.min(1, halfOf(body) / halfOf("box"));
/**
 * How much higher somebody is with something on their feet, in the units of the drawing. Shoes come with short legs (the owner's choice, 28 December 2026, over only
 * the toes showing and shoes on the corners of the box), and their feet are on the same ground as everyone else's.
 */
export const raisedBy = ({ shoes }: Pick<Outfit, "shoes">): number => (shoes === "none" ? 0 : 27);
export const nameOf = (part: Part, id: string) => choicesOf(part).find((c) => c.id === id)?.name ?? "";
const knows = (part: Part, id: unknown) => choicesOf(part).some((c) => c.id === id);
export interface Thing { part: Part; id: string; name: string }
const thingsIn = (is: (c: Choice) => boolean): Thing[] => PART_NAMES.flatMap((part) => choicesOf(part).filter(is).map((c) => ({ part, id: c.id, name: c.name })));
/** Everything made for a show that anyone can wear. */
export const setFor = (show: ShowId) => thingsIn((c) => c.from === show && !c.prize);
/** What there is to win for a show, or null when it hasn't been drawn. */
export const prizeOf = (show: ShowId | null): Thing | null => (show ? (thingsIn((c) => c.from === show && !!c.prize)[0] ?? null) : null);
/** The prizes somebody has on, and which show each is from. */
export const prizesOn = (outfit: Outfit) => PART_NAMES.flatMap((part) => { const c = choicesOf(part).find((x) => x.id === outfit[part]); return c?.prize ? [{ part, id: c.id, from: c.from! }] : []; });
/** The same outfit with what they `had` on before in place of some of it, or with nothing there when nobody knows. */
export const putBack = (outfit: Outfit, parts: readonly Part[], had: Record<string, unknown>, box: number): Outfit =>
  parts.length ? drawable({ ...outfit, ...Object.fromEntries(parts.map((part) => [part, had[part]])) }, box) : outfit;

/** The facial hair that comes in hair colors. The popcorn ones are the color of their popcorn. */
export const HAIRY: ReadonlySet<Outfit["face"]> = new Set<Outfit["face"]>(["mustache", "curled-mustache", "full-beard", "stubble"]);
/** With no facial hair to color, the color is the plain one, which keeps a code short (outfitCode.ts). */
const trimmed = (outfit: Outfit): Outfit => (HAIRY.has(outfit.face) ? outfit : { ...outfit, hairColor: "black" });
const make = (pick: (part: Part) => string) => Object.fromEntries(PART_NAMES.map((part) => [part, pick(part)])) as Outfit;
/** Nothing picked yet: the popcorn its color used to come with, so nobody's box changes until they change it. */
export const plainOutfit = (box: number): Outfit => ({ ...make((part) => PARTS[part][0].id), shape: SHAPES[box % 8]?.id ?? "mound" });
/** What can be drawn of an outfit. Anything that's missing, or isn't something there is, is plain. */
function drawable(saved: Record<string, unknown>, box: number): Outfit {
  const plain = plainOutfit(box);
  // Clothes used to be in the same list as patterns, so an outfit from then has them as its pattern.
  const was = !knows("print", saved.print) && knows("clothes", saved.print) ? { ...saved, print: "plain", clothes: saved.print } : saved;
  return make((part) => (knows(part, was[part]) ? (was[part] as string) : plain[part]));
}
/** An outfit as it was saved. */
export const savedOutfit = (json: string, box: number): Outfit => drawable(json ? (JSON.parse(json) as Record<string, unknown>) : {}, box);
/**
 * Something the server sent, for the page to draw. A page stays open for days, and the server can be newer than it is, with parts it has
 * no drawing for. One of those used to stop the whole page from being drawn, so every `outfit` in it is made `drawable`, wherever it is.
 */
export const readAnswer = (json: string): unknown =>
  JSON.parse(json, function (this: { box?: unknown }, key, value: unknown) {
    return key === "outfit" && value && typeof value === "object" ? drawable(value as Record<string, unknown>, typeof this.box === "number" ? this.box : 0) : value;
  });
/** For part of an outfit that a newer version has. */
export const NOT_HERE_YET = "Part of that popcornhead isn't in this version of the app. Close the app, open it again, and try once more.";
/** An outfit somebody sent, or null when any of it isn't something there is. */
export function outfitFrom(value: unknown): Outfit | null {
  if (!value || typeof value !== "object") return null;
  const sent = value as Record<string, unknown>;
  return PART_NAMES.every((part) => knows(part, sent[part])) ? make((part) => sent[part] as string) : null;
}

/** Every part is the same, so there's no need to save it twice. */
export const sameOutfit = (a: Outfit, b: Outfit) => PART_NAMES.every((part) => a[part] === b[part]);
/** What can cover up something else. The rest is the popcorn and who it is, which are always there to see. */
const COVERS: Part[] = ["print", "clothes", "face", "glasses", "hat", "hand", "shoes"];
/** An outfit with only what's being picked left on it, for seeing that by itself. Nothing comes off for real. */
export const justPicking = (outfit: Outfit, picking: readonly string[]): Outfit =>
  ({ ...outfit, ...Object.fromEntries(COVERS.filter((part) => !picking.includes(part)).map((part) => [part, PARTS[part][0].id])) });
/** How many outfits someone can keep to put back on. A color isn't part of one: it could be somebody else's by then. */
export const MOST_SAVED = 24;
/** The parts that are only what color another one is. */
const COLORS: readonly Part[] = ["ink", "dye", "tint", "hairColor"];
/** What there is to see of an outfit, in words. */
export const wornIn = (outfit: Outfit) => PART_NAMES.filter((part) => !COLORS.includes(part) && outfit[part] !== "none").map((part) => nameOf(part, outfit[part])).join(", ");

/** How often an outfit made up here has one of these. Everything else is always something. */
const OFTEN: Partial<Record<Part, number>> = { body: 0.5, ink: 0.5, clothes: 0.3, dye: 0.5, glasses: 0.35, face: 0.4, hat: 0.75, hand: 0.55, shoes: 0.3 };
/**
 * What someone starts with, made up at random from everyday things only: what's from a show is for them to find and put on (the owner's choice,
 * 27 December 2026). A good share of them are plain butter, so a row of boxes still looks like popcorn.
 */
export function firstOutfit(random: () => number = Math.random): Outfit {
  return trimmed(make((part) => {
    const all = offered(part, [], []), often = OFTEN[part];
    if ((often !== undefined && random() >= often) || (part === "flavor" && random() < 0.35)) return all[0].id;
    const from = often === undefined ? 0 : 1;
    return all[from + Math.floor(random() * (all.length - from))].id;
  }));
}
/** How often Surprise me puts on something from a show: seldom, so it's still something special (the owner's choice, 27 December 2026). */
const FROM_A_SHOW = 0.25;
/** What Surprise me comes up with: everyday things, and once in a while up to three from one show with them, never its prize. `sets` is which there are. */
export function surpriseOutfit(sets: readonly ShowId[], random: () => number = Math.random): Outfit {
  const outfit = firstOutfit(random), one = <T>(all: readonly T[]) => all[Math.floor(random() * all.length)];
  const all = sets.map(setFor).filter((set) => set.length);
  if (!all.length || random() >= FROM_A_SHOW) return outfit;
  const set = one(all), on: Partial<Record<Part, string>> = {};
  // Two for the same part leave only one of them on.
  for (let n = one([1, 2, 3]); n; n--) {
    const { part, id } = one(set);
    on[part] = id;
  }
  return trimmed(make((part) => on[part] ?? outfit[part]));
}
