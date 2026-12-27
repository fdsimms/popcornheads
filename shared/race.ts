import { seeded } from "./seeded.ts";

// The race out into the ocean, to be the first to get to a supply drop (the owner asked for it, 27 December 2026, and for the ocean, as it is on the show, over the river it was on at first). One person has the
// canoe, and starts on the beach with a paddle that's been tied together from scraps. Everyone else starts closer to the drop, on slow rafts with real paddles (the owner's choice, 27 December 2026, as it is on the
// show, over everyone having a canoe). This is the sea, how each of them goes, and who got there first. It knows nothing of the page or of a clock: seconds are always since the start, and web/src/sea.tsx draws it.
//
// Every phone makes the same sea from the race's number (`seaOf`). Only somebody's own phone moves what they're on, and the others are told where it is a few times a second (`Spot`), as only the phone
// popcorn was thrown on decides whether it hit. So two that bump each move away on their own phone, and nobody is ever pushed by a phone that's behind.
//
// `x` is how far to the right of the middle, `y` is how far out from the beach, and `turn` is in radians: 0 is straight out, and more is to the right.

/** How far out the drop is. */
export const FAR = 900;
/** How far out the rafts start. The canoe starts at 0, at the edge of the water. */
export const AHEAD = 300;
/** How close somebody has to get to it, and how far out any of them can go, which is right in front of it. */
const REACH = 13, STOPS = FAR - 8;
/** How much room a canoe or a raft takes up, from its middle. */
export const ROOM = 7.5;
/** How far to each side of the middle anybody can go. Past that, the water brings it back. */
export const HALF = 54;
/** The most rafts side by side at the start. The rest are in a row behind them. */
const ABREAST = 5;

/** A round rock, or a log that drifts from side to side: `long` is how far it goes to each side of its middle, and `sway` is how far that drifts, `pace` times in about 6 seconds. */
export interface Block { kind: "rock" | "log"; x: number; y: number; r: number; long: number; sway: number; pace: number }
/** Water that runs out to sea between the waves, and takes along whoever is in it. */
export interface Rip { x: number; from: number; to: number; half: number }
/** One of the waves, which come one after another for as long as anybody races: how far it is from where it would be if they were all evenly apart, and where it breaks, if it does. */
export interface Wave { off: number; x: number; half: number }
export interface Sea { blocks: Block[]; rips: Rip[]; waves: Wave[]; drop: { x: number; y: number } }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const between = (random: () => number, a: number, b: number) => a + (b - a) * random();
/** The waves start over after this many. */
const WAVES = 40;

/** Something every 60 or so: a rock or two with room to go between them, a log, or water that runs out to sea. */
export function seaOf(seed: number): Sea {
  const random = seeded(seed), blocks: Block[] = [], rips: Rip[] = [];
  let last = "";
  const rock = (x: number, y: number, r: number) => blocks.push({ kind: "rock", x, y, r, long: 0, sway: 0, pace: 0 });
  for (let y = 110; y < FAR - 70; y += between(random, 58, 74)) {
    // Nothing is on top of the rafts, or right in front of them.
    if (y > AHEAD - 75 && y < AHEAD + 70) y = AHEAD + 70;
    // Never the same twice over, so there's always something of each.
    const kinds = ["rock", "stack", "two", "log", "rip", "rip"].filter((k) => k !== last), kind = kinds[Math.floor(random() * kinds.length)], way = random() < 0.5 ? -1 : 1;
    last = kind;
    // Anybody fits past any rock on either side, but for a big one, which reaches further out than anybody can go. With a gap that's too narrow, somebody would be stuck in it.
    const r = between(random, 6, 8), open = HALF - r - ROOM * 2 - 3;
    if (kind === "rip") rips.push({ x: between(random, -HALF + 16, HALF - 16), from: y - 20, to: y + 50, half: 11 });
    else if (kind === "log") blocks.push({ kind: "log", x: between(random, -12, 12), y, r: 3.5, long: 9, sway: between(random, 8, 14), pace: between(random, 0.7, 1.1) * way });
    else if (kind === "rock") rock(between(random, -open, open), y, r);
    else if (kind === "stack") rock(way * (HALF + 9), y, between(random, 26, 33));
    else rock(way * between(random, 17, open), y, r), rock(way * -between(random, 17, open), y + between(random, -8, 8), r);
  }
  const waves = Array.from({ length: WAVES }, (_, i): Wave => ({ off: between(random, -14, 14), x: between(random, -34, 34), half: i % 4 === 3 ? 0 : between(random, 13, 25) }));
  return { blocks, rips, waves, drop: { x: between(random, -26, 26), y: FAR } };
}
/** Where a log's middle is. A rock stays put. */
export const blockAt = (b: Block, s: number) => b.x + b.sway * Math.sin(s * b.pace);
export const inRip = (sea: Sea, x: number, y: number) => sea.rips.some((r) => y > r.from && y < r.to && Math.abs(x - r.x) < r.half);

/** How far apart the waves are, how fast they come in, and how far in front of one and behind it somebody can feel it. */
const APART = 92, COMES = 11, CREST = 7;
/** The waves there are between two places, with a number for each that stays the same as it comes in. */
export function wavesIn(sea: Sea, s: number, from: number, to: number): (Wave & { n: number })[] {
  const all = [], first = Math.floor((from + s * COMES) / APART) - 1, last = Math.ceil((to + s * COMES) / APART) + 1;
  for (let n = first; n <= last; n++) all.push({ ...sea.waves[((n % WAVES) + WAVES) % WAVES], n });
  return all;
}
/** How far out it is at `x`, because none of them is quite straight. */
export const waveAt = (w: Wave & { n: number }, x: number, s: number) => w.n * APART + w.off - s * COMES + 3 * Math.sin(x / 26 + w.n * 2);
/** How white it is at `x`, from 0 to 1. It breaks in other places too, too far to the side for anybody to get there. */
export function whiteAt(w: Wave, x: number): number {
  const far = Math.abs(((((x - w.x) % 130) + 195) % 130) - 65);
  return w.half ? clamp((w.half + 3 - far) / 6, 0, 1) : 0;
}
/** What somebody is going over: how much of a wave is under it, from 0 to 1, and how white that is. */
export function over(sea: Sea, x: number, y: number, s: number): { up: number; white: number; n: number } | null {
  for (const w of wavesIn(sea, s, y - 20, y + 20)) {
    const far = Math.abs(y - waveAt(w, x, s));
    if (far < CREST) return { up: Math.cos((far / CREST) * (Math.PI / 2)), white: whiteAt(w, x), n: w.n };
  }
  return null;
}

export type Kind = "canoe" | "raft";
/** What somebody is on. */
export interface Craft {
  kind: Kind;
  x: number;
  y: number;
  turn: number;
  speed: number;
  /** How fast it's turning. */
  spin: number;
  /** Which side the last stroke was on, when that was, and how hard it was, from 0 to 1. */
  side: -1 | 0 | 1;
  paddled: number;
  hard: number;
  /** When it last ran into something. */
  bumped: number;
  /** How loose the canoe's paddle is, from 0 to 1, when it comes apart, and how many more taps it takes to tie it back together. A real one is always 0 and 0. */
  loose: number;
  apart: number;
}
const still = (kind: Kind, x: number, y: number): Craft => ({ kind, x, y, turn: 0, speed: 0, spin: 0, side: 0, paddled: -9, hard: 0, bumped: -9, loose: 0, apart: 0 });
export const CANOE_AT = still("canoe", 0, 0);
/** Where a raft starts, when it's the `i`th of that many: side by side. */
export function raftAt(i: number, of: number): Craft {
  const row = Math.floor(i / ABREAST), many = Math.min(ABREAST, of - row * ABREAST);
  return still("raft", ((i % ABREAST) - (many - 1) / 2) * 17, AHEAD - row * 18);
}

/** How long a paddle takes to come back around, in seconds. A stroke before that has less behind it, so an even rhythm beats tapping as fast as you can. */
export const STROKE = 0.3;
/** How far one stroke pushes each and turns it, how quickly each slows down by itself, and how much of its speed it keeps when it runs into something. */
const GOES: Record<Kind, { push: number; turns: number; slows: number; keeps: number }> = { canoe: { push: 8.4, turns: 1.15, slows: 0.8, keeps: 0.35 }, raft: { push: 6.2, turns: 1, slows: 1.4, keeps: 0.25 } };
/**
 * How many taps it takes to tie the canoe's paddle back together, and how much looser it gets with a whole stroke and with a bump. Tapping fast hardly loosens it, because that's how it's
 * fixed: whoever went on tapping like that had it come apart again right away, and it felt broken all the time.
 */
export const TIES = 5;
const LOOSENS = 0.022, JOLT = 0.06;
/** One stroke on the left (-1) or the right (1). It pushes them on, and around to the other side. With a paddle that's in pieces, it ties that back together instead, and the faster the better. */
export function paddle(c: Craft, side: -1 | 1, s: number): Craft {
  // The next time it holds for longer or not as long, which nobody can tell beforehand.
  if (c.apart) return { ...c, apart: c.apart - 1, loose: c.apart > 1 ? 1 : 0.25 * Math.abs(Math.sin(s * 91)), side: 0, paddled: s };
  const { push, turns } = GOES[c.kind], ready = clamp((s - c.paddled) / STROKE, 0.12, 1), hard = ready ** 2;
  const loose = c.kind === "raft" ? 0 : Math.min(1, c.loose + LOOSENS * hard), apart = loose === 1 ? TIES : 0;
  return { ...c, speed: c.speed + push * hard, spin: c.spin - side * turns * hard, side, paddled: s, hard, loose, apart };
}

/** The tide is going out and carries everything along at this, and where the water runs out to sea it's that much faster. */
const TIDE = 10.5, FAST = 24;
/** How hard a white wave pushes somebody back, and how much harder one that's side on. Together that's less than the tide and the wave's own pace, or it would take somebody back to the beach with it. */
const SHOVE = 3, SIDEWAYS = 9;
/** The most anybody is ever turned, so nobody ends up going back. */
const MOST_TURN = 1.25;
/** `dt` seconds at sea, up to about a thirtieth. `others` are those near this one. */
export function float(c: Craft, sea: Sea, s: number, dt: number, others: readonly Pick<Craft, "x" | "y">[] = []): Craft {
  const { slows, keeps: stays } = GOES[c.kind];
  let { x, y, turn, speed, spin, bumped } = c;
  turn = clamp(turn + spin * dt, -MOST_TURN, MOST_TURN) * Math.exp(-0.55 * dt);
  spin *= Math.exp(-3 * dt);
  speed *= Math.exp(-slows * dt);
  x += Math.sin(turn) * speed * dt;
  y += (Math.cos(turn) * speed + TIDE + (inRip(sea, x, y) ? FAST : 0)) * dt;
  /** Pushed that way, away from something. It only counts as a bump when it was going into it. */
  const hit = (nx: number, ny: number, deep: number, keeps: number) => {
    x += nx * deep;
    y += ny * deep;
    const into = -(Math.sin(turn) * nx + Math.cos(turn) * ny) * speed;
    if (into < 4) return;
    speed *= keeps;
    spin += clamp(nx, -1, 1) * 1.1;
    if (s - bumped > 0.5) bumped = s;
  };
  // A wave that isn't white only lifts it. A white one slows it down, and turns it even further when it isn't going straight at it.
  const wave = over(sea, x, y, s);
  if (wave?.white) {
    const side = Math.abs(Math.sin(turn)), k = wave.white * dt;
    y -= (SHOVE + SIDEWAYS * side) * k;
    speed *= Math.exp(-(0.4 + 4.5 * side ** 2) * k);
    turn = clamp(turn + Math.sign(turn) * 3 * side ** 2 * k, -MOST_TURN, MOST_TURN);
    if (side > 0.6 && wave.white > 0.5 && s - bumped > 0.5) bumped = s;
  }
  for (const b of sea.blocks) {
    if (Math.abs(b.y - y) > 42) continue;
    const at = blockAt(b, s), px = clamp(x, at - b.long, at + b.long), dx = x - px, dy = y - b.y, far = Math.hypot(dx, dy), room = b.r + ROOM;
    if (far >= room) continue;
    // One that's dead ahead goes around whichever side has more room.
    const side = Math.abs(dx) < 0.6 ? (at > 0 ? -1 : 1) * 0.35 : 0, nx = (dx + side * room) / (far || 1), ny = dy / (far || 1), n = Math.hypot(nx, ny) || 1;
    hit(nx / n, ny / n, room - far, stays);
    // The water carries it around, whichever way it's being paddled.
    x += Math.sign(nx) * 14 * dt;
    turn += Math.sign(nx) * 6 * dt;
  }
  for (const o of others) {
    const dx = x - o.x, dy = y - o.y, far = Math.hypot(dx, dy), room = ROOM * 2;
    if (far < room) hit(far ? dx / far : 1, far ? (dy / far) * 0.5 : 0, (room - far) * 0.5, 0.86);
  }
  const past = Math.abs(x) - (HALF - ROOM);
  if (past > 0) {
    const way = Math.sign(x);
    x -= way * Math.min(past, past * 3 * dt);
    if (turn * way > 0) turn *= Math.exp(-3 * dt);
    speed *= Math.exp(-1.3 * dt);
  }
  // Where the drop is, the water goes around it slowly and nobody can go past, so everyone gets there in the end.
  if (y > FAR - 26) {
    x += clamp(sea.drop.x - x, -1, 1) * 10 * dt;
    turn *= Math.exp(-2 * dt);
  }
  if (y > STOPS) [y, speed] = [STOPS, speed * Math.exp(-4 * dt)];
  const loose = c.kind === "canoe" && !c.apart && bumped !== c.bumped ? Math.min(0.99, c.loose + JOLT) : c.loose;
  return { ...c, x, y, turn, speed, spin, bumped, loose };
}
export const reached = (c: Pick<Craft, "x" | "y">, sea: Sea) => Math.hypot(c.x - sea.drop.x, c.y - sea.drop.y) < REACH;

// ===== Crabs =====

/** With nobody to race, there are crabs on the others (over the others' popcornheads, because it would look as if they were there). The first has the canoe when it isn't the person's turn. */
export const CRABS = ["rusty", "spooky", "sandy"] as const;
/** How long each waits between strokes, and how far off it aims. The first is hard to beat. */
const SKILL = [[0.36, 3], [0.42, 7], [0.5, 12]] as const;
/** Which side to paddle on to get past what's coming, for a crab or anybody else who's pretend. `off` is how far off they aim. */
export function steer(c: Craft, sea: Sea, s: number, off = 0): -1 | 1 {
  const near = c.y > FAR - 75, edge = HALF - ROOM - 2, waves = wavesIn(sea, s, c.y + 10, c.y + 60);
  let best = 0, least = Infinity;
  for (let x = -edge; x <= edge; x += 3) {
    let cost = Math.abs(x - c.x) * 0.5 + Math.abs(x) * 0.05;
    if (near) cost += Math.abs(x - sea.drop.x) * 4;
    for (const b of sea.blocks) {
      const dy = b.y - c.y;
      if (dy < -b.r || dy > 64 + b.r) continue;
      const at = blockAt(b, s + Math.max(0, dy) / 32), gap = Math.max(0, Math.abs(x - at) - b.long) - b.r - ROOM;
      if (gap < 4) cost += 20 + (4 - gap) * 5;
      // It would have to go through it to get there.
      if (dy < 40 && (at - x) * (at - c.x) < 0) cost += 60;
    }
    if (inRip(sea, x, c.y + 34)) cost -= 14;
    // Around the white part of the next wave, when that isn't far.
    for (const w of waves) { const y = waveAt(w, x, s); if (y > c.y + 6 && y < c.y + 56) cost += 9 * whiteAt(w, x); }
    if (cost < least) [best, least] = [x, cost];
  }
  const want = Math.atan2(best + off - c.x, near ? Math.max(12, FAR - c.y) : 34);
  // Where it will have turned to once it stops turning.
  return c.turn + c.spin / 3 < want ? -1 : 1;
}
/** Where each crab starts, with whoever is racing them (`ALONE`) between two of them when they aren't in the canoe. */
const crabAt = (i: number, canoe: boolean) => (canoe && !i ? CANOE_AT : raftAt(canoe ? [0, 0, 2][i] : [1, 0, 2][i], 3));
export const ALONE = raftAt(1, 3);
export const EVERY = 0.05;
/** The whole way for one crab, worked out before the start: where it is every `EVERY` seconds, and when it gets there. The first is in the canoe when that's theirs. */
export function crabRun(seed: number, i: number, canoe: boolean): { at: Craft[]; took: number } {
  const sea = seaOf(seed), random = seeded(seed + 101 * (i + 1)), [wait, off] = SKILL[i], at: Craft[] = [];
  let c = crabAt(i, canoe), next = 0.2 + random() * 0.3, aims = 0;
  for (let n = 0; n * EVERY < LONGEST / 1000; n++) {
    const s = n * EVERY;
    at.push(c);
    if (reached(c, sea)) return { at, took: s };
    if (s >= next) {
      if (random() < 0.3) aims = between(random, -off, off);
      c = paddle(c, steer(c, sea, s, aims), s);
      next = s + wait * between(random, 0.85, 1.2);
    }
    c = float(float(c, sea, s, EVERY / 2), sea, s + EVERY / 2, EVERY / 2);
  }
  return { at, took: LONGEST / 1000 };
}

// ===== Who's in it =====

/** Where somebody is, as the other phones are told. */
export type Spot = Pick<Craft, "x" | "y" | "turn" | "speed" | "side" | "paddled" | "bumped" | "loose" | "apart"> & { /** When that was. */ s: number };
/** Where that is by now, going on as it was. After a second without hearing anything, it's only drifting. */
export function since({ x, y, turn, speed, s }: Spot, now: number): Pick<Craft, "x" | "y" | "turn"> {
  const t = clamp(now - s, 0, 1);
  return { x: x + Math.sin(turn) * speed * t * (1 - t / 3), y: Math.min(STOPS, y + Math.cos(turn) * speed * t * (1 - t / 3) + TIDE * t), turn };
}

export interface Race {
  id: string;
  /** What the sea is made from. */
  seed: number;
  /** Who's in it, in the order they came. */
  crew: string[];
  /** Who has the canoe. It's null when the first crab does. */
  canoe: string | null;
  /** When it starts, or did, on the server's clock. Null while they wait for others. */
  startsAt: number | null;
  /** There are crabs in it, because it started with only one person. */
  crabs: boolean;
  got: Got | null;
}
/** Who got to the drop first, and how many seconds that took. For a crab, `by` is null and `crab` says which. */
export interface Got { by: string | null; crab: number | null; took: number }
/** What a phone at the beach is sent: the race, or where somebody is. */
export type Heard = { race: Race } | { by: string; spot: Spot };

/** Long enough for "3, 2, 1" on a phone that hears about it late, in milliseconds. */
export const COUNT = 4000;
/** Nobody takes longer than this, in milliseconds. It takes about 100 seconds without paddling at all. */
export const LONGEST = 150_000;
/** Nobody gets there sooner, in seconds. */
export const SOONEST = 12;

/** Who gets the canoe: whoever hasn't had it for the longest, so it's somebody else each time. Somebody by themselves takes turns with a crab. `had` is who has had it, the latest at the end. */
export function whoseTurn(crew: readonly string[], had: readonly (string | null)[]): string | null {
  const all: (string | null)[] = crew.length === 1 ? [crew[0], null] : [...crew], last = all.map((id) => had.lastIndexOf(id));
  return all[last.indexOf(Math.min(...last))] ?? null;
}
export const waiting = (seed: number, id: string, crew: string[], had: readonly (string | null)[]): Race => ({ id, seed, crew, canoe: whoseTurn(crew, had), startsAt: null, crabs: false, got: null });
/** With somebody else waiting too, or not anymore. */
export const withCrew = (r: Race, crew: string[], had: readonly (string | null)[]): Race => ({ ...r, crew, canoe: whoseTurn(crew, had) });
/** Whether it's on, once it has been started and until somebody has got there. */
export const isOn = (r: Race, now: number) => r.startsAt !== null && !r.got && now < r.startsAt + LONGEST;
export const isOver = (r: Race, now: number) => r.startsAt !== null && !isOn(r, now);
export const start = (r: Race, now: number): Race => ({ ...r, startsAt: now + COUNT, crabs: r.crew.length === 1 });

/** What a phone says about where its own person is, or null when it makes no sense. */
export function readSpot(value: unknown): Spot | null {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const [x, y, turn, speed, paddled, bumped, loose, apart, s] = ([["x", 80], ["y", FAR + 10], ["turn", 2], ["speed", 200], ["paddled", 999], ["bumped", 999], ["loose", 1], ["apart", TIES], ["s", 999]] as const).map(([k, most]) => (typeof v[k] === "number" && Number.isFinite(v[k]) ? Math.round(clamp(v[k], -most, most) * 1000) / 1000 : null));
  if (x === null || y === null || turn === null || speed === null || paddled === null || bumped === null || loose === null || apart === null || s === null || (v.side !== -1 && v.side !== 0 && v.side !== 1)) return null;
  return { x, y, turn, speed, side: v.side, paddled, bumped, loose, apart, s };
}
/** "1st", "2nd", "3rd", "11th". */
export function nth(n: number): string {
  const ends = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ends}`;
}
