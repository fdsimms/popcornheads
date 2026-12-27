import { ALONE, CRABS, type Canoe, EVERY, FAR, type Race, type River, type Spot, crabRun, float, lineUp, paddle, reached, riverOf, since } from "./race.ts";

// One race as one phone has it (race.ts says how a canoe goes): it moves its own canoe, goes by what the others say about theirs, and works out where the crabs are. It knows nothing of the page. `go` is
// given the time in every frame, in seconds since the start, which is less than 0 while everyone waits for it.

/** How often a phone says where its canoe is, in seconds. */
const SAYS = 0.18;
/** Somebody whose phone hasn't said anything for this long, in seconds, has left. */
const LEFT = 5;
/** How far apart where a canoe is drawn and where it really is can be before it jumps there. */
const JUMPS = 30;

/** A canoe in it: a person's, or a crab's. */
export type InIt = Canoe & { by: string | null; crab: number | null };
/** What there is to tell the server after a frame: where the canoe is, and who has got there, me or a crab. */
export interface ToTell { spot: Spot | null; got: "me" | number | null }

export class Run {
  readonly race: Race;
  readonly river: River;
  /** Null when I'm only watching. */
  mine: Canoe | null;
  private me: string;
  private others = new Map<string, { at: Canoe; heard: Spot | null }>();
  private crabs: { by: null; crab: number; at: Canoe[]; took: number }[] = [];
  private s = 0;
  private said = 0;
  private told = new Set<"me" | number>();

  constructor(race: Race, me: string) {
    this.race = race;
    this.me = me;
    this.river = riverOf(race.seed);
    const alone = race.startsAt === null ? race.crew.length === 1 : race.crabs, line = (i: number) => (alone ? lineUp(ALONE, CRABS.length + 1) : lineUp(i, race.crew.length)), i = race.crew.indexOf(me);
    this.mine = i < 0 ? null : line(i);
    race.crew.forEach((id, j) => id !== me && this.others.set(id, { at: line(j), heard: null }));
    if (alone) this.crabs = CRABS.map((_, j) => ({ by: null, crab: j, ...crabRun(race.seed, j) }));
  }

  /** What somebody else's phone says about their canoe. */
  hear(by: string, spot: Spot) {
    const it = this.others.get(by);
    if (it && (!it.heard || spot.s >= it.heard.s)) it.heard = spot;
  }
  /** A stroke of my paddle on the left (-1) or the right (1). False when it doesn't count. */
  press(side: -1 | 1): boolean {
    if (!this.mine || this.s <= 0 || this.arrived) return false;
    this.mine = paddle(this.mine, side, this.s);
    return true;
  }
  /** I've got there. Somebody else may have been first. */
  get arrived() { return !!this.mine && reached(this.mine, this.river); }

  go(s: number): ToTell {
    // A phone that was locked for a while has missed it, and its canoe is where it was.
    const dt = Math.min(0.25, Math.max(0, s - this.s)), n = Math.ceil(dt * 60);
    this.s = Math.max(0, s);
    for (const it of this.others.values()) {
      if (!it.heard) continue;
      const to = since(it.heard, s), far = Math.hypot(to.x - it.at.x, to.y - it.at.y), k = far > JUMPS ? 1 : 1 - Math.exp(-10 * dt);
      const { speed, side, paddled, bumped } = it.heard;
      it.at = { ...it.at, speed, side, paddled, bumped, x: it.at.x + (to.x - it.at.x) * k, y: it.at.y + (to.y - it.at.y) * k, turn: it.at.turn + (to.turn - it.at.turn) * k };
    }
    const near = this.boats().filter((b) => b.by !== this.me);
    for (let i = 0; this.mine && i < n; i++) this.mine = float(this.mine, this.river, s - dt + (dt * (i + 1)) / n, dt / n, near);
    return { spot: this.spot(), got: this.first() };
  }
  private spot(): Spot | null {
    if (!this.mine || this.s <= 0 || this.s - this.said < SAYS) return null;
    this.said = this.s;
    const { x, y, turn, speed, side, paddled, bumped } = this.mine;
    return { x, y, turn, speed, side, paddled, bumped, s: this.s };
  }
  /** Somebody who has just got there, once. */
  private first(): ToTell["got"] {
    const who = this.arrived ? "me" : (this.crabs.find((c) => this.s > 0 && this.s >= c.took)?.crab ?? null);
    if (who === null || this.told.has(who)) return null;
    this.told.add(who);
    return who;
  }

  /** Every canoe that's still in it, mine included. */
  boats(): InIt[] {
    const all: InIt[] = this.crabs.map(({ crab, at }) => {
      // It's worked out a few times a second, and goes straight from one to the next.
      const i = Math.min(at.length - 1, this.s / EVERY), [a, b] = [at[Math.floor(i)], at[Math.ceil(i)]], k = i % 1;
      return { ...a, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, turn: a.turn + (b.turn - a.turn) * k, by: null, crab };
    });
    for (const [by, { at, heard }] of this.others) if (this.s < LEFT || (heard && this.s - heard.s < LEFT)) all.push({ ...at, by, crab: null });
    if (this.mine) all.push({ ...this.mine, by: this.me, crab: null });
    return all;
  }
  /** Who's ahead, from the first to the last. Next to the drop, it's who is closest to it. */
  order(): InIt[] {
    const { drop } = this.river, far = (c: InIt) => (c.y > FAR - 40 ? FAR - Math.hypot(c.x - drop.x, c.y - drop.y) : c.y);
    return this.boats().sort((a, b) => far(b) - far(a));
  }
}
