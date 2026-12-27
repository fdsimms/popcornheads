import { Transform, type TransformCallback } from "node:stream";
import { HttpError } from "./errors.ts";
import { tooLongVideo } from "../../shared/pics.ts";

// Videos people send in the chat. They go straight from the phone to where they're kept, because this machine has no room to hold one, so what a
// camera wrote into one is taken out as it goes by. An MP4 and a MOV are both made of boxes, each with its size and its name in front:
// https://developer.apple.com/documentation/quicktime-file-format

/** What says where it was taken, on what, and by whom. */
const PRIVATE = new Set(["udta", "meta", "uuid"]);
/** The one box that has to be held whole, because what's private is inside it. It lists where each frame is, so for half a minute it's far smaller than this. */
const MOST_LIST = 2 * 1024 * 1024;
const FREE = Buffer.from("free");

const wrong = () => new HttpError(400, "Couldn't send that video. Try another one.");

/** Blanks out what's private in `b`, between `from` and `to`, and answers with how long the video is, when that's in there. */
function clean(b: Buffer, from: number, to: number): number | null {
  let seconds: number | null = null;
  for (let at = from; at < to; ) {
    const size = at + 8 <= to ? b.readUInt32BE(at) : 0, name = b.toString("latin1", at + 4, at + 8), end = at + size;
    // Some end with four bytes of nothing.
    if (size === 0 && to - at === 4) break;
    if (size < 8 || end > to) throw wrong();
    // One that's sent in pieces doesn't say how long it is.
    if (name === "mvex") throw wrong();
    if (PRIVATE.has(name)) FREE.copy(b, at + 4), b.fill(0, at + 8, end);
    else if (name === "trak") clean(b, at + 8, end);
    else if (name === "mvhd") {
      const long = b[at + 8] === 1, scale = at + (long ? 28 : 20);
      if (scale + (long ? 12 : 8) > end) throw wrong();
      seconds = (long ? Number(b.readBigUInt64BE(scale + 4)) : b.readUInt32BE(scale + 4)) / b.readUInt32BE(scale);
      if (!Number.isFinite(seconds)) throw wrong();
    }
    at = end;
  }
  return seconds;
}

/** Passes a video along, the same size as it came, without what's private in it. Anything else, and one that's too long, stops it with why. */
export class VideoCleaner extends Transform {
  /** What hasn't been read far enough to know what it is. */
  private held: Buffer = Buffer.alloc(0);
  /** What's left of the box that's going by, and whether it's going by blank. */
  private left = 0;
  private blank = false;
  private first = true;
  private seconds: number | null = null;
  /** How much is still to come. What it's saved in is told how big it is ahead of time, so it has to be exactly that. */
  private due: number;
  constructor(size: number) {
    super();
    this.due = size;
  }

  override _transform(chunk: Buffer, _: BufferEncoding, done: TransformCallback) {
    try {
      if ((this.due -= chunk.length) < 0) throw wrong();
      this.held = this.held.length ? Buffer.concat([this.held, chunk]) : chunk;
      while (this.held.length && this.next());
      done();
    } catch (e) {
      done(e as Error);
    }
  }
  /** One step, or false when there isn't enough here for one. */
  private next(): boolean {
    if (this.left) {
      const some = this.held.subarray(0, Math.min(this.left, this.held.length));
      this.held = this.held.subarray(some.length);
      this.left -= some.length;
      this.push(this.blank ? Buffer.alloc(some.length) : some);
      return true;
    }
    if (this.held.length < 16) return false;
    let size = this.held.readUInt32BE(0), head = 8;
    const name = this.held.toString("latin1", 4, 8);
    if (size === 1) (size = Number(this.held.readBigUInt64BE(8))), (head = 16);
    // Only the pictures and sound can go on to the end without saying how far that is.
    else if (size === 0 && name === "mdat") size = Infinity;
    if (this.first && name !== "ftyp") throw wrong();
    if (!(size >= head)) throw wrong();
    this.first = false;
    if (name === "moov") {
      if (size > MOST_LIST) throw wrong();
      if (this.held.length < size) return false;
      const list = Buffer.from(this.held.subarray(0, size));
      this.seconds = clean(list, head, size);
      const why = this.seconds === null ? null : tooLongVideo(this.seconds);
      if (why) throw new HttpError(400, why);
      this.push(list);
      this.held = this.held.subarray(size);
      return true;
    }
    this.blank = PRIVATE.has(name);
    const start = Buffer.from(this.held.subarray(0, head));
    if (this.blank) FREE.copy(start, 4);
    this.push(start);
    this.held = this.held.subarray(head);
    this.left = size - head;
    return true;
  }
  override _flush(done: TransformCallback) {
    // The last box can be too small to have been looked at.
    if (!this.left && this.held.length >= 8 && this.held.readUInt32BE(0) === this.held.length) this.push(this.held), (this.held = Buffer.alloc(0));
    done(this.due || this.held.length || (this.left && this.left !== Infinity) || this.seconds === null ? wrong() : null);
  }
}
