import { seeded } from "./seeded.ts";

// The race down the river in canoes, to be the first to get to a supply drop (the owner asked for it, 27 December 2026). This is the river, how a canoe goes, and who got there first. It knows nothing
// of the page or of a clock: seconds are always since the start, and web/src/river.tsx draws it.
//
// Every phone makes the same river from the race's number (`riverOf`). Only somebody's own phone moves their canoe, and the others are told where it is a few times a second (`Spot`), as only the phone
// popcorn was thrown on decides whether it hit. So two canoes that bump each move away on their own phone, and nobody is ever pushed by a phone that's behind.
//
// `x` is how far to the right of the middle of the river, `y` is how far down it, and a canoe's `turn` is in radians: 0 is straight on, and more is to the right.

/** How far down the river the drop is. */
export const FAR = 900;
/** How close a canoe has to get to it, and how far down the river any of them can go, which is right in front of it. */
const REACH = 13, STOPS = FAR - 8;
/** How much room a canoe takes up, from its middle. */
export const ROOM = 7.5;
/** The most canoes side by side at the start. The rest are in a row behind them. */
const ABREAST = 5;

/** A round rock, or a log that drifts from side to side: `long` is how far it goes to each side of its middle, and `sway` is how far that drifts, `pace` times in about 6 seconds. */
export interface Block { kind: "rock" | "log"; x: number; y: number; r: number; long: number; sway: number; pace: number }
/** Fast water, which carries a canoe along. */
export interface Rapid { x: number; from: number; to: number; half: number }
export interface River { blocks: Block[]; rapids: Rapid[]; drop: { x: number; y: number }; bends: number; wide: number }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const between = (random: () => number, a: number, b: number) => a + (b - a) * random();

/** Something every 50 or so: a rock or two with room to go between them, a log, or fast water. */
export function riverOf(seed: number): River {
  const random = seeded(seed), blocks: Block[] = [], rapids: Rapid[] = [], bends = random() * 6, wide = random() * 6, river = { blocks, rapids, drop: { x: between(random, -16, 16), y: FAR }, bends, wide };
  let last = "";
  const rock = (x: number, y: number, r: number) => blocks.push({ kind: "rock", x, y, r, long: 0, sway: 0, pace: 0 });
  for (let y = 100; y < FAR - 70; y += between(random, 50, 64)) {
    // Never the same twice over, so there's always something of each.
    const kinds = ["rock", "bank", "two", "log", "rapid", "rapid"].filter((k) => k !== last), kind = kinds[Math.floor(random() * kinds.length)], half = halfAt(river, y), way = random() < 0.5 ? -1 : 1;
    last = kind;
    // A canoe fits between any rock and the bank, or there's no gap there at all. With one that's too narrow, somebody would be stuck in it.
    const r = between(random, 6, 8), open = half - r - ROOM * 2 - 3;
    if (kind === "rapid") rapids.push({ x: between(random, -half + 16, half - 16), from: y - 20, to: y + 50, half: 11 });
    else if (kind === "log") blocks.push({ kind: "log", x: between(random, -8, 8), y, r: 3.5, long: 9, sway: between(random, 8, 13), pace: between(random, 0.7, 1.1) * way });
    else if (kind === "rock") rock(between(random, -open, open), y, r);
    else if (kind === "bank") rock(way * (half + 2), y, between(random, 20, 28));
    else rock(way * between(random, 17, open), y, r), rock(way * -between(random, 17, open), y + between(random, -8, 8), r);
  }
  return river;
}
/** How far it is from the middle of the river to its banks. It opens out where the drop is. */
export const halfAt = ({ wide }: Pick<River, "wide">, y: number) => 46 + 4 * Math.sin(y / 70 + wide) + 6 * clamp((y - FAR + 90) / 70, 0, 1);
/** Where a log's middle is. A rock stays put. */
export const blockAt = (b: Block, s: number) => b.x + b.sway * Math.sin(s * b.pace);
export const inRapid = (river: River, x: number, y: number) => river.rapids.some((r) => y > r.from && y < r.to && Math.abs(x - r.x) < r.half);

export interface Canoe {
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
}
/** Everyone starts side by side, in the order they came. */
export function lineUp(i: number, of: number): Canoe {
  const row = Math.floor(i / ABREAST), many = Math.min(ABREAST, of - row * ABREAST);
  return { x: ((i % ABREAST) - (many - 1) / 2) * Math.min(20, 76 / Math.max(1, many - 1)), y: row && -row * 18, turn: 0, speed: 0, spin: 0, side: 0, paddled: -9, hard: 0, bumped: -9 };
}

/** How long a paddle takes to come back around, in seconds. A stroke before that has less behind it, so an even rhythm beats tapping as fast as you can. */
export const STROKE = 0.3;
const PUSH = 7.6, TURNS = 1.15;
/** One stroke on the left (-1) or the right (1). It pushes the canoe on, and around to the other side. */
export function paddle(c: Canoe, side: -1 | 1, s: number): Canoe {
  const hard = clamp((s - c.paddled) / STROKE, 0.12, 1) ** 2;
  return { ...c, speed: c.speed + PUSH * hard, spin: c.spin - side * TURNS * hard, side, paddled: s, hard };
}

/** The river carries everything along at this, and fast water at that much more. */
const FLOW = 9, FAST = 24;
/** The most a canoe is ever turned, so nobody ends up going back. */
const MOST_TURN = 1.25;
/** `dt` seconds of the river, up to about a thirtieth. `others` are the canoes near this one. */
export function float(c: Canoe, river: River, s: number, dt: number, others: readonly Pick<Canoe, "x" | "y">[] = []): Canoe {
  let { x, y, turn, speed, spin, bumped } = c;
  turn = clamp(turn + spin * dt, -MOST_TURN, MOST_TURN) * Math.exp(-0.55 * dt);
  spin *= Math.exp(-3 * dt);
  speed *= Math.exp(-0.8 * dt);
  x += Math.sin(turn) * speed * dt;
  y += (Math.cos(turn) * speed + FLOW + (inRapid(river, x, y) ? FAST : 0)) * dt;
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
  for (const b of river.blocks) {
    if (Math.abs(b.y - y) > 30) continue;
    const at = blockAt(b, s), px = clamp(x, at - b.long, at + b.long), dx = x - px, dy = y - b.y, far = Math.hypot(dx, dy), room = b.r + ROOM;
    if (far >= room) continue;
    // One that's dead ahead goes around whichever side has more river.
    const side = Math.abs(dx) < 0.6 ? (at > 0 ? -1 : 1) * 0.35 : 0, nx = (dx + side * room) / (far || 1), ny = dy / (far || 1), n = Math.hypot(nx, ny) || 1;
    hit(nx / n, ny / n, room - far, 0.35);
    // The river carries it around, whichever way it's being paddled.
    x += Math.sign(nx) * 14 * dt;
    turn += Math.sign(nx) * 6 * dt;
  }
  for (const o of others) {
    const dx = x - o.x, dy = y - o.y, far = Math.hypot(dx, dy), room = ROOM * 2;
    if (far < room) hit(far ? dx / far : 1, far ? (dy / far) * 0.5 : 0, (room - far) * 0.5, 0.86);
  }
  const edge = halfAt(river, y) - ROOM;
  if (Math.abs(x) > edge) {
    const way = Math.sign(x);
    x = way * edge;
    // It scrapes along, and the river pulls it straight again.
    if (turn * way > 0) {
      if (turn * way * speed > 9 && s - bumped > 0.5) bumped = s;
      speed *= Math.exp(-1.6 * dt);
      turn *= Math.exp(-4 * dt);
    }
  }
  // Where the drop is, the water goes around it slowly and nobody can go past, so everyone gets there in the end.
  if (y > FAR - 26) {
    x += clamp(river.drop.x - x, -1, 1) * 10 * dt;
    turn *= Math.exp(-2 * dt);
  }
  if (y > STOPS) [y, speed] = [STOPS, speed * Math.exp(-4 * dt)];
  return { ...c, x, y, turn, speed, spin, bumped };
}
export const reached = (c: Pick<Canoe, "x" | "y">, river: River) => Math.hypot(c.x - river.drop.x, c.y - river.drop.y) < REACH;

// ===== Crabs =====

/** With nobody to race, there are crabs in the other canoes (over the others' popcornheads, because it would look as if they were there). */
export const CRABS = ["rusty", "spooky", "sandy"] as const;
/** How long each waits between strokes, and how far off it aims. The first is hard to beat. */
const SKILL = [[0.37, 3], [0.45, 7], [0.54, 12]] as const;
/** Which side to paddle on to get past what's coming, for a crab or anybody else who's pretend. `off` is how far off they aim. */
export function steer(c: Canoe, river: River, s: number, off = 0): -1 | 1 {
  const near = c.y > FAR - 75, edge = halfAt(river, c.y + 30) - ROOM - 2;
  let best = 0, least = Infinity;
  for (let x = -edge; x <= edge; x += 3) {
    let cost = Math.abs(x - c.x) * 0.5 + Math.abs(x) * 0.05;
    if (near) cost += Math.abs(x - river.drop.x) * 4;
    for (const b of river.blocks) {
      const dy = b.y - c.y;
      if (dy < -b.r || dy > 64 + b.r) continue;
      const at = blockAt(b, s + Math.max(0, dy) / 32), gap = Math.max(0, Math.abs(x - at) - b.long) - b.r - ROOM;
      if (gap < 4) cost += 20 + (4 - gap) * 5;
      // It would have to go through it to get there.
      if (dy < 40 && (at - x) * (at - c.x) < 0) cost += 60;
    }
    if (inRapid(river, x, c.y + 34)) cost -= 14;
    if (cost < least) [best, least] = [x, cost];
  }
  const want = Math.atan2(best + off - c.x, near ? Math.max(12, FAR - c.y) : 34);
  // Where it will have turned to once it stops turning.
  return c.turn + c.spin / 3 < want ? -1 : 1;
}
/** Where in the line each crab starts, with whoever is racing them (`ALONE`) between two of them. */
const crabAt = (i: number) => [1, 3, 0][i];
export const ALONE = 2;
export const EVERY = 0.05;
/** The whole way for one crab, worked out before the start: where it is every `EVERY` seconds, and when it gets there. */
export function crabRun(seed: number, i: number, of = CRABS.length + 1): { at: Canoe[]; took: number } {
  const river = riverOf(seed), random = seeded(seed + 101 * (i + 1)), [wait, off] = SKILL[i], at: Canoe[] = [];
  let c = lineUp(crabAt(i), of), next = 0.2 + random() * 0.3, aims = 0;
  for (let n = 0; n * EVERY < LONGEST / 1000; n++) {
    const s = n * EVERY;
    at.push(c);
    if (reached(c, river)) return { at, took: s };
    if (s >= next) {
      if (random() < 0.3) aims = between(random, -off, off);
      c = paddle(c, steer(c, river, s, aims), s);
      next = s + wait * between(random, 0.85, 1.2);
    }
    c = float(float(c, river, s, EVERY / 2), river, s + EVERY / 2, EVERY / 2);
  }
  return { at, took: LONGEST / 1000 };
}

// ===== Who's in it =====

/** Where somebody's canoe is, as the other phones are told. */
export type Spot = Pick<Canoe, "x" | "y" | "turn" | "speed" | "side" | "paddled" | "bumped"> & { /** When that was. */ s: number };
/** Where it is by now, going on as it was. After a second without hearing anything, it's only drifting. */
export function since({ x, y, turn, speed, s }: Spot, now: number): Pick<Canoe, "x" | "y" | "turn"> {
  const t = clamp(now - s, 0, 1);
  return { x: x + Math.sin(turn) * speed * t * (1 - t / 3), y: Math.min(STOPS, y + Math.cos(turn) * speed * t * (1 - t / 3) + FLOW * t), turn };
}

export interface Race {
  id: string;
  /** What the river is made from. */
  seed: number;
  /** Who's in it, in the order they came. */
  crew: string[];
  /** When it starts, or did, on the server's clock. Null while they wait for others. */
  startsAt: number | null;
  /** There are crabs in it, because it started with only one person. */
  crabs: boolean;
  got: Got | null;
}
/** Who got to the drop first, and how many seconds that took. For a crab, `by` is null and `crab` says which. */
export interface Got { by: string | null; crab: number | null; took: number }
/** What a phone at the river is sent: the race, or where somebody's canoe is. */
export type Heard = { race: Race } | { by: string; spot: Spot };

/** Long enough for "3, 2, 1" on a phone that hears about it late, in milliseconds. */
export const COUNT = 4000;
/** Nobody takes longer than this, in milliseconds. It takes about 100 seconds without paddling at all. */
export const LONGEST = 150_000;
/** Nobody gets there sooner, in seconds. */
export const SOONEST = 12;

export const waiting = (seed: number, id: string, crew: string[]): Race => ({ id, seed, crew, startsAt: null, crabs: false, got: null });
/** Whether it's on, once it has been started and until somebody has got there. */
export const isOn = (r: Race, now: number) => r.startsAt !== null && !r.got && now < r.startsAt + LONGEST;
export const isOver = (r: Race, now: number) => r.startsAt !== null && !isOn(r, now);
export const start = (r: Race, now: number): Race => ({ ...r, startsAt: now + COUNT, crabs: r.crew.length === 1 });

/** What a phone says about where its own canoe is, or null when it makes no sense. */
export function readSpot(value: unknown): Spot | null {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const [x, y, turn, speed, paddled, bumped, s] = ([["x", 80], ["y", FAR + 10], ["turn", 2], ["speed", 200], ["paddled", 999], ["bumped", 999], ["s", 999]] as const).map(([k, most]) => (typeof v[k] === "number" && Number.isFinite(v[k]) ? Math.round(clamp(v[k], -most, most) * 1000) / 1000 : null));
  if (x === null || y === null || turn === null || speed === null || paddled === null || bumped === null || s === null || (v.side !== -1 && v.side !== 0 && v.side !== 1)) return null;
  return { x, y, turn, speed, side: v.side, paddled, bumped, s };
}
/** "1st", "2nd", "3rd", "11th". */
export function nth(n: number): string {
  const ends = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ends}`;
}
