import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MOST_PHOTO } from "../../shared/pics.ts";

// Photos people send in the chat. They're files beside the database rather than rows in it, because it's copied whole every day (backups.ts),
// and that would keep 14 copies of every photo. So a copy of the database doesn't have them.

export interface Photos {
  put(id: string, bytes: Uint8Array): void;
  get(id: string): Uint8Array | null;
  remove(id: string): void;
  /** Deletes every one but these. For what went with a show, a group or a person. */
  sweep(keep: ReadonlySet<string>): void;
}

export function memoryPhotos(): Photos {
  const all = new Map<string, Uint8Array>();
  return {
    put: (id, bytes) => void all.set(id, bytes),
    get: (id) => all.get(id) ?? null,
    remove: (id) => void all.delete(id),
    sweep: (keep) => all.forEach((_, id) => keep.has(id) || all.delete(id)),
  };
}

/** An id is letters, digits, "-" and "_" (shared/talk.ts), so it's safe as a file's name. */
export function diskPhotos(dir: string): Photos {
  const file = (id: string) => join(dir, `${id}.jpg`);
  mkdirSync(dir, { recursive: true });
  return {
    put: (id, bytes) => writeFileSync(file(id), bytes),
    get(id) {
      try {
        return readFileSync(file(id));
      } catch {
        return null;
      }
    },
    remove: (id) => rmSync(file(id), { force: true }),
    sweep(keep) {
      for (const f of readdirSync(dir)) if (f.endsWith(".jpg") && !keep.has(f.slice(0, -4))) rmSync(join(dir, f), { force: true });
    },
  };
}

export interface Jpeg {
  bytes: Uint8Array;
  w: number;
  h: number;
}
/**
 * A JPEG with its size, and without what a camera writes into one (where it was taken, above all), or null when it isn't one. The phone's own
 * copy leaves that out already, and this is in case something else sends one.
 */
export function cleanJpeg(data: Uint8Array): Jpeg | null {
  if (data.length > MOST_PHOTO || data[0] !== 0xff || data[1] !== 0xd8) return null;
  const keep = [data.subarray(0, 2)];
  let at = 2, size: { w: number; h: number } | null = null;
  while (at + 4 <= data.length && data[at] === 0xff) {
    const marker = data[at + 1], length = (data[at + 2] << 8) | data[at + 3];
    if (length < 2 || at + 2 + length > data.length) return null;
    // The picture itself starts here, and goes to the end.
    if (marker === 0xda) {
      if (!size) return null;
      keep.push(data.subarray(at));
      return { bytes: Buffer.concat(keep), ...size };
    }
    if (marker >= 0xc0 && marker <= 0xc3) size = { h: (data[at + 5] << 8) | data[at + 6], w: (data[at + 7] << 8) | data[at + 8] };
    // Exif and XMP (0xe1), Photoshop's notes (0xed) and comments (0xfe).
    if (marker !== 0xe1 && marker !== 0xed && marker !== 0xfe) keep.push(data.subarray(at, at + 2 + length));
    at += 2 + length;
  }
  return null;
}
