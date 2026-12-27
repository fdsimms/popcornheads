// Pictures in the chat: GIFs, and photos people send.

export interface Gif {
  url: string;
  /** A small one, for picking from. */
  preview: string;
  w: number;
  h: number;
  title: string;
}
/** What's with something that was said, when it's a picture. A photo's own address goes by the line's id. */
export type Pic = ({ kind: "gif" } & Gif) | { kind: "photo"; w: number; h: number };

/** Where KLIPY's pictures are. Nothing else is ever shown as a GIF, and the pages only allow these (app.ts). */
export const GIF_HOSTS = ["https://static.klipy.com", "https://static1.klipy.com", "https://static2.klipy.com"];
export const isGifAddress = (url: unknown): url is string => typeof url === "string" && url.length < 500 && GIF_HOSTS.some((h) => url.startsWith(`${h}/`));

/** A photo is made at most this big on the phone before it's sent, in pixels on its longer side. */
export const PHOTO_SIDE = 1280;
/** And it can't be more than this, in bytes. */
export const MOST_PHOTO = 800_000;

export const picName = (pic: Pic) => (pic.kind === "gif" ? "GIF" : "photo");
