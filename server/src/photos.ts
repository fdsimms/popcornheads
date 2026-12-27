import { MOST_PHOTO } from "../../shared/pics.ts";

// Photos people send in the chat. Where they're kept is files.ts.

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
