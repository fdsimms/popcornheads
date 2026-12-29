import type { Crab } from "./crabs.ts";
import { type ShowId, startsAs } from "./outfit.ts";
import type { Title } from "./types.ts";

// What the group has put around everyone's boxes on Now while a show is on: for Outlast, a camp in a drawn jungle, behind the boxes. The show's picture
// is always somewhere on Now, so while there's scenery where it usually is, it's in the card about how far everyone is (the owner's choice, 27
// December 2026, after trying the camp in front of the picture, which covered most of it).
//
// It goes with the place a show is in (PLACES), so another season there has the same camp, and one somewhere else has none until that's drawn. What's
// in it is one of three kinds (the owner's choice, 27 December 2026, over all of it going with the show). Most things are from one season, and only
// there while that season is on, like the crab tree. Some fit the place in any season, like a palm tree. The rest suit the show wherever it is, like a
// campfire.
//
// While nothing is on, everyone's at home, in a living room (HOME; the owner's idea, 27 December 2026). It works the same way, and what the group
// changes in it is there the next time nothing is on. A show without scenery has its picture, not this.
//
// There's one for the group, and anyone in it can change it. An id is what's saved, so it never changes. The drawings are web/src/camp.ts. Where
// things are is in the units of the picture: it's WIDE across, and 0 is its bottom, with up as less than 0, as in a drawing.
//
// Something from an episode waits for it (`episode`; the owner's choice, 27 December 2026, over everyone seeing it right away). Until somebody has seen
// that episode, it isn't on their phone at all, and they're only ever told that there's something for when they have. The owner mostly asks for new
// things once the group has watched what they're from, so when they don't say which episode that is, it's the last one the group had watched by then.

export const WIDE = 768;
/** How much of what's over the ground always fits in the picture. On a wide window it's this that says how big things are, and they're all in the middle. */
export const TALL = 420;
/** Where a show is, by what it's called while it's there. What's behind everything there is drawn too (`BACKGROUNDS`). */
interface Place {
  id: string;
  show: ShowId;
  name: string;
  /** It has a way in of its own, for when it's unveiled (`WAYS`, web/src/ways.ts). Without one there's a curtain. */
  way?: true;
}
export const PLACES = [{ id: "jungle", show: "outlast", name: "Outlast: The Jungle", way: true }, { id: "paris", show: "emily-in-paris", name: "Emily in Paris", way: true }] as const satisfies readonly Place[];
/** Where everyone is while nothing is on. */
export const HOME = "living-room";
export type PlaceId = (typeof PLACES)[number]["id"] | typeof HOME;
/** A place with a way in of its own. */
export type WithWay = Extract<(typeof PLACES)[number], { way: true }>["id"];
export const hasWay = (place: PlaceId | null): place is WithWay => PLACES.some((p) => p.id === place && "way" in p);
/** What can be behind everyone in a place. The first one there is what's behind them until somebody picks another. */
interface Background {
  id: string;
  place: PlaceId;
  name: string;
  /** When it's something that happens in a season, the season it's there for and the episode it waits for, as a thing's are. */
  season?: number;
  episode?: number;
}
/**
 * Everyone in the group has the same one, and anyone can change it. What's behind the things changes, and in a place where a thing goes with one of them (`background`, `Thing`), which things
 * there are. One from an episode waits for it, as a thing does: until somebody has seen it, they're shown the first one instead. Each is drawn in every light (daylight.ts) by `behindIn` (web/src/camp.ts).
 */
export const BACKGROUNDS = [
  { id: "jungle", place: "jungle", name: "Jungle" },
  { id: "beach", place: "jungle", name: "Beach" },
  { id: "apartment", place: "paris", name: "Apartment" },
  { id: "venice", place: "paris", name: "Venice", season: 5, episode: 10 },
  { id: "living-room", place: HOME, name: "Living room" },
] as const satisfies readonly Background[];
export type BackgroundId = (typeof BACKGROUNDS)[number]["id"];
export const isBackground = (id: unknown): id is BackgroundId => BACKGROUNDS.some((b) => b.id === id);
export const backgroundsOf = (place: PlaceId): readonly (Background & { id: BackgroundId })[] => BACKGROUNDS.filter((b) => b.place === place);
/** The ones there for a season, whether or not somebody has seen far enough for them. */
export const backgroundsIn = (place: PlaceId, season: number | null) => backgroundsOf(place).filter((b) => b.season === undefined || b.season === season);
/** The one that was `picked`, or the first when none was, or when it isn't one of those anymore. */
export const backgroundIn = (among: readonly { id: BackgroundId }[], picked: string | null): BackgroundId => (among.find((b) => b.id === picked) ?? among[0]).id;
interface Thing {
  id: string;
  name: string;
  /** The place it goes with, or the show when it's right wherever that is. */
  from: PlaceId | ShowId;
  /** The only season it's there for, when it's something from that one. */
  season?: number;
  /** The episode of that season it's from, which it waits for. Without one, there's nothing in it to give away. */
  episode?: number;
  /** The one background it goes with, in a place whose backgrounds have things of their own. Without one, it stays whichever is behind it. */
  background?: string;
  /** How far it goes to each side of its middle, and how tall it is. */
  half: number;
  tall: number;
  /** How far to each side of its middle no light gets through it, for something as solid as a wall (`wallOf`, firelight.ts). */
  wall?: number;
  /** Where it goes when it's put there. */
  at: [x: number, y: number];
  /**
   * It's there before anyone has changed anything. Everything there was for The Jungle is, so there's something to unveil when a season starts (shared/unveil.ts).
   * Something new goes there by itself only for a group that hasn't changed theirs, and comes up in front of each person. Anyone else puts it there.
   */
  first?: true;
  /** It was there once. Nobody can put it out anymore, and it's only still there in what was finished with it (`readPlaced`, `sceneOf`), so its drawing stays. */
  away?: true;
}
export const THINGS = [
  { id: "crab-tree", name: "Crab tree", from: "jungle", season: 1, episode: 3, half: 170, tall: 320, at: [142, -132], first: true },
  { id: "lean-to", name: "Lean-to", from: "outlast", half: 128, tall: 170, wall: 104, at: [566, -150], first: true },
  // From the race in that episode, so the one here goes with it (shared/race.ts).
  { id: "canoe", name: "Canoe", from: "jungle", season: 1, episode: 4, half: 176, tall: 70, at: [312, -30], first: true },
  { id: "campfire", name: "Campfire", from: "outlast", half: 52, tall: 72, at: [428, -172], first: true },
  { id: "palm", name: "Palm tree", from: "jungle", half: 104, tall: 270, at: [690, -128], first: true },
  { id: "ferns", name: "Ferns", from: "jungle", half: 156, tall: 130, at: [146, -182], first: true },
  { id: "camp-sign", name: "Camp sign", from: "outlast", half: 107, tall: 138, at: [318, -156], first: true },
  { id: "portrait", name: "Portrait", from: "paris", season: 5, episode: 9, background: "apartment", half: 90, tall: 292, at: [384, -182], first: true },
  // The owner put these three away for the furniture after them, which suits an apartment (28 December 2026).
  { id: "cafe-table", name: "Café table", from: "paris", background: "apartment", half: 56, tall: 164, at: [232, -112], away: true },
  { id: "flower-bucket", name: "Flowers", from: "paris", background: "apartment", half: 40, tall: 96, at: [548, -108], away: true },
  { id: "street-pigeon", name: "Pigeon", from: "paris", background: "apartment", half: 34, tall: 52, at: [384, -108], away: true },
  // The first three are there from the start (the owner's choice, 28 December 2026). Where each one goes is clear of those, and of what's on the wall.
  { id: "sofa", name: "Sofa", from: "paris", background: "apartment", half: 108, tall: 106, at: [384, -128], first: true },
  { id: "clothes-rack", name: "Clothes rack", from: "paris", background: "apartment", half: 88, tall: 222, at: [554, -150], first: true },
  { id: "dress-form", name: "Dress form", from: "paris", background: "apartment", half: 60, tall: 238, at: [213, -150], first: true },
  { id: "champagne-cart", name: "Bar cart", from: "paris", background: "apartment", half: 74, tall: 180, at: [76, -150] },
  { id: "dressing-table", name: "Dressing table", from: "paris", background: "apartment", half: 70, tall: 214, at: [698, -150] },
  { id: "ring-light", name: "Ring light", from: "paris", background: "apartment", half: 62, tall: 248, at: [698, -150] },
  { id: "bouquet", name: "Bouquet", from: "paris", background: "apartment", half: 72, tall: 244, at: [76, -150] },
  { id: "model-in-red", name: "Model in red", from: "paris", season: 5, episode: 10, background: "venice", half: 56, tall: 160, at: [572, -156], first: true },
  { id: "model-in-teal", name: "Model in teal", from: "paris", season: 5, episode: 10, background: "venice", half: 56, tall: 160, at: [186, -152], first: true },
  { id: "model-in-yellow", name: "Model in yellow", from: "paris", season: 5, episode: 10, background: "venice", half: 56, tall: 160, at: [690, -152], first: true },
  { id: "gondolier", name: "Gondolier", from: "paris", season: 5, episode: 10, background: "venice", half: 124, tall: 184, at: [384, -168], first: true },
  { id: "couch", name: "Couch", from: HOME, half: 208, tall: 236, at: [384, -150], first: true },
  { id: "tv", name: "TV", from: HOME, half: 98, tall: 226, at: [104, -168], first: true },
  { id: "floor-lamp", name: "Lamp", from: HOME, half: 62, tall: 302, at: [608, -172], first: true },
  { id: "houseplant", name: "Plant", from: HOME, half: 82, tall: 218, at: [688, -138], first: true },
] as const satisfies readonly Thing[];
export type ThingId = (typeof THINGS)[number]["id"];
export interface Placed {
  id: ThingId;
  x: number;
  y: number;
  /** It's the other way around. */
  flip: boolean;
  /** What a sign says. Empty for everything else. */
  words: string;
}
/** The most there's room for on the sign. */
export const MOST_WORDS = 14;
/** The lines a sign is written in: two when that makes the letters bigger, split at the space closest to the middle. */
export function signLines(words: string): string[] {
  const spaces = [...words].flatMap((c, i) => (c === " " ? [i] : [])), middle = (words.length - 1) / 2;
  if (words.length < 8 || !spaces.length) return [words];
  const at = spaces.reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));
  return [words.slice(0, at), words.slice(at + 1)];
}

export const isThing = (id: unknown): id is ThingId => THINGS.some((t) => t.id === id);
export const thingFor = (id: ThingId): Thing & { id: ThingId } => THINGS.find((t) => t.id === id)!;
/** Whether something is there with that behind it. */
export const goesIn = (id: ThingId, background: BackgroundId) => (thingFor(id).background ?? background) === background;
type On = Pick<Title, "kind" | "name" | "season">;
/** Where what's on is, or null when there's no scenery for that. With nothing on (null), it's home. */
export const placeOf = (t: Pick<On, "kind" | "name"> | null): PlaceId | null => (!t ? HOME : t.kind === "show" && PLACES.find((p) => startsAs(t.name, p.name))?.id) || null;
/** It was there once, and isn't anymore. */
export const isAway = (id: ThingId) => !!thingFor(id).away;
/** Everything there is for what's on, or for when nothing is, whether it's out or not. */
export function thingsFor(t: On | null): (Thing & { id: ThingId })[] {
  const all = (THINGS as readonly (Thing & { id: ThingId })[]).filter((x) => !x.away), at = PLACES.find((p) => p.id === placeOf(t));
  if (!t) return all.filter((x) => x.from === HOME);
  return at ? all.filter((x) => (x.from === at.id || x.from === at.show) && (x.season === undefined || x.season === t.season)) : [];
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** The ground behind everyone, from the furthest back to right behind them, and the bit in front of them. */
const FURTHEST = -182, BEHIND = -96, FRONT = -58, NEAREST = -26;
/**
 * Where something can really go. Only the canoe can come in front of the boxes, because whoever it's in front of is up in it. How full a box is
 * and its face are somebody's answer, so nothing else may cover them.
 */
export function settled(p: Placed): Placed {
  const front = p.id === "canoe" && p.y > (FRONT + BEHIND) / 2;
  return { ...p, x: Math.round(clamp(p.x, 30, WIDE - 30)), y: Math.round(front ? clamp(p.y, FRONT, NEAREST) : clamp(p.y, FURTHEST, BEHIND)) };
}
export const inFront = (p: Placed) => p.y >= FRONT;
/** One step with an arrow key. One step up or down takes the canoe past the boxes. */
export function stepped(p: Placed, dx: number, dy: number): Placed {
  const y = p.id === "canoe" && dy > 0 && p.y === BEHIND ? FRONT : inFront(p) && dy < 0 && p.y === FRONT ? BEHIND : p.y + dy;
  return settled({ ...p, x: p.x + dx, y });
}
/** Further up is further away, so it's a little smaller. */
export const sizeAt = (y: number) => 1 - 0.16 * clamp((NEAREST - y) / (NEAREST - FURTHEST), 0, 1);

/** Which way there's more room for it to go around, or to drift. */
export const wayOf = (p: Pick<Placed, "x">) => (p.x > WIDE / 2 ? "left" : "right");

/** Something as it is when it's first put there. */
export const fresh = (id: ThingId): Placed => ({ id, x: thingFor(id).at[0], y: thingFor(id).at[1], flip: false, words: id === "camp-sign" ? "Camp" : "" });
/**
 * Something as it goes in with what's there already. Two things can have the same spot, as the bar cart and the bouquet do, because there isn't room for all of
 * them. When something is in its spot, one of those goes where there's room, or it would be put right on top of that. With no room left, it's where nothing is hidden more than it has to be.
 */
export function freshBeside(id: ThingId, things: readonly Placed[]): Placed {
  const p = fresh(id), { half } = thingFor(id), over = (at: Placed) => Math.max(0, ...things.filter((q) => q.id !== id).map((q) => covers(at, q)));
  if (!THINGS.some((t) => t.id !== id && String(t.at) === String(thingFor(id).at)) || over(p) < 0.02) return p;
  return Array.from({ length: Math.floor((WIDE - 2 * half) / 2) + 1 }, (_, i) => ({ ...p, x: half + i * 2 }))
    .map((at) => ({ at, over: over(at), far: Math.abs(at.x - p.x) }))
    .reduce((a, b) => (b.over < a.over || (b.over === a.over && b.far < a.far) ? b : a)).at;
}
/** How much of the smaller of two things is over the other, from 0 to 1, going by how big they are. */
export function covers(a: Placed, b: Placed): number {
  const [m, n] = [a, b].map((p) => ({ x: p.x, y: p.y, half: thingFor(p.id).half * sizeAt(p.y), tall: thingFor(p.id).tall * sizeAt(p.y) }));
  const wide = Math.min(m.x + m.half, n.x + n.half) - Math.max(m.x - m.half, n.x - n.half), tall = Math.min(m.y, n.y) - Math.max(m.y - m.tall, n.y - n.tall);
  return (Math.max(0, wide) * Math.max(0, tall)) / Math.min(m.half * 2 * m.tall, n.half * 2 * n.tall);
}
/** What's there until somebody changes it. */
export const startWith = (t: On | null): Placed[] => thingsFor(t).filter((t) => t.first).map((t) => fresh(t.id));
/** One thing somebody put somewhere, or null when it makes no sense. */
export function readPlaced(value: unknown): Placed | null {
  if (!value || typeof value !== "object") return null;
  const { id, x, y, flip, words } = value as Record<string, unknown>;
  if (!isThing(id) || typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) || typeof flip !== "boolean" || typeof words !== "string") return null;
  return settled({ id, x, y, flip, words: id === "camp-sign" ? [...words.replace(/\s+/g, " ").trim()].slice(0, MOST_WORDS).join("") : "" });
}

/** How much of an upright screen is ground. */
const DEEP = 0.4;
/**
 * How much further back everything but the front row is, in the units of the picture, when it's shown over a whole screen. It's drawn wide, so on a phone
 * that's held upright it would be a strip along the bottom with nothing over it. There the ground goes on further, and all of it is further up in one
 * piece, so it's still just as the group has put it (the owner's choice, 27 December 2026, over spreading it out to fill the screen, which moved their
 * furniture around, and over making it bigger and swiping to see the sides).
 */
export const backBy = ({ width, height }: { width: number; height: number }): number => {
  const upright = clamp((height / Math.max(1, width) - 1) / 0.6, 0, 1);
  return Math.round(Math.max(0, ((height * WIDE) / Math.max(1, width)) * DEEP + FURTHEST) * upright);
};
/** Where the scenery is on a page: where 0, 0 is for everything behind the front row, how many pixels one of its units is, and what's there. `whole` is when it's shown over a whole screen, and then the front row is `up` units closer. */
export interface Scene { x: number; y: number; k: number; up: number; things: readonly Placed[] }
export const sceneIn = (r: { x: number; bottom: number; width: number; height: number }, things: readonly Placed[], whole: boolean): Scene => {
  const k = Math.min(r.width / WIDE, r.height / TALL), up = whole ? backBy(r) : 0;
  return { x: r.x + (r.width - WIDE * k) / 2, y: r.bottom - up * k, k, up, things };
};

/** The front row, in the units of the picture: the middle of each box, how far up they stand, how big one unit of a box's drawing is, and how much bigger the canoe can be there, when they are. */
export interface Row { mids: readonly number[]; foot: number; size: number; near?: number }
/** How far the canoe goes to each side, how high its near side is where people sit, how far up from a box's foot its mouth is, with some room, and how far the widest one goes to each side at its foot. */
const HULL = 172, SIDE = 54, CHIN = 24, FEET = 46;
/** How high the bottom of the canoe is over the water, from its middle (0) to an end (1), where it's `ends` high. */
export const keelAt = (t: number, ends = 66) => -4 + (ends + 4) * (1 - Math.sqrt(1 - Math.min(1, t) ** 5));
/**
 * How the canoe goes in front of the boxes on this screen. It stops between two people, so both are in it, and it's no longer than leaves whoever
 * is beside them in full view. Whoever is in it (`riders`) sits up high enough (`lift`) that it's under their mouth, because a face is an answer.
 * Where boxes are big for the picture, it's big enough that their feet don't stick out under its ends.
 */
export function boat({ x, y }: Placed, { mids, foot, size, near = 1 }: Row): { x: number; k: number; riders: number[]; lift: number } {
  const lift = (k: number) => Math.max(0, SIDE * k - y - foot - CHIN * size), usual = sizeAt(y) * near;
  const fits = (most: number, out: number) => {
    const hides = (k: number) => out + FEET * size < HULL * k && keelAt((out + FEET * size) / (HULL * k)) * k - y <= foot + lift(k) + 3 * size;
    let k = Math.min(most, usual);
    while (k < most && !hides(k)) k = Math.min(most, k * 1.02);
    return k;
  };
  if (mids.length < 2) { const k = fits(usual * 2, 0); return { x: mids[0] ?? x, k, riders: mids.map((_, i) => i), lift: lift(k) }; }
  const gaps = mids.slice(1).map((m, i) => (m + mids[i]) / 2);
  const at = gaps.reduce((best, g, i) => (Math.abs(g - x) < Math.abs(gaps[best] - x) ? i : best), 0), apart = mids[at + 1] - mids[at];
  const k = fits((apart * 1.5 - 45 * size * 0.8) / HULL, apart / 2);
  return { x: gaps[at], k, riders: [at, at + 1], lift: lift(k) };
}

type Spot = [kind: Crab["kind"], pose: Crab["pose"], x: number, y: number, turn: number, k: number, lead: Crab["lead"]];
/** The crabs on the crab tree, from its foot. They're drawn one at a time, because popcorn knocks them off (shared/toss.ts). */
export const TREE_CRABS: readonly Spot[] = [
  ["rusty", "climb", -6, -52, 4, 1.05, 1], ["spooky", "climb", 17, -92, -8, 0.95, -1], ["sandy", "climb", -15, -118, 8, 0.8, 1], ["rusty", "climb", 8, -146, -4, 1, -1],
  ["spooky", "climb", -44, -186, -52, 0.9, 1], ["rusty", "climb", -88, -214, -58, 0.8, -1], ["sandy", "climb", 58, -198, 56, 0.85, 1], ["spooky", "climb", 100, -226, 60, 0.95, -1],
  ["rusty", "hang", 72, -166, 10, 0.9, 1], ["spooky", "climb", -42, -22, 34, 0.8, 1], ["sandy", "climb", 46, -26, -36, 0.85, 1], ["spooky", "climb", -2, -196, 0, 0.85, 1], ["rusty", "proud", 4, -246, 0, 1.35, 1],
];
/** Where the lean-to's roof is over its foot, and how far it goes to each side. */
export const ROOF = { up: 146, half: 118 } as const;
/** The places where somebody can make it pour. The rain isn't a thing: it isn't put anywhere, moved or taken away. */
const WET: readonly PlaceId[] = ["jungle"];
export const rains = (place: PlaceId) => WET.includes(place);
/** What a tap can set going: something that's there, or the rain. */
export type Stirs = ThingId | "rain";
/** What somebody did to something there, as it's told to the other phones. */
export interface Touched {
  id: Stirs;
  /** The one crab they pulled off the tree, by its place in `TREE_CRABS`. Without it, they shook the whole tree. */
  crab?: number;
  /** The canoe goes all the way around, because it was tapped while it was still rocking. */
  round?: true;
  /** Whoever goes under the lean-to when it starts to rain (hut.ts). */
  under?: string;
  /** Whoever was in the lean-to has to come out: the nap they were having (`Nap.n`), or 0 when they were only out of the rain. */
  out?: number;
}
/** How long what a tap does takes, in seconds. The canoe rocks for that long, and takes `ROUND` to go around. */
export const LASTS: Record<Stirs, number> = { rain: 7, "crab-tree": 4.8, "lean-to": 2.6, canoe: 1.9, campfire: 1.4, palm: 3, ferns: 3, "camp-sign": 2.3, couch: 3.4, tv: 4, "floor-lamp": 2, houseplant: 3, portrait: 3, "cafe-table": 2.2, "flower-bucket": 2.6, "street-pigeon": 2, sofa: 2.6, "clothes-rack": 2.6, "dress-form": 3.4, "champagne-cart": 2.6, "dressing-table": 3, "ring-light": 2.6, bouquet: 2.8, "model-in-red": 2.4, "model-in-teal": 2.4, "model-in-yellow": 2.4, gondolier: 2.6 };
export const ROUND = 3.4;
/** From when until when the lean-to is lying on the ground. */
export const FLAT: readonly [number, number] = [0.45, 2.1];
