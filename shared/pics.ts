// Pictures in the chat: GIFs, and photos and videos people send.

export interface Gif {
  url: string;
  /** A small one, for picking from. */
  preview: string;
  w: number;
  h: number;
  title: string;
}
/** What's with something that was said, when it's a picture. A photo's own address goes by the line's id, and so does a video's, whose photo is what it looks like before it's played. */
export type Pic = ({ kind: "gif" } & Gif) | { kind: "photo"; w: number; h: number } | { kind: "video"; w: number; h: number; seconds: number };

/** Where KLIPY's pictures are. Nothing else is ever shown as a GIF, and the pages only allow these (app.ts). */
export const GIF_HOSTS = ["https://static.klipy.com", "https://static1.klipy.com", "https://static2.klipy.com"];
export const isGifAddress = (url: unknown): url is string => typeof url === "string" && url.length < 500 && GIF_HOSTS.some((h) => url.startsWith(`${h}/`));

/** A photo is made at most this big on the phone before it's sent, in pixels on its longer side. */
export const PHOTO_SIDE = 1280;
/** And it can't be more than this, in bytes. */
export const MOST_PHOTO = 800_000;

/** How long a video can be (the owner's choice, 27 December 2026). */
export const VIDEO_SECONDS = 30;
/** Why one can't be sent, or null when it can. A camera that's stopped at 30 seconds goes a little past it. */
export const tooLongVideo = (seconds: number): string | null =>
  seconds <= VIDEO_SECONDS + 1 ? null : `That video is ${Number.isFinite(seconds) ? `${Math.round(seconds)} seconds long` : "too long"}. Pick one of up to ${VIDEO_SECONDS} seconds.`;
/** And how big, in bytes. Half a minute as an iPhone takes it is about a third of this, unless it's in 4K. */
export const MOST_VIDEO = 100_000_000;

/** By itself, where the picture would be. */
export const picText = (pic: Pic) => ({ gif: "GIF", photo: "Photo", video: "Video" })[pic.kind];
export const picName = (pic: Pic) => (pic.kind === "gif" ? "GIF" : pic.kind);
