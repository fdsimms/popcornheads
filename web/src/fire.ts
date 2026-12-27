import { ASH, FLAME, LAYERS, SPARK, TONGUES, coalArt } from "./fireArt.ts";
import type { Toss } from "../../shared/toss.ts";

// Draws the popcorn that the ferro rod has set on fire on Now. What burns, how it spreads and which pieces make one fire is shared/fire.ts.

const less = matchMedia("(prefers-reduced-motion: reduce)");

export class FireDrawn {
  private layer: HTMLElement | null = null;
  /** Each piece that has burnt: its flame, and how black it is, over it. */
  private els = new Map<number, { flame: HTMLElement; coal: HTMLElement; drawn: string }>();
  private paths: SVGPathElement[] = [];

  /** Where everything is now. `air` is what all that's loose is drawn in, and `tall` how tall that is, because it's all drawn from the bottom (toss.tsx). */
  draw(toss: Toss, air: HTMLElement | null, tall: number) {
    const { flames, wind } = toss;
    if (!air || (!flames.burning && !flames.black.size && !this.els.size && !this.layer)) return;
    if (!flames.burning && !flames.black.size) {
      this.layer?.remove();
      this.layer = null;
      this.els.clear();
      return;
    }
    if (this.layer?.parentElement !== air) {
      this.els.clear();
      air.append((this.layer = document.createElement("div")));
      this.layer.innerHTML = `<div class="blaze"><svg width="1" height="1" overflow="visible">${LAYERS.map(({ fill, line }) => `<path fill="${fill}"${line ? ` stroke="${fill}" stroke-linejoin="round"` : ""}/>`).join("")}</svg></div>`;
      this.paths = [...this.layer.querySelectorAll("path")];
    }
    this.blazes(toss, tall);
    const here = new Map(toss.bits.map((b) => [b.id, b]));
    for (const [id, e] of this.els) if (!flames.black.has(id) || !here.has(id)) (e.flame.remove(), e.coal.remove(), this.els.delete(id));
    for (const [id, black] of flames.black) {
      const b = here.get(id), l = flames.lit.get(id), e = this.els.get(id) ?? this.add(id);
      if (!b) continue;
      const drawn = `${b.drawn} ${b.popped} ${b.half}`;
      if (e.drawn !== drawn) [e.drawn, e.coal.innerHTML] = [drawn, coalArt(b)];
      const at = `translate(${b.x}px, ${b.y - tall}px)`, k = toss.size * b.scale, up = l ? flames.strength(l) * l.front : 0, w = less.matches ? 0 : Math.sin(toss.clock * 15 + id * 2.1);
      e.coal.style.transform = `${at} rotate(${b.turn}rad) scale(${k})`;
      e.coal.style.opacity = `${black}`;
      e.flame.style.opacity = up ? "1" : "0";
      e.flame.style.transform = `${at} translateY(${-4 * k}px) skewX(${w * 7 - Math.max(-24, Math.min(24, b.vx * 0.05)) - wind.pushAt(b.x) * 30}deg) scale(${k * up * (1 - w * 0.07)}, ${k * up * (1.05 + w * 0.16)})`;
    }
  }
  private add(id: number) {
    const e = { flame: document.createElement("div"), coal: document.createElement("div"), drawn: "" };
    e.flame.className = e.coal.className = "fallen burnt";
    e.flame.innerHTML = FLAME;
    this.layer!.prepend(e.coal);
    this.layer!.append(e.flame);
    this.els.set(id, e);
    return e;
  }
  /** All the fires as one drawing, a layer at a time. */
  private blazes({ flames, wind, size: u, clock }: Toss, tall: number) {
    LAYERS.forEach(({ shape, line, foot }, i) => {
      let d = "";
      for (const f of flames.blazes) {
        const bent = wind.pushAt(f.x) * 46, floor = f.y - tall + 9 * u;
        /** `dx` across from the middle of it, this big, leaning this many degrees. */
        const tongue = (dx: number, k: number, lean: number, flip: number, n: number) => {
          if (k < 0.08) return;
          const w = less.matches ? 0 : Math.sin((clock * 13) / (1 + k * 0.35) + f.id * 1.9 + n * 2.3), kx = k * u * flip * (1 - w * 0.05), ky = k * u * (1 + w * 0.1), skew = Math.tan(((lean + w * 5 + bent) * Math.PI) / 180);
          d += TONGUES[shape].replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${(f.x + dx + a * kx - b * ky * skew).toFixed(1)} ${(floor + b * ky).toFixed(1)}`);
        };
        const out = 8.5 * f.k * u + f.wide * 0.75, way = f.id % 2 ? 1 : -1;
        tongue(-way * out * 0.1, f.k, 0, way, 0);
        tongue(way * out, f.k * 0.66 * f.sides[0], way * 7, -way, 1);
        tongue(-way * out * 1.05, f.k * 0.54 * f.sides[1], -way * 8, way, 2);
        // Low down it's all one.
        if (!foot || f.many < 2) continue;
        const rx = (foot[0] * f.k * f.sides[0] * u + f.wide * 1.15).toFixed(1), ry = (foot[1] * Math.sqrt(f.k) * u).toFixed(1), round = `a${rx} ${ry} 0 1 0 ${(+rx * 2).toFixed(1)} 0a${rx} ${ry} 0 1 0 ${(-rx * 2).toFixed(1)} 0Z`;
        d += `M${(f.x - +rx).toFixed(1)} ${(floor - foot[2] * f.k * u).toFixed(1)}${round}`;
      }
      this.paths[i].setAttribute("d", d);
      if (line) this.paths[i].setAttribute("stroke-width", `${line * Math.max(0.8, u)}`);
    });
  }
}

/** What flies off the rod when it's struck, this way. */
export function sparksIn(dust: HTMLElement | null, x: number, y: number, ux: number, uy: number) {
  for (let i = 0; i < (less.matches ? 4 : 15); i++) {
    const c = document.createElement("span"), size = 5 + Math.random() * 10, side = Math.random() * 2 - 1, far = 26 + Math.random() * 74;
    const dx = (ux - uy * side * 0.8) * far, dy = (uy + ux * side * 0.8) * far * 0.6 - 14 - Math.random() * 22;
    c.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    c.innerHTML = SPARK;
    dust?.append(c);
    const moves = less.matches ? [{ opacity: 1 }, { opacity: 0 }] : [
      { transform: "none" },
      { transform: `translate(${dx}px, ${dy}px) rotate(160deg)`, offset: 0.4, easing: "ease-in" },
      { transform: `translate(${dx * 1.35}px, ${dy + 60 + Math.random() * 40}px) rotate(330deg) scale(.3)` },
    ];
    c.animate(moves, { duration: 380 + Math.random() * 320, easing: "ease-out" }).onfinish = () => c.remove();
  }
}
/** What's left of a piece that has burned up. */
export function ashIn(dust: HTMLElement | null, x: number, y: number) {
  if (less.matches) return;
  for (let i = 0; i < 7; i++) {
    const c = document.createElement("i"), size = 3 + Math.random() * 4, dx = (Math.random() - 0.5) * 34;
    c.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${ASH[i % 3]};border-color:#1c1010`;
    dust?.append(c);
    c.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${8 + Math.random() * 6}px)`, offset: 0.4 }, { transform: `translate(${dx}px, 14px)`, opacity: 0 }], { duration: 1500, easing: "ease-out" }).onfinish = () => c.remove();
  }
}
