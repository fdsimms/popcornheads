import { type RequestOptions, type IncomingMessage, request as overHttp } from "node:http";
import { request as overHttps } from "node:https";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { mayConnect, publicLookup } from "./addresses.ts";
import type { Ctx } from "./context.ts";
import type { DB } from "./db.ts";
import { type Files, linkName } from "./files.ts";
import { firstLink } from "../../shared/links.ts";

// What a link in the chat goes to: the page's own title and picture. The server looks once, when it's sent, so nobody's phone goes near the site
// until they tap it, and the picture comes from here. Anyone can paste any address, so it never goes anywhere private (addresses.ts).

export interface Page {
  title: string;
  /** The site's address, and never a name it gives itself, because that could be anyone's. */
  site: string;
  picture: { bytes: Uint8Array; /** The part of it to show, which is all of it nearly always. */ w: number; h: number } | null;
}
/** Looks at a page. Null when there's nothing to show for it. A demo has no way to. */
export type LookAt = (url: string) => Promise<Page | null>;
/** What came back from an address: the start of it, up to `most`, or null when there's more and only all of it will do. */
export type Get = (url: string, most: number, whole: boolean) => Promise<{ url: string; type: string; bytes: Buffer } | null>;

/** Said to every site. It says what this is, and not whose. */
const AGENT = "TVAndGameTracker/1.0 (link preview bot)";
const HOPS = 5, PATIENCE = 8000;
const MOST_PAGE = 768 * 1024, MOST_PICTURE = 2 * 1024 * 1024;
/** Smaller than this it's an icon. */
const LEAST = { w: 200, h: 100 };
const MOST_TITLE = 160;
/** How many tags are read, and how long one can be. Without this, a page that never closes any would keep the server busy for minutes. */
const MOST_TAGS = 200, MOST_TAG = 4000;

const UNPACK: Record<string, (b: Buffer, o: { maxOutputLength: number }) => Buffer> = { gzip: gunzipSync, deflate: inflateSync, br: brotliDecompressSync };

/** `may` and `lookup` are what keep it out of anywhere private. */
export const getWith = (may: (url: URL) => boolean, lookup: typeof publicLookup): Get => async (from, most, whole) => {
  const signal = AbortSignal.timeout(PATIENCE);
  for (let at = new URL(from), hops = 0; hops < HOPS; hops++) {
    if (!/^https?:$/.test(at.protocol) || at.username || !may(at)) return null;
    const how: RequestOptions = { headers: { "User-Agent": AGENT, Accept: "text/html,image/*;q=0.9,*/*;q=0.5", "Accept-Language": "en", "Accept-Encoding": "identity" }, lookup, agent: false, signal };
    const r = await new Promise<IncomingMessage>((done, fail) => (at.protocol === "http:" ? overHttp : overHttps)(at, how, done).on("error", fail).end());
    const to = r.headers.location;
    if (r.statusCode! >= 300 && r.statusCode! < 400 && to && URL.canParse(to, at)) {
      r.destroy();
      at = new URL(to, at);
      continue;
    }
    if (r.statusCode !== 200) return void r.destroy(), null;
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of r) {
      parts.push(part as Buffer);
      if ((size += (part as Buffer).length) > most) break;
    }
    r.destroy();
    if (whole && size > most) return null;
    const bytes = Buffer.concat(parts), unpack = UNPACK[r.headers["content-encoding"] ?? ""] as (typeof UNPACK)[string] | undefined;
    // Some send it packed whatever they're asked for. Only all of it can be unpacked.
    if (unpack && size > most) return null;
    return { url: at.href, type: (r.headers["content-type"] ?? "").toLowerCase(), bytes: unpack ? unpack(bytes, { maxOutputLength: whole ? most : most * 4 }) : bytes };
  }
  return null;
};
export const get = getWith(mayConnect, publicLookup);

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
const decoded = (html: string) =>
  html.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,8}));/gi, (all, ten, hex, name) => {
    const n = ten ? Number(ten) : hex ? parseInt(hex, 16) : 0;
    return n ? (n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : "") : NAMED[(name as string).toLowerCase()] ?? all;
  });
/** On one line, without what turns text around or can't be seen, and cut off when it goes on. */
function tidy(said: string, most: number): string {
  const text = said.replace(/[\p{Cc}\s\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/gu, " ").trim(), letters = [...text];
  return letters.length > most ? `${letters.slice(0, most - 1).join("").trimEnd()}…` : text;
}
const plain = (html: string, most: number) => tidy(decoded(html), most);

const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
/** What a page says about itself, for anyone showing a link to it (https://ogp.me). */
export function readPage(html: string, url: string): { title: string; site: string; picture: string | null } | null {
  const said = new Map<string, string>();
  let tags = 0;
  for (const { index } of html.matchAll(/<meta\b/gi)) {
    if (++tags > MOST_TAGS) break;
    const tag = /^(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(html.slice(index, index + MOST_TAG))?.[0] ?? "";
    const is: Record<string, string> = {};
    for (const [, name, , a, b, c] of tag.matchAll(/([\w:-]{1,40})\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) is[name.toLowerCase()] = a ?? b ?? c;
    const what = (is.property ?? is.name)?.toLowerCase();
    if (what && is.content && !said.has(what)) said.set(what, is.content);
  }
  const first = (...names: string[]) => names.map((n) => said.get(n)?.trim()).find(Boolean) ?? "";
  const title = plain(first("og:title", "twitter:title") || (/<title\b[^>]{0,500}>([^<]{0,4000})/i.exec(html)?.[1] ?? ""), MOST_TITLE);
  if (!title) return null;
  const picture = plain(first("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"), 4000);
  return { title, site: siteOf(url), picture: picture && URL.canParse(picture, url) ? new URL(picture, url).href : null };
}

/** What kind of picture it is, from its own first bytes and not what it's said to be, and how big. Null for anything a phone shouldn't be sent. */
export function measure(x: Uint8Array): { type: string; w: number; h: number } | null {
  const b = Buffer.from(x.buffer, x.byteOffset, x.byteLength), is = (type: string, w: number, h: number) => (w && h ? { type, w, h } : null);
  if (b.length < 30) return null;
  if (b.readUInt32BE(0) === 0x89504e47 && b.toString("latin1", 12, 16) === "IHDR") return is("image/png", b.readUInt32BE(16), b.readUInt32BE(20));
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const how = b.toString("latin1", 12, 16);
    if (how === "VP8 ") return is("image/webp", b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
    if (how === "VP8L") return is("image/webp", (b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1);
    return how === "VP8X" ? is("image/webp", b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1) : null;
  }
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < b.length && b[at] === 0xff; ) {
    const kind = b[at + 1];
    if (kind === 0xff) at++;
    else if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return is("image/jpeg", b.readUInt16BE(at + 7), b.readUInt16BE(at + 5));
    else at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}

/** One without its picture is still worth showing. */
async function pictureAt(get: Get, url: string | null): Promise<Page["picture"]> {
  const got = url ? await get(url, MOST_PICTURE, true).catch(() => null) : null, size = got && measure(got.bytes);
  return size && size.w >= LEAST.w && size.h >= LEAST.h ? { bytes: got.bytes, w: size.w, h: size.h } : null;
}

/** YouTube's pages ask a server whether it's a robot. This is its own way for sites to show a video, which doesn't (https://oembed.com). */
const YOUTUBE = /^((www|m|music)\.)?youtube\.com$|^youtu\.be$/;
async function readYouTube(get: Get, url: string): Promise<Page | null> {
  const got = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, MOST_PAGE, true);
  if (!got || !/^application\/json/.test(got.type)) return null;
  const { title, thumbnail_url: thumb } = JSON.parse(got.bytes.toString("utf8")) as Record<string, unknown>;
  if (typeof title !== "string" || !tidy(title, MOST_TITLE)) return null;
  const picture = await pictureAt(get, typeof thumb === "string" ? thumb : null);
  // Theirs has black above and below it, to be as tall as a TV used to be.
  return { title: tidy(title, MOST_TITLE), site: siteOf(url), picture: picture && { ...picture, h: Math.min(picture.h, Math.round((picture.w * 9) / 16)) } };
}

export const looksAt = (get: Get): LookAt => async (url) => {
  const video = YOUTUBE.test(new URL(url).hostname) ? await readYouTube(get, url).catch(() => null) : null;
  if (video) return video;
  const page = await get(url, MOST_PAGE, false);
  if (!page || !/^(text\/html|application\/xhtml)/.test(page.type)) return null;
  const named = /charset=["']?([\w-]+)/i.exec(page.type) ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(page.bytes.toString("latin1", 0, 4096));
  let html: string;
  try {
    html = new TextDecoder(named?.[1] ?? "utf-8").decode(page.bytes);
  } catch {
    html = page.bytes.toString("utf8");
  }
  const said = readPage(html, page.url);
  return said && { title: said.title, site: said.site, picture: await pictureAt(get, said.picture) };
};

/** Looks at the first link in something that was just said. Answers whether there's something to show with it now. */
export async function preview(ctx: Ctx, id: string, look: LookAt, files: Files, ours: string): Promise<boolean> {
  const words = (ctx.db.prepare("SELECT words FROM said WHERE id = ? AND kind = 'words'").get(id) as { words: string } | undefined)?.words, url = words && firstLink(words);
  // Not this app's own, which can be an invite, and only says what the app is.
  if (!url || new URL(url).host === new URL(ours).host) return false;
  const page = await look(url);
  if (!page) return false;
  const { title, site, picture } = page;
  if (picture) await files.put(linkName(id), picture.bytes, measure(picture.bytes)!.type);
  // It can have been taken back since.
  const kept = ctx.db.prepare("INSERT OR IGNORE INTO previews (said_id, url, title, site, w, h) SELECT id, ?, ?, ?, ?, ? FROM said WHERE id = ?").run(url, title, site, picture?.w ?? null, picture?.h ?? null, id).changes;
  if (!kept && picture) await files.remove(linkName(id));
  return !!kept;
}
/** The names of the pictures there's still a link for. */
export const linkNames = (db: DB) => (db.prepare("SELECT said_id FROM previews WHERE w IS NOT NULL").all() as { said_id: string }[]).map((x) => linkName(x.said_id));
