import type { Mood } from "./boxes.ts";
import { BEAT, THUMP, TRICK_FEELS, type Tap, hitTap, isStronger } from "./buzz.ts";
import { type Crab, type Worn, crabsOn, sizeOf } from "./crabs.ts";
import { Bubbly } from "./bubbly.ts";
import { Fire } from "./fire.ts";
import { Furniture } from "./furniture.ts";
import { Litter } from "./litter.ts";
import { Paris } from "./paris.ts";
import { BELOW, GRAVITY, type Ground, type Rim, Hat, KNOCK, type Loose, middleOf, tallest } from "./hat.ts";
import { type Hair, type IdOf, halfOf, sitsOf, tuckOf } from "./outfit.ts";
import { type Flavor, type Piece, Pile, crest, seatOf } from "./pile.ts";
import { LASTS, ROOF, ROUND, type Scene, TREE_CRABS, type Stirs, type ThingId, type Touched, sizeAt } from "./scenery.ts";
import { Shake } from "./shake.ts";
import { isFlat, pourAt } from "./stir.ts";
import { DOUSES, GOES, LIGHTS, OUT_FOR, SHAKE, SHEDS, driedBy, flameOf, sag, shakeGap, shakeOf } from "./wet.ts";
import type { Hit } from "./thrown.ts";
import { HEAPED, type Out, SHAPES, TOOLS, type ToolId } from "./tools.ts";
import { AIMS, APART, BANG, BEATS, BIG_HEART, BITES, BURNS, CLIMB, type Cut, FALLS, FLIES, FLIPS, HEARTS, LANDS, LEAPS, MEETS, NEXT, PAIRS, PECKS, PUFFS, REACH, SHELLS, SHOWS, SMITTEN, SPLITS, STAYS, TAKES, TIP_AT, type Trick, WHEN, armOf, beating, blocks, burning, bursting, liftOf, openOf, popIn, trickOf } from "./tricks.ts";
import { ARCS, CATCHES, IN_BILL, IN_THROAT, type Pose, SWALLOWS, THROAT, TIP, TOSSES, eating, onBill, swallowing } from "./toucan.ts";
import { Wind } from "./wind.ts";

// Pulling popcorn off people's boxes and throwing it about: what moves, what it bounces off, and what happens when it reaches a
// box. It knows nothing of the page. web/src/toss.tsx says where things are and draws what this answers. Places are in pixels
// from the top left of the window, and speeds in pixels a second.

/** How many pieces can be on their way to one person, so nobody comes back to a pelting. */
export const MOST_WAITING = 12;

/** The most loose pieces at once. Past that the oldest goes. */
const MOST_LOOSE = 44;
/** How many pieces a sneeze sends out of a box. */
const SNEEZED = 4;
/** With this many loose there's a mess, and the hand vacuum is the tool to have out. That's so until there are none, or it has been used and there are fewer. */
export const CLUTTER = 10;
/** How far from its mouth the vacuum pulls a piece in, and how close one gets before it's gone, next to a box 64 pixels wide. */
const SUCKS = 85, GULP = 20;
/** How much nearer than popcorn a hat or an animal that's on its box has to be for the vacuum to get it, and how long a hat holds on then, in seconds. */
const SNATCHES = 0.6, HOLDS_ON = 0.35;
/** How hard the vacuum tips a hat that's holding on, and how hard it shakes it. */
const TIPS = 46, RATTLES = 2.2;
/** How many pieces the scoop gets out of a box at once, and how long a face is tickled before it sneezes and left alone after, in seconds. */
const DIPS = 6, TICKLED = 0.8, LEFT_ALONE = 3.2;
/** How hard a thrown tool has to hit to say so, and to knock a hat off, in pixels a second. */
const BONKS = 380, KNOCKS = 700;
/** How long a tool somebody else threw lies there before it goes back to their box, and how long that takes, in seconds. */
const TOOL_LIES = 1.1, TOOL_GOES = 0.6;
/** How far the vacuum is tipped, in degrees, and where along its rim an animal gets hold of it, in pixels from the middle. The first one there gets the middle. */
export const TIPPED = 38, GRIPS = [0, -9, 9] as const;
/** How many of the pieces it has taken can be seen inside it. */
const SEEN_INSIDE = 7;
/** How far a piece is tugged before it comes off. */
const TUG = 15;
const FASTEST = 2600;
/** A speed is measured over the last moment before letting go, in milliseconds. */
const FLICK = 55;
/** How fast a piece on the tabs hops for each pixel the page moves, and the fastest, which is too slow to pop a kernel. */
const JOLT = 22, HIGHEST_JOLT = 520;
/** Let go faster than this, it's thrown, and slower it's only dropped. */
const THROW = 600;
/** Faster than this in a hand, it hits what it comes to. Slower it's only being taken somewhere, and goes in front of everyone on the way. */
const SWING = 850;
/** Faster than this it bounces off popcorn instead of landing on it, and knocks some loose. */
const SMACK = 900;
/** How fast popcorn has to be going to shake off a crab, and then another and another, in pixels a second. */
const SHAKES = [160, 650, 1000];
/** How fast a crab that's been knocked off walks back toward its box or its tree, sideways of course. */
const SIDEWAYS = 75;
/** A crab in somebody's hand: how much bigger it is, so it can be seen past their fingers, and how far it wriggles to each side, in radians. */
const HELD = 1.4, WRIGGLES = 0.23;

/**
 * A piece wedged between a box and others can be nudged back and forth for good. After this long, in seconds, nothing pushes it
 * anymore: it drops, and lies where it lands. So everything always comes to rest, and the page stops drawing.
 */
const TIRED = 8;
/** How far below the top of what's in the tray's corner a piece can have been, and still land on it. Any lower and it has run into the side of it. */
const LEDGE_GIVE = 8;

/** A frog's tongue: how far it reaches from its mouth, in the units of the drawing, and how far down to the side, in radians from straight up. */
const REACHES = 72, LOWEST = 1.75;
/** What either of them rocks around, down from the middle of its feet. */
const ROCKS = 12;
/** What catches popcorn that comes near it: how far up from the middle of its brim its mouth or its head is, and how far away it gets something from, in the units of the drawing. */
const CATCHERS: Partial<Record<Seated["hat"], readonly [gob: number, reach: number]>> = { "tree-frog": [7, REACHES], pigeon: [30, 50] };
/** How long its tongue takes to get there, stays there, and takes to come back with the popcorn, in seconds. */
const OUT = 0.06, STUCK = 0.07, BACK = 0.17;
/** How long it takes a pigeon to get what it catches into its beak, in seconds. */
const NABS = 0.08;

/** The drawing of a box (popcorn.tsx): how wide it is, and where the eyes, the mouth and the top of a lid are. */
export const WIDE = 124;
/** The widest box, in pixels, that loose popcorn still grows with: one on Now in a wide window. */
const GROWS_TO = 120;
const EYES = [60, 97] as const, MOUTH = [60, 109] as const, RIM = 64;
/** The top of a lid. */
export const LID = 45;
/** What it leans around and is squashed down to (`.tosser`, web/src/styles.css). */
const FOOT = 141.8;
/** Where on a seagull a plunger sticks, from its feet, in the units of its drawing: behind it. Nearer to level or to straight up than this, in degrees, it would go through the seagull. */
const BEHIND = [-17, -13] as const, STICKS = [35, 110] as const;
/** How long a seagull that nobody shoots stays, and how long one that was hit takes to get away, in seconds. */
const STAYS_ON = 2.4, STUNS = 0.5;
/** How long one that's on fire flies in circles before it gets away, in seconds, and how many. How fast it goes is in the units of its drawing a second. */
const PANICS = 1.5, CIRCLES = 2, FRANTIC = 800;
/** How far from its middle a flare or a firework sets something on fire, in pixels: on its way up, and once it has gone off. A firework is thin at its edge. */
const scorches = (l: Light) => (!l.lit ? 16 * l.size : l.scale * (l.kind === "firework" ? REACH * 0.8 : 40));
/** How far apart two on the same head are. */
const ON_TOP = 30;

/** How long popcorn that has just been shaken dry is fluffier than usual, in seconds. */
const FLUFFS = 0.4;
/** How long somebody is wet after the last of the champagne has come down on them, in seconds. */
const SOAKS = 2.6;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Where a box is: where its drawing's 0, 0 is, and how many pixels one of the drawing's units is. */
export interface Spot { x: number; y: number; k: number }
/** Where everything is right now. */
export interface Room {
  w: number;
  /** What pieces land on: the tabs along the bottom of a phone, or the bottom of the window. */
  floor: number;
  /** The top edge of the ticket the boxes are on, which catches what falls on it. */
  shelf: { y: number; left: number; right: number } | null;
  /** What stands on the floor in the right corner, which pieces land on: the tray's pull, and the end of a tool. It's the outline of both, from left to right, and how far up from the floor each of its corners is. */
  tray?: readonly (readonly [x: number, up: number])[] | null;
  boxes: Map<string, Spot>;
  /** What's around the front row, in front of the picture. */
  scenery?: Scene | null;
}

/** What a face is doing besides its answer. "bare" is somebody whose box is empty, and only the chat has anyone laugh (web/src/stage.tsx). */
export type Doing = "dizzy" | "ouch" | "laugh" | "open" | "bite" | "chew" | "bare" | "love" | null;
/** How a box is drawn while something is going on. `x` and `y` are where it's looking. */
export interface Look {
  heap: Piece[];
  /** Some of its own popcorn is missing, so the inside of the box shows. */
  short: boolean;
  /** How far the hat has come down, and how far it's tipped over, in degrees. */
  hat: number;
  tip: number;
  /** The hat has been knocked off. */
  off: boolean;
  /** The crabs that are still on it, or null when that's all of them. */
  crabs: Crab[] | null;
  /** Its frog has its tongue out, to the right (1) or the left (-1). How far is `tongueOf`. */
  licks: 1 | -1 | 0;
  x: number;
  y: number;
  doing: Doing;
  /** It's raining on them. */
  wets: boolean;
}

/** Someone's box on the page: their popcorn, and what they've answered. `me` is the box of whoever is looking. */
export interface Seated { me?: boolean; /** In the scenery, so it can rain on them. */ outside?: boolean; id: string; shape: Hair; flavor: Flavor; hat: IdOf<"hat">; body: Worn["body"]; print: Worn["print"]; face: Worn["face"]; hand: IdOf<"hand">; mood: Mood; /** How much higher they are for what's on their feet (`raisedBy`, shared/outfit.ts). The ground is that much further down in their drawing. */ raised?: number }
/** Something that has been knocked off a box: the hat, or one of the crabs. One from the crab tree has no `box`. */
export interface Fallen { key: string; box: string; mood: Mood; crab: Pick<Crab, "kind" | "pose" | "lead" | "k"> | null; loose: Loose }
/** A hat that's inside the vacuum: whose it is. */
export type Kept = Pick<Fallen, "box" | "mood">;
/** A flare, a firework, or an ember on its way from a torch to a kernel, which is `bit`. It takes `takes` seconds to get from one place to the other. */
export interface Light {
  id: number;
  kind: "flare" | "firework" | "ember" | "spark" | "bang";
  x: number;
  y: number;
  scale: number;
  /** How big it is beside others like it: a firework goes by how big the boxes are, or it would cover them on a phone, and so does the spark when two goblets clink. */
  size: number;
  /** How much of it still burns, from 1 to 0. */
  left: number;
  /** A flare that has gone off, or a firework that has burst. */
  lit: boolean;
  born: number;
  from: [x: number, y: number];
  to: [x: number, y: number];
  takes: number;
  bit: number;
  /** When it last left a puff of smoke. */
  smoked: number;
}
/** The toucan while it's off its perch, which is the box `id`. */
export interface Bird {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way it's facing: 1 is right. */
  face: 1 | -1;
  turn: number;
  wing: number;
  /** `eat` is with a piece in its bill, or in the air over it (shared/toucan.ts). */
  doing: "out" | "eat" | "gulp" | "home";
  since: number;
  /** How far its head is turned, in degrees, and how far its bill is open, from 0 to 1. */
  nod: number;
  open: number;
  /** Where it stays while it eats, and where it tossed the piece from. */
  stays: [x: number, y: number];
  tossed: [x: number, y: number] | null;
  /** When it last swallowed one. */
  fed: number | null;
  /** What it's after: a loose piece, or one in somebody's box. */
  bit: number | null;
  prey: string | null;
  /** How many more it's going to eat. */
  want: number;
}
/** A seagull that a bow has brought, and the plunger it's shot with. Its feet are at `x` and `y`. */
export interface Gull {
  id: number;
  /** The box with the bow, and the one whose head it's for. */
  by: string;
  on: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How many pixels one of the drawing's units is. */
  k: number;
  /** Which way it's facing, 1 is right: away from the bow, so it never sees it coming. One on fire turns to where there's more room. */
  face: 1 | -1;
  turn: number;
  wing: number;
  doing: "comes" | "sits" | "goes";
  born: number;
  since: number;
  from: [x: number, y: number];
  /** Which way the bow is aimed to hit it, in degrees from straight up. */
  aim: number;
  /** The plunger on its way to it. Its rim is at `x` and `y`, and `turn` is as `aim`. */
  shot: { x: number; y: number; turn: number; from: [x: number, y: number]; at: number; takes: number } | null;
  /** When the plunger got it, and which way that's stuck on its drawing. */
  stuck: { at: number; turn: number } | null;
  /** When it flew into a flare or a firework, which sets it on fire, how fast that sends it across the page, and when it last left a puff of smoke. */
  fire: { at: number; across: number; smoked: number } | null;
  /** How much of it there is to see, from 1 to 0. */
  left: number;
}
/** The popcorn a hermit crab has on, in place of its own shell. */
export interface Shell { flavor: Flavor; v: number; popped: boolean }
/** Something that comes off what's being held: a bill, a drop of soda, a pizza crust, a hermit crab's own shell, a heart, or a champagne cork and what drips off people after it (paris.ts). Or a tool that was thrown on another phone, or what flies off the sofa and the bar cart (furniture.ts). It's never popcorn. Nobody can pick one up in the air, and the ones that stay once they've landed are litter.ts's. */
export interface Prop {
  id: number;
  kind: "bill" | "drop" | "crust" | "shell" | "heart" | "tool" | "water" | "cork" | "fizz" | "cushion" | "lost" | "coupe" | "omelette" | "note" | "macaron";
  /** Sways the bills differently from each other, and says what color a heart or a macaron is, which note it is, which of `TOOLS` a tool is, which cushion or which of `LOST` it is, and that a glass is empty. */
  v: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  /** How big it is, and how much of that shows as it tips over or stretches. */
  size: number;
  flat: number;
  left: number;
  born: number;
  /** A bottle `pours` for as long as somebody sprays with it on another phone (bubbly.ts). */
  doing: "up" | "down" | "lies" | "goes" | "pours";
  since: number;
  from: [x: number, y: number];
  to: [x: number, y: number];
  takes: number;
  /** The piece a drop is aimed at. */
  bit: number;
  /** The box a bill has come down on, which it does once, the one a heart came from, or the one of whoever threw a tool or is singing. */
  on: string | null;
  /** Who a crust still has to bounce off, in order, or who a heart is for. For an omelette or a macaron it's whose it is, and then whose head it lands on, if it does (paris.ts). */
  path: string[];
  /** The middle of the big heart that this one is part of. */
  mid: [x: number, y: number];
  /** Who a tool still has to hit, in order. */
  aims: Aim[];
}
/** A hermit crab that's out looking for a shell. */
export interface Walker {
  /** The box it belongs to. */
  id: string;
  x: number;
  y: number;
  turn: number;
  /** How far up it is with each step, in the units of the drawing. */
  hop: number;
  /** How far it has walked, in steps. */
  step: number;
  way: 1 | -1;
  /** It waits for there to be popcorn, gets down, walks over, changes, walks back and gets up again. */
  doing: "wait" | "down" | "walk" | "swap" | "back" | "up";
  since: number;
  from: [x: number, y: number];
  takes: number;
  /** The piece it's after, and what that's lying on. */
  bit: number;
  ground: "floor" | "shelf";
  /** What it has on, or null for its own. In between it's `bare`. `fresh` is when it put this one on. */
  shell: Shell | null;
  bare: boolean;
  fresh: number;
}
export interface Tub extends Omit<Seated, "hat" | "print" | "face"> {
  raised: number;
  /** What it's doing with what it holds, and since when. */
  act: { trick: Trick; at: number } | null;
  /** It was tapped on this phone, so whoever is looking feels what comes of it. */
  ours: boolean;
  /** When it last hopped, and how far up it is now, in the units of the drawing. */
  hopAt: number;
  /** The last swing of its blade. */
  cut: Cut | null;
  /** Its umbrella: which way it leans, in radians from straight up, and how much it gives where it was just hit. */
  shade: { turn: number; dent: number };
  /** Its toucan is off somewhere. */
  away: boolean;
  /** Its balloon: how many times it has been blown up, how big it is and how fast it grows, until when it stays so, and when there's a new one after a bang. */
  puff: { n: number; size: number; v: number; to: number; till: number; gone: number };
  /** What it's holding is used up until `gone`, and there was a new one at `back`. */
  stock: { gone: number; back: number };
  /** How many bites are out of its pizza or its croissant. */
  bites: number;
  /** How long the vacuum has been pulling at the hat on it. */
  pulled: number;
  /** What its hermit crab has on, or null for its own shell. */
  shell: Shell | null;
  /** A jump, from the controller: how high it is, how fast it's going, and since when it's turning over. */
  leap: { y: number; v: number; twice: boolean; flip: number; ours: boolean };
  /** Its mouth is open until then. */
  aweTill: number;
  /** It got a fright, until then. */
  scareTill: number;
  /** It has hearts for eyes until then. */
  loveTill: number;
  /** They're dizzy from the phone being shaken until then. */
  dizzyTill: number;
  /** There's champagne all over it until then, or 0. */
  soakedTill: number;
  /** Which of `GRIPS` its animal has, or is after. */
  grip: number;
  lift: number;
  pile: Pile;
  worn: Seated["hat"];
  hat: Hat;
  /** What it's wearing that crabs can be on, and each crab that has come off. A crab comes off, lies there and jumps back just as a hat does. */
  covered: Worn;
  crabs: Map<string, Hat>;
  /** Its frog is catching this piece, which was here when it did, since then. */
  lick: { bit: number; x: number; y: number; at: number } | null;
  spot: Spot;
  /** Leaning and squashing, and how fast. */
  rock: number;
  rockV: number;
  squash: number;
  squashV: number;
  /** How fast it was leaning a moment ago. A hat is slow to go with it. */
  leant: number;
  eyes: [number, number];
  ouchTill: number;
  chewTill: number;
  open: boolean;
  /** The piece being tugged, and how far it has been pulled. */
  tug: { id: number; dx: number; dy: number } | null;
  /** When each piece that's growing back began to. */
  fresh: Map<number, number>;
  growAt: number;
  /** It was emptied, so a whole new batch is popping. */
  emptied: boolean;
  moving: boolean;
  /** How limp its popcorn is from the rain, from 0 to 1, when it began to shake that off, and when it was dry again. */
  limp: number;
  shakeAt: number;
  dryAt: number;
  /** The heap has changed since it was last drawn. */
  stale: boolean;
  look: Look;
}

export interface Bit {
  id: number;
  popped: boolean;
  /** Which half of a piece it is after a blade has cut it, -1 for the left one and 1 for the right, or 0 for a whole one. */
  half: -1 | 0 | 1;
  /** Which drawing of a piece it is. Both halves of one are the same. */
  drawn: number;
  /** Whose popcorn it is. */
  flavor: Flavor;
  x: number;
  y: number;
  /** Where it was a moment ago. */
  wasX: number;
  wasY: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  scale: number;
  held: boolean;
  /** How long it has been still. */
  calm: number;
  since: number;
  /** What it's resting on: "floor", "shelf" or the id of a box with its lid on. */
  on: string | null;
  /** A box it goes past instead of into, until it's clear of it. */
  past: string | null;
  /** How long it has been going without coming to rest. */
  awake: number;
  /** The page moving bounced it up, or it has just been cut in half, so it goes past the ticket and the boxes until it has come to rest. */
  jolted: boolean;
  /** That was up off the tabs, where it was lying (the page moved, a wave, a bang), so a hat that was on it goes up with it. A piece that's only falling or being pulled past carries nothing. */
  up: boolean;
  /** It was sent up over everyone's heads, so it's behind the boxes only until it comes down (`topple`). */
  rises: boolean;
  /** The one box it's on its way to, for something thrown while they were away. */
  to: string | null;
  /** Whose box it came off, or null for one that came from off the screen. */
  from: string | null;
  /** The throw on somebody else's phone that this is, and who it still has to hit, in order. */
  of: string | null;
  aims: Aim[];
  /** Somebody here threw it, so it counts when it hits someone. */
  thrown: boolean;
  /** How it was when it last came to a box. */
  came: Came;
  hitAt: number;
  /** When it last shook crabs off a box. One that bounces against it a few times does that once. */
  shookAt: number;
  /** In the beak of somebody's toucan, or on the tongue of a frog. */
  beak: boolean;
  /** The boxes whose frog has had its chance at it since it was last picked up. */
  tried: string[];
  /** The box whose blade cut it. That one leaves it alone until it has been picked up again. */
  cutBy: string | null;
  /** On its way straight back to a box, past everything. */
  going: { id: string; at: number; x: number; y: number; takes: number; up: number } | null;
  /** Whose hat it has bounced off. It does that once, and then it can drop into the box, or a hat would keep all the popcorn out. */
  bounced: string | null;
}

/** How a piece came to a box. Hitting it can pop a kernel. */
export type Came = Omit<Hit, "row"> & { popped: boolean };
/** Someone that a throw from another phone hits, and how. `left` is how long until it does, in seconds, once it's on its way to them. */
interface Aim { to: string; hit: Omit<Hit, "row">; blocked: boolean; caught: boolean; left: number }

interface Hand {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  downAt: number;
  trail: [x: number, y: number, at: number][];
  /** A finger covers what it holds, so the piece rides above it. */
  touch: boolean;
  lift: number;
  moved: boolean;
  /** How long since it last moved, in seconds. */
  quiet: number;
  bit: Bit | null;
  /** The box it has just been pulled off, until it's clear of it. */
  home: string | null;
  tub: Tub | null;
  piece: number;
  /** It was taken from popcorn that's only a picture (`pick`). */
  picked?: boolean;
}
/** Where a finger is, and where it has just been. */
type Finger = Pick<Hand, "x" | "y" | "quiet" | "trail">;

export interface Hooks {
  /** Something thrown here hit somebody. `b` is what did. */
  hit?: (person: string, b: Bit, came: Came) => void;
  /** Something thrown here was kept off somebody by what they're holding. */
  blocked?: (person: string, b: Bit, came: Came) => void;
  /** Something thrown here was caught by the frog or the pigeon on somebody's box. */
  caught?: (person: string, b: Bit, came: Came) => void;
  /** The duster here has tickled somebody until they sneeze. */
  tickled?: (person: string) => void;
  /** Somebody who's in has to sneeze, to this side. The page does that with their face, and popcorn comes out of it (`sneeze`). */
  achoo?: (person: string, side: -1 | 1) => void;
  /** Somebody has been sprayed with the bottle from the tray here, which is said again for as long as that goes on. */
  soaked?: (person: string) => void;
  /** A tool thrown here has hit somebody. */
  bonked?: (person: string, tool: ToolId, hit: Omit<Hit, "row">) => void;
  crumbs?: (x: number, y: number, howMany: number) => void;
  smoke?: (x: number, y: number, size: number, up?: number) => void;
  /** `lasts` is how much longer than usual it stays, for something nobody tapped. */
  word?: (x: number, y: number, text: string, lasts?: number) => void;
  scraps?: (x: number, y: number) => void;
  feathers?: (x: number, y: number) => void;
  /** The ferro rod was struck here, this way (fire.ts). */
  sparks?: (x: number, y: number, ux: number, uy: number) => void;
  /** Something burned up here. */
  ash?: (x: number, y: number) => void;
  /** The phone is being shaken, which wakes whoever is in the lean-to, or gets them out of there. Answers whether somebody is still in it. */
  wakes?: () => boolean;
  /** Something for whoever is looking to feel: what hits their own box, a hat they knock off, and what comes of a tap of theirs. */
  feel?: (tap: Tap) => void;
  random?: () => number;
}

export class Toss {
  bits: Bit[] = [];
  tubs = new Map<string, Tub>();
  lights: Light[] = [];
  birds: Bird[] = [];
  props: Prop[] = [];
  walkers: Walker[] = [];
  gulls: Gull[] = [];
  /** The box whose remote has stopped everything. */
  paused: string | null = null;
  /** There's enough lying about to want the hand vacuum. */
  cluttered = false;
  /** It has been used on this mess. */
  private used = false;
  /** The last few pieces it has taken. */
  inside: { flavor: Flavor; popped: boolean }[] = [];
  /** Where the vacuum's mouth is, while it's running. */
  private mouth: { x: number; y: number } | null = null;
  /** Things that happen a little later, by the same clock as everything else. */
  private due: { at: number; go: () => void }[] = [];
  /** Something everyone looks at for a moment. */
  private gaze: { x: number; y: number; till: number } | null = null;
  /** When each thing in the scenery was last tapped, while that's still going on. */
  private stirred = new Map<Stirs, number>();
  /** The crabs that are off the crab tree, by their place in `TREE_CRABS`. Each falls, lies there and jumps back just as one from a box does. */
  private offTree = new Map<number, Hat>();
  /** When it began to rain, until everybody is dry again, and whether they've begun to shake it off. */
  private rainAt: number | null = null;
  private shaken = false;
  /** How much of the campfire and of every torch still burns, when they can catch again, and when they last smoked. */
  private flame = 1;
  private fireAt = 0;
  private outAt = -9;
  private smokedAt = 0;
  /** When the canoe started going around. */
  private roundAt: number | null = null;
  /** The one of those that somebody here has between their fingers, since when, and where they are. */
  private caught: { crab: number; at: number; x: number; y: number; touch: boolean; lift: number; quiet: number; trail: Hand["trail"] } | null = null;
  /** Something is drawn differently from the last time this was cleared. */
  stale = false;
  /** For someone who has asked for less motion: nothing flies, and a piece that's let go is back in its box. */
  still = false;
  /** Whether everyone on the page is in one row, however far apart, as in the chat during a show (web/src/fun.tsx). What goes to whoever is beside somebody goes by this (paris.ts). */
  oneRow = false;
  /** How many of the throws that come near a frog or a pigeon it catches, from 0 to 1. Not most of them, or nobody could hit whoever is wearing it. */
  catches = 1 / 3;
  /** Popcorn that's on fire, and the wind under a helicopter. */
  flames: Fire;
  /** What comes of the things from Emily in Paris. */
  paris: Paris;
  /** Champagne out of the bottle in the tray, or the one on the bar cart. */
  bubbly: Bubbly;
  /** What the sofa and the bar cart do. */
  furniture: Furniture;
  /** What has come off things and stays where it fell (litter.ts). */
  litter = new Litter(this);
  /** Whether it does stay. In the chat during a show there's no vacuum, so it goes away by itself (web/src/fun.tsx). */
  keeps = true;
  /** What shaking the phone does. */
  quake: Shake;
  wind = new Wind(this);
  /** Whose box is out on the island (exile.ts). What's thrown at it gets smaller on its way there, because it's far off. */
  farOff: string | null = null;
  /** Whoever is in the lean-to (hut.ts), where the rain doesn't get to them. */
  indoors: string | null = null;
  room: Room = { w: 390, floor: 700, shelf: null, boxes: new Map() };
  private hands = new Map<number, Hand>();
  clock = 0;
  private next = 0;
  private hooks: Hooks;
  constructor(hooks: Hooks = {}) {
    this.hooks = hooks;
    this.flames = new Fire(this, hooks);
    this.paris = new Paris(this, hooks);
    this.bubbly = new Bubbly(this, hooks);
    this.furniture = new Furniture(this, hooks);
    this.quake = new Shake(this, hooks);
  }

  /**
   * How big loose popcorn is next to what it is with boxes 64 pixels wide, so it fits them with large text too. There it's nearly twice as big as what's
   * in a box, so that a finger can get hold of it. In full screen the boxes are so big that it doesn't have to be, and it looked huge (the owner,
   * 27 December 2026), so past GROWS_TO it stays as it is until what's in a box has caught up with it, and is the same size as that from then on.
   */
  size = 1;
  /** How big the boxes are next to ones 64 pixels wide, for what goes by their faces and hats. */
  private wide = 1;
  radius(b: { popped: boolean; half: number }) {
    return (b.popped ? 12 : 8) * (b.half ? 0.75 : 1) * this.size;
  }
  /** How far out the drawing of one goes, as so much of its radius. That's with the outline around it, which the pages for getting in don't have (web/src/throwing.tsx). */
  reach = 1.375;
  /** How low the middle of one gets: all of its drawing is above the floor, or it would hang over the tabs. */
  private low(b: Bit) {
    return this.room.floor - this.radius(b) * this.reach;
  }
  between(a: number, b: number) {
    return a + (this.hooks.random ?? Math.random)() * (b - a);
  }

  // ===== Who's here, and where =====

  /**
   * Who has a box, and what each has answered. A new answer is a new box of popcorn. Something else in their hand isn't: the menu on Now tries
   * things on as a finger goes over them (web/src/holding.tsx), so what's missing from a box, or lying about, stays as it is.
   */
  seat(people: Seated[]) {
    let changed = false;
    for (const id of this.tubs.keys()) if (!people.some((p) => p.id === id)) {
      this.spit(this.tubs.get(id)!);
      changed = this.tubs.delete(id);
    }
    for (const { me = false, outside = false, id, shape, flavor, hat, body, print, face, hand, mood, raised = 0 } of people) {
      const old = this.tubs.get(id);
      const same = old?.shape === shape && old.flavor === flavor && old.worn === hat && old.mood === mood && old.body === body && old.covered.print === print && old.covered.face === face;
      // Shoes don't spill anything.
      if (old) old.raised = raised;
      if (same && old.hand === hand) continue;
      // Whatever it was doing with what it held is over.
      const held: Pick<Tub, "hand" | "act" | "ours" | "cut" | "shade" | "away" | "puff" | "stock" | "bites" | "shell"> = {
        hand, act: null, ours: false, cut: null, shade: { turn: 0, dent: 0 }, away: false, puff: { n: 0, size: 1, v: 0, to: 1, till: 0, gone: 0 }, stock: { gone: 0, back: -9 }, bites: 0, shell: null,
      };
      if (old && !same) this.spit(old);
      const pile = new Pile(shape, mood, body);
      const at = { x: mood === "wait" ? 2 : 0, y: mood === "wait" ? -3 : 0 }, { size, tied, hops, flies } = sitsOf(hat);
      const tub: Tub = same ? { ...old, ...held } : {
        me, outside, raised, limp: 0, shakeAt: -9, dryAt: -9, id, shape, flavor, mood, body, ...held, hopAt: -9, lift: 0, loveTill: 0, dizzyTill: 0, soakedTill: 0, leap: { y: 0, v: 0, twice: false, flip: -9, ours: false }, aweTill: 0, scareTill: 0, grip: 0, pile, worn: hat, hat: new Hat(size, tied, hops, flies), pulled: 0, covered: { body, print, face, hat, shape }, crabs: new Map(), lick: null, spot: old?.spot ?? { x: 0, y: 0, k: 0 }, rock: 0, rockV: 0, squash: 0, squashV: 0, leant: 0, eyes: [at.x, at.y], ouchTill: 0, chewTill: 0, open: false, tug: null, fresh: new Map(), growAt: 0,
        emptied: false, moving: false, stale: false, look: { heap: pile.pieces, short: false, hat: 0, tip: 0, off: false, crabs: null, licks: 0, ...at, doing: null, wets: false },
      };
      this.tubs.set(id, tub);
      for (const [k, h] of this.hands) if (h.tub === old) same ? (h.tub = tub) : this.hands.delete(k);
      for (const b of this.birds) if (b.id === id) this.shoo(b);
      this.walkers = this.walkers.filter((w) => w.id !== id);
      changed = true;
    }
    if (!changed) return;
    this.stale = true;
    this.stir();
  }

  /**
   * Where everything is now. What's resting on something goes with it: the ticket or a lid when the page scrolls or something above it changes
   * size, and the tabs when a phone's browser puts its own bars away. The tabs don't scroll: what the page moving does to what's on them is `jolt`.
   */
  place(room: Room) {
    const was = this.room;
    this.room = room;
    for (const t of this.tubs.values()) {
      const old = t.spot;
      t.spot = room.boxes.get(t.id) ?? old;
      // A hat or a crab that's off is as big as the box it came off, however big that is now, as in full screen and out of it.
      if (old.k && this.resized(t.spot.k / old.k)) for (const { loose } of [t.hat, ...t.crabs.values()]) if (loose) loose.k *= t.spot.k / old.k;
      // What's on its way to a box from another phone goes with it when the page moves.
      if (old.k) for (const b of this.bits) if (b.aims[0]?.to === t.id) [b.x, b.y] = [b.x + t.spot.x - old.x, b.y + t.spot.y - old.y];
    }
    // Every piece is the same size, whichever box it came from.
    const biggest = Math.max(0, ...[...room.boxes.values()].map((s) => s.k));
    if (biggest) {
      const size = Math.max(biggest, Math.min(biggest * WIDE, GROWS_TO) / 64);
      this.resized(size / this.size);
      [this.wide, this.size] = [(biggest * WIDE) / 64, size];
    }
    const further = was.scenery && room.scenery ? room.scenery.k / was.scenery.k : 1;
    if (this.resized(further)) for (const { loose } of this.offTree.values()) if (loose) loose.k *= further;
    for (const b of this.bits) {
      if (room.w !== was.w || String(room.tray) !== String(was.tray)) b.calm = 0;
      if (b.held || !b.on) continue;
      const [from, to] = b.on === "floor" ? [{ x: 0, y: was.floor }, { x: 0, y: room.floor }] : b.on === "shelf" ? [was.shelf && { x: was.shelf.left, y: was.shelf.y }, room.shelf && { x: room.shelf.left, y: room.shelf.y }] : [was.boxes.get(b.on), room.boxes.get(b.on)];
      if (!from || !to) {
        b.on = null;
        b.calm = 0;
        continue;
      }
      const dy = to.y - from.y;
      b.x += to.x - from.x;
      b.y += dy;
      b.wasY += dy;
      const r = this.radius(b);
      // Off the top of the window, it falls back in. Down past the tabs, it lies on them.
      if (b.y < r) [b.y, b.wasY, b.on, b.calm] = [r, r, null, 0];
      else if (b.y > this.low(b) + 0.1) b.calm = 0;
    }
    for (const hat of [...[...this.tubs.values()].flatMap((t) => [t.hat, ...t.crabs.values()]), ...this.offTree.values()]) {
      if (hat.loose?.on === "floor") hat.carry(0, room.floor - was.floor);
      if (hat.loose?.on === "shelf" && was.shelf && room.shelf) hat.carry(room.shelf.left - was.shelf.left, room.shelf.y - was.shelf.y);
    }
    this.litter.place(was);
  }

  /** Whether something is now `by` times as big as it was. It's only drawn at its new size when everything is drawn again (`stale`). */
  private resized(by: number): boolean {
    if (Math.abs(by - 1) < 0.001) return false;
    return (this.stale = true);
  }

  /**
   * The page moved by `by` pixels, either way, so what's lying on the tabs hops: higher the faster it went. One that's already in the air isn't
   * pushed again until it lands, so a long scroll keeps them bouncing instead of sending them higher and higher.
   */
  jolt(by: number) {
    const up = Math.min(HIGHEST_JOLT, Math.abs(by) * JOLT);
    if (this.still || !up) return;
    this.litter.jolt(up);
    for (const b of this.bits) {
      if (b.held || b.going || b.beak || b.on !== "floor") continue;
      b.vx += this.between(-0.3, 0.3) * up;
      b.vy = -up * this.between(0.6, 1);
      b.spin += this.between(-0.02, 0.02) * up;
      Object.assign(b, { on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: true });
    }
  }

  /** Something that was holding others up may have gone, so nothing stays where it is without checking. */
  private stir() {
    for (const b of this.bits) b.calm = 0;
  }
  /** Whether something that's lying still has anything under it. What it was on can be nudged away a little at a time. */
  private propped(b: Bit): boolean {
    if (b.on === null) return false;
    if (b.on === "floor" && (b.y > this.low(b) - 1 || Math.abs(b.y - (this.ledge(b) ?? -9)) < 1 || (this.onTray(b)?.deep ?? -9) > -1)) return true;
    const r = this.radius(b), t = this.tubs.get(b.on);
    const y = b.on === "shelf" ? this.room.shelf?.y : t && this.at(t, 0, LID)[1];
    return (y !== undefined && b.y + r > y - 1) || this.bits.some((o) => o !== b && !o.held && o.y > b.y && Math.hypot(o.x - b.x, o.y - b.y) < r + this.radius(o) + 1);
  }

  // ===== Boxes =====

  at(t: Tub, x: number, y: number): [number, number] {
    return [t.spot.x + x * t.spot.k, t.spot.y + y * t.spot.k];
  }
  /** The other way round: a place in the window, on the drawing. */
  private on(t: Tub, x: number, y: number): [number, number] {
    return [(x - t.spot.x) / t.spot.k, (y - t.spot.y) / t.spot.k];
  }

  /** Where a place on its drawing is right now, with the box leaning, squashed or off the ground. */
  drawnAt(t: Tub, x: number, y: number): [number, number] {
    const lean = clamp(t.rock, -0.5, 0.5), squash = clamp(t.squash, -0.25, 0.25), foot = FOOT + t.raised, dx = (x - 60) * (1 + squash * 0.7), dy = (y - foot) * (1 - squash);
    return this.at(t, 60 + dx * Math.cos(lean) - dy * Math.sin(lean), foot - t.lift + dx * Math.sin(lean) + dy * Math.cos(lean));
  }
  inView = ({ spot: { y, k } }: Tub) => k > 0 && y + 70 * k > 0 && y + 70 * k < this.room.floor;

  /** Where the middle of a hat's brim goes, and how far it's turned there. */
  private hatAt(t: Tub): { at: [number, number]; turn: number } {
    const [x, y, turn] = seatOf(t.shape, t.mood);
    return { at: this.at(t, x, sag(y + t.pile.hat, t.limp)), turn: (turn * Math.PI) / 180 };
  }

  /** Where the feet of a pigeon that's sitting on their box are, and how far it's turned (its drawing is put 4 below the brim, and its feet are 8.6 below that: paris.ts). */
  perchOf(t: Tub): { at: [x: number, y: number]; turn: number } {
    const { at: [x, y], turn } = this.hatAt(t);
    return { at: [x, y + 12.6 * t.spot.k], turn };
  }

  /** One comes off a box and is loose. Null when it's already gone. */
  private pluck(t: Tub, id: number): Bit | null {
    const p = t.pile.take(id);
    if (!p) return null;
    if (t.tug?.id === id) t.tug = null;
    t.ouchTill = this.clock + 0.28;
    t.growAt = this.clock + 4;
    if (!t.pile.pieces.length) [t.emptied, t.growAt] = [true, this.clock + 1.1];
    t.stale = true;
    return Object.assign(this.add(t.mood === "in", p.flavor ?? t.flavor, ...this.at(t, p.x, p.y)), { from: t.id });
  }

  /** What a tap on a heap does: one hops out. */
  hop(person: string): Bit | undefined {
    const t = this.tubs.get(person);
    const p = t?.pile.nearest(60, 0);
    if (!t || !p) return;
    const b = this.pluck(t, p.id)!;
    if (this.still) return void this.remove(b);
    b.vx = this.between(-160, 160);
    b.vy = this.between(-760, -560);
    b.spin = this.between(-9, 9);
    b.past = t.id;
    t.squashV -= 5;
    return b;
  }

  /** One lands on a heap. False when there's no room for it. */
  private land(t: Tub, x: number, flavor: Flavor): boolean {
    t.squashV += 5;
    const id = t.pile.land(x, flavor === t.flavor ? undefined : flavor);
    if (id === null) return false;
    t.fresh.set(id, this.clock);
    t.stale = true;
    return true;
  }

  /** Pieces pop back a while after the last was taken: one at a time, or all at once when the box was emptied. */
  private regrow(t: Tub) {
    if (!t.pile.short || t.tug || this.clock < t.growAt) return;
    t.fresh.set(t.pile.grow()!, this.clock);
    t.squashV += t.emptied ? 3 : 1.5;
    t.growAt = this.clock + (t.emptied ? 0.07 : 0.6);
    if (!t.pile.short) t.emptied = false;
    t.stale = true;
  }

  /** How big a piece is while it pops back: past its own size, then down to it. */
  private grown(t: Tub, id: number) {
    const g = (this.clock - (t.fresh.get(id) ?? -9)) / 0.26;
    return this.still || g >= 1 ? 1 : g < 0.6 ? 0.1 + (g / 0.6) * 1.15 : 1.25 - ((g - 0.6) / 0.4) * 0.25;
  }

  private moveTub(t: Tub, dt: number, ground: Ground) {
    if (this.still) t.rock = t.rockV = t.squash = t.squashV = 0;
    t.rockV += (-t.rock * 260 - t.rockV * 9) * dt;
    t.rock += t.rockV * dt;
    this.getWet(t, dt);
    // In for a photo.
    t.rockV += this.paris.leans(t) * 0.15 * 260 * dt;
    t.squashV += (-t.squash * 420 - t.squashV * 14) * dt;
    t.squash += t.squashV * dt;
    // Everyone watches what's in a hand, or else the fastest thing in the air.
    let seen: { x: number; y: number } | null = null, fastest = 200;
    const caught = this.caught && this.offTree.get(this.caught.crab)?.loose;
    for (const b of [...this.bits, ...this.fallen.map(({ loose }) => ({ ...loose, held: loose === caught }))]) {
      const v = b.held ? 1e6 : Math.hypot(b.vx, b.vy);
      if (v > fastest) [seen, fastest] = [b, v];
    }
    const [x, y] = this.at(t, ...EYES);
    const flare = this.lights.findLast((l) => l.kind === "flare" || l.kind === "firework");
    const bird = this.birds[0];
    const thing = this.watched(t);
    if (fastest < 1e6 && this.tool) seen = this.tool;
    else if (fastest < 1e6 && bird && bird.id !== t.id) seen = bird;
    else if (fastest < 1e6 && thing) seen = thing;
    else if (fastest < 1e6 && flare) seen = flare;
    else if (fastest < 1e6 && this.gaze && this.clock < this.gaze.till) seen = this.gaze;
    // With nothing else to see, they keep an eye on the vacuum that has their hat.
    if (!seen && t.hat.loose?.kept) seen = t.hat.loose;
    const away = seen ? Math.hypot(seen.x - x, seen.y - y) || 1 : 1;
    const to = seen ? [((seen.x - x) / away) * 3.2, ((seen.y - y) / away) * 3.2] : t.mood === "wait" ? [2, -3] : [0, 0];
    t.eyes = [0, 1].map((i) => t.eyes[i] + (to[i] - t.eyes[i]) * Math.min(1, dt * 16)) as [number, number];
    t.open = this.bits.some((b) => b.held && this.fromMouth(t, b) < 46);
    const wasUp = t.lift;
    t.lift = this.still ? 0 : liftOf(this.clock - t.hopAt) + this.leaping(t, dt);
    if (wasUp && !t.lift) {
      t.squashV += 7;
      t.hat.nudge(this.between(1.2, 2.4) * (this.between(-1, 1) < 0 ? -1 : 1));
    }
    if (t.act && this.clock - t.act.at > TAKES[t.act.trick]) t.act = null;
    this.guard(t);
    this.moveShade(t, dt);
    this.moveBalloon(t, dt);
    if (t.stock.gone && this.clock >= t.stock.gone) [t.stock, t.bites] = [{ gone: 0, back: this.clock }, 0];
    this.regrow(t);
    for (const [id, at] of t.fresh) if (this.clock - at > 0.3) t.fresh.delete(id);
    const { moving, thud } = t.pile.settle(dt);
    t.moving = moving;
    t.squashV += Math.min(2, thud * 0.008);
    this.moveHat(t, dt, thud, ground);
    this.moveCrabs(t, dt, ground);
    this.draw(t);
  }

  /** Every hat and crab that's off its box or its tree, but not what's inside the vacuum. */
  get fallen(): Fallen[] {
    const way = this.standing("crab-tree")?.way ?? 1;
    const fromTree = [...this.offTree].map(([i, { loose }]): Fallen => { const [kind, pose, , , , k, lead] = TREE_CRABS[i]; return { key: `tree ${i}`, box: "", mood: "in", crab: { kind, pose, k, lead: lead === way ? 1 : -1 }, loose: loose! }; });
    const fromBoxes = [...this.tubs.values()].flatMap(({ id, mood, hat, crabs, covered, pile }): Fallen[] => [
      ...(hat.loose && !hat.loose.kept ? [{ key: id, box: id, mood, crab: null, loose: hat.loose }] : []),
      ...(crabs.size ? crabsOn(covered, mood, pile.pieces) : []).flatMap((crab) => { const loose = crabs.get(crab.id)?.loose; return loose ? [{ key: `${id} ${crab.id}`, box: id, mood, crab, loose }] : []; }),
    ]);
    return [...fromBoxes, ...fromTree];
  }
  /** What a hat, a crab or a tool can land on: the tabs, the ticket's top edge, and the popcorn that's lying on either. */
  get ground(): Ground {
    const corn = this.bits.flatMap((b) => {
      const bounced = b.jolted && b.up, on = bounced ? "floor" : b.on;
      const lying = !b.held && !b.going && !b.beak && b.to === null && (bounced || Math.hypot(b.vx, b.vy) < 150);
      return lying && (on === "floor" || on === "shelf") ? [{ x: b.x, y: b.y, r: this.radius(b), on, air: bounced } as const] : [];
    });
    return { ...this.room, corn };
  }
  private moveHat(t: Tub, dt: number, thud: number, ground: Ground) {
    const { at, turn } = this.hatAt(t);
    if (this.still) return t.hat.putBack();
    // It hangs back when the box leans, and is shaken when what it's on drops.
    t.hat.nudge((t.leant - t.rockV) * 0.35 + (thud ? this.between(-1, 1) * thud * 0.01 : 0));
    t.leant = t.rockV;
    const rim = this.rimFor(t), has = () => !!t.hat.loose?.cling || !!t.hat.loose?.kept || !!t.hat.loose?.race, had = has();
    this.snatch(t, rim, at, turn, dt);
    // Out of its mouth, which is on the left, and up over what's lying about.
    if (!rim && t.hat.loose?.kept) t.hat.spit([-this.between(90, 420), -this.between(520, 760), -this.between(5, 11)]);
    const back = t.hat.tick(dt, ground, at, turn, rim), got = has();
    if (got !== had) this.stale = true;
    // Beside it, or under it when there's no room for that on the left.
    if (rim && got && !had) this.hooks.word?.(rim.x - 115 * t.spot.k, rim.y + (rim.x > 200 * t.spot.k ? 60 : 125) * t.spot.k, t.hat.hops ? "Whee!" : t.hat.flies ? "Flap flap!" : "Slurp!");
    if (got !== had && t.hat.flies) this.molt(t);
    if (!back) return;
    // An animal lands on its feet, and doesn't rock.
    if (!t.hat.alive) t.hat.nudge(this.between(1.5, 3) * (this.between(-1, 1) < 0 ? -1 : 1));
    t.squashV += 5;
    this.stir();
  }

  /** The vacuum takes what's on a box off it, once it's near enough. An animal lets go at once. A hat holds on for a moment, tipping toward the vacuum and shaking, and one that's tied on never does let go. */
  private snatch(t: Tub, rim: Rim | null, at: [number, number], turn: number, dt: number) {
    if (!rim || !t.hat.on || Math.hypot(rim.x - at[0], rim.y - at[1]) > rim.reach * SNATCHES) return void (t.pulled = 0);
    t.pulled += dt;
    if ((t.hat.alive || t.pulled > HOLDS_ON) && t.hat.knock(at, turn, t.spot.k, [0, -120, 0])) {
      t.squashV -= 4;
      if (!t.hat.alive) t.ouchTill = this.clock + 0.28;
    } else t.hat.nudge(clamp((rim.x - at[0]) / (20 * this.wide), -1, 1) * TIPS * dt + this.between(-RATTLES, RATTLES));
  }

  /** Where a crab goes on a box, for the hat that it is once it's off. */
  private crabAt = (t: Tub, { x, y, turn, k }: Crab) => feetOf(this.at(t, x, y), turn, k, t.spot.k);
  /** Popcorn hits a box, and the crabs nearest to it let go: more of them the faster it was going. */
  private shake(t: Tub, b: Bit, vx: number, vy: number) {
    if (this.still || this.clock - b.shookAt < 0.5) return;
    b.shookAt = this.clock;
    const [u, v] = this.on(t, b.x, b.y), many = SHAKES.filter((s) => Math.hypot(vx, vy) > s).length;
    const holding = crabsOn(t.covered, t.mood, t.pile.pieces).filter((c) => !t.crabs.has(c.id)).sort((a, b) => Math.hypot(a.x - u, a.y - v) - Math.hypot(b.x - u, b.y - v));
    for (const c of holding.slice(0, many)) this.letGo(t, c, vx * 0.2);
  }
  private letGo(t: Tub, c: Crab, vx: number) {
    const crab = new Hat(sizeOf(c.k)), { at, turn } = this.crabAt(t, c), out = Math.sign(c.x - 60) || 1;
    crab.knock(at, turn, t.spot.k, [vx + out * this.between(40, 190), -this.between(260, 480), out * this.between(6, 13)]);
    // They don't all come back at once.
    crab.loose!.lain = -this.between(0, 1.4);
    t.crabs.set(c.id, crab);
    t.stale = true;
  }
  private moveCrabs(t: Tub, dt: number, ground: Ground) {
    if (!t.crabs.size) return;
    if (this.still) {
      t.crabs.clear();
      t.stale = true;
      return;
    }
    for (const c of crabsOn(t.covered, t.mood, t.pile.pieces)) {
      const crab = t.crabs.get(c.id), l = crab?.loose;
      if (!crab || !l) continue;
      const { at, turn } = this.crabAt(t, c);
      sidle(l, this.at(t, c.x, c.y)[0], dt);
      if (!crab.tick(dt, ground, at, turn, null)) continue;
      t.crabs.delete(c.id);
      t.squashV += 1.5;
      t.stale = true;
    }
  }

  private draw(t: Tub) {
    const { clock } = this;
    const sings = this.paris.sings(t);
    const doing: Doing =
      clock < t.scareTill ? "bare" : clock < t.chewTill ? (this.still || Math.floor(clock * 9) % 2 ? "bite" : "chew") : clock < t.loveTill && clock >= t.ouchTill ? "love" : clock < t.dizzyTill && clock >= t.ouchTill ? "dizzy" : (t.open || sings || clock < t.aweTill) && t.mood !== "out" ? "open" : clock < t.ouchTill ? "ouch" : t.emptied ? "bare" : null;
    const [x, y] = t.eyes.map((e) => Math.round(e * 2) / 2);
    const fluff = this.clock - t.dryAt, fluffs = fluff < FLUFFS ? 1 + 0.26 * Math.sin((Math.PI * fluff) / FLUFFS) : 1, wets = this.rainsOn(t);
    const same = !t.stale && !t.moving && !t.fresh.size && fluff > FLUFFS + 0.1;
    const tip = Math.round((t.hat.tip * 360) / Math.PI) / 2 || 0, off = !!t.hat.loose || t.hat.out, licks = t.lick ? this.tongueOf(t)!.side : 0;
    if (same && doing === t.look.doing && x === t.look.x && y === t.look.y && tip === t.look.tip && off === t.look.off && licks === t.look.licks && wets === t.look.wets) return;
    const heap = same ? t.look.heap : t.pile.pieces.map((p) => ({ ...p, x: p.x + (t.tug?.id === p.id ? t.tug.dx : 0), y: sag(p.y, t.limp) + (t.tug?.id === p.id ? t.tug.dy : 0), r: p.r * this.grown(t, p.id) * fluffs }));
    const crabs = t.crabs.size ? crabsOn(t.covered, t.mood, heap).filter((c) => !t.crabs.has(c.id)) : null;
    t.look = { heap, short: t.pile.short, hat: Math.round((t.pile.hat + sag(seatOf(t.shape, t.mood)[1] + t.pile.hat, t.limp) - seatOf(t.shape, t.mood)[1] - t.pile.hat) * 4) / 4, tip, off, crabs, licks, x, y, doing, wets };
    t.stale = false;
    this.stale = true;
  }

  // ===== Loose pieces =====

  private add(popped: boolean, flavor: Flavor, x: number, y: number): Bit {
    const id = this.next++;
    const b: Bit = { id, popped, half: 0, drawn: id, flavor, x, y, wasX: x, wasY: y, vx: 0, vy: 0, turn: this.between(0, 6), spin: 0, scale: 1, held: false, calm: 0, since: this.clock, on: null, past: null, awake: 0, jolted: false, up: false, rises: false, to: null, from: null, of: null, aims: [], thrown: false, came: { x: 0, y: 0, vx: 0, vy: 0, popped }, hitAt: -9, shookAt: -9, bounced: null, beak: false, tried: [], cutBy: null, going: null };
    this.bits = [...this.bits, b];
    if (this.bits.length > MOST_LOOSE) this.remove(this.bits.find((o) => !o.held)!);
    this.stale = true;
    return b;
  }
  remove(b: Bit) {
    this.bits = this.bits.filter((o) => o !== b);
    this.stale = true;
    this.stir();
  }
  /**
   * Takes away one piece that has come to rest, for where popcorn can't be left lying about (web/src/fun.tsx). It goes home when its box is short of any,
   * because how full a box is is somebody's answer. Whether there was one.
   */
  tidyAway(): boolean {
    const lying = this.paused ? undefined : this.bits.find((b) => b.on !== null && !b.held && !b.going && !b.beak && b.calm > 0.5);
    if (lying && !lying.half && this.homeOf(lying)?.pile.short) this.sendHome(lying, 0);
    else if (lying) this.remove(lying);
    return !!lying;
  }
  private crumbs(b: Bit, howMany: number) {
    if (!this.still) this.hooks.crumbs?.(b.x, b.y, howMany);
  }
  private eat(b: Bit) {
    this.crumbs(b, 5);
    this.remove(b);
  }
  pop(b: Bit) {
    b.popped = true;
    b.vy = -Math.abs(b.vy) * 0.5 - 420;
    b.spin = this.between(-14, 14);
    b.scale = 1.7;
    this.crumbs(b, 5);
    this.stale = true;
  }

  /** One of the pieces someone was hit with while they were away, thrown from off the side of the window at their box. `flavor` is the thrower's. */
  arrive(person: string, n: number, flavor: Flavor): Bit | undefined {
    const t = this.tubs.get(person);
    if (!t) return;
    const left = n % 2 === 0;
    const [x, y] = this.at(t, 60 + (halfOf(t.body) - 1) * (left ? -1 : 1), 100);
    const b = this.add(true, flavor, left ? -20 : this.room.w + 20, Math.min(this.between(40, 140), y - 120));
    this.lob(b, t, x, y, 0.62 + Math.abs(x - b.x) / 2400);
    return b;
  }
  /** Sends one to a place on a box, to be there in `time` seconds. Wherever it starts, it gets there: gravity and the air bring it down on it. */
  private lob(b: Bit, to: Tub, x: number, y: number, time: number) {
    const drag = dragOf(b), slowed = (1 - Math.exp(-drag * time)) / drag;
    b.vx = (x - b.x) / slowed;
    b.vy = GRAVITY / drag + (y - b.y - (GRAVITY * time) / drag) / slowed;
    b.spin = this.between(-14, 14);
    b.to = to.id;
  }

  // ===== Other people's throws =====

  /**
   * Plays a throw that hit somebody on another phone. It flies out of the thrower's box, `by`, and then goes on just as it did there, so it
   * lands in the box, knocks the hat off or bounces away as it did for them. `from` is the box it was taken out of, which can be someone
   * else's. Either is null when it isn't on this screen. `of` is the same for a piece that has already hit someone, which goes on from there.
   * One that was `blocked` or `caught` over there is here too.
   */
  replay({ of, by, from, to, popped, half = false, flavor, hit, blocked = false, caught = false, lit }: { of: string; by: string | null; from: string | null; to: string; popped: boolean; half?: boolean; flavor: Flavor; hit: Omit<Hit, "row"> | null; blocked?: boolean; caught?: boolean; lit?: boolean }): Bit | undefined {
    const t = this.tubs.get(to);
    if (!t || this.still) return;
    const b = this.bits.find((o) => o.of === of && !o.held && (o.aims.length > 0 || o.on === null)) ?? this.appear(t, by === null ? undefined : this.tubs.get(by), from === null ? undefined : this.tubs.get(from));
    Object.assign(b, { popped, half: half ? b.half || 1 : 0, flavor, of, calm: 0, awake: 0, past: null, bounced: null, cutBy: null, thrown: false });
    if (lit) this.flames.light(b);
    if (hit) {
      b.aims.push({ to, hit, blocked, caught, left: 0 });
      if (b.aims.length === 1) this.aim(b);
    } else this.lob(b, t, ...this.at(t, 60 + this.between(-1, 1) * (halfOf(t.body) - 6), 90), 0.62 + Math.abs(this.at(t, 60, 0)[0] - b.x) / 2400);
    return b;
  }
  /** A piece in the thrower's box, about to fly to `t`. Without that box on the screen, it comes from off the side of it. */
  private appear(t: Tub, thrower: Tub | undefined, source: Tub | undefined): Bit {
    const [over, top] = this.at(t, 60, -40), away = over < this.room.w / 2 ? this.room.w + 20 : -20;
    const [x, y] = thrower ? this.at(thrower, 60, thrower.mood === "out" ? LID : 34) : [away, top];
    if (thrower) {
      thrower.squashV += 4;
      thrower.rockV += clamp((over - x) * 0.02, -3, 3);
    }
    const p = source?.pile.nearest(60, 0), b = p && this.pluck(source!, p.id);
    if (!b) return this.add(true, t.flavor, x, y);
    if (source === thrower) return b;
    this.crumbs(b, 3);
    return Object.assign(b, { x, y, wasX: x, wasY: y });
  }
  /** On its way to the next one it hits. A hard throw gets there sooner, but never so soon that nobody sees it. */
  private aim(b: Bit) {
    const a = b.aims[0], t = a && this.tubs.get(a.to);
    if (!t) return void Object.assign(b, { aims: [], to: null });
    // It comes from where the thrower's box is here, which can be the other side of them, so it's all the other way round.
    const over = this.at(t, 60, 0)[0] - b.x, { x, vx } = a.hit;
    if (Math.abs(over) > 40 && Math.abs(vx) > 150 && Math.sign(over) !== Math.sign(vx)) a.hit = { ...a.hit, x: 120 - x, vx: -vx };
    const [toX, toY] = this.at(t, a.hit.x, a.hit.y);
    a.left = clamp(Math.hypot(toX - b.x, toY - b.y) / (Math.hypot(a.hit.vx, a.hit.vy) || 1), 0.34, 0.75);
    this.lob(b, t, toX, toY, a.left);
    if (a.blocked && !a.caught) this.keepUp(t, a.left);
  }
  /** It's there, and what happens next is worked out just as it was on the phone it was thrown on. */
  private arrived(b: Bit) {
    const [{ to, hit, blocked, caught }, ...more] = b.aims, t = this.tubs.get(to)!;
    [b.x, b.y] = this.at(t, hit.x, hit.y);
    Object.assign(b, { vx: hit.vx, vy: hit.vy, wasX: b.x - hit.vx / 240, wasY: b.y - hit.vy / 240, to: null, aims: [], past: null, bounced: null, shookAt: -9 });
    if (caught) {
      // Its frog may be off or busy here. Then it only drops past them, because it never hit them.
      if (this.canLick(t)) this.lick(t, b);
      else Object.assign(b, { vx: b.vx * 0.2, vy: b.vy * 0.2, past: t.id, since: this.clock });
      return;
    }
    const felt = () => t.ouchTill + t.rockV + t.squashV, before = felt();
    if (blocked) this.fend(t, b);
    else this.meet(t, b);
    // Their popcorn or their hat may not be where it was over there. It still hits them.
    if (!blocked && felt() === before) this.front(t, b, hit.vx, hit.vy);
    if (!more.length) return;
    // It has landed in this box, and over there it bounced off.
    const next = this.bits.includes(b) ? b : Object.assign(this.add(b.popped, b.flavor, b.x, b.y), { of: b.of, half: b.half, drawn: b.drawn });
    next.aims = more;
    this.aim(next);
  }

  // ===== What they're holding =====

  later(seconds: number, go: () => void) {
    this.due.push({ at: this.clock + seconds, go });
  }
  /** How long ago something began, in seconds. */
  since = (what: { at: number } | null) => (what ? this.clock - what.at : 0);
  /** Whether whoever is looking has something up that keeps popcorn off. */
  get covered() {
    return [...this.tubs.values()].some((t) => t.me && t.act && blocks(t.hand));
  }

  /** Starts everything again after a remote has stopped it. Whether it was stopped. */
  play(): boolean {
    const was = this.paused !== null;
    if (was) [this.paused, this.stale] = [null, true];
    return was;
  }
  /**
   * Whoever is looking tapped what this box is holding. None of it changes an answer. Answers with what everyone else has to be told: that it's
   * been used ("on"), that it only started everything again after a remote ("off"), or nothing.
   */
  use(id: string): "on" | "off" | null {
    const t = this.tubs.get(id);
    if (!t) return null;
    // Anything else that's used while it's all stopped starts it again first, or nothing would happen.
    const played = this.play() ? "off" : null, trick = trickOf(t.hand);
    if (played && trick === "remote") {
      this.hooks.feel?.("rigid");
      return played;
    }
    // Tapped twice in a row, it does it once.
    if (t.act?.trick === trick && this.clock - t.act.at < WHEN[trick] + (trick === "jump" ? 0.08 : 0.2)) return played;
    const was = t.act;
    t.ours = true;
    this.start(t);
    // Not for an umbrella that only stays open longer. With less motion, only the first of them has something to go with it.
    if (t.act && t.act !== was && t.act.at === this.clock)
      for (const [after, tap] of TRICK_FEELS[t.act.trick].slice(0, this.still ? 1 : undefined)) this.later(after, () => this.hooks.feel?.(tap));
    return "on";
  }
  /** It was tapped on somebody else's phone, and `use` answered with this there. `to` is what `landsOn` did. */
  follow(id: string, on: boolean, to?: string) {
    const t = this.tubs.get(id);
    this.play();
    if (!t || !on) return;
    t.ours = false;
    this.start(t, to);
  }
  private start(t: Tub, to?: string) {
    // The crust is about to be thrown. After that there's nothing in their hand for a while, or the crab is out, so all they can do is hold it up.
    if (t.bites > 2 && !t.stock.gone) return;
    // There's no stopping it once it's open, and no omelette in the pan until it's back.
    if ((t.act?.trick === "spray" && this.clock - t.act.at >= WHEN.spray) || this.paris.flipping(t)) return;
    if (t.stock.gone || this.walkers.some((w) => w.id === t.id)) return void (t.act = { trick: "raise", at: this.clock });
    // A torch that the rain has put out is only held up.
    if (t.hand === "torch" && t.outside && this.flame < 0.5) return void (t.act = { trick: "raise", at: this.clock });
    const trick = trickOf(t.hand), old = t.act?.trick === trick ? t.act : null;
    // An umbrella that's open stays open longer.
    const open = old && trick === "umbrella" && openOf(this.clock - old.at) >= 1;
    t.act = { trick, at: this.clock - (open ? 0.5 : 0) };
    if (open) return;
    if (trick === "gull") this.callGull(t, to);
    if (trick === "scent" || trick === "bop") this.paris.aim(t, to);
    if (trick === "flip") this.paris.aimPan(t, to);
    this.later(WHEN[trick], () => {
      // They've put it down since.
      if (this.tubs.get(t.id) !== t) return;
      if (trick === "flare") this.fire(t);
      if (trick === "fireworks") this.celebrate(t);
      if (trick === "remote") [this.paused, this.stale] = [t.id, true];
      if (trick === "clap") this.cut(t);
      if (trick === "torch") this.flareUp(t);
      if (trick === "wave") this.wave(t);
      if (trick === "sword") this.slash(t);
      if (trick === "umbrella") t.squashV -= 4;
      if (trick === "toucan") this.takeOff(t);
      if (trick === "balloon") this.blow(t);
      if (trick === "cash") this.rain(t);
      if (trick === "crab") this.sendCrab(t);
      if (trick === "soda") this.fizz(t);
      if (trick === "handful") this.tossUp(t);
      if (trick === "pizza") this.bite(t);
      if (trick === "jump") this.jump(t);
      if (trick === "clink") this.clink(t);
      if (trick === "spell") this.cast(t);
      if (trick === "toast") this.toastAll(t);
      if (trick === "unlock") this.unlock(t);
      if (trick === "tear") this.tear(t);
      if (trick === "gull") this.loose(t);
      if (trick === "spray") this.paris.spray(t);
      if (trick === "scent") this.paris.puff(t);
      if (trick === "selfie") this.paris.pose(t);
      if (trick === "croissant") this.bite(t);
      if (trick === "flip") this.paris.flip(t);
      if (trick === "sing") this.paris.sing(t);
      if (trick === "macaron") this.paris.eat(t);
      if (trick === "bop") this.paris.bop(t);
    });
  }

  /** It's in the middle of something that only holding up what they've got would spoil. */
  private busy = (t: Tub) => !!t.act && (blocks(t.hand) || t.act.trick === "gull");

  private fire(t: Tub) {
    const [x, y] = this.at(t, 95, 68), { w } = this.room;
    // With less motion it only shows by the gun, and goes out.
    if (this.still) {
      const by = this.at(t, 114, 25);
      return this.light({ kind: "flare", from: by, to: by, takes: 0 });
    }
    // It leans in toward the middle, never the same way or as high twice. It stays in from the sides, and high up only the points of the burst pass the top as it opens.
    // With the page scrolled a little the gun is near the top, so how close to the top it gets is most of how far it goes. It always goes up.
    const across = x + (w / 2 - x) * 0.3 + this.between(-70, 70), high = Math.max(42 + this.between(0, 25), y - this.between(250, 345));
    this.light({ kind: "flare", from: [x, y], to: [clamp(across, 60, w - 60), Math.min(y - 40, high)], takes: CLIMB });
    t.rockV -= 5;
    t.squashV += 7;
    for (let i = 0; i < 4; i++) this.hooks.smoke?.(x + this.between(-7, 7), y + this.between(-5, 5), 1.3);
  }
  /** Fireworks go up one after another, to the left, to the right, and a bit higher in the middle. */
  private celebrate(t: Tub) {
    if (this.still) {
      const by = this.at(t, 114, 25);
      return this.light({ kind: "firework", from: by, to: by, takes: 0 });
    }
    // Far enough in from the sides and the top that all of each one can be seen, and with all three beside each other.
    const { w } = this.room, size = clamp(t.spot.k * 0.9, 0.5, 1), reach = REACH * size, apart = clamp(w / 2 - reach - 4, 40, reach * 2.1);
    const middle = clamp(t.spot.x + 60 * t.spot.k, Math.min(w / 2, reach + 4 + apart), Math.max(w / 2, w - reach - 4 - apart));
    for (let i = 0; i < SHELLS; i++)
      this.later(i * APART, () => {
        if (this.tubs.get(t.id)?.hand !== t.hand) return;
        const [x, y] = this.at(t, 95, 68), side = [-1, 1, 0][i % 3];
        this.light({ kind: "firework", from: [x, y], to: [middle + side * apart, Math.min(y - 40, Math.max(reach + (side ? 22 : 6), y - (side ? 210 : 250)))], takes: CLIMB, size });
        t.rockV -= 4;
        t.squashV += 6;
        for (let n = 0; n < 3; n++) this.hooks.smoke?.(x + this.between(-7, 7), y + this.between(-5, 5), 1.1);
      });
  }
  private light(l: Pick<Light, "kind" | "from" | "to" | "takes"> & { bit?: number; size?: number }) {
    this.lights = [...this.lights, { id: this.next++, x: l.from[0], y: l.from[1], scale: 1, size: 1, left: 1, lit: false, born: this.clock, bit: -1, smoked: 0, ...l }];
    this.stale = true;
  }
  /** Moves the flares, fireworks and embers on. */
  private burn() {
    const gone = new Set<Light>();
    for (const l of this.lights) {
      const s = this.clock - l.born;
      if (l.kind === "spark" || l.kind === "bang") {
        const p = s / l.takes;
        [l.scale, l.left] = [l.kind === "bang" ? 0.45 + 0.75 * Math.min(1, p * 2.2) : (0.3 + 0.4 * Math.min(1, p * 2)) * l.size, Math.min(1, (1 - p) * 2)];
        if (p >= 1) gone.add(l);
        continue;
      }
      if (l.kind === "ember") {
        const b = this.bits.find((o) => o.id === l.bit), p = Math.min(1, s / l.takes);
        if (s < 0) continue;
        if (b) l.to = [b.x, b.y];
        [l.x, l.y] = [l.from[0] + (l.to[0] - l.from[0]) * p, l.from[1] + (l.to[1] - l.from[1]) * p - 260 * p * (1 - p)];
        if (p < 1) continue;
        gone.add(l);
        // One somebody else is throwing at a box still has to get there.
        if (!b || !ripe(b) || b.held || b.aims.length) continue;
        this.pop(b);
        Object.assign(b, { vx: this.between(-190, 190), vy: -this.between(420, 680), on: null, calm: 0, awake: 0, thrown: false, jolted: false });
        continue;
      }
      const p = l.takes ? Math.min(1, s / l.takes) : 1, lit = p === 1;
      if (lit !== l.lit) {
        [l.lit, this.stale] = [lit, true];
        // Everyone cheers at each one.
        if (l.kind === "firework") for (const o of this.tubs.values()) o.hopAt = this.clock;
      }
      if (!lit) {
        const up = 1 - (1 - p) ** 2.1;
        [l.x, l.y] = [l.from[0] + (l.to[0] - l.from[0]) * p, l.from[1] + (l.to[1] - l.from[1]) * up];
        if (this.clock - l.smoked > 0.04) [l.smoked] = [this.clock, this.hooks.smoke?.(l.x + this.between(-2, 2), l.y + 8, 0.8)];
        continue;
      }
      if (l.kind === "firework") {
        const b = bursting(s - l.takes);
        [l.x, l.y, l.scale, l.left] = this.still ? [...l.to, 0.4, b.left] : [l.to[0], l.to[1] + b.down, b.scale * l.size, b.left];
        if (s - l.takes > SHOWS) gone.add(l);
        continue;
      }
      const b = burning(s - l.takes);
      [l.x, l.y, l.scale, l.left] = [l.to[0] + (this.still ? 0 : b.sway), l.to[1] + (this.still ? 0 : b.down), this.still ? 1 : b.scale, b.left];
      if (!this.still && this.clock - l.smoked > 0.16) [l.smoked] = [this.clock, this.hooks.smoke?.(l.x + this.between(-4, 4), l.y - 16, 0.9)];
      if (s - l.takes > BURNS) gone.add(l);
    }
    if (!gone.size) return;
    this.lights = this.lights.filter((l) => !gone.has(l));
    this.stale = true;
  }

  /** Everything that's loose goes back where it came from. */
  private cut(t: Tub) {
    const [x, y] = this.at(t, 104, 76);
    this.hooks.word?.(x, y, "Cut!");
    this.gaze = { x, y: y + 20, till: this.clock + 0.35 };
    for (const o of this.tubs.values()) {
      o.hat.comeBack();
      for (const c of o.crabs.values()) c.comeBack();
      if (o.pile.short) o.growAt = Math.max(o.growAt, this.clock + 1.6);
      if (!this.still) o.squashV += 5;
    }
    for (const c of this.offTree.values()) c.comeBack();
    this.litter.home();
    if (this.still) return void (this.bits = this.bits.filter((b) => b.held));
    for (const b of this.bits) this.sendHome(b, this.between(0, 0.22));
  }
  /** One loose piece goes back where it came from, unless something has it. */
  private sendHome(b: Bit, after: number) {
    const home = b.held || b.going || b.beak ? undefined : this.homeOf(b);
    if (!home) return;
    const far = Math.hypot(b.x - home.spot.x, b.y - home.spot.y);
    b.going = { id: home.id, at: this.clock + after, x: b.x, y: b.y, takes: 0.42 + far / 1900, up: this.between(40, 120) };
    Object.assign(b, { on: null, to: null, of: null, aims: [], calm: 0, vx: 0, vy: 0, thrown: false, jolted: false, spin: this.between(-16, 16) });
  }

  /**
   * Somebody has sneezed (idle.ts), and a few pieces jump out of their box. Nobody threw them, so none is ever a hit: and afterwards they lie where they fell
   * like any other loose popcorn, until somebody clears it up (the owner's choice, 27 December 2026, over them going back into the box by themselves).
   */
  sneeze(person: string, side: -1 | 1) {
    const t = this.tubs.get(person);
    if (!t || t.mood !== "in") return;
    this.hooks.word?.(...this.at(t, 60 + side * 30, this.headOf(t) + 4), "Achoo!", 1.6);
    if (this.still) return;
    t.squashV += 9;
    t.rockV += side * 2;
    t.hat.nudge(side * 2.6);
    for (let i = 0; i < Math.min(SNEEZED, t.pile.pieces.length >> 1); i++) {
      const p = t.pile.nearest(60 + (i - 1.5) * 14, 0), b = p && this.pluck(t, p.id);
      if (!b) continue;
      const far = i / (SNEEZED - 1);
      Object.assign(b, { vx: side * (40 + 230 * far) + this.between(-40, 40), vy: -this.between(620, 760) + far * 160, spin: side * this.between(5, 14), jolted: true });
    }
    // Nobody is picking at it, so it doesn't hurt.
    t.ouchTill = 0;
  }
  /** The box a loose piece goes back to: its own, or for one that was thrown from somewhere else, the nearest it can drop into. */
  private homeOf(b: Bit): Tub | undefined {
    const own = b.from === null ? undefined : this.tubs.get(b.from);
    if (own && own.mood !== "out") return own;
    const far = (t: Tub) => Math.hypot(t.spot.x - b.x, t.spot.y - b.y) + (t.mood === "in" ? 0 : 1e6);
    return [...this.tubs.values()].filter((t) => t.mood !== "out").sort((p, q) => far(p) - far(q))[0];
  }
  /** Moves what's on its way back. */
  private homeward(dt: number) {
    for (const b of this.bits) {
      const g = b.going, t = g && this.tubs.get(g.id);
      if (!g) continue;
      if (!t) {
        b.going = null;
        continue;
      }
      const s = clamp((this.clock - g.at) / g.takes, 0, 1), k = s * s * (3 - 2 * s), [x, y] = this.at(t, 60, t.mood === "in" ? 30 : 50), was = [b.x, b.y];
      [b.x, b.y] = [g.x + (x - g.x) * k, g.y + (y - g.y) * k - g.up * 4 * s * (1 - s)];
      b.turn += b.spin * dt;
      // So everyone watches it go by.
      [b.vx, b.vy] = [(b.x - was[0]) / dt, (b.y - was[1]) / dt];
      if (s < 1) continue;
      // A box that hasn't said only holds kernels, so it eats popcorn. One that has filled itself up again by now only swallows it.
      if (t.mood === "wait" && b.popped) this.swallow(t, b);
      else {
        if (t.pile.short) this.land(t, 60, b.flavor);
        t.squashV += 3;
        this.remove(b);
      }
    }
  }

  /** The heat pops popcorn out of its own box, a piece at a time, and any loose kernels too, the nearest first. */
  private flareUp(t: Tub) {
    const [x, y] = this.at(t, 107, 72);
    this.gaze = { x, y, till: this.clock + 0.9 };
    if (this.still) return void this.bits.forEach((b) => ripe(b) && this.pop(b));
    const kernels = this.bits.filter((b) => ripe(b) && !b.held && !b.going && !b.aims.length).map((b) => ({ b, far: Math.hypot(b.x - x, b.y - y) })).sort((p, q) => p.far - q.far);
    kernels.forEach(({ b, far }, i) => {
      this.later(i * 0.09, () => this.light({ kind: "ember", from: [x, y], to: [b.x, b.y], bit: b.id, takes: 0.34 + far / 1500 }));
    });
    // Loose kernels alone would leave nothing to see most of the time, because there often are none. A box that hasn't said only has kernels,
    // so one of them jumps out and pops in the air, and the box still says the same.
    for (const s of t.mood === "in" ? [0, 0.13, 0.27, 0.4, 0.56, 0.7] : t.mood === "wait" ? [0.1] : [])
      this.later(s, () => {
        const b = this.hop(t.id);
        if (b && !b.popped) this.later(0.2, () => this.bits.includes(b) && ripe(b) && !b.held && this.pop(b));
      });
  }

  /** Every box hops, from this one outward, holding up what it's holding. What's lying about hops as it goes by. */
  private wave(t: Tub) {
    // It takes as long to go the width of a box everywhere, so the rows further down the page join in as it gets to them.
    const [x, y] = this.at(t, 60, 100), later = (far: number) => (far / (WIDE * t.spot.k)) * NEXT;
    for (const o of this.tubs.values())
      this.later(later(Math.hypot(o.spot.x - t.spot.x, o.spot.y - t.spot.y)), () => {
        o.hopAt = this.clock;
        if (o !== t && !this.busy(o)) o.act = { trick: "raise", at: this.clock };
      });
    if (this.still) return;
    for (const b of this.bits)
      this.later(later(Math.hypot(b.x - x, b.y - y)), () => {
        if (b.held || b.going || b.beak || b.on === null) return;
        // Only what's on the tabs goes behind the boxes on its way, as it does when the page is scrolled.
        Object.assign(b, { vy: -this.between(330, 460), vx: b.vx + this.between(-30, 30), spin: this.between(-7, 7), jolted: b.on === "floor", up: b.on === "floor", on: null, calm: 0, awake: 0, thrown: false });
      });
  }

  // ----- Keeping popcorn off, with a blade or an umbrella

  /** One that was blocked on another phone is about to be here, in `left` seconds, so whatever blocked it has to be up by then. */
  private keepUp(t: Tub, left: number) {
    const trick = trickOf(t.hand);
    if (!blocks(t.hand)) return;
    const s = this.clock - (t.act?.at ?? 0), up = t.act?.trick === trick && (trick === "sword" || openOf(s) >= 1);
    if (up) t.act!.at = Math.max(t.act!.at, this.clock + left + 0.25 - (TAKES[trick] - 0.4));
    else {
      t.act = null;
      this.start(t);
    }
  }
  /** Something is kept off a box. Thrown here, everyone is told. */
  private block(t: Tub, b: Bit) {
    if (!b.thrown || this.clock - b.hitAt < 0.5) return;
    b.hitAt = this.clock;
    const [x, y] = this.on(t, b.x, b.y);
    this.hooks.blocked?.(t.id, b, { x, y, vx: b.vx, vy: b.vy, popped: b.popped });
  }
  /** A piece that's being swung at a box is still in a hand when it gets there, so whatever is up in front of it has to stop it then. Answers whether it did. */
  private keepOff(t: Tub, b: Bit): boolean {
    if (t.act?.trick === "umbrella") return this.deflect(t, b);
    const at = t.act?.trick === "sword" && this.coming(t, b, 0.01);
    if (!at) return false;
    this.slash(t, at, 0);
    this.slice(t, b);
    return true;
  }
  /** It has got as far as it did on the phone where it was blocked. */
  private fend(t: Tub, b: Bit) {
    if (trickOf(t.hand) !== "umbrella") return this.slice(t, b);
    const [u, v] = this.on(t, b.x, b.y), { over, up } = this.canopy(t);
    this.spring(t, b, (u - 60) / over, (v - 88) / up, 0);
  }
  /** One that's on its way to somebody else goes past, because that's where it went on the phone it was thrown on. */
  private elsewhere = (t: Tub, b: Bit) => b.of !== null && b.to !== null && b.to !== t.id;

  /** How near something is to a box, for a blade: under 1 is within reach. */
  private near = (u: number, v: number) => Math.hypot((u - 60) / 86, (v - 80) / 118);
  /** Something loose that's on its way to this box, which a blade can still hit. */
  private coming(t: Tub, b: Bit, ahead: number): [u: number, v: number] | null {
    if (b.held || b.going || b.beak || b.on !== null || b.past === t.id || this.elsewhere(t, b) || b.cutBy === t.id) return null;
    const [u, v] = this.on(t, b.x, b.y), [p, q] = this.on(t, b.x + b.vx * ahead, b.y + b.vy * ahead);
    return this.near(p, q) < 1 && this.near(p, q) < this.near(u, v) ? [p, q] : null;
  }
  /** After it has been swung once, it cuts whatever comes near, for a while. */
  private guard(t: Tub) {
    if (t.act?.trick !== "sword" || this.still || (t.cut && this.clock - t.cut.at < 0.15)) return;
    // Something quick is there before the blade would be, so the swing has already begun.
    for (const ahead of [MEETS / 3, (MEETS * 2) / 3, MEETS]) {
      const next = this.bits.map((b) => this.coming(t, b, ahead)).filter((p) => !!p).sort((p, q) => this.near(...p) - this.near(...q))[0];
      if (next) return this.slash(t, next, ahead);
    }
  }
  private slash(t: Tub, to?: [u: number, v: number], ahead = MEETS) {
    if (this.still) return this.light({ kind: "spark", from: this.at(t, 110, 62), to: [0, 0], takes: 0.5 });
    if (!to) {
      if (t.cut && this.clock - t.cut.at < 0.15) return;
      t.cut = { at: this.clock, aim: 8, side: -1, x: -6, y: -34 };
    } else {
      const a = Math.atan2(to[0] - 60, 80 - to[1]), far = Math.hypot(to[0] - 60, to[1] - 80);
      const hand = Math.max(24, far - 38);
      t.cut = { at: this.clock - (MEETS - ahead), aim: (a * 180) / Math.PI, side: t.cut && t.cut.side === 1 ? -1 : 1, x: 60 + Math.sin(a) * hand - 101, y: 80 - Math.cos(a) * hand - 113 };
    }
    t.squashV += 2;
    t.rockV += t.cut.side * -1.6;
    this.later(ahead, () => {
      for (const b of this.bits) if (this.coming(t, b, 0.03) || (to && this.coming(t, b, MEETS))) this.slice(t, b);
    });
  }
  /** Cut in two along the blade. The halves fall past the box, one on each side of it, and past everyone else's. */
  private slice(t: Tub, b: Bit) {
    this.block(t, b);
    const [x, y] = this.at(t, 60, 80), turn = Math.atan2(b.x - x, y - b.y);
    t.rockV += clamp((b.x - x) * 0.03, -3, 3);
    // Half of a half is only crumbs, so nothing is ever cut into more and more.
    this.crumbs(b, b.half ? 6 : 4);
    if (b.half) return this.remove(b);
    // They go on the way it was going, but only just.
    const kept = Math.min(0.3, 260 / (Math.hypot(b.vx, b.vy) || 1)), [vx, vy] = [b.vx * kept, b.vy * kept], [midX, midY] = [b.x, b.y];
    const halves = [b, this.add(b.popped, b.flavor, b.x, b.y)] as const;
    ([-1, 1] as const).forEach((half, i) => {
      const h = halves[i], [over, down] = [Math.cos(turn) * half, Math.sin(turn) * half], out = this.between(150, 230);
      [h.x, h.y] = [midX + over * 6 * this.size, midY + down * 6 * this.size];
      [h.wasX, h.wasY, h.vx, h.vy] = [h.x, h.y, vx + over * out, vy + down * out - this.between(130, 210)];
      Object.assign(h, { half, drawn: b.drawn, from: b.from, turn, spin: half * this.between(4, 11), aims: [], of: null, to: null, cutBy: t.id, past: null, since: this.clock, calm: 0, awake: 0, thrown: false, jolted: true, up: false, bounced: null });
    });
  }

  // ----- A frog, and a pigeon

  /** Whether its frog or its pigeon could catch something now. A blade or an umbrella that's up gets it first. */
  private canLick = (t: Tub) => !!CATCHERS[t.worn] && !!t.spot.k && t.hat.on && !t.lick && !t.lift && !this.still && !(t.act && blocks(t.hand));
  /** Where the frog's mouth or the pigeon's head is, and how far it's turned. */
  private gob(t: Tub): { x: number; y: number; turn: number } {
    const { at, turn } = this.hatAt(t), { k } = t.spot, to = turn + t.hat.tip, [gob] = CATCHERS[t.worn] ?? [0];
    return { x: at[0] - Math.sin(turn) * ROCKS * k + Math.sin(to) * (gob + ROCKS) * k, y: at[1] + Math.cos(turn) * ROCKS * k - Math.cos(to) * (gob + ROCKS) * k, turn: to };
  }
  /** How far a place is from a frog's mouth, in the units of the drawing, and which way: in radians from straight up, as the frog sits. */
  private toGob(t: Tub, x: number, y: number) {
    const from = this.gob(t), dx = x - from.x, dy = y - from.y, a = Math.atan2(dx, -dy) - from.turn;
    return { far: Math.hypot(dx, dy) / t.spot.k, a: Math.atan2(Math.sin(a), Math.cos(a)) };
  }
  /** Something thrown here comes near a frog, and now and then it catches it. It has one chance at each throw. Answers whether it did. */
  private snap(t: Tub, b: Bit): boolean {
    if (!b.thrown || b.jolted || b.past === t.id || b.tried.includes(t.id) || !this.canLick(t)) return false;
    const { far, a } = this.toGob(t, b.x, b.y);
    if (far > CATCHERS[t.worn]![1] || Math.abs(a) > LOWEST) return false;
    b.tried.push(t.id);
    if (this.between(0, 1) >= this.catches) return false;
    this.mark(t, b);
    this.hooks.caught?.(t.id, b, b.came);
    this.lick(t, b);
    return true;
  }
  private lick(t: Tub, b: Bit) {
    Object.assign(b, { beak: true, to: null, aims: [], of: null, on: null, thrown: false, vx: 0, vy: 0, spin: 0 });
    t.lick = { bit: b.id, x: b.x, y: b.y, at: this.clock };
    this.stir();
  }
  /** Lets go of what's on its tongue, or that would hang there for good. */
  private spit(t: Tub) {
    const b = t.lick && this.bits.find((o) => o.id === t.lick!.bit);
    if (b) b.beak = false;
    t.lick = null;
  }
  /** How far out it is, from 0 to 1. */
  private outBy(at: number) {
    const s = this.clock - at;
    return s < OUT ? s / OUT : clamp(1 - (s - OUT - STUCK) / BACK, 0, 1);
  }
  /** A frog's tongue, for drawing: which side it goes to, how far it's turned from straight up toward that side, in degrees, and how long it is, in the units of the drawing. */
  tongueOf(t: Tub): { side: 1 | -1; turn: number; long: number } | null {
    if (!t.lick) return null;
    const { far, a } = this.toGob(t, t.lick.x, t.lick.y);
    return { side: a < 0 ? -1 : 1, turn: (Math.abs(a) * 180) / Math.PI, long: far * this.outBy(t.lick.at) };
  }
  private moveTongue(t: Tub) {
    if (!t.lick) return;
    const { bit, x, y, at } = t.lick, b = this.bits.find((o) => o.id === bit), s = this.clock - at;
    // Somebody can still take it off its tongue, and the frog can be knocked off with its tongue out.
    if (!b?.beak || !t.hat.on) return this.spit(t);
    if (t.hat.flies) return this.peck(t, b, s);
    if (s < OUT) return;
    const from = this.gob(t), out = this.outBy(at);
    [b.x, b.y] = [from.x + (x - from.x) * out, from.y + (y - from.y) * out];
    b.scale = 0.4 + 0.6 * out;
    if (out) return;
    t.lick = null;
    t.squashV += 3;
    this.crumbs(b, 3);
    this.remove(b);
  }

  /** A pigeon has it in its beak, on the side it came from, and swallows it whole. */
  private peck(t: Tub, b: Bit, s: number) {
    const { x, y, side } = { ...t.lick!, side: this.tongueOf(t)!.side }, from = this.gob(t), { k } = t.spot, u = clamp(s / NABS, 0, 1);
    const [bx, by] = [from.x + side * Math.cos(from.turn) * 23 * k, from.y + side * Math.sin(from.turn) * 23 * k - 7 * k];
    [b.x, b.y] = [x + (bx - x) * u, y + (by - y) * u];
    b.scale = 1 - 0.75 * clamp((s - NABS - 0.1) / 0.14, 0, 1);
    if (s < NABS + 0.24) return;
    t.lick = null;
    t.squashV += 3;
    this.crumbs(b, 3);
    this.remove(b);
  }

  /** The curve the top of an open umbrella goes along, around the middle of its box: how far out it is to the side, and up. */
  private canopy(t: Tub): { over: number; up: number } {
    const top = Math.min(RIM, ...t.pile.pieces.map((p) => p.y - p.r), t.hat.on ? this.on(t, 0, this.hatAt(t).at[1])[1] - t.hat.size![1] * 0.7 : RIM);
    return { over: 84, up: 88 - top + 24 };
  }
  /** Where the top of it is, for drawing: in the units of the drawing, and how far it leans. */
  shadeOf(t: Tub): { x: number; y: number; turn: number; open: number; dent: number } {
    const open = t.act?.trick === "umbrella" ? openOf(this.clock - t.act.at) : 0, { over, up } = this.canopy(t), { turn, dent } = t.shade;
    return { x: 60 + Math.sin(turn) * over, y: 88 - Math.cos(turn) * up, turn: turn * 0.92, open, dent };
  }
  /** It leans toward whatever is about to get there. */
  private moveShade(t: Tub, dt: number) {
    t.shade.dent *= Math.exp(-11 * dt);
    if (t.act?.trick !== "umbrella") return void (t.shade.turn = 0);
    let first = 0.45, aim = 0;
    const [x, y] = this.at(t, 60, 60);
    for (const b of this.bits) {
      if (b.held || b.going || b.beak || b.on !== null || b.past === t.id || this.elsewhere(t, b)) continue;
      const dx = b.x - x, dy = b.y - y, far = Math.hypot(dx, dy) || 1, closing = -(b.vx * dx + b.vy * dy) / far;
      if (closing < 60 || far / closing > first) continue;
      // Where it will be when it gets there, not where it is now.
      const s = Math.max(0, far / closing - 0.12);
      [first, aim] = [far / closing, clamp(Math.atan2(dx + b.vx * s, -(dy + b.vy * s + (GRAVITY * s * s) / 2)), -1.75, 1.75)];
    }
    t.shade.turn += (aim - t.shade.turn) * Math.min(1, dt * 20);
  }
  /** A piece comes down on an open umbrella and bounces off. Answers whether it did. */
  private deflect(t: Tub, b: Bit): boolean {
    if (b.past === t.id || t.act?.trick !== "umbrella" || this.elsewhere(t, b) || openOf(this.clock - t.act.at) < 0.6) return false;
    const { over, up } = this.canopy(t), r = this.radius(b) / t.spot.k;
    const place = (x: number, y: number) => {
      const [u, v] = this.on(t, x, y);
      return [(u - 60) / (over + r), (v - 88) / (up + r), v] as const;
    };
    const [p, q, v] = place(b.x, b.y), [wp, wq] = place(b.wasX, b.wasY), far = Math.hypot(p, q);
    // What was under it already stays under it.
    if (far >= 1 || v > 122 || Math.hypot(wp, wq) < 0.93 || b.vx * p * (up + r) + b.vy * q * (over + r) >= 0) return false;
    this.spring(t, b, p, q, (1 - far) * Math.min(over, up) * t.spot.k);
    return true;
  }
  /** It bounces off the top of an umbrella, at `p` across and `q` up: from -1 to 1, as on a circle. */
  private spring(t: Tub, b: Bit, p: number, q: number, deep: number) {
    this.block(t, b);
    const { over, up } = this.canopy(t), n = Math.hypot(p / over, q / up) || 1, nx = p / over / n, ny = q / up / n, into = Math.max(0, -(b.vx * nx + b.vy * ny));
    this.bump(b, nx, ny, deep);
    // It's springy.
    const out = b.vx * nx + b.vy * ny, least = Math.min(520, 240 + into * 0.35);
    if (out < least) [b.vx, b.vy] = [b.vx + nx * (least - out), b.vy + ny * (least - out)];
    Object.assign(b, { aims: [], of: null, to: null, thrown: false, on: null, calm: 0 });
    t.shade.turn += (clamp(Math.atan2(p, -q), -1.75, 1.75) - t.shade.turn) * 0.75;
    t.shade.dent = Math.min(1, 0.35 + into / 1400);
    t.squashV += clamp(into * 0.004, 0, 4);
    t.rockV += clamp(-nx * into * 0.004, -3, 3);
    this.crumbs(b, 1);
  }

  // ----- A toucan

  /** Takes a toucan off the page before it's done, and drops what's in its beak, or that would hang there for good. */
  private shoo(bird: Bird) {
    this.birds = this.birds.filter((o) => o !== bird);
    const b = this.bits.find((o) => o.id === bird.bit);
    if (b) b.beak = false;
    this.stale = true;
  }

  private perch = (t: Tub) => this.at(t, 104, 95);
  private takeOff(t: Tub) {
    const bird = this.birds.find((b) => b.id === t.id);
    // It's out already, so it gets one more while it's there.
    if (bird) return void (bird.want = Math.min(3, bird.want + 1));
    if (this.still) return this.hooks.word?.(...this.at(t, 104, 60), "Squawk!");
    const [x, y] = this.perch(t);
    this.birds = [...this.birds, { id: t.id, x, y, vx: 60, vy: -420, face: 1, turn: 0, wing: 0, doing: "out", since: this.clock, nod: 0, open: 0, stays: [x, y], tossed: null, fed: null, bit: null, prey: null, want: 1 }];
    t.away = this.stale = true;
    t.squashV += 5;
    this.hooks.word?.(...this.at(t, 104, 50), "Squawk!");
  }
  /** What it goes for: the nearest loose piece, or else the top one of the nearest box with some to spare. Its own box is the last it would rob. */
  private preyOf(bird: Bird): { x: number; y: number } | null {
    let b = this.bits.find((o) => o.id === bird.bit && !o.held && !o.going);
    const far = (p: { x: number; y: number }) => Math.hypot(p.x - bird.x, p.y - bird.y);
    b ??= this.bits.filter((o) => !o.held && !o.going && !o.beak).sort((p, q) => far(p) - far(q))[0];
    bird.bit = b?.id ?? null;
    if (b) return b;
    let t = bird.prey !== null ? this.tubs.get(bird.prey) : undefined;
    const spare = (o: Tub) => o.mood === "in" && o.pile.pieces.length > 2;
    const last = (o: Tub) => far(o.spot) + (o.id === bird.id ? 1e6 : 0);
    if (!t || !spare(t)) t = [...this.tubs.values()].filter(spare).sort((p, q) => last(p) - last(q))[0];
    bird.prey = t?.id ?? null;
    const p = t?.pile.nearest(60, 0);
    if (!t || !p) return null;
    const [x, y] = this.at(t, p.x, p.y);
    return { x, y };
  }
  private moveBirds(dt: number) {
    for (const bird of this.birds) {
      const t = this.tubs.get(bird.id);
      if (!t) {
        this.shoo(bird);
        continue;
      }
      const s = this.clock - bird.since, big = t.spot.k;
      const now = (doing: Bird["doing"]) => ([bird.doing, bird.since] = [doing, this.clock]);
      const at = (spot: readonly [number, number]) => { const [x, y] = onBill(spot, bird); return [bird.x + x * big, bird.y + y * big] as const; };
      let to: { x: number; y: number }, pose: Pose | null = null, near = 0;
      if (bird.doing === "out") {
        const prey = this.preyOf(bird);
        if (!prey) {
          now("home");
          continue;
        }
        if (Math.abs(prey.x - bird.x) > 24 * big) bird.face = prey.x > bird.x ? 1 : -1;
        const [x, y] = at(TIP), far = Math.hypot(prey.x - x, prey.y - y);
        to = { x: bird.x + prey.x - x, y: bird.y + prey.y - y };
        // It goes up off its perch before it goes anywhere.
        if (s < 0.22 && bird.fed === null) to = { x: bird.x + bird.vx, y: bird.y - 200 };
        else if (far < 13 * big) {
          let b = this.bits.find((o) => o.id === bird.bit);
          if (!b && bird.prey !== null) {
            const from = this.tubs.get(bird.prey)!, p = from.pile.nearest(60, 0);
            b = (p && this.pluck(from, p.id)) ?? undefined;
            from.rockV += bird.face * 3;
            from.scareTill = this.clock + 0.7;
          }
          if (b) {
            Object.assign(b, { beak: true, to: null, aims: [], of: null, on: null, thrown: false, jolted: false, vx: 0, vy: 0, spin: 0 });
            [bird.bit, bird.prey, bird.tossed] = [b.id, null, null];
            // Up from there, with room over it for the toss, and all of it on the page.
            bird.stays = [clamp(bird.x, 76 * big, Math.max(76 * big, this.room.w - 76 * big)), Math.max(bird.y - 64 * big, 118 * big)];
            now("eat");
            this.stir();
          }
        } else near = clamp(1 - (far - 13 * big) / (130 * big), 0, 1);
      } else if (bird.doing === "eat") {
        const b = this.bits.find((o) => o.id === bird.bit);
        pose = eating(s);
        to = { x: bird.stays[0], y: bird.stays[1] };
        // Somebody can still take it out of its bill, or out of the air.
        if (!b?.beak) {
          bird.bit = null;
          now("out");
        } else if (s < TOSSES) {
          const [x, y] = at(TIP), quick = Math.min(1, s / 0.1);
          [b.x, b.y] = [b.x + (x - b.x) * quick, b.y + (y - b.y) * quick];
          b.scale += (IN_BILL - b.scale) * Math.min(1, dt * 16);
        } else {
          bird.tossed ??= [b.x, b.y];
          const p = clamp((s - TOSSES) / (CATCHES - TOSSES), 0, 1), [x, y] = at(THROAT), [fromX, fromY] = bird.tossed;
          [b.x, b.y] = [fromX + (x - fromX) * p, fromY + (y - fromY) * p - ARCS * big * 4 * p * (1 - p)];
          b.scale = IN_BILL + (IN_THROAT - IN_BILL) * p ** 3;
          b.turn += bird.face * dt * 11;
          if (p === 1) {
            this.eat(b);
            [bird.bit, bird.fed] = [null, this.clock];
            bird.want--;
            // It lands with a bump.
            bird.vy += 90 * big;
            now("gulp");
          }
        }
        if (b) [b.wasX, b.wasY] = [b.x, b.y];
      } else if (bird.doing === "gulp") {
        pose = swallowing(s);
        to = { x: bird.stays[0], y: bird.stays[1] };
        if (s > SWALLOWS) now(bird.want > 0 ? "out" : "home");
      } else {
        const [x, y] = this.perch(t);
        to = { x, y };
        if (Math.abs(x - bird.x) > 20 * big) bird.face = x > bird.x ? 1 : -1;
        if (Math.hypot(x - bird.x, y - bird.y) < 9 * big || s > 5) {
          this.birds = this.birds.filter((o) => o !== bird);
          t.away = false;
          this.stale = true;
          t.squashV += 6;
          t.rockV += bird.face * 1.6;
          continue;
        }
        if (bird.want > 0) now("out");
      }
      const dx = to.x - bird.x, dy = to.y - bird.y, far = Math.hypot(dx, dy) || 1;
      const fast = pose ? Math.min(300, far * 7) : Math.min(680, far * 7 + 50), gain = Math.min(1, dt * (pose ? 10 : 6 + s * 5));
      bird.vx += ((dx / far) * fast - bird.vx) * gain;
      bird.vy += ((dy / far) * fast - bird.vy) * gain;
      bird.x += bird.vx * dt;
      bird.y += bird.vy * dt;
      bird.wing += dt * (bird.vy > 120 ? 13 : pose ? 27 : 22);
      // It never jumps from one pose to another, even when what it has is taken away halfway through.
      const { nod, lean, open } = pose ?? { nod: 0, lean: clamp(bird.vy / 900, -0.7, 0.7), open: near };
      bird.turn += (lean * bird.face - bird.turn) * Math.min(1, dt * (pose ? 18 : 9));
      bird.nod += (nod - bird.nod) * Math.min(1, dt * 26);
      bird.open += (open - bird.open) * Math.min(1, dt * 34);
    }
  }

  // ----- A bow, and the seagull it's for

  /** Whose head the seagull that this box has just brought is coming to, or its omelette, or who its perfume or its baguette is for, so that it's the same one's on every phone. */
  landsOn = (id: string): string | undefined => {
    const t = this.tubs.get(id);
    if (t?.act?.at === this.clock && ["scent", "bop", "flip"].includes(t.act.trick)) {
      const on = this.paris.forWhom(t);
      // An omelette that comes back to the pan is for nobody.
      return t.act.trick === "flip" && on === t ? undefined : on.id;
    }
    return this.gulls.find((g) => g.by === id && g.born === this.clock)?.on;
  };
  /** Where something that lands on somebody stands, in the units of the drawing: on their umbrella, their hat, their popcorn or their lid. */
  standOn(t: Tub): [x: number, y: number] {
    const shade = this.shadeOf(t), [x, y] = seatOf(t.shape, t.mood);
    if (shade.open > 0.6) return [shade.x, shade.y];
    if (t.hat.on) return [x, sag(y + t.pile.hat, t.limp) - t.hat.size![1] * 0.86];
    return [x, t.mood === "out" ? LID : sag(Math.min(...[-5, 0, 5].map((d) => crest(t.pile.pieces, x + d))), t.limp) + 1.5];
  }
  /** Somebody else's head, beside them if there is one, and one without a seagull if there is one. By themselves, it's their own. */
  private headFor(t: Tub): Tub {
    const others = [...this.tubs.values()].filter((o) => o !== t && o.id !== this.indoors && this.inView(o)), beside = others.filter((o) => Math.abs(o.spot.y - t.spot.y) < 60 * t.spot.k);
    const all = beside.length ? beside : others, free = all.filter((o) => !this.gulls.some((g) => g.on === o.id && g.doing !== "goes")), some = free.length ? free : all;
    return some[Math.floor(this.between(0, some.length))] ?? t;
  }
  private callGull(t: Tub, to?: string) {
    const on = (to === undefined ? undefined : this.tubs.get(to)) ?? this.headFor(t), [x, y] = this.drawnAt(on, ...this.standOn(on)), { k } = on.spot;
    const face = x < this.at(t, 101, 0)[0] ? -1 : 1;
    // It comes down from over the bow, starting where it can't be seen yet.
    const far = Math.max(0, Math.min((face > 0 ? x + 60 * k : this.room.w - x + 60 * k) / 0.8, (y + 60 * k) / 0.6)), from: Gull["from"] = [x - face * 0.8 * far, y - 0.6 * far];
    const g: Gull = { id: this.next++, by: t.id, on: on.id, x: from[0], y: from[1], vx: 0, vy: 0, k, face, turn: 0, wing: 0, doing: "comes", born: this.clock, since: this.clock, from, aim: 0, shot: null, stuck: null, fire: null, left: 1 };
    this.gulls = [...this.gulls, g];
    this.stale = true;
    // It's there for the popcorn, but it never gets away with any.
    for (const bite of [0.25, 0.75])
      this.later(LANDS + PECKS + BITES * bite, () => {
        if (g.doing === "sits" && !this.still && this.tubs.get(g.on)?.mood === "in") this.hooks.crumbs?.(g.x + g.face * 22 * g.k, g.y, 2);
      });
  }
  /** Lets go of the string. When the bow was put down before that, nobody does, and the seagull leaves by itself. */
  private loose(t: Tub) {
    const g = this.gulls.findLast((o) => o.by === t.id);
    if (!g || g.shot || g.stuck || g.doing === "goes") return;
    const a = (g.aim * Math.PI) / 180, [x, y] = this.drawnAt(t, 101, 113 - AIMS), by = TIP_AT * t.spot.k, from: Gull["from"] = [x + Math.sin(a) * by, y - Math.cos(a) * by], [toX, toY] = this.behind(g);
    g.shot = { x: from[0], y: from[1], turn: g.aim, from, at: this.clock, takes: this.still ? 0 : clamp(0.1 + Math.hypot(toX - from[0], toY - from[1]) / 1100, 0.12, 0.5) };
    this.stale = true;
    t.rockV -= g.face * 2.5;
  }
  /** Where a plunger sticks to it. */
  private behind({ x, y, k, face, turn }: Gull): [number, number] {
    const [u, v] = [BEHIND[0] * face * k, BEHIND[1] * k];
    return [x + Math.cos(turn) * u - Math.sin(turn) * v, y + Math.sin(turn) * u + Math.cos(turn) * v];
  }
  private moveGulls(dt: number) {
    for (const g of this.gulls) {
      const s = this.clock - g.since, on = this.tubs.get(g.on), by = this.tubs.get(g.by), go = (doing: Gull["doing"]) => ([g.doing, g.since, this.stale] = [doing, this.clock, true]);
      if (g.doing === "goes") {
        // One that was hit hangs there for a moment and can't believe it. Then it's off as fast as it can, and up.
        const stunned = !!g.stuck && s < STUNS, gain = Math.min(1, dt * (stunned ? 6 : 4));
        g.vx += (g.face * (stunned ? 50 * g.k : 420) - g.vx) * gain;
        g.vy += ((stunned ? -30 * g.k : -430) - g.vy) * gain;
        [g.x, g.y] = [g.x + g.vx * dt, g.y + g.vy * dt];
        g.wing += dt * 36;
        g.turn = g.face * (-0.25 + Math.sin(s * 17) * 0.3 * Math.exp(-s * 1.6));
        this.scorch(g, dt);
        if (g.y < -90 * g.k || g.x < -90 * g.k || g.x > this.room.w + 90 * g.k || this.clock - (g.fire?.at ?? g.since) > 4) g.left = 0;
      } else if (!on) go("goes");
      else {
        // Two on the same head stand on each other.
        const under = this.gulls.filter((o) => o.on === g.on && o.id < g.id && o.doing !== "goes").length, [u, v] = this.standOn(on), [x, y] = this.drawnAt(on, u, v - under * ON_TOP);
        g.k = on.spot.k;
        if (this.still) {
          // It's only there, and then it isn't.
          [g.x, g.y, g.doing, g.turn] = [x, y, "sits", 0];
          g.left = clamp(Math.min(0.02 + (this.clock - g.born) / 0.25, g.stuck ? (1.3 - this.clock + g.stuck.at) / 0.3 : (LANDS + STAYS_ON - s) / 0.3), 0, 1);
        } else if (g.doing === "comes") {
          const p = clamp(s / LANDS, 0, 1), e = 1 - (1 - p) ** 1.9;
          [g.x, g.y] = [g.from[0] + (x - g.from[0]) * e, g.from[1] + (y - g.from[1]) * e - Math.sin(Math.PI * e) * 20 * g.k];
          // Nose down on the way, and leaning back to land.
          g.turn = g.face * (0.35 - 0.85 * p * p) * (1 - clamp((p - 0.9) / 0.1, 0, 1));
          g.wing += dt * (p < 0.55 ? 13 : 27);
          if (p >= 1) {
            go("sits");
            on.squashV += 6;
            on.scareTill = this.clock + 0.55;
            on.hat.nudge(g.face * 1.5);
            this.hooks.word?.(g.x, g.y - 50 * g.k - 8, "Squawk!");
          }
        } else {
          // It rides along, whatever the box does and whatever goes from under it.
          const near = Math.min(1, dt * 32);
          [g.x, g.y, g.turn] = [g.x + (x - g.x) * near, g.y + (y - g.y) * near, g.turn + (on.rock * 0.6 - g.turn) * near];
          if (s > STAYS_ON && !g.shot) go("goes");
        }
      }
      if (!g.shot && !g.stuck && by) {
        const [x, y] = this.drawnAt(by, 101, 113 - AIMS), [toX, toY] = this.behind(g);
        g.aim = (Math.atan2(toX - x, y - toY) * 180) / Math.PI;
      }
      if (g.shot) this.moveShot(g, g.shot, on);
    }
    // The arm it was called with still asks where it was (`aimOf`).
    const over = (g: Gull) => g.left <= 0 && this.clock - g.born > TAKES.gull;
    if (this.gulls.some(over)) [this.gulls, this.stale] = [this.gulls.filter((g) => !over(g)), true];
  }
  /** One that flies off through a flare or a firework catches fire. It would be gone before anybody saw, so it flies in circles first, and then it's off again. */
  private scorch(g: Gull, dt: number) {
    if (this.still) return;
    const { w } = this.room, size = FRANTIC * g.k, round = (Math.PI * 2 * CIRCLES) / PANICS;
    if (!g.fire) {
      const l = this.lights.find((o) => (o.kind === "flare" || o.kind === "firework") && o.left > 0.25 && Math.hypot(g.x - o.x, g.y - 18 * g.k - o.y) < scorches(o) + 16 * g.k);
      if (!l) return;
      // The circles go down from where it is and towards the middle, so all of them can be seen.
      g.face = g.x < w / 2 ? 1 : -1;
      g.fire = { at: this.clock, across: clamp((w / 2 - g.x - g.face * 0.7 * (size / round)) / PANICS, -140 * g.k, 140 * g.k), smoked: 0 };
      this.stale = true;
      this.hooks.feathers?.(g.x, g.y - 18 * g.k);
      // Over what did it, which would cover it, and never off the top.
      this.hooks.word?.(l.x, Math.max(34, l.y - scorches(l)), "SQUAWK!");
    }
    const { fire } = g, s = this.clock - fire.at, a = s * round;
    if (this.clock - fire.smoked > 0.04) [fire.smoked] = [this.clock, this.hooks.smoke?.(g.x - g.vx * 0.03 + this.between(-3, 3), g.y - 18 * g.k - g.vy * 0.03 + this.between(-3, 3), 1.2 * g.k)];
    if (s >= PANICS) return;
    // It starts and ends each one going the way it leaves.
    [g.vx, g.vy] = [g.face * Math.cos(a - Math.PI / 4) * size + fire.across, Math.sin(a - Math.PI / 4) * size];
    g.turn = g.face * (a - 0.25);
    g.wing += dt * 24;
  }
  private moveShot(g: Gull, shot: NonNullable<Gull["shot"]>, on: Tub | undefined) {
    const p = shot.takes ? clamp((this.clock - shot.at) / shot.takes, 0, 1) : 1, [toX, toY] = this.behind(g), [x, y] = shot.from, up = Math.hypot(toX - x, toY - y) * 0.09;
    // Up a little and down again, always pointing where it's going.
    [shot.x, shot.y, shot.turn] = [x + (toX - x) * p, y + (toY - y) * p - up * 4 * p * (1 - p), (Math.atan2(toX - x, y - toY + up * 4 * (1 - 2 * p)) * 180) / Math.PI];
    if (p < 1) return;
    g.stuck = { at: this.clock, turn: clamp(g.face * (shot.turn - (g.turn * 180) / Math.PI), ...STICKS) };
    [g.shot, this.stale] = [null, true];
    if (!this.still) this.hooks.feathers?.(g.x, g.y - 18 * g.k);
    // Under where it flies up to, or over it when it stays where it is.
    this.hooks.word?.(g.x, g.y - (this.still ? 50 * g.k + 8 : 0), "Thwop!");
    if (this.still) return;
    [g.doing, g.since, g.vx, g.vy] = ["goes", this.clock, g.face * 110 * g.k, -380 * g.k];
    if (!on) return;
    on.rockV += g.face * 3;
    on.squashV += 4;
    on.hat.nudge(g.face * 2.5);
  }
  /** Which way somebody's bow is aimed, for drawing: in degrees from straight up. */
  aimOf = (t: Tub): number | null => this.gulls.findLast((g) => g.by === t.id)?.aim ?? null;

  // ----- A balloon

  private blow(t: Tub) {
    const { puff } = t;
    if (puff.gone) return;
    puff.n++;
    puff.till = this.clock + STAYS;
    t.squashV -= 5;
    puff.to = puff.n < PUFFS.length ? PUFFS[puff.n] : BANG;
    if (this.still) puff.size = puff.to;
    if (puff.n >= PUFFS.length) this.later(this.still ? 0.1 : 0.14, () => this.bang(t));
  }
  private moveBalloon(t: Tub, dt: number) {
    const { puff } = t;
    if (puff.gone) {
      if (this.clock < puff.gone) return;
      Object.assign(puff, { gone: 0, size: this.still ? 1 : 0.05, v: 0, to: 1 });
    }
    // Left alone, it lets the air out again.
    if (puff.n && this.clock > puff.till) [puff.n, puff.to] = [0, 1];
    if (this.still) return void ([puff.size, puff.v] = [puff.to, 0]);
    if (!puff.n && puff.size > 1.02) return void ([puff.size, puff.v] = [Math.max(1, puff.size - dt * 0.7), 0]);
    puff.v += ((puff.to - puff.size) * 260 - puff.v * 15) * dt;
    puff.size = Math.max(0.05, puff.size + puff.v * dt);
  }
  /** Everybody jumps, hats fly up, and some of their popcorn goes everywhere. */
  private bang(t: Tub) {
    const [x, y] = this.at(t, 113, 113 - 62 - 21 * BANG);
    Object.assign(t.puff, { n: 0, size: 0, v: 0, gone: this.clock + 1.7 });
    this.light({ kind: "bang", from: [x, y], to: [0, 0], takes: 0.4 });
    this.hooks.word?.(x, y + 14, "BANG!");
    if (t.ours) this.hooks.feel?.("heavy");
    this.hooks.scraps?.(x, y);
    for (const o of this.tubs.values()) {
      o.scareTill = this.clock + 1.1;
      if (this.still) continue;
      this.later(Math.hypot(o.spot.x - t.spot.x, o.spot.y - t.spot.y) / 3400, () => {
        o.hopAt = this.clock;
        o.rockV += this.between(-4, 4);
        const { at, turn } = this.hatAt(o);
        if (o.hat.knock(at, turn, o.spot.k, [this.between(-110, 110), -this.between(560, 760), this.between(-7, 7)])) this.lost(o);
        for (let i = 0; i < 2 && o.mood === "in"; i++) this.hop(o.id);
      });
    }
    if (this.still) return;
    for (const b of this.bits) {
      if (b.on === null || b.held || b.going || b.beak) continue;
      Object.assign(b, { vx: b.vx + this.between(-80, 80), vy: -this.between(380, 560), spin: this.between(-8, 8), jolted: b.on === "floor", up: b.on === "floor", on: null, calm: 0, awake: 0, thrown: false });
    }
  }

  // ----- What flies off prize money, a soda and a slice of pizza

  /** What a box looks at while it's about: a seagull, a crust or an omelette on its way, a crab that's out, or the bill that's nearest to it. */
  private watched(t: Tub): { x: number; y: number } | null {
    const gull = this.gulls.findLast((g) => g.left > 0 && g.on === t.id) ?? this.gulls.findLast((g) => g.left > 0);
    if (gull) return { x: gull.x, y: gull.y - 20 * gull.k };
    const flies = this.props.find((p) => (p.kind === "crust" || p.kind === "omelette") && p.doing !== "goes");
    if (flies) return flies;
    const paris = this.paris.seenBy(t), at = this.furniture.seen(t);
    if (paris) return paris;
    if (at) return { x: at[0], y: at[1] };
    const heart = this.props.find((p) => p.kind === "heart" && p.path[0] === t.id && p.doing === "down") ?? this.props.find((p) => p.kind === "heart" && (p.doing === "up" || p.doing === "lies"));
    if (heart) return heart.doing === "down" ? heart : { x: heart.mid[0], y: heart.mid[1] };
    const [x, y] = this.at(t, ...EYES), far = (p: Prop) => Math.hypot(p.x - x, p.y - y);
    const bills = this.props.filter((p) => p.kind === "bill" && p.doing !== "lies" && p.doing !== "goes" && p.y < y + 90);
    if (bills.length) return bills.sort((a, b) => far(a) - far(b))[0];
    return this.walkers.find((w) => w.doing !== "wait") ?? null;
  }
  /** A number that nothing else has. */
  newId = () => this.next++;
  /** Where somebody's arm is, that long after they tapped what's in their hand. */
  armNow = (t: Tub, s: number) => (t.act ? armOf(t.act.trick, s, this.still, this.paris.sidesOf(t)) : { turn: 0, up: 0, part: 0 });
  prop(p: Pick<Prop, "kind" | "x" | "y"> & Partial<Prop>): Prop {
    const made: Prop = { id: this.next++, v: 0, vx: 0, vy: 0, turn: 0, spin: 0, size: 1, flat: 1, left: 1, born: this.clock, doing: "up", since: this.clock, from: [p.x, p.y], to: [p.x, p.y], takes: 0, bit: -1, on: null, path: [], mid: [0, 0], aims: [], ...p };
    this.props = [...this.props, made];
    this.stale = true;
    return made;
  }
  // ----- A wand, a gold goblet, a room key and a ticket

  /** Sparks go from the wand to everybody else, and each of them jumps with surprise as theirs gets there. */
  private cast(t: Tub) {
    const [x, y] = this.at(t, 110, 56), size = 0.6 * t.spot.k;
    this.hooks.word?.(x, y - 30 * t.spot.k, "Ting!");
    this.light({ kind: "spark", from: [x, y], to: [0, 0], takes: 0.4, size });
    if (this.still) return;
    for (const o of this.tubs.values()) {
      if (o === t || !this.inView(o)) continue;
      const to = this.at(o, 60, this.headOf(o)), takes = 0.2 + Math.hypot(to[0] - x, to[1] - y) / 900;
      for (let i = 1; i <= 4; i++) {
        const p = i / 4;
        this.later(takes * p, () => this.light({ kind: "spark", from: [x + (to[0] - x) * p, y + (to[1] - y) * p - 60 * o.spot.k * 4 * p * (1 - p)], to: [0, 0], takes: 0.35, size }));
      }
      this.later(takes, () => [o.aweTill, o.hopAt] = [this.clock + 0.8, this.clock]);
    }
  }
  /** A toast, and everybody else raises what they're holding to it. */
  private toastAll(t: Tub) {
    const [x, y] = this.at(t, 104, 62);
    this.hooks.word?.(x, y - 30 * t.spot.k, "Cheers!");
    this.light({ kind: "spark", from: [x, y], to: [0, 0], takes: 0.4, size: 0.7 * t.spot.k });
    for (const o of this.tubs.values()) if (o !== t && !this.busy(o) && !(o.act && this.clock - o.act.at < TAKES[o.act.trick])) o.act = { trick: "raise", at: this.clock };
  }
  /** The key turns, and everybody looks to see what it opened. */
  private unlock(t: Tub) {
    const [x, y] = this.at(t, 110, 66);
    this.hooks.word?.(x, y - 34 * t.spot.k, "Click!");
    this.light({ kind: "spark", from: [x, y], to: [0, 0], takes: 0.45, size: 0.7 * t.spot.k });
    this.gaze = { x, y, till: this.clock + 1 };
  }
  private tear(t: Tub) {
    const [x, y] = this.at(t, 106, 66);
    this.hooks.word?.(x, y - 30 * t.spot.k, "Rip!");
    if (!this.still) t.squashV += 4;
  }

  // ----- The Just-married goblets

  /** Hearts come out where they touch and make one big one over the boxes. It beats twice, and then everybody gets one of them. */
  private clink(t: Tub) {
    const by = this.at(t, 101, 64), { w } = this.room, k = t.spot.k;
    this.light({ kind: "spark", from: by, to: by, takes: 0.32, size: 0.85 * k });
    this.hooks.word?.(by[0], by[1] - 46 * k, "Clink!");
    t.squashV += 4;
    // Whoever has a gold goblet joins in.
    for (const o of this.tubs.values()) if (o.hand === "goblet" && !o.act) o.act = { trick: "raise", at: this.clock };
    // One big heart at a time from each of them.
    if (this.props.some((p) => p.kind === "heart" && p.on === t.id && (p.doing === "up" || p.doing === "lies"))) return;
    const wide = clamp(112 * k, 52, Math.min(120, w * 0.3)), size = wide / 74, room = wide * 1.15 + 12 * size;
    // Over everybody who's beside them, all of it on the page.
    const row = [...this.tubs.values()].filter((o) => o.spot.k && Math.abs(o.spot.y - t.spot.y) < 60 * k).map((o) => o.spot.x);
    const mid: Prop["mid"] = [clamp((Math.min(...row) + Math.max(...row)) / 2 + 60 * k, room, w - room), Math.max(room * 0.86, t.spot.y - wide * 1.15)];
    const places = BIG_HEART.map(([x, y]): [number, number] => [mid[0] + x * wide, mid[1] + y * wide]);
    // Everybody gets the one that's nearest, and there's one for each of them.
    const left = places.map((_, i) => i), mine = new Map<number, string>();
    for (const o of [...this.tubs.values()].filter((o) => o.spot.k).sort((a, b) => a.spot.y - b.spot.y || a.spot.x - b.spot.x)) {
      const [x, y] = this.at(o, 60, 60), far = (i: number) => Math.hypot(places[i][0] - x, places[i][1] - y);
      const i = left.sort((a, b) => far(a) - far(b)).shift();
      if (i !== undefined) mine.set(i, o.id);
    }
    const born = this.clock;
    places.forEach((to, i) => {
      // From the tip at the bottom up both sides at once.
      const wait = this.still ? 0 : Math.abs(i - HEARTS / 2) * PAIRS, path = mine.has(i) ? [mine.get(i)!] : [];
      this.later(wait, () => {
        if (this.tubs.has(t.id)) this.prop({ kind: "heart", ...(this.still ? { x: to[0], y: to[1], doing: "lies", left: 0.02 } : { x: by[0], y: by[1] }), to, mid, born, size, v: i % 3, on: t.id, path, from: by });
      });
    });
    if (!this.still) for (const b of BEATS) this.later(b, () => [...this.tubs.values()].forEach((o) => (o.squashV += 2.5)));
    if (t.ours && !this.still) for (const b of BEATS) for (const [after, tap] of BEAT) this.later(b + after, () => this.hooks.feel?.(tap));
  }
  private moveHeart(p: Prop) {
    const s = this.clock - p.since, all = this.clock - p.born, [mx, my] = p.mid, go = (doing: Prop["doing"]) => ([p.doing, p.since, p.from] = [doing, this.clock, [p.x, p.y]]);
    const t = p.path.length ? this.tubs.get(p.path[0]) : undefined;
    const charm = (o: Tub) => ([o.loveTill, o.hopAt] = [this.clock + SMITTEN, this.clock]);
    if (this.still) {
      // It shows, and it's gone, and everybody has the eyes meanwhile.
      if (p.doing === "lies" && all > 0.3 && t) charm(t), (p.path = []);
      p.left = clamp(Math.min(0.02 + all / 0.3, (SPLITS - all) / 0.4), 0, 1);
      return;
    }
    if (p.doing === "up") {
      // It swings out to one side on the way.
      const q = clamp(s / FLIES, 0, 1), e = 1 - (1 - q) ** 2.4, bow = Math.sin(Math.PI * e) * 0.22 * Math.sign(p.to[0] - mx || 1);
      const dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1];
      [p.x, p.y, p.flat] = [p.from[0] + dx * e - dy * bow, p.from[1] + dy * e + dx * bow, popIn(s * 0.6)];
      if (q >= 1) go("lies");
    } else if (p.doing === "lies") {
      const b = beating(all);
      [p.x, p.y, p.flat] = [mx + (p.to[0] - mx) * b, my + (p.to[1] - my) * b, b];
      if (all > SPLITS) go(t ? "down" : "goes");
    } else if (p.doing === "down") {
      if (!t) return go("goes");
      // Up a little first, and then down to them, wherever they are by then.
      const q = clamp(s / 0.75, 0, 1), e = q * q * (3 - 2 * q), [x, y] = this.at(t, 60, 88 - t.lift);
      p.x = p.from[0] + (x - p.from[0]) * e;
      p.y = p.from[1] + (y - p.from[1]) * e * e - Math.sin(Math.PI * Math.min(1, q * 1.4)) * 26 * p.size;
      p.flat = 1 + 0.5 * Math.sin(Math.PI * q);
      if (q < 1) return;
      p.left = 0;
      charm(t);
      t.squashV += 5;
      // Two little ones come off it.
      for (const side of [-1, 1]) {
        const [hx, hy] = this.at(t, 60 + side * 30, 52);
        this.later(0.02, () => this.prop({ kind: "heart", doing: "goes", x: hx, y: hy, mid: [x, y], size: p.size * 0.6, v: p.v + side + 3, on: t.id }));
      }
    } else {
      // The rest float off.
      const side = Math.sign(p.from[0] - mx) || 1;
      p.x = p.from[0] + side * (s * 16 + Math.sin(s * 5 + p.v) * 7);
      p.y = p.from[1] - s * 34 - s * s * 30;
      p.turn = Math.sin(s * 5 + p.v) * 0.22;
      p.left = 1 - s / 1.3;
    }
  }

  /** The top of what's in a box, or of its lid. */
  crownOf = (t: Tub) => (t.mood === "out" ? LID : Math.min(RIM, ...t.pile.pieces.map((p) => sag(p.y, t.limp) - p.r)));
  /** The top of whatever is on a box, in the units of its drawing: its popcorn, its hat, or its umbrella. */
  headOf(t: Tub): number {
    if (t.act?.trick === "umbrella" && openOf(this.since(t.act)) > 0.6) return 88 - this.canopy(t).up;
    const top = this.crownOf(t);
    return t.hat.on ? Math.min(top, this.on(t, 0, this.hatAt(t).at[1])[1] - t.hat.size![1] * 0.7) : top;
  }

  // ----- Prize money

  private rain(t: Tub) {
    if (this.still) return;
    const many = 21, { w } = this.room;
    // Enough is on its way already.
    if (this.props.filter((p) => p.kind === "bill").length > many * 2) return;
    // One for each part of the window, in no order, so it comes down everywhere.
    const places = Array.from({ length: many }, (_, i) => i).sort(() => this.between(-1, 1));
    places.forEach((place, i) =>
      this.later(Math.floor(i / 7) * 0.17 + (i % 7) * 0.012, () => {
        const [x, y] = this.at(t, 106, 72 - t.lift), high = Math.min(y - 60, Math.max(-50, y - 560));
        this.prop({ kind: "bill", x, y, size: t.spot.k * 0.95, turn: this.between(-1.5, 1.5), spin: this.between(-9, 9), v: this.between(0, 6), to: [14 + ((place + this.between(0.15, 0.85)) / many) * (w - 28), this.between(high, high + (y - high) * 0.45)], takes: this.between(0.55, 0.85) });
      }),
    );
    t.squashV += 3;
    for (const o of this.tubs.values()) o.aweTill = this.clock + 2.2;
  }
  private moveBill(p: Prop, dt: number) {
    const s = this.clock - p.since, { floor } = this.room, go = (doing: Prop["doing"]) => ([p.doing, p.since] = [doing, this.clock]);
    if (p.doing === "up") {
      const q = clamp(s / p.takes, 0, 1);
      p.x = p.from[0] + (p.to[0] - p.from[0]) * (1 - (1 - q) ** 1.7);
      p.y = p.from[1] + (p.to[1] - p.from[1]) * (1 - (1 - q) ** 2.2);
      p.turn += p.spin * (1 - q * 0.75) * dt;
      p.flat = 0.45 + 0.55 * Math.abs(Math.cos(s * 13 + p.v));
      if (q >= 1) go("down");
    } else if (p.doing === "down") {
      // It slides one way, slows down as it tips up, and slides back.
      const swings = 2.3 + (p.v % 1) * 0.9, a = s * swings * 2, soon = Math.min(1, s / 0.5), was = p.x;
      p.x = clamp(p.to[0] + (Math.sin(a + p.v) - Math.sin(p.v)) * 30 * soon, 8, this.room.w - 8);
      p.y += (105 + (p.v % 1.7) * 45 + 85 * Math.abs(Math.cos(a + p.v))) * soon * dt;
      p.vx = (p.x - was) / dt;
      p.turn += (Math.cos(a + p.v) * 0.55 - p.turn) * Math.min(1, dt * 7);
      p.flat = 0.62 + 0.38 * Math.sin(a * 0.5 + p.v);
      for (const t of this.tubs.values()) {
        // Some of them come down on somebody's head and stay there a moment.
        if (p.on === t.id || !t.spot.k) continue;
        const [u, v] = this.on(t, p.x, p.y), top = this.headOf(t);
        if (Math.abs(u - 60) > 26 || v < top - 4 || v > top + 14) continue;
        p.on = t.id;
        if (p.id % 3 || this.props.some((o) => o !== p && o.on === t.id && o.doing === "lies")) continue;
        p.to = [u, top];
        t.squashV += 1.6;
        go("lies");
      }
      if (p.y > floor - 5) {
        [p.y, p.on] = [floor - 5, null];
        go("lies");
      }
    } else if (p.doing === "lies") {
      const t = p.on === null ? undefined : this.tubs.get(p.on);
      p.turn += ((t ? (p.to[0] - 60) * 0.008 : 0) - p.turn) * Math.min(1, dt * 14);
      p.flat += ((t ? 0.62 : 0.38) - p.flat) * Math.min(1, dt * 14);
      if (t) {
        // It slides off after a while, or when what it was on is gone.
        const top = this.headOf(t), gone = Math.abs(top - p.to[1]) > 12;
        if (!gone) [p.x, p.y] = this.at(t, p.to[0], top + 1 - t.lift);
        if (gone || s > 1.5 + (p.v % 1)) {
          p.to = [p.x, p.y];
          go("down");
        }
      } else if (this.keeps) this.litter.add(p);
      else {
        p.y = floor - 5;
        if (s > 1.1 + (p.v % 1)) go("goes");
      }
    } else p.left = 1 - s / 0.35;
  }

  // ----- A soda

  private fizz(t: Tub) {
    if (this.still) return;
    const loose = this.bits.filter((b) => !b.held && !b.going && !b.beak && b.on !== null).sort(() => this.between(-1, 1));
    this.hooks.word?.(...this.at(t, 34, this.headOf(t) + 6), "Fizz!");
    // With nothing lying about, it takes some with it on the way out.
    if (loose.length < 3) for (const s of [0.12, 0.36, 0.62]) this.later(s, () => t.mood === "in" && this.hop(t.id));
    for (let i = 0; i < 60; i++)
      this.later(i * 0.016, () => {
        const [x, y] = this.at(t, 103 + Math.sin(i * 1.7) * 3, 80), b = i % 2 ? loose[(i >> 1) % (loose.length || 1)] : undefined;
        t.squashV += 0.5;
        // A few of them at once would be more than a phone can draw.
        if (this.props.length > 150) return;
        const p = this.prop({ kind: "drop", x, y, size: t.spot.k * this.between(0.9, 1.9) });
        const far = b && Math.hypot(b.x - x, b.y - y);
        // Up in a fan, or over to a piece that's lying somewhere.
        if (!b || !far) return Object.assign(p, { doing: "down", vx: this.between(-330, 330), vy: -this.between(520, 960) });
        const time = clamp(0.62 + far / 1500, 0.62, 1.25);
        Object.assign(p, { doing: "down", bit: b.id, takes: time, vx: (b.x - x) / time, vy: (b.y - y) / time - (GRAVITY * time) / 2 });
      });
    for (const o of this.tubs.values()) if (o !== t && Math.hypot(o.spot.x - t.spot.x, o.spot.y - t.spot.y) < 340 * t.spot.k) this.later(0.35, () => (o.scareTill = this.clock + 0.6));
  }
  private moveDrop(p: Prop, dt: number) {
    const s = this.clock - p.since;
    if (p.doing === "goes") return void ([p.left, p.flat] = [1 - s / 0.16, 0.35]);
    p.vy += GRAVITY * dt;
    // Halfway through the step, so it gets to where it was aimed.
    [p.x, p.y] = [p.x + p.vx * dt, p.y + (p.vy - (GRAVITY * dt) / 2) * dt];
    const fast = Math.hypot(p.vx, p.vy);
    [p.turn, p.flat] = [Math.atan2(p.vy, p.vx) - Math.PI / 2, 1 + Math.min(0.9, fast / 900)];
    const b = p.bit < 0 ? undefined : this.bits.find((o) => o.id === p.bit);
    if (b && s >= p.takes - 0.01) {
      this.shoot(b, p.vx);
      return this.splash(p);
    }
    if (p.y > this.room.floor - 3) this.splash(p);
  }
  private splash(p: Prop) {
    Object.assign(p, { doing: "goes", since: this.clock, turn: 0, y: Math.min(p.y, this.room.floor - 3), vx: 0, vy: 0 });
    if (p.size < 0.42) return;
    for (const side of [-1, 1]) this.prop({ kind: "drop", x: p.x, y: p.y - 3, size: 0.4, doing: "down", vx: side * this.between(50, 130), vy: -this.between(150, 260) });
  }
  /** The spray gets under a piece and what's lying against it, and they go up over everyone's heads. */
  private shoot(b: Bit, over: number) {
    if (b.held || b.going || b.beak || b.on === null) return;
    const heads = Math.min(b.y - 130, ...[...this.tubs.values()].filter((t) => t.spot.k).map((t) => this.at(t, 0, this.headOf(t))[1]));
    const high = clamp(b.y - Math.max(20, heads - this.between(20, 90)), 90, 900), near = this.bits.filter((o) => o !== b && !o.held && o.on !== null && Math.hypot(o.x - b.x, o.y - b.y) < 34 * this.size);
    for (const o of [b, ...near]) {
      const up = Math.sqrt(2 * GRAVITY * high * this.between(0.85, 1.05));
      Object.assign(o, { vx: o.vx + over * 0.25 + this.between(-150, 150), vy: -up * (1 + 0.00021 * up), spin: this.between(-15, 15), jolted: o.on === "floor", up: o.on === "floor", rises: o.on === "floor", on: null, calm: 0, awake: 0, thrown: false });
    }
  }
  /** What was sent up past the boxes can land on anyone once it's on its way down. */
  private topple() {
    for (const b of this.bits) {
      if (!b.rises || (b.jolted && b.vy < 0)) continue;
      b.rises = false;
      if (b.jolted) Object.assign(b, { jolted: false, past: [...this.tubs.values()].find((t) => this.reaches(t, b))?.id ?? null, since: this.clock });
    }
  }

  // ----- Popcorn

  private tossUp(t: Tub) {
    t.stock.gone = this.clock + 2.6;
    if (this.still) return;
    t.squashV += 6;
    // Up behind whoever is in the way, and on its way down it can land on anyone.
    for (let i = 0; i < 8; i++)
      this.later(i * 0.022, () => {
        const [x, y] = this.at(t, 103, 82 - t.lift), out = ((i * 3) % 8) / 7 - 0.5;
        Object.assign(this.add(true, t.flavor, x + out * 16, y), { from: t.id, vx: out * 560 + this.between(-50, 50), vy: -this.between(800, 1060), spin: this.between(-14, 14), scale: 0.6, jolted: true, rises: true });
      });
  }

  // ----- Pizza

  private bite(t: Tub) {
    t.bites++;
    t.chewTill = this.clock + 0.95;
    t.squashV += 3;
    const [x, y] = this.at(t, 60, 110);
    if (!this.still) this.hooks.crumbs?.(x, y, 6);
    if (t.hand === "croissant") {
      if (t.bites === 2) this.paris.feed(t);
      // All of it gets eaten.
      if (t.bites > 2) t.stock.gone = this.clock + 3;
      return;
    }
    if (t.bites < 3) return;
    this.later(0.72, () => {
      t.act = { trick: "fling", at: this.clock };
      this.later(WHEN.fling, () => {
        t.stock.gone = this.clock + 3.4;
        if (this.still) return;
        const [x, y] = this.at(t, 100, 84);
        const c = this.prop({ kind: "crust", x, y, size: t.spot.k * 1.4, spin: -15 });
        this.carom(c, this.pathOf(t));
      });
    });
  }
  /** Which boxes a crust bounces off, of the ones in view: the nearest to where it is each time, and none twice. */
  private pathOf(t: Tub): string[] {
    const left = [...this.tubs.values()].filter((o) => o !== t && this.inView(o) && Math.abs(o.spot.y - t.spot.y) < 400 * t.spot.k), path: Tub[] = [t];
    while (left.length && path.length < 6) {
      const { x, y } = path.at(-1)!.spot, far = (o: Tub) => Math.hypot(o.spot.x - x, (o.spot.y - y) * 1.6);
      path.push(...left.splice(left.indexOf([...left].sort((a, b) => far(a) - far(b))[0]), 1));
    }
    return path.slice(1).map((o) => o.id);
  }
  private carom(c: Prop, path: string[]) {
    const to = path.length ? this.tubs.get(path[0]) : undefined;
    [c.path, c.since, c.from] = [path, this.clock, [c.x, c.y]];
    if (!to) {
      // Nobody is left, so it comes down.
      const away = c.x < this.room.w / 2 ? 1 : -1;
      return void Object.assign(c, { doing: "down", vx: away * this.between(150, 260), vy: -520 });
    }
    c.to = this.at(to, 60 + clamp((c.x - to.spot.x) * 0.1, -14, 14), this.headOf(to) - 5);
    c.takes = 0.27 + Math.hypot(c.to[0] - c.x, c.to[1] - c.y) / 1250;
  }
  private moveCrust(c: Prop, dt: number) {
    const s = this.clock - c.since, { floor, w } = this.room;
    if (c.doing === "goes") return void (c.left = 1 - s / 0.3);
    if (c.doing !== "lies") c.turn += c.spin * dt;
    if (c.doing === "up") {
      const t = this.tubs.get(c.path[0]), next = c.path.slice(1);
      if (!t) return this.carom(c, next);
      const p = clamp(s / c.takes, 0, 1), far = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]), was = c.x;
      c.x = c.from[0] + (c.to[0] - c.from[0]) * p;
      c.y = c.from[1] + (c.to[1] - c.from[1]) * p - (26 + far * 0.2) * 4 * p * (1 - p);
      const way = Math.sign(c.x - was) || 1;
      if (p < 1) return;
      c.spin = -c.spin;
      if (this.wards(t, c.x, c.y)) return this.carom(c, next);
      const { at, turn } = this.hatAt(t);
      t.squashV += 9;
      t.rockV += way * 3.5;
      t.ouchTill = this.clock + 0.45;
      if (t.hat.knock(at, turn, t.spot.k, [way * this.between(60, 150), -this.between(480, 620), way * this.between(5, 9)])) this.lost(t);
      else if (t.me) this.hooks.feel?.("medium");
      if (t.mood === "in") this.hop(t.id);
      this.hooks.crumbs?.(c.x, c.y, 3);
      this.hooks.word?.(c.x, c.y - 4, "Bonk!");
      return this.carom(c, next);
    }
    if (c.doing === "down") {
      c.vy += GRAVITY * dt;
      [c.x, c.y] = [c.x + c.vx * dt, c.y + c.vy * dt];
      if (c.x < 14 || c.x > w - 14) [c.x, c.vx] = [clamp(c.x, 14, w - 14), -c.vx * 0.6];
      if (c.y < floor - 6 * c.size) return;
      c.y = floor - 6 * c.size;
      if (c.vy > 190) return void Object.assign(c, { vy: -c.vy * 0.38, vx: c.vx * 0.6, spin: c.spin * 0.5 });
      return void Object.assign(c, { doing: "lies", since: this.clock });
    }
    if (this.keeps) return this.litter.add(c);
    // Flat on its back.
    c.turn += (Math.round(c.turn / (Math.PI * 2)) * Math.PI * 2 - c.turn) * Math.min(1, dt * 12);
    c.y = floor - 6 * c.size;
    if (s > 1.4) [c.doing, c.since] = ["goes", this.clock];
  }

  // ----- A controller

  private jump(t: Tub) {
    const [x, y] = this.at(t, 101, 100);
    if (this.still) return void (this.gaze = { x, y, till: this.clock + 0.4 });
    // While they're up, it's a second jump, once, and they turn over.
    const again = [...this.tubs.values()].some((o) => o.leap.y > 0);
    for (const o of this.tubs.values()) {
      if (again && (o.leap.y <= 0 || o.leap.twice)) continue;
      if (!again) o.squashV -= 7;
      Object.assign(o.leap, { v: again ? LEAPS * 0.78 : LEAPS, twice: again, flip: again ? this.clock : -9, ours: o === t && t.ours });
      o.aweTill = this.clock + 0.42;
      if (o !== t && !this.busy(o) && !(o.act && this.clock - o.act.at < TAKES[o.act.trick])) o.act = { trick: "raise", at: this.clock };
      if (again) this.dustUnder(o, o.leap.y);
    }
    for (const b of this.bits) {
      if (b.held || b.going || b.beak || b.to !== null || (again ? b.on !== null || !b.jolted : b.on === null && !(b.jolted && b.y > this.room.floor - 60 * this.size))) continue;
      Object.assign(b, { vy: -640, vx: b.vx * 0.4 + this.between(-14, 14), spin: this.between(-9, 9), jolted: b.jolted || b.on === "floor", up: b.up || b.on === "floor", on: null, calm: 0, awake: 0, thrown: false });
    }
  }
  private dustUnder(t: Tub, up = 0) {
    // A box that's further down the page is behind the tabs, and dust is drawn in front of them.
    const foot = 141 + t.raised;
    if (this.at(t, 0, foot)[1] > this.room.floor) return;
    for (const u of [30, 60, 90]) this.hooks.smoke?.(...this.at(t, u + this.between(-6, 6), foot - up), t.spot.k * 1.5);
  }
  private leaping(t: Tub, dt: number): number {
    const l = t.leap;
    if (!l.v && l.y <= 0) return 0;
    l.y += l.v * dt;
    l.v -= FALLS * dt;
    if (l.y > 0) return l.y;
    if (l.ours) this.hooks.feel?.("medium");
    Object.assign(l, { y: 0, v: 0, twice: false, flip: -9, ours: false });
    this.dustUnder(t);
    return 0;
  }
  /** How far a box has turned over in its second jump. */
  flipOf = (t: Tub) => { const p = clamp((this.clock - t.leap.flip) / FLIPS, 0, 1); return p >= 1 ? 0 : p * p * (3 - 2 * p) * Math.PI * 2; };

  // ----- A hermit crab

  /** What a crab goes for: the nearest whole piece that's lying still on something it can walk on, and a kernel only when there's nothing else. */
  private shellFor(w: { x: number; y: number }): Bit | undefined {
    const far = (b: Bit) => Math.hypot(b.x - w.x, (b.y - w.y) * 0.4) + (b.popped ? 0 : 1e5);
    return this.bits.filter((b) => !b.half && !b.held && !b.going && !b.beak && b.to === null && (b.on === "floor" || b.on === "shelf")).sort((a, b) => far(a) - far(b))[0];
  }
  private sendCrab(t: Tub) {
    const [x, y] = this.at(t, 101, 108);
    if (this.still) {
      const b = this.shellFor({ x, y });
      if (b) this.remove(b);
      t.shell = b ? { flavor: b.flavor, v: b.drawn, popped: b.popped } : { flavor: t.flavor, v: this.next++, popped: true };
      t.stock.back = this.clock;
      return void (this.stale = true);
    }
    // With nothing lying about, one comes out of its own box. It falls behind the others, or it could end up in one of them.
    const own = this.shellFor({ x, y }) || t.mood === "out" ? null : this.hop(t.id);
    if (own) own.jolted = true;
    this.walkers = [...this.walkers, { id: t.id, x, y, from: [x, y], doing: "wait", since: this.clock, takes: 0, bit: own?.id ?? -1, ground: "floor", way: 1, step: 0, shell: t.shell, bare: false, turn: 0, hop: 0, fresh: -9 }];
  }
  private moveWalkers(dt: number) {
    for (const w of this.walkers) {
      const t = this.tubs.get(w.id);
      if (!t) {
        this.walkers = this.walkers.filter((o) => o !== w);
        this.stale = true;
        continue;
      }
      const s = this.clock - w.since, { k } = t.spot, { floor, shelf } = this.room, hand = this.at(t, 101, 108 - t.lift);
      const now = (doing: Walker["doing"], takes = 0) => Object.assign(w, { doing, since: this.clock, from: [w.x, w.y], takes });
      const ground = () => (w.ground === "shelf" && shelf ? shelf.y : floor);
      const walk = (to: number, most: number) => {
        const over = to - w.x, fast = Math.min(most, Math.abs(over) * 6 + 40);
        if (Math.abs(over) > 1) w.way = over < 0 ? -1 : 1;
        w.x += Math.sign(over) * Math.min(Math.abs(over), fast * dt);
        w.step += dt * (6 + fast / 22);
        w.y = ground();
        w.turn += (w.way * 0.13 - w.turn) * Math.min(1, dt * 14);
        w.hop = Math.abs(Math.sin(w.step * Math.PI)) * 3.2;
      };
      if (w.doing === "wait") {
        [w.x, w.y] = hand;
        // Its own popcorn falls past it, and then it's off after it.
        const own = this.bits.find((o) => o.id === w.bit), b = own && !own.held && own.vy > 0 && own.y > w.y ? own : this.shellFor(w);
        if (b) {
          w.bit = b.id;
          w.ground = b.on === "shelf" ? "shelf" : "floor";
          t.away = this.stale = true;
          t.squashV += 4;
          w.way = b.x < w.x ? -1 : 1;
          now("down", 0.34 + (ground() - w.y) / 1500);
        } else if (s > 3) this.walkers = this.walkers.filter((o) => o !== w);
      } else if (w.doing === "down") {
        const p = clamp(s / w.takes, 0, 1), over = w.way * 46 * k;
        w.x = clamp(w.from[0] + over * p, 20 * k, this.room.w - 20 * k);
        w.y = w.from[1] + (ground() - w.from[1]) * p * p - 44 * k * 4 * p * (1 - p) * (1 - p);
        w.turn = w.way * Math.sin(p * Math.PI) * 0.5;
        w.step += dt * 16;
        if (p >= 1) {
          this.hooks.smoke?.(w.x, w.y - 3, 0.8);
          now("walk");
        }
      } else if (w.doing === "walk") {
        let b = this.bits.find((o) => o.id === w.bit);
        const ok = (o: Bit | undefined): o is Bit => !!o && !o.held && !o.going && !o.beak && o.to === null;
        // Somebody else got to it first.
        if (!ok(b)) [b] = [this.shellFor(w)];
        if (!b) {
          now("back");
          continue;
        }
        w.bit = b.id;
        // It landed somewhere else than it was going to.
        if (b.on === "floor" || b.on === "shelf") w.ground = b.on;
        // On whichever side of it the crab already is, or it would never make up its mind. Against the edge of the window, there's only one.
        const reach = this.radius(b) + 8 * k, side = w.x < b.x ? -1 : 1, beside = b.x + (b.x + side * reach < 16 * k || b.x + side * reach > this.room.w - 16 * k ? -side : side) * reach;
        walk(beside, Math.max(330, this.room.w * 0.5));
        if (s > 7) {
          now("back");
          continue;
        }
        if (Math.abs(beside - w.x) < 4 && b.on !== null && Math.hypot(b.vx, b.vy) < 120 && Math.abs(b.y - ground()) < 60 * this.size) {
          // The old one goes: its own is thrown off, and popcorn is left there for whoever wants it.
          // Without either, somebody took what it was about to put on.
          if (w.shell) Object.assign(this.add(w.shell.popped, w.shell.flavor, w.x - w.way * 10 * k, w.y - 30 * k), { drawn: w.shell.v, vx: -w.way * this.between(120, 190), vy: -this.between(300, 380), spin: -w.way * 7, from: t.id });
          else if (!w.bare) this.prop({ kind: "shell", x: w.x, y: w.y - 26 * k, size: k, doing: "down", vx: -w.way * this.between(110, 170), vy: -430, spin: -w.way * 8 });
          [w.shell, w.bare, w.bit] = [null, true, b.id];
          this.stale = true;
          now("swap");
        }
      } else if (w.doing === "swap") {
        const b = this.bits.find((o) => o.id === w.bit);
        w.turn *= Math.exp(-10 * dt);
        w.y = ground();
        // Without one it's in a hurry.
        if (s < 0.34) {
          w.step += dt * 13;
          w.hop = Math.abs(Math.sin(s * 28)) * 5;
        } else if (w.bare) {
          if (!b || b.held || b.going || b.beak) {
            if (s > 0.5) now("walk");
            continue;
          }
          w.shell = { flavor: b.flavor, v: b.drawn, popped: b.popped };
          w.bare = false;
          w.x = b.x;
          w.fresh = this.clock;
          this.crumbs(b, 3);
          this.remove(b);
        } else {
          // It fits.
          w.hop = Math.max(0, Math.sin(clamp((s - 0.42) / 0.3, 0, 1) * Math.PI)) * 17;
          if (s > 0.84) now("back");
        }
      } else if (w.doing === "back") {
        const home = hand[0];
        walk(clamp(home, 20 * k, this.room.w - 20 * k), Math.max(300, this.room.w * 0.45));
        if (Math.abs(w.x - home) < 6) now("up", 0.4 + Math.abs(w.y - hand[1]) / 1500);
      } else {
        const p = clamp(s / w.takes, 0, 1);
        w.x = w.from[0] + (hand[0] - w.from[0]) * p;
        w.y = w.from[1] + (hand[1] - w.from[1]) * (1 - (1 - p) ** 2) - 34 * k * 4 * p * (1 - p);
        w.turn += (-w.turn * 8) * dt;
        w.hop = 0;
        w.step += dt * 14;
        if (p < 1) continue;
        this.walkers = this.walkers.filter((o) => o !== w);
        t.shell = w.shell;
        t.away = false;
        this.stale = true;
        t.squashV += 5;
      }
    }
  }

  private moveProps(dt: number) {
    for (const p of this.props) {
      if (p.kind === "bill") this.moveBill(p, dt);
      else if (p.kind === "drop") this.moveDrop(p, dt);
      else if (p.kind === "water" || p.kind === "fizz") this.moveWater(p, dt);
      else if (p.kind === "crust") this.moveCrust(p, dt);
      else if (p.kind === "tool") this.moveTool(p, dt);
      else if (p.kind === "heart") this.moveHeart(p);
      else if (p.kind === "omelette" || p.kind === "note" || p.kind === "macaron") this.paris.carry(p, dt);
      // furniture.ts moves these.
      else if (p.kind === "cushion" || p.kind === "lost" || p.kind === "coupe") continue;
      else {
        // An old shell or a cork rolls a little way, and stays there, or is gone.
        const { floor } = this.room, r = 13 * p.size;
        p.vy += GRAVITY * dt;
        [p.x, p.y, p.turn] = [p.x + p.vx * dt, p.y + p.vy * dt, p.turn + p.spin * dt];
        if (p.y > floor - r) [p.y, p.vy, p.vx, p.spin] = [floor - r, p.vy > 150 ? -p.vy * 0.4 : 0, p.vx * 0.8, p.spin * 0.8];
        if (!this.keeps) p.left = clamp((2.2 - (this.clock - p.born)) / 0.35, 0, 1);
        else if (p.y >= floor - r && !p.vy && (Math.abs(p.vx) < 25 || this.clock - p.born > 2.2)) this.litter.add(p);
      }
    }
    if (!this.props.some((p) => p.left <= 0)) return;
    this.props = this.props.filter((p) => p.left > 0);
    this.stale = true;
  }

  // ===== The wind (wind.ts) =====

  /** It takes somebody's hat, which goes this fast. */
  blowOff(id: string, v: [vx: number, vy: number, spin: number]) {
    const t = this.tubs.get(id);
    if (!t?.hat.on) return;
    const { at, turn } = this.hatAt(t);
    if (t.hat.knock(at, turn, t.spot.k, v)) this.stale = true;
  }
  /** And a piece off the top of their popcorn, to this side. */
  blowOut(id: string, way: number) {
    const t = this.tubs.get(id), p = t?.pile.nearest(60 + way * this.between(4, 20), 0), b = p && this.pluck(t!, p.id);
    if (b) Object.assign(b, { vx: way * this.between(150, 340), vy: -this.between(260, 460), spin: way * this.between(6, 14), jolted: true });
  }
  /** The same when the phone is shaken (shake.ts), going this fast. */
  shakeOut(t: Tub, way: number, v: [vx: number, vy: number, spin: number]) {
    const p = t.pile.nearest(60 + way * this.between(4, 34), 0), b = p && this.pluck(t, p.id);
    if (b) Object.assign(b, { vx: v[0], vy: v[1], spin: v[2], jolted: true, past: t.id });
  }
  /** Every crab that's still holding on lets go of this box. */
  shakeCrabs(t: Tub, vx: number) {
    for (const c of crabsOn(t.covered, t.mood, t.pile.pieces)) if (!t.crabs.has(c.id)) this.letGo(t, c, vx);
  }
  /** Every hat and crab that has come off, wherever it is. */
  get off(): Loose[] {
    return [...[...this.tubs.values()].flatMap((t) => [t.hat, ...t.crabs.values()]), ...this.offTree.values()].flatMap(({ loose }) => loose ?? []);
  }
  /** Everyone's eyes go to this place for a moment. */
  watch(x: number, y: number) {
    this.gaze = { x, y, till: this.clock + 0.3 };
  }
  /** Somebody's hat goes back on at once, wherever it has got to. */
  dress(id: string) {
    this.tubs.get(id)?.hat.putBack();
    this.stale = true;
  }

  // ===== The scenery =====

  /** How long ago something in the scenery was tapped, in seconds, or null when nothing is happening to it. */
  stirredFor = (id: Stirs) => { const at = this.stirred.get(id); return at === undefined || this.still ? null : this.clock - at; };
  /** How long the canoe has been going around. */
  roundFor = () => (this.roundAt === null || this.still ? null : this.clock - this.roundAt);
  /** Whether a crab is off the crab tree, by its place in `TREE_CRABS`. */
  isOff = (crab: number) => this.offTree.has(crab);
  get stirring() { return this.roundAt !== null || this.stirred.size + this.offTree.size > 0 || this.rainAt !== null || this.flame < 1; }
  /**
   * Something in the scenery was tapped, here or on somebody else's phone, where it may have been one crab that was pulled off. Answers with what to
   * tell the others, or null when it did nothing: in the middle of it, another tap only starts everything again after a remote.
   */
  touch({ id, crab, round }: Touched): Touched | null {
    const played = this.play();
    if (crab !== undefined) return this.offTheTree(crab), { id, crab };
    if (id === "canoe" && this.roundAt === null && (round || this.stirred.has(id))) return (this.roundAt = this.clock), { id, round: true };
    if (this.stirred.has(id) || (id === "canoe" && this.roundAt !== null)) return played ? { id } : null;
    if (id === "campfire" && this.flame < 0.5 && !this.still) return this.relight(), { id };
    this.stirred.set(id, this.clock);
    if (id === "rain" && !this.still) this.pour();
    if (id === "crab-tree" && !this.still) TREE_CRABS.forEach((_, i) => this.later(0.1 + (i % 4) * 0.09, () => this.offTheTree(i)));
    if (id === "campfire" && !this.still) for (let i = 0; i < 4; i++) this.later(0.12 + i * 0.09, () => this.popUp("campfire", i));
    if (id === "sofa" && !this.still) this.furniture.fling();
    if (id === "champagne-cart" && !this.still) this.furniture.toast();
    if (id === "couch" && !this.still) for (let i = 0; i < 4; i++) this.later(0.2 + (i % 2) * 0.08, () => this.popUp("couch", i));
    return { id };
  }
  /** One of the crabs lets go of the crab tree, if it's still on it. `vx` is how fast what hit it was going to the side. */
  offTheTree(i: number, vx = 0) {
    const home = this.still || this.offTree.has(i) ? null : this.onTree(i);
    if (!home) return;
    const crab = this.freeCrab(i, home), out = Math.sign(home.x - home.tree.x) || 1;
    Object.assign(crab, { vx: vx * 0.2 + out * this.between(20, 130), vy: -this.between(120, 330), spin: out * this.between(6, 13) });
    // They don't all come back at once.
    crab.lain = -this.between(0, 1.4);
  }
  private freeCrab(i: number, { at, turn, tree }: NonNullable<ReturnType<Toss["onTree"]>>): Loose {
    const crab = new Hat(sizeOf(TREE_CRABS[i][5]));
    crab.knock(at, turn, tree.k, [0, 0, 0]);
    this.offTree.set(i, crab);
    this.stale = true;
    return crab.loose!;
  }
  /** Where a crab's place on the tree is on the page, and where it goes there, for the hat that it is once it's off. Null when there's no tree. */
  private onTree(i: number) {
    const tree = this.standing("crab-tree");
    if (!tree) return null;
    const [, , left, up, turn, k] = TREE_CRABS[i], x = tree.x + left * tree.way * tree.k, y = tree.y + up * tree.k;
    return { tree, x, y, ...feetOf([x, y], turn * tree.way, k, tree.k) };
  }
  /** The crab on the tree that's closest to a finger, or null when there's none close enough to get hold of. */
  crabNear(x: number, y: number): number | null {
    const far = TREE_CRABS.map((_, i) => { const home = this.offTree.has(i) ? null : this.onTree(i); return home ? Math.hypot(x - home.x, y - home.y) / Math.max(20, 22 * home.tree.k) : 1; });
    const nearest = Math.min(...far);
    return nearest < 1 ? far.indexOf(nearest) : null;
  }
  /** Somebody pulls a crab off, and can take it anywhere on the page. */
  pullCrab(crab: number, x: number, y: number, at: number, touch: boolean) {
    this.play();
    const home = this.offTree.has(crab) ? null : this.onTree(crab);
    if (!home) return;
    this.freeCrab(crab, home);
    this.caught = { crab, at: this.clock, x, y, touch, lift: 0, quiet: 0, trail: [] };
    this.moveCrab(x, y, at);
  }
  moveCrab(x: number, y: number, at: number) {
    if (this.caught) this.track(this.caught, x, y, at);
  }
  /** It drops, or flies off if it was flung. On the other phones it drops straight off the tree. `gone` is when the phone took the finger away. */
  dropCrab(at: number, gone = false): Touched | null {
    const c = this.caught, crab = c && this.offTree.get(c.crab)?.loose;
    this.caught = null;
    if (!c || !crab) return null;
    this.track(c, c.x, c.y, at);
    const [vx, vy] = gone ? [0, 0] : this.pace(c, FLICK);
    Object.assign(crab, { vx, vy, spin: clamp(vx / 60, -13, 13) });
    return { id: "crab-tree", crab: c.crab };
  }
  /** The one in somebody's hand goes where that is, and wriggles. */
  private carryCrab(dt: number) {
    const c = this.caught, crab = c && this.offTree.get(c.crab)?.loose;
    if (!c || !crab) return;
    c.lift += ((c.touch ? 26 : 0) - c.lift) * Math.min(1, dt * 14);
    const half = 14 * crab.k * HELD;
    Object.assign(crab, { x: clamp(c.x, half, this.room.w - half), y: clamp(c.y - c.lift, half, this.room.floor - half), turn: this.still ? 0 : Math.sin((this.clock - c.at) * 19) * WRIGGLES, small: HELD, gone: 0 });
  }
  private moveTreeCrabs(dt: number, ground: Ground) {
    for (const [i, crab] of this.offTree) {
      const home = this.onTree(i);
      if (home && this.caught?.crab === i) continue;
      if (home && !this.still) sidle(crab.loose!, home.x, dt);
      if (home && !this.still && !crab.tick(dt, ground, home.at, home.turn, null)) continue;
      this.offTree.delete(i);
      this.stale = true;
    }
  }
  /** The campfire pops one, or one that was down between the cushions comes out of the couch. It goes up behind whoever is in the way, and on its way down it can land on anyone, as a handful does. */
  private popUp(id: "campfire" | "couch", i: number) {
    const from = this.standing(id), [apart, up] = id === "couch" ? [62, 92] : [9, 34];
    if (!from) return;
    Object.assign(this.add(true, "butter", from.x + (i - 1.5) * apart * from.k, from.y - up * from.k), { vx: (i - 1.5) * 110 + this.between(-40, 40), vy: -this.between(640, 860), spin: this.between(-14, 14), scale: 0.5, jolted: true, rises: true });
  }
  /** Where something in the scenery stands on the page, and how big it is, or null when it isn't there. */
  standing(id: ThingId): { x: number; y: number; k: number; way: 1 | -1 } | null {
    const { scenery } = this.room, p = scenery?.things.find((t) => t.id === id);
    return p && scenery ? { x: scenery.x + p.x * scenery.k, y: scenery.y + p.y * scenery.k, k: scenery.k * sizeAt(p.y), way: p.flip ? -1 : 1 } : null;
  }
  /** Popcorn knocks crabs off the crab tree on its way past. It isn't slowed down, or a throw would end differently on another phone. */
  private meetTree(b: Bit) {
    if (Math.hypot(b.vx, b.vy) < 200) return;
    const tree = this.standing("crab-tree");
    if (!tree || Math.abs(b.x - tree.x) > 190 * tree.k) return;
    TREE_CRABS.forEach(([, , x, y, , size], i) => {
      if (Math.hypot(b.x - tree.x - x * tree.way * tree.k, b.y - tree.y - y * tree.k) < this.radius(b) * 0.6 + 14 * size * tree.k) this.offTheTree(i, b.vx);
    });
  }
  /** It bounces off the lean-to's roof and over the side, or the other side when the roof goes to the edge of the page there, so there's never any left on it. While that's lying on the ground, it goes past. */
  private meetRoof(b: Bit) {
    const hut = this.standing("lean-to"), r = this.radius(b);
    if (!hut || b.vy < 0 || isFlat(this.stirredFor("lean-to"))) return;
    const top = hut.y - ROOF.up * hut.k, over = b.x - hut.x;
    if (Math.abs(over) > ROOF.half * hut.k || b.wasY + r > top + 3 || b.y + r <= top) return;
    this.bump(b, 0, -1, b.y + r - top);
    let side = Math.sign(over) || 1;
    // Against the edge of the page it can't get past the end of the roof, and would bounce there for good.
    const end = hut.x + side * ROOF.half * hut.k;
    if (end < r || end > this.room.w - r) side = -side;
    [b.vx, b.vy] = [b.vx + side * this.between(50, 120), Math.min(b.vy, -this.between(170, 250))];
  }
  /** A kernel that comes down in the campfire pops. */
  private meetFire(b: Bit) {
    const fire = ripe(b) && b.vy > 0 && this.flame > 0.5 ? this.standing("campfire") : null;
    if (!fire) return;
    const hot = fire.y - 16 * fire.k;
    if (Math.abs(b.x - fire.x) < 36 * fire.k + this.radius(b) && b.wasY <= hot && b.y > hot) this.pop(b);
  }

  // ----- Rain on everyone who's in the scenery (shared/wet.ts)

  /** How long ago it began to rain on them, in seconds, until everybody is dry again. */
  rainedFor = () => (this.rainAt === null || this.still ? null : this.clock - this.rainAt);
  /** What's left of the campfire and of every torch, from 0 to 1. */
  get burning() { return this.still ? 1 : flameOf(this.flame, this.clock); }
  /** How much its logs still glow, or glow again, once there are no flames to speak of. */
  get embers() { return this.flame ? clamp(1 - this.flame * 2, 0, 1) : clamp(Math.max(1 - (this.clock - this.outAt) / 0.9, 1 - (this.fireAt - this.clock) / 1.1), 0, 1); }
  private get outside() { return [...this.tubs.values()].filter((t) => t.outside).sort((a, b) => a.spot.x - b.spot.x); }
  private rainsOn = (t: Tub) => !!t.outside && t.id !== this.indoors && pourAt(this.stirredFor("rain")) > DOUSES;
  /** Nothing gets to the popcorn of somebody with a lid on, an umbrella up, a leaf over them or a roof. */
  sheltered = (t: Tub) => t.mood === "out" || t.id === this.indoors || (t.hat.on && t.worn === "banana-leaf") || trickOf(t.hand) === "umbrella";
  private pour() {
    this.rainAt = this.clock;
    this.shaken = false;
    // One tap keeps an umbrella up for less than it rains.
    for (const t of this.outside) if (trickOf(t.hand) === "umbrella") for (const s of [0.5, 2.9]) this.later(s, () => this.tubs.get(t.id) === t && trickOf(t.hand) === "umbrella" && this.stirred.has("rain") && ((t.ours = false), this.start(t)));
    // Frogs love it.
    if (this.standing("ferns")) for (const s of [1.3, 4.5]) this.later(s, () => this.stirred.has("ferns") || this.stirred.set("ferns", this.clock));
  }
  /** It's tapped while it's out: it only hisses in the rain, and catches at once when that's over. */
  private relight() {
    const fire = this.standing("campfire");
    if (fire) for (const i of [-1, 0, 1]) this.hooks.smoke?.(fire.x + i * 9 * fire.k, fire.y - 14 * fire.k, fire.k * 2, 34 * fire.k);
    this.fireAt = Math.min(this.fireAt, this.clock);
  }
  private weather(dt: number) {
    const hard = pourAt(this.stirredFor("rain")), was = this.flame, s = this.rainedFor();
    if (hard > DOUSES) [this.flame, this.fireAt] = [Math.max(0, was - dt / GOES), this.clock + OUT_FOR];
    else if (was < 1 && this.clock > this.fireAt) this.flame = Math.min(1, was + dt / LIGHTS);
    // Nobody has a shadow while it's out (shading.tsx).
    if (was > 0 !== this.flame > 0) this.stale = true;
    const fire = this.standing("campfire"), torches = this.outside.filter((t) => t.hand === "torch");
    const from = [...(fire ? [{ x: fire.x, y: fire.y - 12 * fire.k, k: fire.k * 1.5 }] : []), ...torches.map((t) => { const [x, y] = this.at(t, 107, 76); return { x, y, k: t.spot.k }; })];
    if (was > 0 && !this.flame) {
      this.outAt = this.clock;
      if (fire) this.hooks.word?.(fire.x, fire.y - 34 * fire.k, "Tsss!");
      for (const { x, y, k } of from) for (const i of [-1, 0, 1]) this.hooks.smoke?.(x + i * 8 * k, y, k * 1.7, 40 * k);
    }
    // It goes on smoking for as long as it's out.
    if (!this.flame && this.clock - this.smokedAt > 0.26) {
      this.smokedAt = this.clock;
      for (const { x, y, k } of from) this.hooks.smoke?.(x + this.between(-7, 7) * k, y, k * this.between(0.9, 1.5), this.between(34, 56) * k);
    }
    if (s === null) return;
    const wet = this.outside.filter((t) => !this.sheltered(t));
    if (!this.shaken && s >= SHEDS) {
      this.shaken = true;
      wet.forEach((t, i) => (t.shakeAt = this.clock + i * shakeGap(wet.length)));
    }
    if (s > driedBy(wet.length)) [this.rainAt, this.stale] = [null, true];
  }
  /** How somebody in the rain is getting on: how long it has been, and how long ago they were done shaking it off, or less than 0 when they aren't. */
  soaked(id: string): { s: number; done: number } | null {
    const t = this.tubs.get(id), s = this.rainedFor();
    return t?.outside && s !== null ? { s, done: this.shaken && t.shakeAt > 0 && !this.sheltered(t) ? this.clock - t.shakeAt - SHAKE : s - SHEDS - SHAKE } : null;
  }
  /** Champagne has just come down on somebody, from the left (1) or the right (-1). Popcorn that's wet goes limp until it dries (paris.ts). */
  drench(t: Tub, way: number) {
    const first = !t.soakedTill, dry = this.sheltered(t);
    t.rockV += way * (first ? 2.4 : 0.12);
    t.squashV += 0.4;
    if (dry && t.mood !== "out") return;
    if (first) t.ouchTill = this.clock + 0.5;
    t.soakedTill = this.clock + SOAKS;
  }
  /** Champagne goes by here, `r` pixels to either side, this fast. It takes loose popcorn along, and what's lying where it `lands` jumps out of the way. */
  wash([x, y]: readonly [number, number], r: number, [vx, vy]: readonly [number, number], lands: boolean) {
    for (const b of this.bits) {
      const dx = b.x - x, near = r + this.radius(b) + (lands ? 22 : 0);
      if (Math.abs(dx) > near || Math.abs(b.y - y) > near || !this.free(b) || b.thrown || b.vx * vx + b.vy * vy > 40000 || (lands && b.vy < -60)) continue;
      const [ax, ay] = lands ? [(Math.sign(dx) || 1) * this.between(60, 240) + vx * 0.15, -this.between(170, 430)] : [vx * 0.6 + this.between(-50, 50), vy * 0.6 + this.between(-50, 50)];
      Object.assign(b, { vx: ax, vy: ay, spin: this.between(-12, 12), on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: false });
    }
  }
  private dryOff(t: Tub, dt: number) {
    if (!t.soakedTill) return;
    const was = t.limp;
    if (this.clock < t.soakedTill) {
      if (t.mood === "in") t.limp = Math.min(1, was + dt / 0.45);
      if (!this.still && this.between(0, 1) < dt * 5 && this.props.length < 150) {
        const [x, y] = this.at(t, this.between(18, 102), this.between(62, 118));
        this.prop({ kind: "fizz", x, y, size: t.spot.k * this.between(0.6, 1.1), doing: "down", vx: this.between(-14, 14), vy: 20 });
      }
    } else if (this.rainAt !== null && t.outside) t.soakedTill = 0;
    else {
      t.limp = Math.max(0, was - dt * 2);
      // Fluffy again.
      if (!t.limp) [t.soakedTill, t.dryAt, t.stale] = [0, t.mood === "in" ? this.clock : t.dryAt, true];
    }
    if (Math.floor(was * 24) !== Math.floor(t.limp * 24)) t.stale = true;
  }
  /** Limp while it rains, over toward an umbrella that's beside them, and then they shake it off. */
  private getWet(t: Tub, dt: number) {
    this.dryOff(t, dt);
    if (!t.outside) return;
    const pours = this.rainsOn(t), was = t.limp, s = this.clock - t.shakeAt;
    if (t.mood === "in") {
      if (pours && !this.sheltered(t)) t.limp = Math.min(1, was + dt / 3.4);
      else if (was && this.rainAt === null && !t.soakedTill) t.limp = Math.max(0, was - dt * 2);
      // Drawn again only as often as it can be seen.
      if (Math.floor(was * 24) !== Math.floor(t.limp * 24)) t.stale = true;
    }
    if (this.still) return;
    if (pours && !this.sheltered(t)) {
      const near = this.outside.filter((o) => trickOf(o.hand) === "umbrella" && openOf(this.since(o.act)) > 0.6).map((o) => o.spot.x - t.spot.x).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      if (near && Math.abs(near) < 1.8 * WIDE * t.spot.k) t.rockV += Math.sign(near) * 0.17 * 260 * dt;
    }
    if (s < 0 || s > SHAKE + 0.1) return;
    if (s < SHAKE) {
      [t.rock, t.rockV] = [shakeOf(s), 0];
      t.ouchTill = Math.max(t.ouchTill, this.clock + 0.05);
      const k = t.spot.k;
      for (let i = Math.floor(dt * 95 + this.between(0, 1)); i > 0 && this.props.length < 150; i--) {
        const side = this.between(-1, 1) < 0 ? -1 : 1, [x, y] = this.at(t, 60 + side * this.between(20, 44), this.between(this.headOf(t) + 6, 104));
        this.prop({ kind: "water", x, y, size: k * this.between(0.75, 1.7), doing: "down", vx: side * this.between(90, 460) * (0.5 + k * 0.5), vy: -this.between(60, 420) * (0.5 + k * 0.5) });
      }
      // It gets whoever is beside them.
      for (const o of this.outside) if (o !== t && s > 0.18 && Math.abs(o.spot.x - t.spot.x) < 1.5 * WIDE * k && !this.sheltered(o) && o.mood !== "out") o.ouchTill = Math.max(o.ouchTill, this.clock + 0.12);
    } else if (t.dryAt < t.shakeAt) {
      // Fluffy again.
      [t.limp, t.dryAt, t.stale] = [0, this.clock, true];
      t.squashV -= 6;
    }
  }
  private moveWater(p: Prop, dt: number) {
    p.vy += GRAVITY * 0.8 * dt;
    [p.x, p.y] = [p.x + p.vx * dt, p.y + p.vy * dt];
    [p.turn, p.flat] = [Math.atan2(p.vy, p.vx) - Math.PI / 2, 1 + Math.min(0.9, Math.hypot(p.vx, p.vy) / 900)];
    p.left = clamp((0.72 - (this.clock - p.born)) / 0.2, 0, 1);
  }

  private tidyScenery() {
    for (const [id, at] of this.stirred) if (this.clock - at >= LASTS[id]) this.stirred.delete(id);
    if (this.roundAt !== null && this.clock - this.roundAt >= ROUND) this.roundAt = null;
  }

  // ===== The hand vacuum =====

  /** It's running, with its mouth here. It starts everything again after a remote, or nothing would move. */
  vacuum(x: number, y: number) {
    if (!this.mouth) this.play();
    this.mouth = { x: clamp(x, 0, this.room.w), y: clamp(y, 0, this.room.floor - this.radius({ popped: true, half: 0 })) };
  }
  vacuumOff() {
    this.mouth = null;
    // Nothing else may be moving, so it goes away now if there's nothing left.
    this.tidy();
  }
  /** Everything at once, for a keyboard, which can't take it anywhere. */
  vacuumAll() {
    for (const b of this.bits.filter((o) => !o.held && !o.beak)) this.gulp(b);
    this.litter.clear();
  }
  private gulp(b: Bit) {
    this.inside = [...this.inside, { flavor: b.flavor, popped: b.popped }].slice(-SEEN_INSIDE);
    this.flames.gulped(b, this.mouth?.x ?? b.x, this.mouth?.y ?? b.y);
    this.remove(b);
  }
  /** Where the vacuum takes the hat of this box in, or where the animal off it can get hold: the place it has, or the first that's free. There isn't one while the vacuum is off, or when they're all taken. */
  private rimFor(t: Tub): Rim | null {
    const m = this.mouth;
    if (!m || !t.hat.size) return null;
    if (t.hat.flies) return { ...m, reach: SUCKS * this.wide, others: [...this.tubs.values()].filter((o) => o !== t && o.hat.loose?.race && (!t.hat.loose?.race || o.hat.loose.race.held > t.hat.loose.race.held)).length };
    if (!t.hat.hops) return { ...m, reach: SUCKS * this.wide };
    if (!t.hat.loose?.cling) t.grip = GRIPS.findIndex((_, i) => ![...this.tubs.values()].some((o) => o.grip === i && o.hat.loose?.cling));
    if (t.grip < 0) return null;
    const along = GRIPS[t.grip], a = (TIPPED * Math.PI) / 180;
    return { x: m.x + Math.sin(a) * along, y: m.y + Math.cos(a) * along, reach: SUCKS * this.wide };
  }
  /** Every hat that's inside the vacuum. */
  get kept(): Kept[] {
    return [...this.tubs.values()].flatMap(({ id, mood, hat }) => (hat.loose?.kept ? [{ box: id, mood }] : []));
  }
  /** Every animal that's hanging from the vacuum: where along the rim, and how many pixels one of the drawing's units is. */
  get clinging(): { along: number; k: number }[] {
    return [...this.tubs.values()].flatMap(({ grip, hat }) => (hat.loose?.cling ? [{ along: GRIPS[grip], k: hat.loose.k }] : []));
  }
  /** Pulls what's near toward the mouth, harder the nearer it is. What another phone is still throwing has to get there first. */
  private pull() {
    const m = this.mouth;
    if (!m) return;
    this.litter.pull(m, SUCKS * this.size, GULP * this.size);
    for (const b of this.bits) {
      if (b.held || b.going || b.beak || b.to !== null) continue;
      const dx = m.x - b.x, dy = m.y - b.y, far = Math.hypot(dx, dy) || 1;
      if (far < GULP * this.size) {
        this.gulp(b);
        continue;
      }
      if (far > SUCKS * this.size) continue;
      const speed = 320 + 800 * (1 - far / (SUCKS * this.size));
      // Like one the page has bounced, it goes past the ticket and the boxes on its way.
      Object.assign(b, { vx: (dx / far) * speed, vy: (dy / far) * speed, on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: false });
    }
  }
  /** How small a piece has got on its way in, or on its way to somebody who's far off. */
  private shrunk(b: Bit) {
    const far = b.thrown && this.farOff ? this.tubs.get(this.farOff) : undefined;
    if (far) {
      const [x, y] = this.at(far, 60, 70);
      return clamp(Math.hypot(b.x - x, b.y - y) / (120 * this.size), 0.45, 1);
    }
    return this.mouth ? clamp(Math.hypot(this.mouth.x - b.x, this.mouth.y - b.y) / (SUCKS * this.size), 0.45, 1) : 1;
  }
  // ===== The other tools (tools.ts) =====

  /** Whatever tool is in a hand or in the air, which everyone watches. */
  tool: { x: number; y: number } | null = null;
  /** What's in the scoop, from the first one in. */
  load: Pick<Bit, "popped" | "half" | "flavor" | "drawn" | "from">[] = [];
  /** When something last left the scoop, so it doesn't pick that straight up again, and when it was last dipped into a box. */
  private emptied = -9;
  private dipped = -9;
  /** For each box, when the duster last took something off it, how long it has tickled its face, and when that last made it sneeze. */
  private dusted = new Map<string, { off: number; tickle: number; sneezed: number }>();
  /** When the paddle last hit each piece. */
  private batted = new Map<number, number>();
  /** Loose, and not on its way to anybody from another phone. */
  private free = (b: Bit) => !b.held && !b.going && !b.beak && b.to === null;
  /** Whose boxes are here, or within `r` pixels of it. */
  under(x: number, y: number, r: number): string[] {
    return [...this.tubs.values()].filter((t) => {
      const [u, v] = this.on(t, x, y), near = r / (t.spot.k || 1);
      return !!t.spot.k && Math.abs(u - 60) < halfOf(t.body) + near && v > -near && v < 143 + near;
    }).map((t) => t.id);
  }

  // ----- The scoop

  private take(b: Bit) {
    this.load = [...this.load, { popped: b.popped, half: b.half, flavor: b.flavor, drawn: b.drawn, from: b.from }];
    this.crumbs(b, 1);
    this.remove(b);
  }
  /** The scoop goes from one place to another, and takes what it comes to. An empty one can be dipped into a box. */
  scoop(x: number, y: number, wasX: number, wasY: number) {
    this.tool = { x, y };
    if (this.clock - this.emptied < 0.45) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - wasX, y - wasY) / 12));
    for (const b of this.bits.filter(this.free)) {
      if (this.load.length >= HEAPED.length) break;
      for (let i = 1; i <= steps; i++) {
        const dx = b.x - (wasX + ((x - wasX) * i) / steps), dy = b.y - (wasY + ((y - wasY) * i) / steps);
        if (Math.abs(dx) > 34 || dy < -26 || dy > 24) continue;
        this.take(b);
        break;
      }
    }
    if ((this.load.length && this.clock - this.dipped > 0.6) || this.load.length >= DIPS || this.clock - this.emptied < 0.9) return;
    for (const t of this.tubs.values()) {
      if (!t.spot.k || t.mood === "out") continue;
      const [u, v] = this.on(t, x, y);
      if (Math.abs(u - 60) > 36 || v > 72 || v < t.pile.rest(u, 6) + 4) continue;
      if (!this.load.length) this.dipped = this.clock;
      if (this.clock - this.dipped < this.load.length * 0.05) return;
      const p = t.pile.nearest(u, v - 20), b = p && this.pluck(t, p.id);
      if (!b) return;
      t.squashV += 2.5;
      return this.take(b);
    }
  }
  /** One that was in the scoop is loose again, here. */
  private outOf(p: Toss["load"][number], x: number, y: number): Bit {
    return Object.assign(this.add(p.popped, p.flavor, x, y), { half: p.half, drawn: p.drawn, from: p.from });
  }
  /** Everything in it at once, as fast as it was swung. */
  fling(x: number, y: number, vx: number, vy: number) {
    const { load } = this;
    [this.emptied, this.load, this.stale] = [this.clock, [], true];
    if (this.still) return;
    // A hand that swings is past who it was meant for by the time it lets go, so that's who it hits.
    const near = this.tubs.get(this.under(x, y, 0)[0]);
    load.forEach((p, i) => {
      const b = this.outOf(p, x + this.between(-20, 20), y - 4 - i * 2.5), k = this.between(0.72, 1.12);
      this.launch(b, vx * k + this.between(-110, 110), vy * k + this.between(-130, 60));
      if (!near) return;
      this.mark(near, b);
      this.front(near, b, b.vx, b.vy);
    });
  }
  /** One piece leaves the scoop by itself, because that stopped and the piece didn't (`Scoopful`). */
  leaves({ i, x, y, vx, vy }: Out) {
    const p = this.load[i];
    [this.emptied, this.load, this.stale] = [this.clock, this.load.filter((_, j) => j !== i), true];
    if (this.still) return;
    const b = this.outOf(p, x, y), f = Math.min(1, FASTEST / (Math.hypot(vx, vy) || 1));
    this.launch(b, vx * f + this.between(-60, 60), vy * f + this.between(-60, 30));
    // The scoop is in front of everyone, so whoever it's in front of is behind the piece as well.
    b.past = this.under(x, y, 0)[0] ?? null;
  }
  /** Tips one piece out. Answers whether there are more. */
  tip(x: number, y: number): boolean {
    const [p, ...rest] = this.load;
    if (!p) return false;
    [this.emptied, this.load, this.stale] = [this.clock, rest, true];
    if (this.still) return rest.length > 0;
    const b = this.outOf(p, x + this.between(-9, 9), y + this.between(4, 14));
    this.launch(b, this.between(-35, 35), this.between(60, 150));
    // In front of a box it falls past that, and above one it falls in.
    b.past = this.under(b.x, b.y, 0).find((id) => this.on(this.tubs.get(id)!, b.x, b.y)[1] > 50) ?? null;
    return rest.length > 0;
  }

  // ----- The duster

  /** It's here, going this fast: it brushes along what's loose, takes what has landed off a box, and tickles a face. */
  brush(x: number, y: number, vx: number, vy: number, dt: number) {
    this.tool = { x, y };
    const fast = Math.hypot(vx, vy), way = Math.sign(vx) || 1;
    if (fast > 110) for (const b of this.bits.filter(this.free)) {
      if (Math.hypot(b.x - x, b.y - y) > 30 * this.size + this.radius(b) || b.thrown) continue;
      const along = clamp(vx * 0.6, -520, 520);
      if (Math.abs(b.vx) < Math.abs(along) || Math.sign(b.vx) !== way) b.vx = along + this.between(-40, 40);
      Object.assign(b, { vy: Math.min(b.vy, -this.between(50, 190)), spin: way * this.between(3, 10), on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: false });
    }
    for (const t of this.tubs.values()) {
      if (!t.spot.k) continue;
      const [u, v] = this.on(t, x, y), d = this.dusted.get(t.id) ?? { off: -9, tickle: 0, sneezed: -9 }, far = (p: Piece) => Math.hypot(p.x - u, p.y - v);
      this.dusted.set(t.id, d);
      const extra = fast > 90 && this.clock - d.off > 0.07 && t.pile.extra.filter((p) => far(p) < 46).sort((a, b) => far(a) - far(b))[0], b = extra && this.pluck(t, extra.id);
      if (b) {
        [b.x, b.y] = this.drawnAt(t, extra.x, extra.y);
        Object.assign(b, { vx: way * this.between(130, 330) + vx * 0.15, vy: -this.between(200, 380), spin: way * this.between(6, 14), jolted: true, since: this.clock });
        [d.off, t.ouchTill, t.growAt] = [this.clock, 0, this.clock + 1.1];
        this.crumbs(b, 2);
      }
      if (Math.hypot(u - 60, (v - 102) * 0.9) > 34 || this.clock - d.sneezed < LEFT_ALONE || fast < 60) {
        d.tickle = Math.max(0, d.tickle - dt * 0.7);
        continue;
      }
      d.tickle += dt;
      if (!this.still) t.rockV += Math.sin(this.clock * 34) * 60 * dt;
      if (d.tickle > 0.18) t.aweTill = this.clock + 0.12;
      if (d.tickle < TICKLED) continue;
      [d.tickle, d.sneezed] = [0, this.clock];
      this.tickle(t.id, u > 60 ? -1 : 1);
      this.hooks.tickled?.(t.id);
    }
  }
  /** They sneeze, because of a duster here or on another phone. Only somebody who's in has popcorn to sneeze out. */
  tickle(id: string, side: -1 | 1 = this.between(0, 1) < 0.5 ? -1 : 1) {
    const t = this.tubs.get(id);
    if (!t) return;
    t.aweTill = 0;
    if (t.mood === "in" && !this.still) return this.hooks.achoo?.(id, side);
    this.hooks.word?.(...this.at(t, 60 + side * 30, 40), "Achoo!", 1.6);
    if (this.still) return;
    [t.squashV, t.rockV, t.ouchTill] = [t.squashV + 9, t.rockV + side * 3, this.clock + 0.5];
    t.hat.nudge(side * 2.6);
  }

  // ----- The paddle

  /** It goes from one place to another: what it meets is hit, whoever threw it, and it's a throw of yours from then on. Answers whether it hit anything. */
  bat(x: number, y: number, wasX: number, wasY: number, vx: number, vy: number): boolean {
    this.tool = { x, y };
    const swing = Math.hypot(vx, vy), steps = Math.max(1, Math.ceil(Math.hypot(x - wasX, y - wasY) / 10));
    for (const id of this.batted.keys()) if (!this.bits.some((b) => b.id === id)) this.batted.delete(id);
    let any = false;
    for (const b of this.bits) {
      // Like a blade, it leaves alone what's on its way to somebody else, because that's where it went on the phone it was thrown on.
      const mine = b.to === null || !!this.tubs.get(b.to)?.me;
      if (b.held || b.going || b.beak || !mine || (swing < 150 && Math.hypot(b.vx, b.vy) < 150) || this.clock - (this.batted.get(b.id) ?? -9) < 0.14) continue;
      const need = 27 + this.radius(b);
      for (let i = 0; i <= steps; i++) {
        const px = wasX + ((x - wasX) * i) / steps, py = wasY + ((y - wasY) * i) / steps;
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 1;
        if (d > need) continue;
        // Off its edge as anything would bounce, but mostly the way it was swung, or nobody could aim.
        const s = Math.min(1, swing / 500), [ux, uy] = swing ? [vx / swing, vy / swing] : [0, 0];
        let [nx, ny] = [(dx / d) * (1 - s * 0.7) + ux * s * 0.7, (dy / d) * (1 - s * 0.7) + uy * s * 0.7];
        const n = Math.hypot(nx, ny) || 1;
        [nx, ny] = [nx / n, ny / n];
        const into = -((b.vx - vx) * nx + (b.vy - vy) * ny);
        if (into <= 0) break;
        [b.vx, b.vy] = [b.vx + nx * into * 1.75, b.vy + ny * into * 1.75 - 60];
        const f = Math.min(1, FASTEST / (Math.hypot(b.vx, b.vy) || 1));
        [b.x, b.y] = [px + (dx / d) * need, py + (dy / d) * need];
        // Kept off whoever it was on its way to. Whoever it's in front of right now is behind it, as when it leaves the scoop.
        Object.assign(b, { vx: b.vx * f, vy: b.vy * f, spin: clamp(b.vx * 0.02, -22, 22), to: null, of: null, aims: [], on: null, past: this.under(b.x, b.y, 0)[0] ?? null, bounced: null, tried: [], cutBy: null, calm: 0, awake: 0, thrown: true, jolted: false, up: false, since: this.clock, hitAt: -9, wasX: b.x, wasY: b.y });
        if (ripe(b) && into > 700) this.pop(b);
        else this.crumbs(b, into > 500 ? 3 : 1);
        this.batted.set(b.id, this.clock);
        any = true;
        break;
      }
    }
    return any;
  }

  // ----- Throwing one

  /**
   * A tool that was thrown here has got to this place, going this fast. It pushes loose popcorn out of its way, and bounces off each box once, which
   * `had` keeps. Answers how fast it goes on from a box it hit.
   */
  strike(tool: ToolId, x: number, y: number, r: number, vx: number, vy: number, had: Set<string>): [vx: number, vy: number] | null {
    const fast = Math.hypot(vx, vy);
    if (fast > 160) for (const b of this.bits.filter(this.free)) {
      const dx = b.x - x, dy = b.y - y;
      if (Math.hypot(dx, dy) > r + this.radius(b) || dx * vx + dy * vy < 0 || b.thrown) continue;
      Object.assign(b, { vx: clamp(vx * 0.5, -700, 700) + this.between(-90, 90), vy: -this.between(90, 160 + fast * 0.25), spin: this.between(-12, 12), on: null, calm: 0, awake: 0, thrown: false, jolted: true, up: false });
    }
    if (fast < BONKS) return null;
    for (const t of this.tubs.values()) {
      if (!t.spot.k || had.has(t.id)) continue;
      const [u, v] = this.on(t, x, y), half = halfOf(t.body), top = t.mood === "out" ? LID : Math.min(RIM, t.pile.rest(60, 8));
      const dx = u - clamp(u, 60 - half, 60 + half), dy = v - clamp(v, top, 143), d = Math.hypot(dx, dy), hat = t.hat.touch(x, y, r, this.hatAt(t).at, t.spot.k);
      if (!hat && d > r / t.spot.k) continue;
      had.add(t.id);
      const [nx, ny] = hat ? [hat.nx, hat.ny] : d ? [dx / d, dy / d] : [-vx / fast, -vy / fast];
      if (this.bonk(t, x, y, vx, vy, true)) this.hooks.bonked?.(t.id, tool, { x: u, y: v, vx, vy });
      const into = Math.max(0, -(vx * nx + vy * ny));
      return [vx + nx * into * 1.45, vy + ny * into * 1.45 - 90];
    }
    return null;
  }
  /** A blade or an umbrella that's up keeps something that isn't popcorn off somebody. Whether one did. */
  wards(t: Tub, x: number, y: number): boolean {
    if (t.act?.trick === "umbrella") [t.shade.dent, t.squashV] = [0.8, t.squashV + 3];
    else if (t.act?.trick === "sword") this.slash(t, this.on(t, x, y), 0);
    else return false;
    return true;
  }
  /** A tool or a baguette hits somebody, unless a blade or an umbrella that's up keeps it off them. `here` is when it was thrown on this phone. Answers whether it did. */
  bonk(t: Tub, x: number, y: number, vx: number, vy: number, here: boolean): boolean {
    if (this.wards(t, x, y)) return false;
    const fast = Math.hypot(vx, vy), way = Math.sign(vx) || 1, { at, turn } = this.hatAt(t);
    t.squashV += 3 + Math.min(6, fast * 0.005);
    t.rockV += clamp(vx * 0.01, -8, 8);
    t.ouchTill = this.clock + 0.5;
    const off = fast > KNOCKS && t.hat.knock(at, turn, t.spot.k, [vx * 0.25 + way * this.between(20, 90), -this.between(440, 600), way * this.between(5, 10)]);
    if (off) this.stale = true;
    if (off && t.hat.flies) this.molt(t);
    if (off && (here || t.me)) this.feel(THUMP);
    else if (t.me) this.feel(hitTap(fast));
    if (fast > KNOCKS && t.mood === "in") this.hop(t.id);
    this.hooks.crumbs?.(x, y, 3);
    this.hooks.word?.(x, y - 10, "Bonk!");
    return true;
  }
  /**
   * A tool that was thrown on another phone and hit somebody there. It flies out of the box of whoever threw it, `by`, or in from the side when that isn't
   * on this screen. Afterwards it goes back there. One that's still on its way to somebody goes on from them.
   */
  bring(tool: ToolId, by: string | null, to: string, hit: Omit<Hit, "row">) {
    const t = this.tubs.get(to), v = TOOLS.indexOf(tool), from = by === null ? undefined : this.tubs.get(by), aim: Aim = { to, hit, blocked: false, caught: false, left: 0 };
    if (!t || this.still) return;
    const had = this.props.find((p) => p.kind === "tool" && p.v === v && p.on === by && p.doing !== "goes");
    if (had?.aims.length) return void had.aims.push(aim);
    const [over, top] = this.at(t, 60, -40), [x, y] = from ? this.at(from, 60, 60) : [over < this.room.w / 2 ? this.room.w + 60 : -60, top];
    if (from && !had) from.squashV += 4;
    this.toNext(Object.assign(had ?? this.prop({ kind: "tool", v, x, y, on: by }), { aims: [aim] }));
  }
  private toNext(p: Prop) {
    const [{ to, hit }] = p.aims, t = this.tubs.get(to);
    if (!t) return void Object.assign(p, { aims: [], doing: "down" });
    [p.doing, p.since, p.from, p.to] = ["up", this.clock, [p.x, p.y], this.at(t, hit.x, hit.y)];
    p.takes = clamp(Math.hypot(p.to[0] - p.x, p.to[1] - p.y) / (Math.hypot(hit.vx, hit.vy) || 1), 0.34, 0.75);
    p.spin = (Math.sign(p.to[0] - p.x) || 1) * 11;
  }
  private moveTool(p: Prop, dt: number) {
    const s = this.clock - p.since, { floor, w } = this.room, { size, rest } = SHAPES[TOOLS[p.v]], flat = (rest * Math.PI) / 180;
    if (p.doing === "up") {
      const q = clamp(s / p.takes, 0, 1), far = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      p.turn += p.spin * dt;
      [p.x, p.y] = [p.from[0] + (p.to[0] - p.from[0]) * q, p.from[1] + (p.to[1] - p.from[1]) * q - (20 + far * 0.16) * 4 * q * (1 - q)];
      if (q < 1) return;
      const [{ to, hit }, ...more] = p.aims, t = this.tubs.get(to), way = Math.sign(p.to[0] - p.from[0]) || 1, vx = Math.abs(hit.vx) * way;
      if (t) this.bonk(t, p.x, p.y, vx, hit.vy, false);
      Object.assign(p, { aims: more, doing: "down", vx: -vx * 0.35, vy: Math.min(-180, -Math.abs(hit.vy) * 0.3), spin: -p.spin * 0.8 });
      if (more.length) this.toNext(p);
      return;
    }
    if (p.doing === "pours") return;
    if (p.doing === "down") {
      const half = Math.min(w / 2, size[0]), low = floor - (size[1] + BELOW) / 2;
      p.vy += GRAVITY * dt;
      [p.x, p.y, p.turn] = [p.x + p.vx * dt, p.y + p.vy * dt, p.turn + p.spin * dt];
      if (p.x < half || p.x > w - half) [p.x, p.vx] = [clamp(p.x, half, w - half), -p.vx * 0.6];
      if (p.y < low) return;
      p.y = low;
      if (p.vy > 190) return void Object.assign(p, { vy: -p.vy * 0.38, vx: p.vx * 0.6, spin: p.spin * 0.5 });
      return void Object.assign(p, { doing: "lies", since: this.clock });
    }
    if (p.doing === "lies") {
      const turns = Math.round((p.turn - flat) / (Math.PI * 2)) * Math.PI * 2 + flat;
      p.turn += (turns - p.turn) * Math.min(1, dt * 12);
      if (s > TOOL_LIES) [p.doing, p.since, p.from] = ["goes", this.clock, [p.x, p.y]];
      return;
    }
    // Back to whoever threw it, as it goes back to the tray on their phone. Without their box here, it's only gone.
    const by = p.on === null ? undefined : this.tubs.get(p.on), q = clamp(s / TOOL_GOES, 0, 1);
    if (by) {
      const [x, y] = this.at(by, 60, 60);
      [p.x, p.y] = [p.from[0] + (x - p.from[0]) * q, p.from[1] + (y - p.from[1]) * q - 90 * 4 * q * (1 - q)];
      p.turn += dt * 10;
      p.size = 1 - q * 0.6;
    }
    p.left = 1 - q;
  }

  private tidy() {
    const many = this.bits.filter((b) => b.to === null).length + this.litter.lying.length;
    // Once it's been used, that's over unless there's still a mess.
    const out = this.mouth !== null || (this.cluttered && !this.used ? this.bits.length + this.litter.lying.length > 0 : many >= CLUTTER);
    if (this.mouth) this.used = true;
    else if (!out) this.used = false;
    if (out === this.cluttered) return;
    [this.cluttered, this.stale] = [out, true];
    if (!out) this.inside = [];
  }

  // ===== Hands =====

  /** A finger or the mouse goes down on a loose piece, or on somebody's heap. */
  press(pointer: number, x: number, y: number, at: number, touch: boolean, what: { bit: number } | { box: string } | { prop: number }) {
    // A finger can only come down again once it's up, so if nothing said it had lifted, what it was holding drops now.
    const old = this.hands.get(pointer);
    if (old) this.release(pointer, old.x, old.y, at, true);
    if ("prop" in what) return this.litter.press(pointer, x, y, at, touch, what.prop);
    const h: Hand = { x, y, fromX: x, fromY: y, downAt: at, trail: [[x, y, at]], touch, lift: 0, moved: false, quiet: 0, bit: null, home: null, tub: null, piece: 0 };
    if ("bit" in what) {
      const b = this.bits.find((o) => o.id === what.bit);
      if (!b || b.held) return;
      this.hold(h, b);
    } else {
      const t = this.tubs.get(what.box);
      const p = t?.pile.nearest(...this.on(t, x, y));
      if (!t || !p) return;
      h.tub = t;
      h.piece = p.id;
      t.tug = { id: p.id, dx: 0, dy: 0 };
    }
    this.hands.set(pointer, h);
  }
  /** A piece taken from popcorn that's only a picture, like on the way in. It goes straight into the hand. A tap throws it up, as a tap on a box does. */
  pick(pointer: number, x: number, y: number, at: number, touch: boolean, flavor: Flavor) {
    const b = this.add(true, flavor, x, y);
    this.press(pointer, x, y, at, touch, { bit: b.id });
    const h = this.hands.get(pointer);
    if (h) h.picked = true;
    this.crumbs(b, 3);
  }
  private hold(h: Hand, b: Bit) {
    h.bit = b;
    b.held = true;
    b.on = b.to = b.of = b.cutBy = b.bounced = null;
    b.aims = [];
    b.going = null;
    b.beak = false;
    b.tried = [];
    b.jolted = false;
    this.stale = true;
    this.stir();
  }
  private track(h: Finger, x: number, y: number, at: number) {
    [h.x, h.y, h.quiet] = [x, y, 0];
    h.trail.push([x, y, at]);
    while (h.trail.length > 2 && at - h.trail[0][2] > FLICK) h.trail.shift();
  }

  move(pointer: number, x: number, y: number, at: number) {
    if (this.litter.move(pointer, x, y, at)) return;
    const h = this.hands.get(pointer);
    if (!h) return;
    this.track(h, x, y, at);
    const dx = x - h.fromX, dy = y - h.fromY, far = Math.hypot(dx, dy);
    if (far > 7) h.moved = true;
    const t = h.tub;
    if (!t) return;
    if (far < TUG) {
      // It holds on at first, and the box leans with it.
      t.tug = { id: h.piece, dx: (dx * 0.6) / t.spot.k, dy: (dy * 0.6) / t.spot.k };
      [t.rock, t.rockV] = [clamp(dx * 0.012, -0.2, 0.2), 0];
      t.stale = true;
      return;
    }
    t.tug = null;
    h.tub = null;
    const b = this.pluck(t, h.piece);
    if (!b) return void this.hands.delete(pointer);
    t.rockV -= clamp(dx, -15, 15) * 0.35;
    t.squashV += 4;
    this.crumbs(b, 3);
    b.past = h.home = t.id;
    this.hold(h, b);
  }

  /** It's let go. `cut` is when the phone took over (a call, a swipe between apps), so nobody meant to throw. */
  release(pointer: number, x: number, y: number, at: number, cut = false) {
    if (this.litter.release(pointer, x, y, at, cut)) return;
    const h = this.hands.get(pointer);
    if (!h) return;
    this.hands.delete(pointer);
    if (h.tub) {
      h.tub.tug = null;
      h.tub.stale = true;
      if (!cut) this.hop(h.tub.id);
      return;
    }
    const b = h.bit!;
    b.held = false;
    this.stale = true;
    if (!cut && !h.moved && at - h.downAt < 300) {
      if (!h.picked) return this.eat(b);
      if (this.still) return this.remove(b);
      return this.launch(b, this.between(-160, 160), this.between(-760, -560));
    }
    this.track(h, x, y, at);
    const [vx, vy] = cut ? [0, 0] : this.pace(h, FLICK), fast = Math.hypot(vx, vy);
    if (fast < THROW || this.still) {
      const eater = [...this.tubs.values()].find((t) => this.fromMouth(t, b) < 30);
      if (eater) return this.feed(eater, b);
    }
    if (this.still) {
      const from = (b.past && this.tubs.get(b.past)) || null;
      const home = from?.pile.short ? from : [...this.tubs.values()].find((t) => t.pile.short);
      if (home) [home.growAt, home.emptied] = [0, false];
      return this.remove(b);
    }
    this.launch(b, vx, vy);
    const inFront = [...this.tubs.values()].find((t) => { const [u, v] = this.on(t, b.x, b.y); return u > 10 && u < 110 && v > 40 && v < 140; });
    // Let go in front of a box, it falls past it. Thrown there, it hits the front of the box and comes back off it.
    if (fast < THROW) b.past = inFront?.id ?? null;
    else if (inFront && inFront.id === b.past && inFront.id !== h.home) {
      this.mark(inFront, b);
      this.front(inFront, b, vx, vy);
    }
  }
  /** Thrown at the front of a box from right in front of it, it comes back off it. */
  private front(t: Tub, b: Bit, vx: number, vy: number) {
    this.smack(t, b, -Math.sign(vx), Math.max(200, Math.hypot(vx, vy)), vx, vy);
    Object.assign(b, { vx: vx * -0.35, vy: Math.min(vy * -0.35, -180), past: t.id, since: this.clock });
  }
  /** How fast a hand is going, over the last so many milliseconds. */
  private pace({ trail }: Finger, ms: number): [vx: number, vy: number] {
    const [x, y, at] = trail[trail.length - 1], from = trail.findLast((p) => at - p[2] >= ms) ?? trail[0], dt = Math.max(0.016, (at - from[2]) / 1000);
    const [vx, vy] = [(x - from[0]) / dt, (y - from[1]) / dt], f = Math.min(1, FASTEST / (Math.hypot(vx, vy) || 1));
    return [vx * f, vy * f];
  }
  private launch(b: Bit, vx: number, vy: number) {
    Object.assign(b, { vx, vy, spin: clamp(vx * 0.02, -22, 22), held: false, thrown: true, since: this.clock, awake: 0, calm: 0, hitAt: -9, shookAt: -9, wasX: b.x, wasY: b.y });
  }

  /**
   * What's in a hand follows it. Moved slowly, it goes in front of the boxes, so it can be taken to anyone. Swung, it hits the first
   * one it comes to and is knocked out of the hand: by the time a finger has let go of a hard throw, it's already past them.
   */
  private swing(pointer: number, h: Hand, b: Bit, x: number, y: number) {
    const [vx, vy] = this.pace(h, 14), far = Math.hypot(x - b.x, y - b.y);
    if (this.still || h.quiet > 0.05 || Math.hypot(vx, vy) < SWING) {
      [b.x, b.y] = [x, y];
      const inFront = (t: Tub) => this.reaches(t, b), was = b.past !== null && this.tubs.get(b.past);
      if (!was || !inFront(was)) [b.past, h.home] = [[...this.tubs.values()].find(inFront)?.id ?? null, null];
      return;
    }
    const steps = Math.ceil(far / 4), [dx, dy] = [(x - b.x) / steps, (y - b.y) / steps], { spin } = b;
    this.launch(b, vx, vy);
    for (let i = 0; i < steps; i++) {
      [b.wasX, b.wasY] = [b.x, b.y];
      b.x += dx;
      b.y += dy;
      for (const t of this.tubs.values()) {
        if (!this.keepOff(t, b) && !this.snap(t, b) && !this.meet(t, b)) continue;
        this.hands.delete(pointer);
        this.stale = true;
        return;
      }
    }
    Object.assign(b, { vx: 0, vy: 0, spin, held: true, thrown: false });
  }

  private fromMouth(t: Tub, b: Bit) {
    const [x, y] = this.at(t, ...MOUTH);
    return Math.hypot(b.x - x, b.y - y) / this.wide;
  }
  private feed(t: Tub, b: Bit) {
    if (t.mood !== "out") return this.swallow(t, b);
    // The lid is on, so it's a no.
    if (this.still) return this.remove(b);
    t.rockV += 7;
    t.ouchTill = this.clock + 0.4;
    Object.assign(b, { vx: this.between(-120, 120), vy: -260, past: t.id, since: this.clock, calm: 0 });
  }
  private swallow(t: Tub, b: Bit) {
    this.eat(b);
    t.chewTill = this.clock + 0.9;
    t.squashV += 3;
  }

  // ===== In the air =====

  /** Meets the hat on a box: it bounces off, and the hat wobbles, or comes off when it's hit hard. Answers whether it did. */
  private meetHat(t: Tub, b: Bit): boolean {
    if (b.bounced === t.id) return false;
    const { at, turn } = this.hatAt(t), { k } = t.spot;
    // It sinks in a little, as popcorn does in a heap.
    const hit = t.hat.touch(b.x, b.y, this.radius(b) * 0.7, at, k);
    if (!hit) return false;
    b.bounced = t.id;
    const { vx, vy, popped } = b, side = Math.sign(b.x - at[0]) || 1;
    const hard = this.bump(b, hit.nx, hit.ny, Math.min(hit.deep, 3));
    // A hat is soft, so popcorn that comes down on it only hops, and can still drop into the box.
    if (popped && vy > Math.abs(vx)) [b.vx, b.vy] = [vx * 0.25, -Math.min(230, vy * 0.35)];
    t.hat.nudge(clamp(-hit.nx * hard * 0.011 - side * hit.ny * hard * 0.004, -5, 5));
    t.squashV += clamp(-hit.ny * hard * 0.004, 0, 5);
    if (hard < 160) return true;
    t.rockV += clamp(-hit.nx * hard * 0.006, -5, 5);
    t.ouchTill = this.clock + 0.4;
    this.struck(t, b);
    this.shake(t, b, vx, vy);
    b.to = null;
    if (Math.hypot(vx, vy) > KNOCK && hard > KNOCK / 2 && t.hat.knock(at, turn, k, [vx * 0.4 + this.between(-90, 90), Math.min(0, vy * 0.2) - this.between(420, 560), (Math.sign(vx) || -side) * this.between(5, 11)])) {
      this.crumbs(b, 3);
      this.lost(t, b);
    }
    return true;
  }
  /** A hat has come off, and `b` is the popcorn that did it, if it was popcorn. */
  private lost(t: Tub, b?: Bit) {
    this.stale = true;
    if (t.hat.flies) this.molt(t);
    if (t.me || b?.thrown) this.feel(THUMP, b);
  }
  /** A bird loses a few feathers. */
  private molt = ({ hat: { loose } }: Tub) => loose && !this.still && this.hooks.feathers?.(loose.x, loose.y);
  /** The last piece that was felt. */
  private felt: { piece: number | null; at: number; tap: Tap } = { piece: null, at: -9, tap: "soft" };
  /** Popcorn is felt. One piece can hit a box a few times in a moment, on its way between two that are side by side, and that's still one tap. */
  private feel(tap: Tap, b?: Bit) {
    const { felt } = this;
    if (b && felt.piece === b.id && this.clock - felt.at < 0.25 && !isStronger(tap, felt.tap)) return;
    this.felt = { piece: b?.id ?? null, at: this.clock, tap };
    this.hooks.feel?.(tap);
  }

  private struck(t: Tub, b: Bit) {
    if (t.me) this.feel(hitTap(Math.hypot(b.came.vx, b.came.vy)), b);
    // One that bounces off their hat and then lands in their box is one hit.
    if (b.thrown && this.clock - b.hitAt >= (b.bounced === t.id ? 9 : 0.5)) {
      b.hitAt = this.clock;
      this.hooks.hit?.(t.id, b, b.came);
    }
    // After everyone is told, because they're told that it was on fire.
    this.flames.hits(t, b);
  }

  /** Meets something that doesn't move. `nx` and `ny` point away from it, and `deep` is how far in it is. Answers how hard it hit. */
  private bump(b: Bit, nx: number, ny: number, deep: number): number {
    b.x += nx * deep;
    b.y += ny * deep;
    const into = -(b.vx * nx + b.vy * ny);
    if (into <= 0) return 0;
    // A kernel pops when it hits something hard enough.
    if (ripe(b) && into > 700) {
      this.pop(b);
      b.vx += nx * 200;
      return into;
    }
    const back = into * (1 + (into > 70 ? (b.popped ? 0.52 : 0.68) : 0));
    b.vx += back * nx;
    b.vy += back * ny;
    // It grips a little, and starts to roll.
    const ground = ny < -0.5, along = b.vx * -ny + b.vy * nx, lost = along * (ground ? 0.015 : 0.005);
    b.vx += ny * lost;
    b.vy -= nx * lost;
    b.spin += ((along / this.radius(b)) * (ground ? 1 : 0.3) - b.spin) * 0.2;
    return into;
  }

  private fly(dt: number) {
    const { w, floor, shelf } = this.room;
    for (const b of this.bits) {
      [b.wasX, b.wasY] = [b.x, b.y];
      if (b.held || b.going || b.beak || b.calm > 0.5) continue;
      const r = this.radius(b), slow = Math.exp(-dragOf(b) * dt);
      // The page goes by behind what's on the tabs, lying or bounced up, so the ticket and the boxes don't pick it up on their way past.
      const lying = b.jolted || (b.on === "floor" && Math.hypot(b.vx, b.vy) < 150);
      // Knocked away from there, it still starts in front of whoever that is.
      if (b.on === "floor" && !lying) b.past ??= this.under(b.x, b.y, 0)[0] ?? null;
      b.vx *= slow;
      b.vy = (b.vy + GRAVITY * dt) * slow;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      b.spin *= Math.exp(-0.6 * dt);
      b.on = null;
      for (const t of this.tubs.values()) if (this.deflect(t, b)) break;
      if ([...this.tubs.values()].some((t) => this.snap(t, b))) continue;
      if (!lying) this.meetTree(b);
      // Something on its way in starts outside the window, and comes past everyone else's box.
      const to = b.to !== null && this.tubs.get(b.to);
      if (to && b.aims.length) {
        b.aims[0].left -= dt;
        if (b.aims[0].left <= 0) this.arrived(b);
        continue;
      }
      b.aims = [];
      if (to) {
        this.meet(to, b);
        // Come to rest on their lid, it has got there.
        if (b.on === to.id) b.to = null;
        if (b.y < this.low(b)) continue;
      }
      b.to = null;
      if (b.x < r) this.bump(b, 1, 0, r - b.x);
      if (b.x > w - r) this.bump(b, -1, 0, b.x - w + r);
      if (b.y < r && b.vy < 0) this.bump(b, 0, 1, r - b.y);
      this.meetTray(b);
      if (b.y > this.low(b)) {
        this.bump(b, 0, -1, b.y - this.low(b));
        b.on = "floor";
      }
      // The ticket's top edge holds what falls on it, while there's room for it in the window. From below, pieces go straight past.
      if (!lying && shelf && shelf.y > r * 2 && shelf.y < floor - 20 && b.vy >= 0 && b.x > shelf.left && b.x < shelf.right && b.wasY + r <= shelf.y + 3 && b.y + r > shelf.y) {
        this.bump(b, 0, -1, b.y + r - shelf.y);
        b.on = "shelf";
      }
      if (!lying) (this.meetRoof(b), this.meetFire(b));
      if (!lying && b.awake < TIRED) for (const t of this.tubs.values()) if (this.meet(t, b)) break;
    }
    this.jostle();
    for (const b of this.bits) {
      if (b.held || b.going || b.beak || b.to !== null) continue;
      const r = this.radius(b);
      // Not in the middle of a bounce: one in a pile is pushed every way at once and hardly goes anywhere, so there it's only as
      // fast as it got. Popcorn is rough, so once it's slow it stops. Without this a deep pile never stops trembling.
      if (b.on !== null && Math.hypot(b.vx, b.vy) < 150) {
        const [vx, vy] = [(b.x - b.wasX) / dt, (b.y - b.wasY) / dt];
        if (Math.hypot(vx, vy) < Math.hypot(b.vx, b.vy)) [b.vx, b.vy] = [vx, vy];
        if (Math.hypot(b.vx, b.vy) < 60) [b.vx, b.vy, b.spin] = [b.vx * 0.9, b.vy * 0.9, b.spin * 0.9];
      }
      // Half a piece lies down on its flat side, or on its round one.
      if (b.half && b.on !== null && Math.hypot(b.vx, b.vy) < 150) {
        b.turn += (Math.round(b.turn / Math.PI - 0.5) * Math.PI + Math.PI / 2 - b.turn) * Math.min(1, dt * 16);
        b.spin *= 0.8;
      }
      const resting = b.on !== null && Math.hypot(b.vx, b.vy) < 34;
      b.calm = resting ? b.calm + dt : 0;
      if (b.awake < TIRED) b.awake = b.calm > 0.5 ? 0 : b.awake + dt;
      if (b.calm > 0.5) b.thrown = b.jolted = b.up = false;
      b.x = clamp(b.x, r, w - r);
      b.y = Math.min(b.y, this.low(b));
    }
  }

  /** Where a piece touches what stands in the tray's corner: which way is off it, and how far in it is. Less than 0 is how far away. */
  private onTray(b: Bit): { nx: number; ny: number; deep: number } | null {
    const { tray, floor } = this.room, need = this.radius(b) * this.reach, up = floor - b.y;
    if (!tray?.length || b.x + need < tray[0][0]) return null;
    let near = { nx: 0, ny: -1, deep: -Infinity };
    for (let i = 1; i < tray.length; i++) {
      const [[x, y], [endX, endY]] = [tray[i - 1], tray[i]], [w, h] = [endX - x, endY - y];
      // Behind it, the way out is up.
      if (b.x >= x && b.x < endX && up <= y + (h * (b.x - x)) / w) return { nx: 0, ny: -1, deep: need };
      const q = clamp(((b.x - x) * w + (up - y) * h) / (w * w + h * h), 0, 1), [dx, dy] = [b.x - x - w * q, up - y - h * q], d = Math.hypot(dx, dy) || 0.01;
      if (need - d > near.deep) near = { nx: dx / d, ny: -dy / d, deep: need - d };
    }
    return near;
  }
  /** How low a piece gets on what stands in the tray's corner, or null when it's beside all of it. At an end, half of one can hang over. */
  private ledge(b: Bit): number | null {
    const { tray, floor } = this.room, need = this.radius(b) * this.reach, top = tray?.length ? tallest(tray, b.x - need / 2, b.x + need / 2) : 0;
    return top > 0 ? floor - top - need : null;
  }
  /**
   * The tray's corner is a ledge: what lands on it stays there, as on the ticket (the owner's choice, 29 December 2026, over it rolling off to the left,
   * over tumbling off, and over moving the pull into the tabs). Only what runs into its side is turned back.
   */
  private meetTray(b: Bit) {
    if (!this.room.tray?.length) return;
    const line = this.ledge(b);
    // From above it's held up as the floor holds it, a little at a time, so one that a tool comes back under doesn't jump.
    const above = line !== null && b.wasY <= line + LEDGE_GIVE;
    if (above && b.y > line) {
      this.bump(b, 0, -1, Math.min(b.y - line, 4));
      b.on = "floor";
    }
    const at = this.onTray(b);
    // One that's up there can still be against the side of what's higher.
    if (at && at.deep > 0 && (!above || Math.abs(at.nx) > 0.9)) this.bump(b, at.nx, at.ny, Math.min(at.deep, 4));
  }

  /** Loose pieces push each other apart. */
  private jostle() {
    const loose = this.bits.filter((b) => !b.held && !b.going && !b.beak && b.to === null && b.awake < TIRED);
    const touching: [over: Bit, under: Bit][] = [];
    for (let i = 0; i < loose.length; i++) {
      for (let j = i + 1; j < loose.length; j++) {
        const p = loose[i], q = loose[j];
        if (p.calm > 0.5 && q.calm > 0.5) continue;
        const dx = q.x - p.x, dy = q.y - p.y, need = this.radius(p) + this.radius(q), d = Math.hypot(dx, dy) || 0.01;
        if (d >= need) continue;
        const nx = dx / d, ny = dy / d, half = Math.max(0, need - d - 0.3) / 2, closing = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        p.x -= nx * half;
        p.y -= ny * half;
        q.x += nx * half;
        q.y += ny * half;
        if (closing < 0) {
          const k = closing * (closing < -80 ? 0.675 : 0.5);
          p.vx += k * nx;
          p.vy += k * ny;
          q.vx -= k * nx;
          q.vy -= k * ny;
        }
        if (closing < -60) this.stir();
        touching.push(p.y > q.y ? [q, p] : [p, q]);
      }
    }
    // Resting on a piece is resting on whatever that one is on, from the bottom up.
    for (const [over, under] of touching.sort((a, b) => b[1].y - a[1].y)) over.on ??= under.on;
  }

  /** What sticks up out of a box, for something thrown to hit: its popcorn or kernels, and both ends of the rim. None when `b` is nowhere near. */
  private lumps(t: Tub, b: Bit): [x: number, y: number, r: number][] {
    const [u, v] = this.on(t, b.x, b.y), r = this.radius(b) / t.spot.k, half = halfOf(t.body);
    if (t.mood === "out" || u < -r || u > WIDE + r || v < -60 - r || v > RIM + 14 + r) return [];
    return [...t.pile.pieces.filter((p) => p.y < RIM).map((p): [number, number, number] => [...this.at(t, p.x, p.y), p.r * t.spot.k]), [...this.at(t, 60 - half, RIM), 0], [...this.at(t, 60 + half, RIM), 0]];
  }
  /** Whether it's near enough to a box to be in front of some of it. */
  private reaches(t: Tub, b: Bit): boolean {
    if (!t.spot.k) return false;
    const r = this.radius(b), half = halfOf(t.body), [left, over] = this.at(t, 60 - half, 8), [right, bottom] = this.at(t, 60 + half, 143);
    const top = t.hat.on ? Math.min(over, this.hatAt(t).at[1] - t.hat.size![1] * t.spot.k) : over;
    if (b.y < top - r || b.y > bottom + r) return false;
    return (b.x > left - r && b.x < right + r) || this.lumps(t, b).some(([x, y, s]) => Math.hypot(b.x - x, b.y - y) < r + s);
  }
  /** One going fast, or on its way up, hits what sticks out of a box. Answers whether it did. */
  private meetLumps(t: Tub, b: Bit): boolean {
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 200 || (b.vy > 0 && speed < SMACK && (speed < THROW || Math.abs(b.vx) < b.vy * 1.5))) return false;
    let nx = 0, ny = 0, deep = 0;
    // Popcorn gives a little, so it's hit a bit inside its edge.
    for (const [x, y, s] of this.lumps(t, b)) {
      const need = (this.radius(b) + s) * 0.85, d = Math.hypot(b.x - x, b.y - y) || 0.01;
      if (need - d > deep && b.vx * (b.x - x) + b.vy * (b.y - y) < 0) [nx, ny, deep] = [(b.x - x) / d, (b.y - y) / d, need - d];
    }
    if (!deep) return false;
    const { vx, vy } = b, hard = this.bump(b, nx, ny, deep);
    this.smack(t, b, nx, hard, vx, vy);
    if (hard > SMACK * 0.6 && t.mood === "in" && t.pile.pieces.length > 3) {
      // It knocks two more loose.
      for (let i = 0; i < 2; i++) {
        const p = t.pile.nearest(...this.on(t, b.x, b.y));
        const k = p && this.pluck(t, p.id);
        if (k) Object.assign(k, { vx: vx * 0.3 + this.between(-280, 280), vy: this.between(-720, -460), spin: this.between(-14, 14), past: t.id });
      }
    }
    return true;
  }
  /** A box is hit from the side `nx` points to, this hard, by a piece that was going `vx` and `vy`. */
  private smack(t: Tub, b: Bit, nx: number, hard: number, vx: number, vy: number) {
    if (hard <= 160) return;
    t.rockV += clamp(-nx * hard * 0.012, -9, 9);
    t.squashV += clamp(hard * 0.004, 0, 6);
    t.ouchTill = this.clock + 0.4;
    this.struck(t, b);
    this.shake(t, b, vx, vy);
    b.to = null;
  }

  private mark(t: Tub, b: Bit) {
    const [x, y] = this.on(t, b.x, b.y);
    b.came = { x, y, vx: b.vx, vy: b.vy, popped: b.popped };
  }
  /** A piece in the air meets a box, or doesn't. */
  private meet(t: Tub, b: Bit): boolean {
    if (!t.spot.k) return false;
    const r = this.radius(b), out = t.mood === "out", half = halfOf(t.body);
    const [left, rim] = this.at(t, 60 - half, RIM), [right, bottom] = this.at(t, 60 + half, 143);
    const top = out ? this.at(t, 0, LID)[1] : rim;
    if (b.past === t.id) {
      if (!this.reaches(t, b) && (b.y > rim || this.clock - b.since > 0.05)) b.past = null;
      return false;
    }
    this.mark(t, b);
    if (this.meetHat(t, b) || this.meetLumps(t, b)) return true;
    if (b.x < left - r || b.x > right + r || b.y > bottom + r) return false;
    const [x] = this.on(t, b.x, 0);
    const rests = t.pile.rest(x, 8), pile = t.mood === "in" ? this.at(t, 0, rests)[1] : rim;
    // Popcorn hangs over the sides of a narrow one, and catches what falls on it there for as long as it's there.
    const over = t.mood === "in" && rests < t.pile.rest(x, 8, []) ? tuckOf(t.body) * t.spot.k : 0;
    if (!out && b.vy > 0 && b.x > left - over + 4 && b.x < right + over - 4 && b.y + r * 0.4 > pile && b.wasY < rim) {
      this.struck(t, b);
      this.shake(t, b, b.vx, b.vy);
      this.into(t, b, x);
      return true;
    }
    if (b.y + r < top || (b.y < top && !out)) return false;
    // Against a side, the bottom or the lid, whichever is nearest.
    const sides: [deep: number, nx: number, ny: number][] = [[b.x + r - left, -1, 0], [right - b.x + r, 1, 0], [bottom - b.y + r, 0, 1]];
    if (out && top > r * 2) sides.push([b.y + r - top, 0, -1]);
    const [deep, nx, ny] = sides.sort((p, q) => p[0] - q[0])[0], { vx, vy } = b;
    const hard = this.bump(b, nx, ny, deep);
    if (ny === -1) b.on = t.id;
    this.smack(t, b, nx, hard, vx, vy);
    return true;
  }

  /** Down into a box, or onto its heap. */
  private into(t: Tub, b: Bit, x: number) {
    b.to = null;
    // Only somebody who's in has popcorn, so nothing thrown can make a box look like a yes. Their own kernel goes back where it was.
    if (t.mood === "wait" && ripe(b) && t.pile.short) {
      this.land(t, x, b.flavor);
      return this.remove(b);
    }
    if (t.mood === "wait" || !b.popped || b.half) return this.swallow(t, b);
    if (this.land(t, x, b.flavor)) {
      this.crumbs(b, 2);
      return this.remove(b);
    }
    Object.assign(b, { vx: b.vx + this.between(-160, 160), vy: -Math.abs(b.vy) * 0.5 - 80, past: t.id, since: this.clock });
  }

  // ===== Time =====

  /** Moves everything on by `dt` seconds. */
  tick(dt: number) {
    if (!this.paused) this.clock += dt;
    this.carryCrab(dt);
    this.litter.carry(dt);
    for (const [pointer, h] of this.hands) {
      const b = h.bit;
      h.quiet += dt;
      if (!b) continue;
      h.lift += ((h.touch ? 30 : 0) - h.lift) * Math.min(1, dt * 14);
      const x = clamp(h.x, 8, this.room.w - 8);
      b.turn += (x - b.x) * 0.02;
      this.swing(pointer, h, b, x, clamp(h.y - h.lift, 8, this.room.floor));
    }
    // Popcorn can still be moved about by hand, and stays where it's put.
    if (this.paused) {
      this.tidy();
      for (const t of this.tubs.values()) if (t.stale) this.draw(t);
      return;
    }
    const now = this.due.filter((d) => d.at <= this.clock);
    this.due = this.due.filter((d) => d.at > this.clock);
    for (const d of now) d.go();
    if (this.paused) return;
    this.tidyScenery();
    this.weather(dt);
    this.wind.tick(dt);
    this.flames.tick(dt);
    this.burn();
    this.homeward(dt);
    this.moveBirds(dt);
    this.topple();
    this.moveProps(dt);
    this.moveWalkers(dt);
    this.paris.tick(dt);
    this.bubbly.tick(dt);
    this.furniture.tick(dt);
    this.litter.tick(dt);
    for (let i = 0; i < 4; i++) {
      this.pull();
      this.fly(dt / 4);
    }
    this.tidy();
    for (const b of this.bits) {
      if (b.beak) continue;
      b.scale += ((b.held ? 1.18 : this.shrunk(b)) - b.scale) * Math.min(1, dt * 14);
      if (b.calm > 0.5 && !b.going && !this.propped(b)) b.calm = 0;
    }
    const { ground } = this;
    for (const t of this.tubs.values()) {
      this.moveTongue(t);
      this.moveTub(t, dt, ground);
    }
    this.moveTreeCrabs(dt, ground);
    this.moveGulls(dt);
  }

  /** Nothing is going to change until somebody touches something, so nobody has to call `tick`. */
  get settled(): boolean {
    if (this.paused) return !this.hands.size && !this.caught && !this.stale;
    if (this.stirring || this.flames.burning || this.paris.busy || this.bubbly.busy || this.furniture.busy || this.litter.busy || this.mouth || this.birds.length || this.gulls.length || this.props.length || this.walkers.length || this.lights.length || this.due.length || (this.gaze && this.clock < this.gaze.till)) return false;
    if (this.hands.size || this.bits.some((b) => b.held || b.going || b.beak || b.calm <= 0.5 || Math.abs(b.scale - 1) > 0.01)) return false;
    return [...this.tubs.values()].every(
      (t) =>
        !t.act && !t.lift && !t.stock.gone && !t.soakedTill && this.clock > Math.max(t.stock.back + 0.3, t.aweTill, t.loveTill, t.dizzyTill) && !t.puff.n && !t.puff.gone && Math.abs(t.puff.size - 1) + Math.abs(t.puff.v) < 0.02 && this.clock > t.scareTill &&
        !t.pile.short && !t.moving && t.hat.settled && !t.crabs.size && !t.fresh.size && this.clock > Math.max(t.ouchTill, t.chewTill) + 0.1 && Math.abs(t.rock) + Math.abs(t.rockV) + Math.abs(t.squash) + Math.abs(t.squashV) < 0.02,
    );
  }
}

/** How much the air slows a piece down. Popcorn is mostly air itself. */
/** Where a crab's feet are when its middle is at a place on the page, for the hat that it is once it's off. It's turned that many degrees, `k` is its own size, and `unit` is how many pixels one of the drawing's units is. */
function feetOf([x, y]: [number, number], degrees: number, k: number, unit: number): { at: [number, number]; turn: number } {
  const turn = (degrees * Math.PI) / 180, up = middleOf(sizeOf(k)) * unit;
  return { at: [x - Math.sin(turn) * up, y + Math.cos(turn) * up], turn };
}
/** A crab that's lying on something walks back toward its place. */
const sidle = (l: Loose, home: number, dt: number) => { if (l.on && !l.back) l.x += clamp(home - l.x, -SIDEWAYS * dt, SIDEWAYS * dt); };
/** A kernel that can still pop. One that has been cut can't. */
const ripe = (b: Bit) => !b.popped && !b.half;
const dragOf = (b: { popped: boolean }) => (b.popped ? 0.55 : 0.2);
