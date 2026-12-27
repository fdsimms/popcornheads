import { decode } from "jpeg-js";
import type { DB } from "./db.ts";
import type { Sources } from "./sources.ts";
import { type Lab, distance, hexToLch, hueGap, labToHex, rgbToLab } from "../../shared/color.ts";
import type { Colors } from "../../shared/look.ts";

// The two colors kept from each picture, which its pages are drawn in (shared/look.ts turns them into a page's colors). A picture is
// read once. TVmaze's are nearly all JPEGs, which a small decoder written in JavaScript can read; anything else gets a stand-in.

interface Swatch {
  hex: string;
  /** How much of the picture it is, 0 to 1. */
  share: number;
}
/** About this many pixels a side are looked at. More changes nothing. */
const SAMPLE = 64;
/** Colors nearer than this are one color. */
const SAME = 0.1;

/** The few colors a person would name, the biggest first, from pixels (RGBA, row by row). */
export function swatchesOf({ width, height, data }: { width: number; height: number; data: Uint8Array }): Swatch[] {
  const step = Math.max(1, Math.floor(Math.max(width, height) / SAMPLE));
  // First into a coarse grid of similar colors, then the fullest cells gather up their neighbors.
  const cells = new Map<string, { sum: Lab; n: number }>();
  let total = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const lab = rgbToLab([data[i], data[i + 1], data[i + 2]]);
      const key = lab.map((v) => Math.round(v / 0.04)).join();
      const cell = cells.get(key) ?? { sum: [0, 0, 0] as Lab, n: 0 };
      cells.set(key, cell);
      for (let k = 0; k < 3; k++) cell.sum[k] += lab[k];
      cell.n++;
      total++;
    }
  }
  const mean = (x: { sum: Lab; n: number }) => x.sum.map((v) => v / x.n) as Lab;
  const groups: { sum: Lab; n: number; at: Lab }[] = [];
  for (const cell of [...cells.values()].sort((a, b) => b.n - a.n)) {
    const at = mean(cell);
    const near = groups.map((g) => ({ g, d: distance(g.at, at) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < SAME) {
      for (let k = 0; k < 3; k++) near.g.sum[k] += cell.sum[k];
      near.g.n += cell.n;
    } else groups.push({ sum: [...cell.sum], n: cell.n, at });
  }
  return groups.map((g) => ({ hex: labToHex(mean(g)), share: g.n / total })).sort((a, b) => b.share - a.share).filter((s, i) => i === 0 || s.share >= 0.008);
}

/** The one to draw the page in, which is big and preferably colorful, and the one that stands out most from it. */
export function colorsFrom(swatches: Swatch[]): Colors {
  const all = swatches.map((s) => ({ ...s, ...hexToLch(s.hex) }));
  // Near black and near white, a color can't be seen to be one.
  const vivid = (s: { l: number; c: number }) => Math.min(1, s.c / 0.12) * (s.l < 0.2 ? s.l / 0.2 : 1);
  const main = [...all].sort((a, b) => b.share * (1 + vivid(b) * 3) - a.share * (1 + vivid(a) * 3))[0];
  const loud = all.filter((s) => s.c > 0.07 && s.l > 0.35 && (main.c < 0.03 || hueGap(s.h, main.h) > 35)).sort((a, b) => vivid(b) * Math.sqrt(b.share) - vivid(a) * Math.sqrt(a.share))[0];
  return [main.hex, loud?.hex ?? null];
}

/** A picture's colors, or null when it isn't one that can be read. */
export function readColors(bytes: Uint8Array): Colors | null {
  try {
    return colorsFrom(swatchesOf(decode(bytes, { useTArray: true, maxResolutionInMP: 4, maxMemoryUsageInMB: 64 })));
  } catch {
    return null;
  }
}

/** Reads any pictures that haven't been, or only the ones given. One that can't be fetched is tried again another time. */
export async function readPictures(db: DB, sources: Sources, now: () => Date, only?: string[]) {
  const urls = only ?? (db.prepare("SELECT art FROM titles WHERE art IS NOT NULL UNION SELECT art FROM releases WHERE art IS NOT NULL UNION SELECT art FROM suggestions WHERE art IS NOT NULL").all() as { art: string }[]).map((x) => x.art);
  for (const url of urls) {
    if (db.prepare("SELECT 1 FROM pictures WHERE url = ?").get(url)) continue;
    let bytes: Uint8Array | null;
    try {
      bytes = await sources.picture(url);
    } catch {
      // No connection, most likely, and the rest would only fail the same way.
      return;
    }
    const colors = bytes && readColors(bytes);
    db.prepare("INSERT OR REPLACE INTO pictures (url, colors, read_at) VALUES (?, ?, ?)").run(url, colors ? JSON.stringify(colors) : "", now().toISOString());
  }
}
export function colorsOf(db: DB, url: string | null): Colors | null {
  const row = url ? (db.prepare("SELECT colors FROM pictures WHERE url = ?").get(url) as { colors: string } | undefined) : undefined;
  return row?.colors ? (JSON.parse(row.colors) as Colors) : null;
}
