import { type CSSProperties, useEffect, useRef } from "react";
import { Art } from "./art.tsx";
import { turn } from "./draw.ts";
import { Outline } from "./outline.tsx";
import { Tag, board } from "./titles.tsx";
import { TOOLBOX, TOOL_ART, inScoop, scoopArt } from "./toolArt.ts";
import { type Hatted, WIND, vacuumArt } from "./vacuum.tsx";
import { mouthAt } from "../../shared/bubbly.ts";
import { Hat, middleOf } from "../../shared/hat.ts";
import type { Flavor } from "../../shared/pile.ts";
import { shortName } from "../../shared/outfit.ts";
import { HEAPED, SHAPES, Scoopful, TOOLS, type ToolId, toolsBySet } from "../../shared/tools.ts";
import { type Room, TIPPED, type Toss } from "../../shared/toss.ts";

// The tray of tools on Now (toss.tsx), which slides up from behind the tabs: a hand vacuum, a scoop, a duster and a paddle, in the jungle a ferro rod
// that sets popcorn on fire (shared/fire.ts), and in Paris a bottle of champagne that sprays everywhere (shared/bubbly.ts). Closed, only its pull shows,
// and beside it the end of the last tool that was used, ready to be taken (the owner's choice, 27 December 2026, over a vacuum that came out when there
// was a mess and went away again). With a mess, that's the vacuum, which stays in its corner and only wags (picked over climbing out onto the floor).
//
// A tool is used by dragging it around. With a mouse it stays on the pointer without a button held down, and a click lets go of it, because dragging one
// for long is hard on a laptop. Let go of, it flies and falls as a hat does, hits whoever is in the way, lies there for a second and jumps back (all the
// owner's choice, 27 December 2026). What it does to popcorn is in shared/toss.ts. The pages for getting in have only the vacuum, and no tray (throwing.tsx).
// It would be over the form there, so it only comes to its corner once somebody has pulled off some popcorn, and stays from then on.
//
// What's from a show is in a frame of its own in the tray, under that show's name in its own letters (the owner's choice, 27 December 2026, over a badge on
// each tool, and over the show's name in small words under the tool's). It's the same when you hold your popcornhead (holding.tsx).
//
// With the scenery over the whole screen there are no tabs for a pull to stick out from behind, and it was a dark block standing there by itself. So there it's
// all in a toolbox, with the last tool sticking out of it, and everyone moves up when it's opened, so the tray isn't over them (styles.css).

const NAMES: Record<ToolId, string> = { vacuum: "Vacuum", scoop: "Scoop", duster: "Duster", paddle: "Paddle", ferro: "Ferro rod", champagne: "Champagne" };
/** In a hand, being tipped out, in the air or on the floor, in its corner, or on the tray. */
type Way = "held" | "tips" | "loose" | "tucked" | "away";
type Place = [x: number, y: number, turn: number, k: number];

const RAD = Math.PI / 180;
/** The fastest one goes when it's thrown, and how fast a hand has to go to throw one, or to throw what's in the scoop, in pixels a second. */
const FASTEST = 2100, THROWS = 900, FLINGS = 450;
/** How long a finger is still before it has taken hold of one, in milliseconds, and how far it moves, in pixels. Less than either is a tap. */
const TAKES = 260, MOVED = 5;
/** How far up the vacuum comes out of its corner when there's a mess. */
const RISES = 16;
/** How much further in and up the corner is in the toolbox, which goes only half as far up as the rest does for a phone's own part of the bottom (`.crate`, styles.css). */
const BOXED = [16, 40] as const;
/** How far from the right the toolbox begins. */
const CRATE = 114;
const less = matchMedia("(prefers-reduced-motion: reduce)");

interface Spec {
  /** Where it goes from the finger, and how far it's turned. */
  held: [x: number, y: number, turn: number];
  /** Where it is in its corner: from the right, from the floor, and how far it's turned. */
  tucked: [x: number, y: number, turn: number];
  /** The same in the toolbox, for one that would stick out of the side of it like that. */
  boxed?: [x: number, y: number, turn: number];
  /** What can be seen of it there: where that starts, from the right, and how far up it comes. */
  peeks: [x: number, up: number];
  /** How near the floor it gets. */
  low: number;
  /** What a finger can take hold of, around the drawing. */
  grip: [x: number, y: number, w: number, h: number];
  /** On the tray: a square around the middle of its drawing, so they all line up, and how far it's turned there. */
  view: [x: number, y: number, side: number];
  lies: number;
}
const SPECS: Record<ToolId, Spec> = {
  vacuum: { held: [-48, 56, -TIPPED], tucked: [30, 50, -90], peeks: [59, 34], low: 14, grip: [-8, -42, 100, 66], view: [-18.5, -80.5, 100], lies: -TIPPED },
  scoop: { held: [-52, 14, -10], tucked: [40, -4, 40], boxed: [47, 0, 76], peeks: [74, 28], low: 23, grip: [-46, -34, 126, 66], view: [-43.3, -61.5, 118], lies: -20 },
  duster: { held: [-44, 42, -45], tucked: [40, -1, 82], peeks: [71, 36], low: 14, grip: [-42, -34, 114, 68], view: [-39.7, -56.3, 96], lies: -45 },
  paddle: { held: [-16, -56, 74], tucked: [40, -5, 82], peeks: [69, 37], low: 24, grip: [-36, -36, 110, 72], view: [-37, -59, 96], lies: -45 },
  ferro: { held: [-28, 34, -48], tucked: [38, -3, 78], peeks: [54, 50], low: 36, grip: [-50, -32, 126, 64], view: [-44, -62, 108], lies: -45 },
  champagne: { held: [0, -14, 90], tucked: [36, 16, 80], peeks: [56, 54], low: 46, grip: [-74, -32, 132, 64], view: [-45, -59, 104], lies: 135 },
};
/** How far over the champagne is held, how far to either side it's waved by itself, both in degrees, and how long one that has been thrown goes on spraying, in seconds. */
const POURS = 30, WAVES = 7, GUSHES = 0.95;
/** Where a tool that's drawn in its place on the tray would be on the page. */
function placeOf(id: ToolId, slot: Element): Place {
  const [x, y, side] = SPECS[id].view, r = slot.getBoundingClientRect(), k = r.width / side;
  return [r.x - x * k, r.y - y * k, SPECS[id].lies, k];
}

/** One of them, wherever it is. `v` is how fast each of the others is changing. */
interface Live { el: HTMLElement | null; x: number; y: number; turn: number; k: number; v: [number, number, number, number]; seen: boolean; behind: number }
/** A finger or a mouse on one. It isn't `taken` until it moves or stays there, because a tap opens the tray, or picks from it. `trail` is where it has just been, and when. */
interface Grip { id: number; tool: ToolId; taken: boolean; since: number; x: number; y: number; dx: number; dy: number; went: number; trail: [x: number, y: number, at: number][] }
interface Holder { toss: Toss; wake: () => void; room: () => Room; /** What's around everyone, and whether that's over the whole screen. */ camp?: { whole: boolean } | null }

export class Tools {
  /** The tray is up. */
  open = false;
  /** The one in the corner. */
  last: ToolId = "vacuum";
  live = Object.fromEntries(TOOLS.map((id) => [id, { el: null, x: 0, y: 0, turn: 0, k: 1, v: [0, 0, 0, 0], seen: false, behind: 0 }])) as unknown as Record<ToolId, Live>;
  /** What the tray is in, and where each of them is on it. */
  box: HTMLElement | null = null;
  slots: Partial<Record<ToolId, SVGSVGElement | null>> = {};
  private hand: Grip | null = null;
  /** It's on the mouse, with no button down. */
  stuck = false;
  /** The button has gone down again with a tool on the mouse, so it's let go of when that comes up. */
  armed = false;
  /** Where the one in the hand was a moment ago, and how fast it's going. */
  private was: [number, number] | null = null;
  private pace: [number, number] = [0, 0];
  private scoopful = new Scoopful();
  /** Where the scoop is being tipped out, when the next piece goes, and until when. */
  private tips: { x: number; y: number; next: number; till: number } | null = null;
  /** The ones that have been let go of and aren't back yet, each with the boxes it has already hit. */
  private thrown = new Map<ToolId, { hat: Hat; had: Set<string> }>();
  /** From when champagne comes out of the bottle, until when it does once that's thrown, which side it goes to, and whether its cork is out. */
  private corked = 0;
  private gushes = 0;
  private over: 1 | -1 = -1;
  private foams = false;
  private clock = 0;
  private messy = false;
  /** There's something in the corner. */
  here: boolean;
  /** Where the corner was. */
  private stood: [w: number, floor: number] | null = null;
  /** How much further up the corner is, where a phone takes a finger at the very bottom for itself. */
  private lift = 0;
  private stage: Holder;
  /** The ones there are. With only one there's no tray. */
  ids: readonly ToolId[];
  constructor(stage: Holder, ids: readonly ToolId[]) {
    this.stage = stage;
    this.ids = ids;
    this.here = ids.length > 1;
  }
  /** What's in the tray has changed, because what's around everyone has. What isn't in it anymore is gone from wherever it was. */
  offers(ids: readonly ToolId[]) {
    if (ids.length === this.ids.length && ids.every((id) => this.ids.includes(id))) return;
    this.ids = ids;
    if (this.hand && !ids.includes(this.hand.tool)) this.putBack();
    for (const id of this.thrown.keys()) if (!ids.includes(id)) this.thrown.delete(id);
    if (!ids.includes(this.last)) this.last = "vacuum";
  }
  get busy() {
    return !!this.hand || !!this.tips || this.thrown.size > 0;
  }
  /** What stands in the corner, for popcorn to land on (`Room.tray`): the pull, and the end of the last tool while it's there. */
  corner(w: number): Room["tray"] {
    if (!this.here) return null;
    if (this.stage.camp?.whole) {
      // The toolbox, and up from its handle whatever sticks out of it.
      const left = w - CRATE, low = this.lift / 2, up = low + (this.isOut(this.last) ? 52 : 78);
      return [[left, 0], [left, 40 + low], [left + 40, 40 + low], [left + 40, up], [w + 60, up]];
    }
    // Where the pull is laid out, because it slides, and the tray only covers more of the floor while it's up.
    const tray = this.box?.firstElementChild as HTMLElement | undefined, pull = tray?.firstElementChild as HTMLElement | undefined;
    const left = tray && pull ? w - this.box!.offsetWidth + tray.offsetLeft + tray.clientLeft + pull.offsetLeft : 0, tall = tray && pull ? -pull.offsetTop - tray.clientTop : 0;
    const out: [number, number][] = pull ? [[left, 0], [left, tall], [left + pull.offsetWidth, tall]] : [];
    if (this.isOut(this.last)) return pull ? [...out, [left + pull.offsetWidth, 0]] : null;
    const [from, up] = SPECS[this.last].peeks, top = up + this.lift + (this.last === "vacuum" && this.stage.toss.cluttered ? RISES : 0);
    // Flat on top with a step between the two, so nothing slides down from one to the other.
    return [...out, [w - from, pull ? tall : 0], [w - from, top], [w + 60, top]];
  }
  private changed() {
    this.stage.toss.stale = true;
    this.stage.wake();
  }
  toggle(open = !this.open) {
    if (open === this.open) return;
    this.open = open;
    this.changed();
  }
  /** Picked with a tap or a key, so it waits in the corner. */
  pick(tool: ToolId) {
    this.last = tool;
    this.toggle(false);
  }
  /** For a key, which can't take the vacuum anywhere: it takes everything at once. */
  all() {
    this.stage.toss.vacuumAll();
    this.changed();
  }

  // ===== A hand on one =====

  press(tool: ToolId, e: { pointerId: number; pointerType: string; clientX: number; clientY: number; timeStamp: number }, slot?: Element) {
    const { clientX: x, clientY: y } = e, l = this.live[tool];
    if (this.stuck) {
      const same = this.hand?.tool === tool;
      this.putBack();
      if (same) return this.toggle(false);
    }
    if (this.tips) this.empty();
    this.armed = false;
    // It can be in the air or lying there. Then it comes to the hand from there, the short way round.
    const caught = this.thrown.delete(tool), { held } = SPECS[tool];
    if (caught) Object.assign(l, { turn: held[2] + ((((l.turn - held[2]) % 360) + 540) % 360) - 180, v: [0, 0, 0, 0] });
    else if (slot) {
      const [px, py, turn, k] = placeOf(tool, slot);
      Object.assign(l, { x: px, y: py, turn, k, v: [0, 0, 0, 0], seen: true, behind: 0 });
    }
    this.hand = { id: e.pointerId, tool, taken: false, since: performance.now(), x, y, dx: l.x - x, dy: l.y - y, went: 0, trail: [[x, y, e.timeStamp]] };
    if (e.pointerType === "mouse" || caught) this.taken(this.hand);
    this.stage.wake();
  }
  private taken(h: Grip) {
    h.taken = true;
    this.last = h.tool;
    this.open = false;
    [this.was, this.pace] = [null, [0, 0]];
    [this.corked, this.over] = [this.clock + 0.16, h.x > this.stage.room().w / 2 ? -1 : 1];
    this.scoopful.empty();
    this.stage.toss.play();
    this.changed();
  }
  move(e: PointerEvent) {
    const h = this.hand;
    if (h?.id !== e.pointerId) return;
    h.went = Math.max(h.went, Math.hypot(e.clientX - h.trail[0][0], e.clientY - h.trail[0][1]));
    [h.x, h.y] = [e.clientX, e.clientY];
    h.trail.push([h.x, h.y, e.timeStamp]);
    while (h.trail.length > 2 && e.timeStamp - h.trail[0][2] > 60) h.trail.shift();
    if (!h.taken && h.went > MOVED) this.taken(h);
    this.stage.wake();
  }
  release(e: PointerEvent) {
    const h = this.hand;
    if (h?.id !== e.pointerId || (this.stuck && !this.armed)) return;
    this.armed = false;
    if (!h.taken) {
      this.hand = null;
      this.stage.wake();
      if (e.type === "pointercancel") return;
      return this.ids.length === 1 ? this.all() : this.open ? this.pick(h.tool) : this.toggle(true);
    }
    const [vx, vy] = this.speed(e), fast = Math.hypot(vx, vy), full = h.tool === "scoop" && this.stage.toss.load.length > 0;
    if (e.pointerType === "mouse" && e.type === "pointerup") {
      const first = !this.stuck;
      this.stuck = true;
      // Taken out and not thrown, it stays on the mouse. After that a click lets go of it, or of what's in it.
      if (first && fast < THROWS) return this.changed();
      return full || this.tips ? this.use(vx, vy) : this.letGo(vx, vy);
    }
    if (full) this.use(vx, vy);
    this.letGo(vx * (full ? 0.5 : 1), vy * (full ? 0.5 : 1));
  }
  /** How fast the hand is going right now. It goes by when it was where, not by how often the page is drawn, or a flick would be weaker on a slow phone. */
  private going(): [vx: number, vy: number] {
    const { trail } = this.hand!, [x, y, at] = trail[trail.length - 1];
    if (performance.now() - at > 50) return [0, 0];
    const from = trail.findLast((p) => at - p[2] >= 14) ?? trail[0], dt = Math.max(0.016, (at - from[2]) / 1000);
    return [(x - from[0]) / dt, (y - from[1]) / dt];
  }
  /** How fast it was being swung when it's let go of, or nothing when it had been held still since. */
  private speed(e: { clientX: number; clientY: number; timeStamp: number }): [vx: number, vy: number] {
    const { trail } = this.hand!, [x, y, at] = trail[0], dt = Math.max(0.016, (e.timeStamp - at) / 1000);
    return e.timeStamp - trail[trail.length - 1][2] > 70 ? [0, 0] : [(e.clientX - x) / dt, (e.clientY - y) / dt];
  }
  /** Let go of in a swing, the scoop throws what's in it. Held still, it tips that out. */
  private use(vx: number, vy: number) {
    const { toss } = this.stage, fast = Math.hypot(vx, vy), l = this.live.scoop;
    if (this.tips) return;
    // A scoop is heavier than a piece of popcorn, so it takes a little less to throw.
    const k = Math.min(1.25, 2400 / (fast || 1));
    if (fast > FLINGS) toss.fling(l.x, l.y - 6, vx * k, vy * k);
    else this.tips = { x: l.x, y: l.y, next: this.clock + 0.13, till: this.clock + 0.45 + toss.load.length * 0.045 };
    this.stage.wake();
  }
  /** Whatever it hadn't tipped out yet, all at once. */
  private empty() {
    const t = this.tips!;
    while (this.stage.toss.tip(t.x, t.y));
    this.tips = null;
  }
  /** Straight back, without being thrown. */
  putBack() {
    const h = this.hand, { toss } = this.stage;
    this.hand = null;
    this.stuck = false;
    toss.tool = null;
    if (h?.tool === "vacuum") toss.vacuumOff();
    if (h?.tool === "champagne") this.foam(false);
    // What's still in it falls out on the way.
    if (h?.tool === "scoop" && !this.tips) while (toss.tip(this.live.scoop.x, this.live.scoop.y));
    this.changed();
  }

  // ===== Throwing one =====

  /** It leaves the hand at this speed. */
  private letGo(vx: number, vy: number) {
    const { tool, trail } = this.hand!, { toss } = this.stage;
    if (less.matches) return this.putBack();
    this.hand = null;
    this.stuck = false;
    if (tool === "vacuum") toss.vacuumOff();
    // It goes on spraying as it turns over in the air.
    if (tool === "champagne") this.gushes = this.clock + GUSHES;
    this.changed();
    // It's still being tipped out, and falls after that.
    if (tool === "scoop" && this.tips) return;
    const had = new Set<string>(), fast = Math.hypot(vx, vy), f = Math.min(0.9, FASTEST / (fast || 1)), end = trail[trail.length - 1];
    this.fall(tool, vx * f, vy * f, had);
    if (fast < 600) return;
    // By the time a hand has let go of a hard throw, it's already past who it was meant for. So it hits whoever it has just come through, but not
    // whoever it was in front of when that began.
    const o = this.thrown.get(tool)!.hat.loose!, [x, y, dx, dy] = [o.x, o.y, end[0] - trail[0][0], end[1] - trail[0][1]];
    for (const id of toss.under(x - dx, y - dy, 20)) had.add(id);
    for (let i = 1; i <= 8; i++) {
      [o.x, o.y] = [x - dx * (1 - i / 8), y - dy * (1 - i / 8)];
      if (this.hits(tool, o, had)) return;
    }
  }
  private fall(tool: ToolId, vx: number, vy: number, had = new Set<string>()) {
    const { size, rest, mid } = SHAPES[tool], l = this.live[tool], hat = new Hat(size), a = l.turn * RAD, [c, s] = [Math.cos(a) * l.k, Math.sin(a) * l.k];
    hat.knock([0, 0], (l.turn - rest) * RAD, 1, [vx, vy, Math.max(-15, Math.min(15, vx * 0.009))]);
    Object.assign(hat.loose!, { x: l.x + mid[0] * c - mid[1] * s, y: l.y + mid[0] * s + mid[1] * c });
    this.thrown.set(tool, { hat, had });
    this.stage.wake();
  }
  /** Either end of it hits somebody, and it bounces off them. Answers whether it did. */
  private hits(tool: ToolId, o: NonNullable<Hat["loose"]>, had: Set<string>): boolean {
    const reach = SHAPES[tool].size[0] * 0.5, [c, s] = [Math.cos(o.turn) * reach, Math.sin(o.turn) * reach];
    for (const [x, y] of [[o.x - c, o.y - s], [o.x + c, o.y + s]]) {
      const on = this.stage.toss.strike(tool, x, y, 20, o.vx, o.vy, had);
      if (!on) continue;
      Object.assign(o, { vx: on[0], vy: on[1], spin: -o.spin * 0.8 + (on[0] - o.vx) * 0.004 });
      return true;
    }
    return false;
  }
  /** Moves one that has been let go of. `goal` is where it goes back to: its corner, or out of the way behind the tabs. With the tray up, it's its place there. */
  private flies(id: ToolId, dt: number, goal: Place) {
    const { hat, had } = this.thrown.get(id)!, { size, rest, mid } = SHAPES[id], { toss } = this.stage, l = this.live[id];
    const slot = this.open ? this.slots[id] : null, [x, y, turn, k] = slot ? placeOf(id, slot) : goal;
    const a = turn * RAD, up = middleOf(size), b = (turn - rest) * RAD, [mx, my] = [x + (mid[0] * Math.cos(a) - mid[1] * Math.sin(a)) * k, y + (mid[0] * Math.sin(a) + mid[1] * Math.cos(a)) * k];
    if (!toss.paused) for (let i = 0; i < 2; i++) {
      if (!hat.loose!.back) this.hits(id, hat.loose!, had);
      if (!hat.tick(dt / 2, toss.ground, [mx - Math.sin(b) * up, my + Math.cos(b) * up], b, null)) continue;
      // It's home, and sinks in a little.
      this.thrown.delete(id);
      Object.assign(l, { x, y, turn, k, v: [0, 330, 0, 0] });
      slot?.animate([{ translate: "0 7px" }, { translate: "0 -3px", offset: 0.5 }, { translate: "0 0" }], { duration: 320, easing: "ease-out" });
      toss.tool = null;
      return this.changed();
    }
    // It gets as small as it is on the tray on its way there.
    const o = hat.loose!, now = o.turn + rest * RAD, big = 1 + (k - 1) * (o.back ? o.back.at / o.back.takes : 0), [c, s] = [Math.cos(now) * big, Math.sin(now) * big];
    Object.assign(l, { x: o.x - (mid[0] * c - mid[1] * s), y: o.y - (mid[0] * s + mid[1] * c), turn: now / RAD, k: big });
    toss.tool = o.on ? null : { x: o.x, y: o.y };
  }

  // ===== Each frame =====

  /** Before anything moves. */
  run(dt: number, room: Room) {
    this.clock += dt;
    const { toss } = this.stage, h = this.hand, { tips } = this;
    if (toss.bits.length) this.here = true;
    if (this.thrown.has("champagne")) this.clock < this.gushes && this.spray([0, 0]);
    // There's a new one in its place.
    else if (this.foams && h?.tool !== "champagne") this.foam(false);
    if (tips) {
      while (toss.load.length && this.clock >= tips.next) (toss.tip(tips.x, tips.y), (tips.next += 0.045));
      if (this.clock > tips.till) {
        this.empty();
        // Back to the mouse, which has moved since, or it's let go of now.
        if (h?.tool === "scoop") [h.dx, h.dy, this.was] = [this.live.scoop.x - h.x, this.live.scoop.y - h.y, null];
        else this.fall("scoop", 0, 0);
      }
    }
    if (h && !h.taken && performance.now() - h.since > TAKES) this.taken(h);
    if (!h?.taken || (h.tool === "scoop" && this.tips)) return;
    const { held, low } = SPECS[h.tool], k = Math.min(1, dt * 14), l = this.live[h.tool];
    h.dx += (held[0] - h.dx) * k;
    h.dy += (held[1] - h.dy) * k;
    const x = Math.max(12, Math.min(room.w - 4, h.x + h.dx)), y = Math.min(room.floor - low, h.y + h.dy), [px, py] = this.was ?? [l.x, l.y];
    const ease = Math.min(1, dt * 28);
    this.pace = [this.pace[0] + ((x - px) / dt - this.pace[0]) * ease, this.pace[1] + ((y - py) / dt - this.pace[1]) * ease];
    this.was = [l.x, l.y] = [x, y];
    if (h.tool === "vacuum") toss.vacuum(x, y);
    if (h.tool === "scoop") {
      const had = toss.load.length;
      toss.scoop(x, y, px, py);
      if (toss.load.length > had) l.v[3] += 1.6;
      // Against the floor or an edge of the window, it isn't going any further that way.
      const [gx, gy] = this.going();
      if (!toss.paused) for (const o of this.scoopful.move(dt, toss.load.length, [x === h.x + h.dx ? gx : 0, y === h.y + h.dy ? gy : 0], l.turn * RAD)) toss.leaves({ ...o, x: x + o.x, y: y + o.y });
    }
    if (h.tool === "duster") toss.brush(x, y, ...this.pace, dt);
    if (h.tool === "paddle" && toss.bat(x, y, px, py, ...this.pace)) l.v[3] += 2.4;
    if (h.tool === "champagne") {
      // It sprays to the side it's being taken to, and never only off the page.
      const [vx] = this.pace;
      if (x < room.w * 0.16) this.over = 1;
      else if (x > room.w * 0.84) this.over = -1;
      else if (Math.abs(vx) > 420) this.over = vx > 0 ? 1 : -1;
      if (this.clock > this.corked) this.spray(this.pace);
    }
    if (h.tool === "ferro") {
      // Its tip is where the sparks come from.
      const a = l.turn * RAD, tip = [x - 40 * Math.cos(a), y - 40 * Math.sin(a)] as const;
      if (toss.flames.stroke(...tip, ...this.pace)) for (const g of l.el!.querySelectorAll(".striker")) g.animate([{ transform: "translateX(26px)" }, { transform: "translateX(-22px)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    }
  }

  /** Champagne comes out of the bottle, wherever that is and however far it's turned. The first of it takes the cork along. */
  private spray(pace: readonly [number, number]) {
    const l = this.live.champagne, { bubbly, paused } = this.stage.toss, { at, way } = mouthAt(l.x, l.y, l.turn * RAD, l.k);
    if (paused) return;
    if (!this.foams) {
      bubbly.uncork(at, way);
      this.foam(true);
    }
    bubbly.spray(at, way, [...pace]);
  }
  private foam(on: boolean) {
    this.foams = on;
    for (const g of this.live.champagne.el?.querySelectorAll(".cork, .froth") ?? []) g.setAttribute("opacity", g.matches(".froth") === on ? "1" : "0");
  }
  /** It's off the tray, so its place there is empty. */
  isOut(id: ToolId) {
    return ["held", "tips", "loose"].includes(this.wayOf(id));
  }
  private wayOf(id: ToolId): Way {
    if (id === "scoop" && this.tips) return "tips";
    if (this.hand?.tool === id && this.hand.taken) return "held";
    if (this.thrown.has(id)) return "loose";
    return this.here && !this.open && this.last === id ? "tucked" : "away";
  }
  private goal(id: ToolId, way: Way, { w, floor }: Room): Place {
    const { held } = SPECS[id], l = this.live[id], [vx, vy] = this.pace, most = (x: number, a: number) => Math.max(-a, Math.min(a, x));
    if (way === "held") return [l.x, l.y, held[2] + { vacuum: 0, scoop: most(vy * 0.015, 14), duster: most(vx * 0.05 - vy * 0.02, 38), paddle: most(vx * 0.045, 46), ferro: most(vx * 0.02, 16), champagne: this.over * Math.max(12, Math.min(74, POURS + vy * 0.035)) + Math.sin(this.clock * 6) * WAVES }[id], 1];
    if (way === "tips") return [this.tips!.x, this.tips!.y, -112, 1];
    const boxed = !!this.stage.camp?.whole, tucked = (boxed && SPECS[id].boxed) || SPECS[id].tucked, up = (id === "vacuum" && this.stage.toss.cluttered ? RISES : 0) + (boxed ? BOXED[1] + this.lift / 2 : this.lift);
    return [w - tucked[0] - (boxed ? BOXED[0] : 0), floor + (way === "away" ? 130 : tucked[1] - up), tucked[2], 1];
  }
  /** How far down the lowest of it is, from where its drawing's 0, 0 is. */
  private below(id: ToolId) {
    const { mid, size } = SHAPES[id], a = this.live[id].turn * RAD, [c, s] = [Math.cos(a), Math.sin(a)];
    return mid[0] * s + mid[1] * c + Math.abs(s) * size[0] + (Math.abs(c) * size[1]) / 2;
  }
  /** Moves all of them to where they go. Answers whether any still has some way to go. */
  draw(dt: number, room: Room, tall: number): boolean {
    const { toss } = this.stage;
    if (toss.cluttered !== this.messy) {
      this.messy = toss.cluttered;
      // It's what they'll want, so it takes the place of the last one.
      if (this.messy && !this.hand) this.last = "vacuum";
      this.changed();
    }
    if (this.box) this.box.style.bottom = `${tall - room.floor}px`;
    // The window has changed, or a phone's browser has put its own bars away. What waits at the floor goes along with that.
    const [w, floor] = this.stood ?? [room.w, room.floor], [right, down] = [room.w - w, room.floor - floor];
    if (!this.stood || right || down) this.lift = parseFloat(getComputedStyle(document.body).getPropertyValue("--below")) || 0;
    this.stood = [room.w, room.floor];
    let moving = this.busy;
    for (const id of this.ids) {
      const l = this.live[id];
      if (!this.isOut(id)) [l.x, l.y] = [l.x + right, l.y + down];
      if (this.thrown.has(id)) this.flies(id, dt, this.goal(id, this.last === id && !this.open ? "tucked" : "away", room));
      else moving = this.settle(l, dt, this.wayOf(id), this.goal(id, this.wayOf(id), room)) || moving;
      // Not before it has moved: it can have just landed, and then it's cut off at the floor from this frame on.
      const way = this.wayOf(id);
      if (!l.el) continue;
      l.el.dataset.way = way;
      l.el.dataset.mess = way === "tucked" && id === "vacuum" && this.messy ? "1" : "";
      l.el.classList.toggle("running", way === "held");
      l.el.classList.toggle("on-mouse", this.stuck && this.hand?.tool === id);
      l.el.style.transform = `translate(${l.x}px, ${l.y - room.floor}px) rotate(${l.turn}deg) scale(${l.k})`;
      // Put away, it's in a room that ends at the floor, which cuts it off there: in front of popcorn and still behind the tabs. It's in there from
      // the way down, and until all of it is above the tabs when it's taken out.
      if (way === "tucked") l.behind = 0.3;
      else if (way !== "held" || l.y + this.below(id) < room.floor) l.behind = 0;
      else l.behind -= dt;
      const o = this.thrown.get(id)?.hat.loose, sinks = !!o?.back && !this.open && o.vy > 0, around = l.el.parentElement!;
      around.style.bottom = `${tall - room.floor}px`;
      around.dataset.way = sinks || l.behind > 0 ? "tucked" : way;
      if (id === "scoop") this.jiggle(l, way);
    }
    return moving;
  }
  /** One that isn't in the air goes where it should be, as if on a spring. In a hand, that's only how it's turned and how big it is. Answers whether it's still moving. */
  private settle(l: Live, dt: number, way: Way, goal: Place): boolean {
    if (!l.seen || (less.matches && way !== "held")) return Object.assign(l, { x: goal[0], y: goal[1], turn: goal[2], k: goal[3], seen: true }), false;
    const at: Place = [l.x, l.y, l.turn, l.k], n = Math.ceil(dt / 0.009), s = dt / n;
    for (let j = 0; j < n; j++) for (let i = way === "held" ? 2 : 0; i < 4; i++) {
      // Turning is quicker than going somewhere.
      const [pull, drag] = i < 2 ? [210, 23] : i === 2 ? [420, 26] : [420, 20];
      l.v[i] += ((goal[i] - at[i]) * pull - l.v[i] * drag) * s;
      at[i] += l.v[i] * s;
    }
    if (way === "held") l.v[0] = l.v[1] = 0;
    const there = way !== "held" && at.every((p, i) => Math.abs(goal[i] - p) < (i === 3 ? 0.004 : 0.3) && Math.abs(l.v[i]) < (i === 3 ? 0.05 : 4));
    const [x, y, turn, k] = there ? goal : at;
    Object.assign(l, { x, y, turn, k });
    return !there;
  }
  /** What's in the scoop moves about in it. It does that on the page, and the drawing is turned. */
  private jiggle(l: Live, way: Way) {
    const [c, s] = [Math.cos(l.turn * RAD), Math.sin(l.turn * RAD)];
    l.el!.querySelectorAll(".kern").forEach((g, i) => {
      const [x, y] = HEAPED[i], p = way === "held" ? this.scoopful.pieces[i] : undefined;
      g.setAttribute("transform", p ? inScoop(x + p.x * c + p.y * s, y + p.y * c - p.x * s) : inScoop(x, y));
    });
  }
}

/** The tray, and all of the tools. `inside`, `hats` and `clinging` are what the vacuum has, and `load` is what's in the scoop. */
export function Tray({ tools, inside, load, hats, clinging }: { tools: Tools; inside: { flavor: Flavor; popped: boolean }[]; load: Toss["load"]; hats: Hatted[]; clinging: Toss["clinging"] }) {
  const { ids, open, last, stuck } = tools, alone = ids.length === 1;
  // The pointer is a closed hand wherever it goes.
  useEffect(() => {
    document.documentElement.classList.toggle("tooled", stuck);
    return () => document.documentElement.classList.remove("tooled");
  }, [stuck]);
  // The vacuum swells when a hat goes in, and again when they all come out.
  const many = useRef(0);
  useEffect(() => {
    if (many.current !== hats.length && !less.matches) tools.live.vacuum.el?.querySelector("svg")!.animate([{ scale: 1 }, { scale: 1.22, offset: 0.35 }, { scale: 0.95, offset: 0.7 }, { scale: 1 }], 280);
    many.current = hats.length;
  }, [tools, hats.length]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (tools.stuck ? tools.putBack() : tools.toggle(false));
    // With a tool on the mouse, a click lets go of it wherever it lands. Only what's a button or a link of the page's own still gets one.
    let used = false;
    const page = (el: Element) => !el.closest(".tosser, .bit, .scenery") && !!el.closest("a, button, input, .tray");
    const down = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      used = false;
      if (tools.open && !el?.closest(".tray, .tool")) tools.toggle(false);
      if (!tools.stuck) return;
      if (e.pointerType !== "mouse") return tools.putBack();
      if (e.button || (el && page(el))) return;
      used = tools.armed = true;
      e.preventDefault();
      e.stopPropagation();
    };
    const click = (e: Event) => {
      if (!used) return;
      used = false;
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener("pointerdown", down, true);
    addEventListener("click", click, true);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", down, true);
      removeEventListener("click", click, true);
      removeEventListener("keydown", key);
    };
  }, [tools]);
  const art: Record<ToolId, string> = { ...TOOL_ART, vacuum: vacuumArt(inside, hats, clinging), scoop: scoopArt(load) };
  const grab = (id: ToolId, slot: boolean) => (e: React.PointerEvent) => {
    if (e.button) return;
    e.preventDefault();
    tools.press(id, e, slot ? e.currentTarget.querySelector("svg")! : undefined);
  };
  /** A key has no way to drag one. It can have the vacuum take everything. */
  const byKey = (id: ToolId) => (id === "vacuum" && tools.all(), tools.pick(id));
  /** One on the tray. */
  const slot = (id: ToolId) => (
    <button key={id} type="button" aria-label={id === "vacuum" ? "Vacuum up the loose popcorn" : undefined} onPointerDown={grab(id, true)} onTouchEnd={(e) => e.cancelable && e.preventDefault()} onClick={(e) => e.detail === 0 && byKey(id)}>
      <svg ref={(el) => void (tools.slots[id] = el)} viewBox={[...SPECS[id].view, SPECS[id].view[2]].join(" ")} aria-hidden="true" visibility={tools.isOut(id) ? "hidden" : undefined}><Art svg={turn(`rotate(${SPECS[id].lies})`, TOOL_ART[id])} /></svg>
      <span>{NAMES[id]}</span>
    </button>
  );
  return (
    <>
      {!alone && (
        <div className="traybox" ref={(el) => void (tools.box = el)}>
          <div className="tray" data-open={open || undefined}>
            <button type="button" className="pull" aria-expanded={open} aria-label="Tools" onClick={() => tools.toggle()}>
              <svg viewBox="0 0 20 12" aria-hidden="true"><path d="M4 9l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="slots" {...(!open && ({ inert: "" } as object))}>
              {toolsBySet(ids).map(({ show, ids }) =>
                show ? <div key={show} role="group" aria-label={shortName(show)} className="tray-from" style={{ ...board(show), "--many": ids.length } as CSSProperties}><Tag show={show} /><div>{ids.map(slot)}</div></div> : ids.map(slot),
              )}
            </div>
          </div>
          <svg className="crate" viewBox="0 0 104 84" aria-hidden="true"><Outline><Art svg={TOOLBOX} /></Outline></svg>
        </div>
      )}
      {ids.map((id) => {
        const [left, top, width, height] = SPECS[id].grip;
        return (
          <div key={id} className="toolroom">
            <div
              // Left to React, so it mustn't change the classes `draw` puts here.
              className={`tool ${id}`}
              // Beside the pull, which does the same for a key.
              {...(alone && tools.here ? { role: "button", tabIndex: 0, "aria-label": "Vacuum up the loose popcorn", onKeyDown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tools.all()) } : { "aria-hidden": true })}
              ref={(el) => void (tools.live[id].el = el)}
              onPointerDown={grab(id, false)}
              onTouchEnd={(e) => e.cancelable && e.preventDefault()}
            >
              {/* A finger on a drawing would scroll the page, whatever its `touch-action` is. So this is what it lands on. */}
              <div className="grip" style={{ left, top, width, height }} />
              <svg viewBox="0 0 1 1" aria-hidden="true">
                {/* Only the top one while something hangs there, or they'd go across its face. */}
                {id === "vacuum" && <Art svg={WIND.slice(0, clinging.length ? 1 : 3).join("")} className="wind" />}
                <Art svg={art[id]} className="body" />
              </svg>
            </div>
          </div>
        );
      })}
    </>
  );
}
