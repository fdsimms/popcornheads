import { type Placed, TALL, type ThingId, WIDE, sizeAt, thingFor } from "./scenery.ts";

// Making a big thing of what's behind everyone when a new show starts (the owner asked for it, 27 December 2026). It's covered up on Now until each person
// unveils it on their own phone, over the whole screen (web/src/unveiling.tsx). In a place that has a way in drawn for it (WAYS, web/src/ways.ts) everyone goes
// in: for The Jungle they push through the leaves, for Paris they go through the apartment's tall doors, and look around as things come up. Everything else gets a curtain, which opens on the scenery, or on
// the show's picture while it has none (the owner's choice, 27 December 2026, over a sheet to pull off, and over the same curtain for every show).
//
// There's little there when a season starts, because most things are drawn as the group watches it. So how long it takes goes by how much there is, down to
// nothing at all, and whatever is put there later comes up on Now the first time each person sees it (`fresh`).
//
// This is what happens when, in seconds from the start. What it looks like is up to web/src/unveiling.tsx.

/** What I haven't seen yet of what's on now. */
export interface Unveil {
  /** All of it is still covered up. */
  covered: boolean;
  /** What has been put there since I looked. Empty while it's covered. */
  fresh: ThingId[];
}

export type Way = "in" | "curtain";
/** A part of the picture to look at, in its own units. */
export interface Part { left: number; right: number; top: number; foot: number }
export interface Stop extends Part {
  /** When whoever is looking has got there. */
  at: number;
  /** When they move on. */
  until: number;
  ids: ThingId[];
}
export interface Plan {
  /** When each box leaves the front row, to go in. With a curtain they stay in front of it. */
  leaves: number[];
  /** When the name comes up, and when it's gone again. */
  title: [number, number];
  opens: number;
  /** Where to look, one after the other. With a curtain it's all of it the whole time. */
  stops: Stop[];
  /** When each thing comes up. */
  up: ReadonlyMap<ThingId, number>;
  /** When everything is in view again. */
  back: number;
  /** When each box comes to stand in the scene. Empty with a curtain, which they never go behind. */
  inside: number[];
  cheers: number;
  /** When it goes back to where it is on Now, and when it's there. */
  shrinks: number;
  ends: number;
}

/** How long it takes to fill the screen, and to go back. */
export const GROWS = 0.65;
/** How long something takes to come up, before it does what it does when it's tapped. */
export const COMES_UP = 0.7;
/** How long it takes to look from one part to the next. */
const TURNS = 0.7;
/** The most parts to look at one by one. */
const MOST = 3;
/** With nothing there yet, they look around the place itself, from one side to the other. */
const BARE: readonly Part[] = [{ left: 40, right: 340, top: -400, foot: -110 }, { left: 430, right: 730, top: -400, foot: -110 }];
/** What it does when it's tapped isn't right for this: the lean-to would be lying on the ground. */
const STEADY: readonly ThingId[] = ["lean-to"];
export const showsOff = (id: ThingId) => !STEADY.includes(id);

/** What to look at one by one, from left to right, with as many things in each as in the others. */
export function partsOf(things: readonly Placed[]): (Part & { ids: ThingId[] })[] {
  if (!things.length) return BARE.map((b) => ({ ...b, ids: [] }));
  const row = [...things].sort((a, b) => a.x - b.x), many = Math.min(MOST, row.length);
  return Array.from({ length: many }, (_, i) => row.slice(Math.ceil((i * row.length) / many), Math.ceil(((i + 1) * row.length) / many))).map((group) => {
    const all = group.map((p) => { const { half, tall } = thingFor(p.id), k = sizeAt(p.y); return { left: p.x - half * k, right: p.x + half * k, top: p.y - tall * k, foot: p.y }; });
    return { ids: group.map((p) => p.id), left: Math.min(...all.map((a) => a.left)), right: Math.max(...all.map((a) => a.right)), top: Math.min(...all.map((a) => a.top)), foot: Math.max(...all.map((a) => a.foot)) };
  });
}

/** When each knock on a door comes, and how long everyone waits for all of them before going in. */
export const KNOCKS = [0.75, 1.2, 1.65] as const, KNOCKING = 1.6;
/** Everything that happens, for what's there and how many people there are. `waits` is how long nobody goes anywhere first, while there's knocking on the way in. */
export function planOf(way: Way, things: readonly Placed[], people: number, waits = 0): Plan {
  const each = (from: number, apart: number, all: number) => Array.from({ length: people }, (_, i) => from + i * Math.min(apart, all / people));
  const up = new Map<ThingId, number>();
  if (way === "curtain") {
    const opens = 3.05, row = [...things].sort((a, b) => a.x - b.x), apart = Math.min(0.35, 2.4 / Math.max(1, row.length));
    row.forEach((p, i) => up.set(p.id, opens + 0.9 + i * apart));
    const cheers = Math.max(opens + 1.3, ...[...up.values()].map((at) => at + COMES_UP + 0.4)), shrinks = cheers + 2;
    return { leaves: [], title: [1.05, shrinks - 0.55], opens, stops: [], up, back: opens, inside: [], cheers, shrinks, ends: shrinks + GROWS };
  }
  const opens = 2.95 + waits;
  let at = opens + 0.95;
  const stops = partsOf(things).map(({ ids, ...part }): Stop => {
    const from = at, until = from + (ids.length ? 1 + (ids.length - 1) * 0.3 : 0.35);
    ids.forEach((id, i) => up.set(id, from + i * 0.3));
    at = until + TURNS;
    return { ...part, ids, at: from, until };
  });
  const back = at + 0.2, inside = each(back - 0.4, 0.13, 0.8), cheers = back + 0.75, shrinks = cheers + 1.15;
  return { leaves: each(0.5 + waits, 0.17, 0.9), title: [1.45 + waits, opens], opens, stops, up, back, inside, cheers, shrinks, ends: shrinks + GROWS };
}

const between = (low: number, v: number, high: number) => Math.min(high, Math.max(low, v));
/** Where all of the picture goes for one part of it to be in the middle of a window, and how much bigger it gets. The window is never wider or taller than what's drawn. */
export function lookAt(part: Part, w: number, h: number, closer = 1): { x: number; y: number; z: number } {
  const k = Math.min(w / WIDE, h / TALL), z = between(1, Math.min((w * 0.9) / ((part.right - part.left) * k), (h * 0.5) / ((part.foot - part.top) * k)), 2.6) * closer;
  const x = w / 2 + ((part.left + part.right) / 2 - WIDE / 2) * k, y = h + ((part.top + part.foot) / 2) * k;
  return { x: between(w - w * z, w / 2 - x * z, 0), y: between(h - h * z, h * 0.56 - y * z, 0), z };
}
