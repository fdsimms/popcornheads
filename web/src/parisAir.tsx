import { type ReactNode, memo } from "react";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { CREAM, RED, bit, heartD, num, solid } from "./draw.ts";
import { Outline } from "./outline.tsx";
import { AIRY, PIGEON, WET, flake } from "./paris.ts";
import { Box, NOBODY, Sitting } from "./popcorn.tsx";
import { personOf } from "./toss.tsx";
import type { Mood } from "../../shared/boxes.ts";
import type { Outfit } from "../../shared/outfit.ts";
import { CRUMBS, type Finger, LOVES, type Photo, type Pose, WISPS, type Wisp, wispOf } from "../../shared/paris.ts";
import type { Toss, Tub } from "../../shared/toss.ts";
import { popIn } from "../../shared/tricks.ts";

// Draws what comes of tapping the things from Emily in Paris on Now: champagne, scent, photos, and a pigeon that comes for the crumbs of a croissant. What happens is
// worked out in shared/paris.ts. An omelette, the notes of a song and a macaron are in props.tsx. Champagne out of the tray and off the bar cart is drawn the same way, from shared/bubbly.ts.

const less = matchMedia("(prefers-reduced-motion: reduce)");
type Pt = readonly [x: number, y: number];
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** The two sides of a line that's so wide at each place along it. */
const sides = (line: readonly Pt[], wide: readonly number[]) => ([1, -1] as const).map((way) => line.map(([x, y], i): Pt => {
  const [a, b] = line[Math.max(0, i - 1)], [d, e] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(d - a, e - b) || 1;
  return [x - ((e - b) / l) * wide[i] * way, y + ((d - a) / l) * wide[i] * way];
}));
/** A smooth curve through all of them, from where the pen is on the first. */
const smooth = (line: readonly Pt[]) => line.slice(1, -1).map(([x, y], i) => { const [a, b] = line[i + 2], last = i === line.length - 3; return `Q${num(x)} ${num(y)} ${num(last ? a : (x + a) / 2)} ${num(last ? b : (y + b) / 2)}`; }).join("");
/** Such a line as one shape, round at the end that's the furthest away. */
function ribbon(line: readonly Pt[], wide: readonly number[]): string {
  const [right, left] = sides(line, wide), n = line.length - 1, [x, y] = line[n], [a, b] = line[n - 1], l = Math.hypot(x - a, y - b) || 1, out = wide[n] * 1.33, by: Pt = [((x - a) / l) * out, ((y - b) / l) * out];
  const back = left.reverse();
  return `M${right[0].map(num).join(" ")}${smooth(right)}C${num(right[n][0] + by[0])} ${num(right[n][1] + by[1])} ${num(back[0][0] + by[0])} ${num(back[0][1] + by[1])} ${back[0].map(num).join(" ")}${smooth(back)}Z`;
}
/** Part of a line, that far off to one side of it. */
const beside = ({ line, wide }: Finger, from: number, to: number, off: number): string => {
  const n = line.length - 1, a = Math.round(n * from), side = sides(line, wide.map((w) => w * Math.abs(off)))[off < 0 ? 1 : 0].slice(a, Math.max(a + 3, Math.round(n * to) + 1));
  return side.length < 3 ? "" : `M${side[0].map(num).join(" ")}${smooth(side)}`;
};

/** What a stream is made of, from the back to the front. Every edge is behind every filling, so that it's all one stream. */
const LAYERS = ["around", "edge", "inside", "light", "deep"] as const;

/** What's drawn again for every frame, straight on the page: the streams, and the scent coming off people. */
export class ParisDrawn {
  private layer: HTMLElement | null = null;
  private streams = new Map<number, { g: SVGGElement; paths: SVGPathElement[]; fizz: SVGPathElement }>();
  private scents = new Map<string, SVGGElement>();

  /** Where it all is now. `air` is what everything loose is drawn in, and `tall` how tall that is, because it's drawn from the bottom (toss.tsx). */
  draw(toss: Toss, air: HTMLElement | null, tall: number) {
    const { paris, bubbly } = toss, some = paris.streams.length + paris.scents.length + bubbly.pours.length;
    if (!air || (!some && !this.layer)) return;
    if (!some || this.layer?.parentElement !== air) {
      this.layer?.remove();
      this.layer = null;
      this.streams.clear();
      this.scents.clear();
      if (!some) return;
      air.append((this.layer = document.createElement("div")));
      this.layer.className = "blaze";
      this.layer.innerHTML = '<svg width="1" height="1" overflow="visible"></svg>';
    }
    const svg = this.layer!.firstElementChild!;
    const group = () => svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "g"));
    this.waft(toss, tall, group);
    const streams = [
      ...paris.streams.map((j) => ({ id: j.id, kind: j.kind, k: toss.tubs.get(j.of)?.spot.k ?? 1, fingers: paris.fingers(j) })),
      ...bubbly.pours.map((p) => ({ id: p.id, kind: "champagne" as const, k: p.k, fingers: bubbly.fingers(p) })),
    ];
    for (const [id, e] of this.streams) if (!streams.some((j) => j.id === id)) (e.g.remove(), this.streams.delete(id));
    for (const j of streams) {
      const { k } = j, wet = j.kind === "champagne", [fill, line, light, deep] = WET[j.kind], [cream, edge] = wet ? [9.4, 3] : [6.4, 2];
      let e = this.streams.get(j.id);
      if (!e) {
        const g = group(), round = 'stroke-linejoin="round" stroke-linecap="round"';
        const how = { around: `fill="${CREAM}" stroke="${CREAM}" stroke-width="${cream * k}"`, edge: `fill="${line}" stroke="${line}" stroke-width="${edge * k}"`, inside: `fill="${fill}"`, light: `fill="none" stroke="${light}" stroke-width="${(wet ? 3.4 : 1.8) * k}"`, deep: `fill="none" stroke="${deep}" stroke-width="${(wet ? 2.6 : 1.6) * k}"` };
        g.innerHTML = LAYERS.map((name) => `<path ${how[name]} ${round}/>`).join("") + `<path fill="${wet ? "#FFFDF4" : fill}" stroke="${wet ? "#E2AC3E" : line}" stroke-width="${1.2 * k}"/>`;
        const all = [...g.querySelectorAll("path")];
        this.streams.set(j.id, (e = { g, paths: all.slice(0, -1), fizz: all.at(-1)! }));
      }
      const fingers = j.fingers.map((f) => ({ ...f, line: f.line.map(([x, y]): [number, number] => [x, y - tall]) }));
      LAYERS.forEach((name, l) => e.paths[l].setAttribute("d", fingers.map((f, i) => {
        // Its edge is a line around it, half of which is outside. What's inside starts where that ends.
        return name === "light" ? (wet ? this.gleam(f, i) : beside(f, 0.05, i ? 0.72 : 0.9, i % 2 ? 0.46 : -0.46)) : name === "deep" ? (wet ? (i ? "" : beside(f, 0.3, 0.62, -0.62) + beside(f, 0.7, 0.93, 0.1)) : beside(f, 0.3, 0.8, i % 2 ? -0.42 : 0.44)) : ribbon(f.line, name === "inside" ? f.wide.map((w) => Math.max(0.3, w - (edge * k) / 2)) : f.wide);
      }).join("")));
      // The fizz goes along with it.
      let fizz = "";
      if (wet) for (let i = 0; i < 15; i++) {
        const f = fingers[0];
        if (!f) break;
        const n = f.line.length - 1, along = ((toss.clock * 1.7 + i * 0.618) % 1) * 0.86 + 0.08, at = Math.round(along * n), [x, y] = f.line[at], r = (1.5 + (i % 3) * 0.5) * k, off = Math.sin(i * 2.4) * f.wide[at] * 0.55;
        fizz += `M${num(x - r + off * 0.6)} ${num(y + off)}a${num(r)} ${num(r)} 0 1 0 ${num(2 * r)} 0a${num(r)} ${num(r)} 0 1 0 ${num(-2 * r)} 0Z`;
      }
      // A few drops go ahead of a splash of perfume.
      else if (fingers.length > 2) for (const [i, r] of [[0, 1.7], [1, 2.2], [2, 1.9]]) {
        const { line, wide } = fingers[i], n = line.length - 1, [x, y] = line[n], [a, b] = line[n - 1], l = Math.hypot(x - a, y - b) || 1, far = (7 + i * 2) * k, size = Math.min(1, wide[n] / (1.6 * k)) * r * k;
        if (size > 0.3) fizz += `M${num(x + ((x - a) / l) * far - size)} ${num(y + ((y - b) / l) * far)}a${num(size)} ${num(size)} 0 1 0 ${num(2 * size)} 0a${num(size)} ${num(size)} 0 1 0 ${num(-2 * size)} 0Z`;
      }
      e.fizz.setAttribute("d", fizz);
    }
  }

  /** The light on champagne: two long streaks on the stream itself, and one down each run. */
  private gleam = (f: Finger, i: number) => (i ? beside(f, 0.25, 0.85, 0.25) : beside(f, 0.06, 0.66, 0.58) + beside(f, 0.36, 0.94, 0.24));
  private waft(toss: Toss, tall: number, group: () => SVGGElement) {
    const { scents } = toss.paris;
    for (const [on, g] of this.scents) if (!scents.some((s) => s.on === on)) (g.remove(), this.scents.delete(on));
    for (const { on, at } of scents) {
      const t = toss.tubs.get(on), g = this.scents.get(on) ?? group(), s = toss.clock - at;
      this.scents.set(on, g);
      if (!t) continue;
      const seen = t.spot.k > 0 && t.spot.y + 150 * t.spot.k > 0 && t.spot.y < toss.room.floor;
      const wisps = seen ? WISPS.map((w) => this.wisp(toss, t, tall, w, s)) : [], hearts = seen ? LOVES.map(([from, x, r]) => this.love(toss, t, tall, s - from, x, r)) : [], all = [...wisps, ...hearts].filter((x) => x !== null);
      // Every outline first, so that where two cross they're both in front of it.
      g.innerHTML = all.map(([d, , , left, k]) => `<path d="${d}" fill="${CREAM}" stroke="${CREAM}" stroke-width="${num(5.6 * k)}" stroke-linejoin="round" opacity="${num(left)}"/>`).join("") + all.map(([d, fill, line, left, k]) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${num(1.7 * k)}" stroke-linejoin="round" opacity="${num(left)}"/>`).join("");
    }
  }
  /** One ribbon: its shape, what it's filled with, the color of its line, how much of it there is to see, and how big the box is. */
  private wisp(toss: Toss, t: Tub, tall: number, w: Wisp, s: number): [string, string, string, number, number] | null {
    const now = wispOf(less.matches ? (s < 6 ? Math.min(1, s / 0.3) : s - 4.6) - (w.at > 0.6 ? 9 : 0) : s - w.at), n = 34, { k } = t.spot;
    if (!now) return null;
    const { from, to, up, full, left } = now, line: [number, number][] = [], wide: number[] = [], sways = less.matches ? 0 : (s - w.at) * 1.1, first = Math.sign(w.way || 1) > 0 ? 0 : Math.PI;
    let [x, y] = [w.x, w.y + toss.crownOf(t) - (less.matches ? 0 : up)];
    for (let i = 0; i <= n; i++) {
      const q = i / n, end = Math.max(0, (q - 0.62) / 0.38);
      if (q >= from && q <= to) {
        const p = (q - from) / Math.max(0.05, to - from), [px, py] = toss.drawnAt(t, x, y);
        line.push([px, py - tall]);
        wide.push((w.fat * full * Math.sin(Math.PI * clamp(p) ** 0.8) ** 0.85 + 0.35 * full) * k);
      }
      const turned = (w.way * Math.PI) / 180 + 0.8 * Math.sin(first + q * 1.25 * Math.PI * 2 - sways) * (w.curl ? 1 - end : 1) + w.curl * end ** 1.5;
      [x, y] = [x + (Math.sin(turned) * w.long) / n, y - (Math.cos(turned) * w.long) / n];
    }
    if (line.length < 3) return null;
    const [fill, edge] = AIRY[w.soft ? "soft" : "front"];
    return [ribbon(line, wide), fill, edge, left, k];
  }
  private love(toss: Toss, t: Tub, tall: number, s: number, x: number, r: number): [string, string, string, number, number] | null {
    if (s <= 0 || s > 1.9 || less.matches) return null;
    const [px, py] = toss.drawnAt(t, x + Math.sin(s * 3.1 + x) * 6, toss.crownOf(t) - 14 - s * 34), { k } = t.spot;
    return [heartD(px, py - tall, r * k * popIn(s)), "#F0699F", "#A93A6E", clamp((1.9 - s) / 0.4), k];
  }
}

// ===== A photo =====

type Looks = [eyes: Outfit["eyes"], mouth: Outfit["mouth"]];
/** Somebody in a photo: who (0 is on the left, 1 took it, 2 is on the right), where, how big, how far they lean, and the face they make. */
interface In { who: 0 | 1 | 2; x: number; y: number; k?: number; turn?: number; looks: Looks; /** They're hanging into it from the top. */ over?: true }
/** What everyone does in each, from the back to the front, and the color behind them. A photo is 230 of these across and 183 down. */
const POSING: Record<Pose, { back: string; all: In[]; hearts?: [x: number, y: number, r: number, turn: number][] }> = {
  lean: { back: "#8FD3E8", all: [{ who: 0, x: -14, y: 14, turn: 12, looks: ["wink", "smile"] }, { who: 2, x: 118, y: 14, turn: -12, looks: ["starry", "toothy"] }, { who: 1, x: 52, y: 22, looks: ["lashes", "smile"] }] },
  kisses: { back: "#F9B4CF", all: [{ who: 1, x: 55, y: 34, looks: ["scared", "ooh"] }, { who: 0, x: -34, y: 26, turn: 17, looks: ["smiling", "kiss"] }, { who: 2, x: 143, y: 26, turn: -17, looks: ["wink", "kiss"] }], hearts: [[84, 32, 9, -14], [112, 22, 6, 12]] },
  pyramid: { back: "#FFD873", all: [{ who: 2, x: 76, y: 9, k: 0.66, turn: -4, looks: ["starry", "laughing"] }, { who: 0, x: 40, y: 88, k: 0.66, turn: 2, looks: ["scared", "toothy"] }, { who: 1, x: 112, y: 88, k: 0.66, turn: -2, looks: ["angry", "serious"] }] },
  upside: { back: "#B9E3A0", all: [{ who: 1, x: 62, y: 0, k: 0.92, turn: 3, looks: ["laughing", "laughing"], over: true }, { who: 0, x: -10, y: 78, k: 0.72, turn: 8, looks: ["dots", "ooh"] }, { who: 2, x: 152, y: 78, k: 0.72, turn: -8, looks: ["love", "gasp"] }] },
  close: { back: "#CDB6F2", all: [{ who: 0, x: 122, y: 22, k: 0.58, turn: 6, looks: ["laughing", "laughing"] }, { who: 2, x: 162, y: 86, k: 0.58, turn: 10, looks: ["wink", "tongue"] }, { who: 1, x: -52, y: -58, k: 1.72, turn: -5, looks: ["wink", "kiss"] }] },
  away: { back: "#FFB37A", all: [{ who: 0, x: -10, y: 24, turn: -11, looks: ["side-eye", "serious"] }, { who: 1, x: 55, y: 16, turn: -11, looks: ["side-eye", "smirk"] }, { who: 2, x: 120, y: 24, turn: -11, looks: ["side-eye", "serious"] }] },
};
/** For two of them, how far everyone moves over so that they're in the middle. */
const over = (pose: Pose, who: Photo["who"]) => (pose !== "lean" && pose !== "away" ? 0 : (who[0] ? 0 : -32) + (who[2] ? 0 : 32));
const FRAME = solid("M-42 -36H42V42H-42Z", "#FFFDF4", 2);

/** One photo, with everybody as they're dressed. How full they are is still what they've answered, whatever face they make. */
export const PhotoArt = memo(function PhotoArt({ pose, who, moods }: { pose: Pose; who: Photo["who"]; moods: readonly Mood[] }) {
  const { person } = useApp(), { back, all, hearts = [] } = POSING[pose], by = over(pose, who);
  const inside: ReactNode = all.map(({ who: n, x, y, k = 1, turn = 0, looks: [eyes, mouth], over }) => {
    if (!who[n]) return null;
    const p = person(personOf(who[n]!)) ?? NOBODY, of = { box: p.box, outfit: { ...p.outfit, eyes, mouth, ...(n === 1 && { hand: "none" as const }) } };
    return (
      <g key={n} transform={`${over ? "rotate(180 115 68) " : ""}translate(${x + by} ${y}) scale(${k}) translate(-2 0) rotate(${turn} 60 151)`}>
        <Sitting.Provider value><Box of={of} mood={moods[n]} size="124px" style={{ height: 156 }} /></Sitting.Provider>
      </g>
    );
  });
  return (
    <svg viewBox="-60 -60 120 120" style={{ width: 120, height: 120, margin: "0 0 -60px -60px" }}>
      <Outline><Art svg={FRAME} /></Outline>
      <Art svg={bit("M-37 -31H37V28H-37Z", back)} />
      <svg className="picture" x="-37" y="-31" width="74" height="59" viewBox="0 6 230 183.4">
        {inside}
        <Outline>{hearts.map(([x, y, r, turn]) => <Art key={x} svg={solid(heartD(x, y, r), RED, 2.2)} at={`rotate(${turn} ${x} ${y})`} />)}</Outline>
      </svg>
      <rect className="develops" x="-37" y="-31" width="74" height="59" fill="#FFFDF4" />
      <Art svg={solid(heartD(0, 35, 3.6), RED, 1.2)} />
    </svg>
  );
});

// ===== A pigeon =====

const CRUMB_AT: readonly Pt[] = [[-13, -2], [-6, 2.4], [1, -1.4], [8, 2], [14, -1.6]];
const AT = { width: 80, height: 80, margin: "0 0 -40px -40px" };
const PigeonArt = memo(function PigeonArt() {
  return <svg viewBox="-40 -40 80 80" style={AT}><Outline><Art svg={PIGEON} /></Outline></svg>;
});
const Crumbs = memo(function Crumbs() {
  return <svg viewBox="-40 -40 80 80" style={AT}>{CRUMB_AT.map(([x, y], i) => <g key={i} className={`crumb${i}`} transform={`translate(${x} ${y})`}><Outline wide={1.8}><Art svg={flake([3, 2.4, 2.7, 2.1, 2.5][i])} /></Outline></g>)}</svg>;
});

/** The elements each photo, each pigeon and its crumbs are drawn in. */
export type ParisEls = Map<string, HTMLElement>;
export function ParisLoose({ toss, els }: { toss: Toss; els: ParisEls }) {
  const put = (key: string) => (el: HTMLElement | null) => void (el ? els.set(key, el) : els.delete(key));
  return (
    <>
      {toss.paris.visits.map(({ id }) => (
        <div key={id}>
          <div className="fallen" ref={put(`crumbs ${id}`)}><Crumbs /></div>
          <div className="fallen" ref={put(`pigeon ${id}`)}><PigeonArt /></div>
        </div>
      ))}
      {toss.paris.photos.map((p) => <div key={p.id} className="fallen" ref={put(`photo ${p.id}`)}><Taken p={p} toss={toss} /></div>)}
    </>
  );
}
/** What everybody has answered is as it was when it was taken. */
const Taken = memo(function Taken({ p, toss }: { p: Photo; toss: Toss }) {
  return <PhotoArt pose={p.pose} who={p.who} moods={p.who.map((id) => (id && toss.tubs.get(id)?.mood) || "in")} />;
}, (a, b) => a.p.id === b.p.id);

/** Puts them where they are now. */
export function drawParis(toss: Toss, els: ParisEls, tall: number) {
  const { paris, clock } = toss;
  for (const p of paris.photos) {
    const el = els.get(`photo ${p.id}`), s = clock - p.born, going = 1 - p.left, still = less.matches;
    if (!el) continue;
    // It hangs there, and then it rocks from side to side on its way down.
    const sway = still ? 0 : Math.sin(s * 2.6 + p.id) * 1.6 + Math.sin(going * 7) * 9 * going;
    el.style.transform = `translate(${p.x + (still ? 0 : Math.sin(going * 6) * 14 * p.size)}px, ${p.y - tall + (still ? 0 : going * going * 90 * p.size)}px) rotate(${p.turn + sway}deg) scale(${p.size * (still ? 1 : popIn(s))})`;
    el.style.opacity = `${Math.min(1, p.left * 2.2)}`;
  }
  for (const v of paris.visits) {
    const el = els.get(`pigeon ${v.id}`), on = els.get(`crumbs ${v.id}`), s = paris.since(v);
    if (on) {
      on.style.transform = `translate(${v.mid[0]}px, ${v.mid[1] - tall}px) scale(${v.k})`;
      for (let i = 0; i < CRUMBS; i++) on.querySelector(`.crumb${i}`)?.setAttribute("opacity", i < v.crumbs ? "1" : "0");
    }
    if (!el) continue;
    // With each step its head goes first, and its body after it. It pecks a few times, with a look in between.
    const step = v.doing === "walks" ? Math.abs(Math.sin(s * 15)) : 0, down = v.doing === "pecks" && (s * 3.4) % 1 > 0.36;
    el.style.opacity = clock < v.since && v.doing === "comes" ? "0" : `${v.left}`;
    el.style.transform = `translate(${v.x}px, ${v.y - tall - (8.6 + step * 1.8) * v.k}px) rotate(${v.face * (v.turn + (down ? 0.42 : 0))}rad) scale(${v.face * v.k}, ${v.k})`;
    el.dataset.pose = v.doing === "pecks" ? (down ? "pecks" : "looks") : v.doing;
  }
}
