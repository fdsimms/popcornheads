import { FIST, COPTER_SIZE, openFor } from "./exileArt.ts";
import type { Stage } from "./toss.tsx";
import { Blown } from "./wind.ts";
import { type Flight, FIRES, GAP, HIGH, type Has, type Leg, NOTHING, PARTS_OF_IT, SEEN, SHORT, SMALL, Swing, WIDE_THERE, type WayOut, flight, standsAt, tide } from "../../shared/exile.ts";
import { sceneIn } from "../../shared/scenery.ts";

// Moves whoever was voted off the island, the helicopter that comes for them, and the sea, in every frame on Now. Where they are when is shared/exile.ts, and
// what there is to move is exile.tsx.

/** How far down the sea and the island are when nobody is there, in the units of the picture. */
const UNDER = 210;
/** How tall a popcornhead can be with something on, from its feet to the rung over its head, in the units of its drawing. */
const LEAST = 130, MOST = 242;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** From their feet to a rung over their head, with whatever is on it. */
function reachOf(el: HTMLElement): number {
  const svg = el.querySelector("svg.box");
  if (!svg) return (LEAST + MOST) / 2;
  const r = svg.getBoundingClientRect(), k = r.width / 124;
  const tops = [...svg.children].filter((g) => !g.matches(".arm, .other, .shade, .word")).map((g) => g.getBoundingClientRect()).filter((b) => b.height).map((b) => b.top);
  return clamp((r.bottom - Math.min(...tops)) / k + 9, LEAST, MOST);
}

/** Whoever isn't on their way there begins out on the island. */
export const beginsWith = (leg: Leg): Has => ({ ...NOTHING, far: leg !== "leaves" });

/** One ride there or back, or somebody's stay on the island. */
export class Ride {
  private stage: Stage;
  private svg: SVGSVGElement;
  /** All of the scenery, the picture it's in, and whoever this is about, in their place in the front row. */
  private scene: HTMLElement;
  private poster: HTMLElement;
  private el: HTMLElement;
  private key: string;
  private leg: Leg;
  private since: number;
  /** Where the island is, which goes by the background. */
  private way: WayOut;
  private changed: (has: Has, done: boolean) => void;
  private has: Has;
  private swing = new Swing();
  private blown = new Blown();
  /** When it was last drawn, by the clock of everything on the page, which the remote stops. */
  private last: number;
  /** It's hanging from the helicopter out there, or in the camp. */
  private there: boolean | null = null;
  private reach = (LEAST + MOST) / 2;
  private measured = false;
  private fired = false;
  /** When they came down. */
  private landed = -9;
  private over = false;
  private size: ResizeObserver | null = null;

  /** `el` is the element that moves. `changed` hears what they've got to have now, and when it's over. */
  constructor(stage: Stage, svg: SVGSVGElement, el: HTMLElement, { key, leg, since, way }: { key: string; leg: Leg; since: number; way: WayOut }, changed: (has: Has, done: boolean) => void) {
    [this.stage, this.svg, this.el, this.key, this.leg, this.since, this.way, this.changed] = [stage, svg, el, key, leg, since, way, changed];
    this.has = beginsWith(leg);
    this.scene = svg.closest<HTMLElement>(".scenery")!;
    this.poster = this.scene.closest<HTMLElement>(".poster")!;
    this.last = stage.toss.clock;
    if (leg === "away") {
      // On the island they only move when the page does.
      stage.toss.farOff = key;
      this.stay();
      this.size = new ResizeObserver(() => this.stay());
      this.size.observe(this.scene);
      this.size.observe(el.parentElement!);
      return;
    }
    // Their hat is on for it, wherever it has got to.
    stage.toss.dress(key);
    stage.ride = this;
    if (leg === "leaves") stage.shout(el, "Voted off!", 1.9);
    this.draw();
    stage.wake();
  }
  /** Somebody has picked another background or light, and it's in place already. */
  into(way: WayOut) {
    this.way = way;
    if (this.leg === "away") this.stay();
  }
  end() {
    this.over = true;
    this.size?.disconnect();
    const { toss } = this.stage;
    if (toss.farOff === this.key) toss.farOff = null;
    if (this.stage.ride === this) this.stage.ride = null;
    toss.wind.drops();
    this.blown.move(toss, this.poster);
    Object.assign(this.el.style, { zIndex: "", transform: "", clipPath: "" });
    this.sea({ sea: 0, isle: 0 });
    delete this.poster.dataset.exiled;
    this.stage.wake();
  }

  /** The water comes up from behind the camp, and the island out of the water. */
  private sea({ sea, isle }: ReturnType<typeof tide>) {
    for (const [name, up] of [["sea", sea], ["isle", isle]] as const) {
      // There are two of each while the light changes.
      for (const g of this.poster.querySelectorAll<SVGGElement>(`.backdrop .${name}`)) {
        g.style.visibility = up > 0 ? "visible" : "";
        g.setAttribute("transform", `translate(0 ${((1 - up) * UNDER).toFixed(1)})`);
      }
    }
  }
  /** Where everything is on this screen. */
  private look() {
    const r = this.scene.getBoundingClientRect(), { x, y, k } = sceneIn(r, [], this.scene.matches(".full")), box = this.el.parentElement!.getBoundingClientRect(), K = box.width / 124;
    return { r, k, low: y, seat: { x: box.x + box.width / 2, y: box.bottom, k: K }, far: (WIDE_THERE * k) / 124, spot: (u: number, v: number): [number, number] => [x + u * k, y + v * k] };
  }
  /** Puts them somewhere, from where they always stand. `z` is how big. */
  private put({ seat }: ReturnType<Ride["look"]>, x: number, y: number, z: number, turned = 0, tall = 1) {
    this.el.style.transform = `translate(${x - seat.x}px, ${y - seat.y}px) rotate(${turned}rad) scale(${z / seat.k}, ${(z / seat.k) * tall})`;
  }
  private stay() {
    const at = this.look();
    this.put(at, ...at.spot(...standsAt(this.way)), at.far);
    // Behind everything in the camp.
    this.el.style.zIndex = "-4";
    this.sea(tide("away", 0));
    this.poster.dataset.exiled = "";
  }

  /** Everything where it is now. It's called before anything else in a frame is, so popcorn flies at where they are and not at where they were. */
  draw() {
    const { stage, leg, el, way } = this, { toss } = stage;
    if (this.over || leg === "away") return;
    const at = this.look(), { r, seat, far, spot } = at, K = seat.k;
    const t = toss.clock, dt = t - this.last, s = t - this.since;
    this.last = t;
    if (!this.measured && s > 0.12) [this.reach, this.measured] = [reachOf(el), true];
    // Whoever is in the canoe sits up higher than their place (styles.css), until they're far away.
    const sits = el.parentElement!.matches(".aboard") ? parseFloat(getComputedStyle(this.scene).getPropertyValue("--lift")) / K || 0 : 0, reach = this.reach + sits;
    const f = flight(leg, s, { way, seat, spot, far, left: r.left, right: r.right, reach });
    if (this.there !== f.far) this.swing.start(f.x);
    this.there = f.far;
    const long = (f.far ? SHORT : HIGH) * f.k, swung = this.swing.move(f.x, long, dt, f.far ? 62 : 26), down = [Math.sin(swung), Math.cos(swung)];

    // Whoever it's for.
    const ground = f.far ? spot(...standsAt(way)) : [seat.x, seat.y], whole = long + reach * f.k, hung = [f.x + down[0] * whole, f.y + down[1] * whole];
    if (this.has.held && !f.held) this.landed = t;
    const since = t - this.landed, sobs = f.sad && !f.held ? 0.965 + 0.018 * Math.sin(s * 11) : 1, squash = since < 0.5 ? 1 - 0.13 * Math.exp(-since * 7) * Math.cos(since * 24) : 1;
    const z = f.far ? far : K, w = swung * f.hangs, px = ground[0] + (hung[0] - ground[0]) * f.hangs, py = ground[1] + (hung[1] - ground[1]) * f.hangs;
    this.put(at, px, py, z, -w, sobs * squash);
    const clear = !f.far && seat.y - hung[1] > 34 * K;
    // Behind everything in the camp while they're far away, and in front of it once they're over the others' heads.
    el.style.zIndex = f.far ? "-4" : f.held && clear ? "5" : "";
    // The trees on the right are in front of them out there (`Passing`, exile.tsx, where they aren't seen through a clearing). Where a place in the picture is for them goes by where they are, how small, and how they've turned.
    el.style.clipPath = f.far && way.clearing ? openFor((u, v) => {
      const [p, q] = [(spot(u, v)[0] - px) / (z / K), (spot(u, v)[1] - py) / (z / K)];
      return [p * Math.cos(w) - q * Math.sin(w) + el.offsetWidth / 2, p * Math.sin(w) + q * Math.cos(w) + el.offsetHeight];
    }) : "";
    this.copter(f, at, s, down, clear);
    this.sea(tide(leg, s));

    // And everything around them.
    toss.wind.blow(f.near, f.wide, f.x, this.key);
    if (leg === "leaves" && s > FIRES && !this.fired) {
      this.fired = true;
      toss.place(stage.room());
      toss.follow(this.key, true);
    }
    if (dt > 0) this.blown.litter(toss, stage.dust, dt, r, at.low, seat.y);
    // Everyone watches it come.
    if (!f.far && s > (leg === "leaves" ? SEEN : 4) + 0.3) toss.watch(f.x, Math.max(f.y, r.top - 60 * K));
    this.blown.move(toss, this.poster);
    const was = this.has, { sad, gun, held, far: gone } = f;
    this.has = { sad, gun, held, far: gone };
    if (f.done || PARTS_OF_IT.some((h) => was[h] !== f[h])) this.changed(this.has, f.done);
    // Their feet are at 148 in the drawing. The first time, their hands have only just been drawn.
    if (f.held) for (const g of el.querySelectorAll(".fists")) g.setAttribute("transform", `translate(0 ${148 - this.reach})`);
  }

  private copter(f: Flight, { r, seat, spot }: ReturnType<Ride["look"]>, s: number, down: number[], clear: boolean) {
    const { svg } = this, K = seat.k, distant = f.far || f.k < K * 0.5, t = this.last, u = f.k;
    svg.style.display = s < SEEN && this.leg === "leaves" ? "none" : "block";
    svg.style.zIndex = distant ? "-4" : f.k < K * 0.98 || (f.held && clear) ? "4" : "";
    svg.style.clipPath = distant && this.way.clearing ? openFor((a, b) => [spot(a, b)[0] - r.x, spot(a, b)[1] - r.y]) : "";
    // The ladder, from the top down. What hasn't been let out yet is rolled up at its end.
    const gap = f.far ? SMALL : GAP, all = (f.far ? SHORT : HIGH) + 2 * gap, length = Math.max(0, all * f.out), loose = 1 - f.hangs;
    const at = (d: number, side: number) => {
      const e = d / all, off = side + (loose * 9 * e * Math.sin(t * 5.4 - d / 46) + (f.near * loose * 5 + 1.4) * Math.sin(Math.PI * e) * Math.sin(t * 8.3 - d / 30)) * (f.far ? 0.35 : 1);
      return `${(f.x - r.x + (down[0] * d + down[1] * off) * u).toFixed(1)} ${(f.y - r.y + (down[1] * d - down[0] * off) * u).toFixed(1)}`;
    };
    let lines = "", steps = "";
    if (length > 1) {
      for (const side of [-FIST, FIST]) for (let d = 0, go = "M"; ; d = Math.min(length, d + gap / 2), go = "L") {
        lines += go + at(d, side);
        if (d >= length) break;
      }
      for (let i = 1, piled = 0; i * gap <= all + 1; i++) {
        const d = i * gap <= length + 2 ? i * gap : length + 3.6 * ++piled;
        if (piled < 4) steps += `M${at(d, -FIST - 4)}L${at(d, FIST + 4)}`;
      }
    }
    const [cream, ropes, rope, rungs, rung] = svg.querySelectorAll<SVGPathElement>(".ladder path");
    for (const [p, d, wide] of [[cream, lines + steps, 15], [ropes, lines, 8.4], [rope, lines, 4.2], [rungs, steps, 11], [rung, steps, 6.6]] as const) {
      p.setAttribute("d", d);
      p.setAttribute("stroke-width", `${Math.max(wide * u, 0.6)}`);
    }
    // It tips the way it's going, and is never quite edge on as it turns around.
    const size = COPTER_SIZE * u, tilt = clamp(this.swing.fast / (u * 700), -1, 1) * 11, face = Math.abs(f.face) < 0.08 ? 0.08 : f.face, it = svg.querySelector(".copter")!;
    it.setAttribute("transform", `translate(${(f.x - r.x).toFixed(1)} ${(f.y - r.y).toFixed(1)}) rotate(${tilt.toFixed(2)}) scale(${(size * face).toFixed(4)} ${size.toFixed(4)})`);
    for (const g of it.querySelectorAll<SVGGElement>(".rotor, .tail")) {
      const [a, b] = g.dataset.at!.split(" ").map(Number), wide = (0.25 + 0.75 * Math.abs(Math.cos(t * 9))).toFixed(3);
      g.setAttribute("transform", `translate(${a} ${b}) ${g.matches(".rotor") ? `scale(${wide} 1)` : `rotate(${((t * 640) % 360).toFixed(0)})`} translate(${-a} ${-b})`);
    }
  }
}
