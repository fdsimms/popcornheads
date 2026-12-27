import { Readable, type Transform } from "node:stream";
import { type Files, memoryFiles } from "../src/files.ts";

// The least that's laid out as a video or a picture, and somewhere to keep them.

export const box = (name: string, ...inside: (Buffer | string)[]) => {
  const all = Buffer.concat(inside.map((x) => Buffer.from(x as string)));
  const head = Buffer.alloc(8);
  head.writeUInt32BE(all.length + 8);
  head.write(name, 4);
  return Buffer.concat([head, all]);
};
/** The box that says how long it is, at 600 to the second. */
export const mvhd = (seconds: number, long = false) => {
  const b = Buffer.alloc(long ? 108 : 96);
  if (long) (b[0] = 1), b.writeUInt32BE(600, 20), b.writeBigUInt64BE(BigInt(seconds * 600), 24);
  else b.writeUInt32BE(600, 12), b.writeUInt32BE(seconds * 600, 16);
  return box("mvhd", b);
};
export const ftyp = box("ftyp", "qt  ");
/** Where it was taken, as an iPhone writes it. */
export const TAKEN_AT = "+40.7128-074.0060/";
export const movie = (seconds = 12, long = false) => box("moov", mvhd(seconds, long), box("trak", box("tkhd", "track"), box("udta", TAKEN_AT)), box("udta", TAKEN_AT), box("meta", TAKEN_AT));
export const video = (seconds = 12) => Buffer.concat([ftyp, box("mdat", "pictures and sound"), movie(seconds)]);

/** The start of a PNG, 600 by 300. */
export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from("IHDR"), Buffer.from([0, 0, 2, 88, 0, 0, 1, 44]), Buffer.alloc(20)]);

/** Storage that takes videos, in memory. */
export function bigFiles() {
  const all = new Map<string, Uint8Array>(), small = memoryFiles();
  const files: Files = {
    ...small,
    put: async (name, bytes, type) => void (all.set(name, bytes), await small.put(name, bytes, type)),
    remove: async (name) => void (all.delete(name), await small.remove(name)),
    big: {
      put: async (name, _size, body: Readable, _type, clean: Transform) => {
        const failed = new Promise<never>((_, no) => (body.on("error", no), clean.on("error", no)));
        all.set(name, Buffer.concat(await Promise.race([body.pipe(clean).toArray(), failed])));
      },
      open: async (name) => (all.has(name) ? { status: 200, headers: { "content-length": String(all.get(name)!.length) }, body: Readable.from([all.get(name)!]) } : null),
      has: async (name) => all.has(name),
    },
  };
  return { all, files };
}
