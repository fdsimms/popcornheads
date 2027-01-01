import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Readable, Transform } from "node:stream";

// Where photos and videos from the chat are kept: in storage of their own (bucket.ts), or beside the database when there isn't any. They're files
// rather than rows in it, because it's copied whole every day (backups.ts), and that would keep 14 copies of every photo. So a copy of the database
// doesn't have them.

export interface Files {
  put(name: string, bytes: Uint8Array, type: string): Promise<void>;
  get(name: string): Promise<Uint8Array | null>;
  remove(name: string): Promise<void>;
  /** Deletes every one but these. For what went with a show, a group or a person. */
  sweep(keep: ReadonlySet<string>): Promise<void>;
  /** Too big to be held in memory, or beside the database, so only in storage of its own. */
  big?: {
    /** `size` has to be right, and `clean` can't change it. */
    put(name: string, size: number, body: Readable, type: string, clean: Transform): Promise<void>;
    /** Some of it, for a `range` as a browser asks for one. */
    open(name: string, range?: string): Promise<{ status: 200 | 206 | 416; headers: Record<string, string>; body: Readable } | null>;
    has(name: string): Promise<boolean>;
  };
}

/** An id is letters, digits, "-" and "_" (shared/talk.ts), so it's safe in a file's name. */
export const photoName = (id: string) => `photos/${id}.jpg`;
/** The picture of a page that somebody sent a link to. */
export const linkName = (id: string) => `links/${id}`;
export const videoName = (id: string) => `videos/${id}.mp4`;

export function memoryFiles(most = Infinity): Files {
  const all = new Map<string, Uint8Array>();
  return {
    async put(name, bytes) {
      all.set(name, bytes);
      // The oldest go first, and never the one that was just sent.
      for (const old of all.keys()) if (old !== name && [...all.values()].reduce((n, x) => n + x.length, 0) > most) all.delete(old);
    },
    get: async (name) => all.get(name) ?? null,
    remove: async (name) => void all.delete(name),
    sweep: async (keep) => all.forEach((_, name) => keep.has(name) || all.delete(name)),
  };
}

const FOLDERS = ["photos", "links"];
/** The names of everything in `dir`. */
const onDisk = (dir: string) => FOLDERS.flatMap((folder) => readdirSync(join(dir, folder)).map((f) => `${folder}/${f}`));

export function diskFiles(dir: string): Files {
  for (const folder of FOLDERS) mkdirSync(join(dir, folder), { recursive: true });
  return {
    put: async (name, bytes) => writeFileSync(join(dir, name), bytes),
    async get(name) {
      try {
        return readFileSync(join(dir, name));
      } catch {
        return null;
      }
    },
    remove: async (name) => rmSync(join(dir, name), { force: true }),
    async sweep(keep) {
      for (const name of onDisk(dir)) if (!keep.has(name)) await this.remove(name);
    },
  };
}

/** Storage that was added later. What was beside the database until then is still found there, and moves over the next time things are cleared away. */
export function movedOver(dir: string, to: Files): Files {
  const disk = diskFiles(dir);
  return {
    ...to,
    get: async (name) => (await to.get(name)) ?? disk.get(name),
    remove: async (name) => void (await Promise.all([disk.remove(name), to.remove(name)])),
    async sweep(keep) {
      await disk.sweep(keep);
      for (const name of onDisk(dir)) {
        const bytes = await disk.get(name);
        if (bytes) await to.put(name, bytes, "application/octet-stream");
        await disk.remove(name);
      }
      await to.sweep(keep);
    },
  };
}
