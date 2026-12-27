import type { Toss } from "../../shared/toss.ts";

// How what's drawn moves in the wind under the helicopter (shared/wind.ts says how hard it blows where, and pushes what's loose): the leaves, the vines and the
// roof, the rings on the water, and what blows past. The things in the scenery that already move by themselves do it in camp.ts.

/** A drawing that turns in the wind around x, y, up to about `give` degrees. One that's `far` is out at the island. */
export const gust = (svg: string, x: number, y: number, give: number, far = false) => `<g class="gust${far ? " far" : ""}" data-at="${x} ${y}" data-give="${give}">${svg}</g>`;
/** One that leans instead, with its foot at x, y. */
export const leans = (svg: string, x: number, y: number, give: number) => `<g class="gust" data-at="${x} ${y}" data-give="${give}" data-leans="1">${svg}</g>`;

interface Caught { el: SVGElement; /** Where it is across the window. */ x: number; give: number; at: string; /** Any number, so they don't all shake at once. */ n: number; leans: boolean; wide: boolean; far: boolean }
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Everything on Now that the wind moves and that's only drawn. */
export class Blown {
  private caught: Caught[] = [];
  private moving = false;
  private leaves = 0;
  private dust = 0;

  /** Where each of them is, once, because asking takes too long to do in every frame. */
  private gather(poster: Element) {
    this.caught = [...poster.querySelectorAll<SVGGElement>(".gust")].map((el) => {
      const r = el.getBoundingClientRect(), way = el.getScreenCTM()!.a < 0 ? -1 : 1, at = el.dataset.at!, give = +el.dataset.give!, [x, y] = at.split(" ").map(Number);
      // Everything with an outline is there twice, and both have to go the same way, so this has to come out the same for both.
      return { el, x: r.x + r.width / 2, give: give * way, at, n: Math.abs(give) * 1.3 + x * 0.13 + y * 0.37, leans: !!el.dataset.leans, wide: r.width > innerWidth * 0.8, far: el.classList.contains("far") };
    });
  }
  /** Moves it all. Once the wind has dropped, that's back to how it was. `poster` is all of the picture. */
  move({ wind }: Toss, poster: Element) {
    if (!wind.blowing) {
      if (this.moving) for (const c of this.caught) c.el.removeAttribute("transform");
      [this.moving, this.caught] = [false, []];
    } else if (!this.moving || this.caught.some((c) => !c.el.isConnected)) this.gather(poster);
    this.moving = wind.blowing;
    for (const { el, x, give, at, n, leans, wide, far } of this.caught) {
      const a = give * (far ? wind.far * (0.62 + wind.flutter(n)) : wide ? wind.near * 0.8 * wind.flutter(n) : 0.75 * wind.pushAt(x) + wind.forceAt(x) * wind.flutter(n)), [u, v] = at.split(" ");
      el.setAttribute("transform", leans ? `translate(${u} ${v}) skewX(${(-a).toFixed(2)}) translate(${-u} ${-v})` : `rotate(${a.toFixed(2)} ${at})`);
    }
    poster.querySelectorAll(".ripple").forEach((el, i) => {
      const u = (wind.t * 0.9 + i / 3) % 1;
      el.setAttribute("transform", `translate(0 7) scale(${(1 + u * 0.75).toFixed(3)} ${(1 + u * 0.9).toFixed(3)})`);
      el.setAttribute("opacity", (wind.far * (1 - u) * 0.9).toFixed(3));
    });
  }

  /** Leaves off the trees, and dust along the ground, for `dt` seconds. `r` is where the scenery is in the window, `low` is how far down its trees go, and `foot` how far down people stand. */
  litter({ wind }: Toss, dust: HTMLElement | null, dt: number, r: DOMRect, low: number, foot: number) {
    if (!dust || wind.near < 0.1) return;
    const small = Math.max(0.75, Math.min(1.5, r.width / 520));
    const blow = (what: string, x: number, y: number, w: number, h: number, moves: Keyframe[], takes: number) => {
      const c = document.createElement("i");
      c.className = what;
      c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      dust.append(c);
      c.animate(moves, { duration: takes, easing: what === "dirt" ? "ease-out" : "linear" }).onfinish = () => c.remove();
      return c;
    };
    this.leaves += wind.near * dt * 17;
    this.dust += wind.near * dt * 15;
    for (; this.leaves >= 1; this.leaves--) {
      const size = between(10, 17) * small, x = r.x + between(0.02, 0.98) * r.width, y = low - between(0.35, 1) * Math.min(r.height, r.width * 0.62), way = Math.sign(x - wind.x) || 1;
      const far = way * between(110, 340) * small, down = between(40, 260) * small, spin = way * between(300, 900), up = between(12, 60);
      blow("blown", x, y, size * 0.75, size, [
        { transform: "rotate(0deg) scale(.4)", opacity: 0 },
        { transform: `translate(${far * 0.2}px, ${-up}px) rotate(${spin * 0.25}deg)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${far * 0.62}px, ${down * 0.25 - up * 0.4}px) rotate(${spin * 0.65}deg) scaleX(.5)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${far}px, ${down}px) rotate(${spin}deg)`, opacity: 0 },
      ], between(900, 1700)).innerHTML = LEAF.replace("#7FA94B", COLORS[Math.floor(Math.random() * COLORS.length)]);
    }
    for (; this.dust >= 1; this.dust--) {
      const size = between(12, 26) * small, way = Math.random() < 0.5 ? -1 : 1, x = wind.x + way * between(4, 60) * small, y = foot - between(0, 12) * small;
      blow("dirt", x - size / 2, y - size / 2, size, size * 0.62, [
        { transform: "scale(.4)", opacity: 0 },
        { transform: `translate(${way * 26 * small}px, -3px) scale(1)`, opacity: 0.75, offset: 0.25 },
        { transform: `translate(${way * between(90, 190) * small}px, ${-between(8, 34)}px) scale(1.9)`, opacity: 0 },
      ], between(700, 1200));
    }
  }
}
const LEAF = `<svg viewBox="-9 -20 18 24" width="100%" height="100%" overflow="visible"><path d="M0 2C9 -3 8 -13 0 -19C-8 -13 -9 -3 0 2Z" fill="#7FA94B" stroke="#3E5A2C" stroke-width="2.2" stroke-linejoin="round"/><path d="M0 0V-14" stroke="#B9D07F" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const COLORS = ["#6F9A44", "#5D8A44", "#A9B455", "#B98A3E"];
