import { HttpError } from "./errors.ts";
import { type Gif, isGifAddress } from "../../shared/pics.ts";

// GIFs, from KLIPY's version of what Tenor's API was. The server asks, so the key stays here and KLIPY isn't told who's searching. The pictures
// themselves are loaded by each phone from KLIPY. The shape of an answer is from published clients of it, because its own pages couldn't be
// read when this was written.

export interface Gifs {
  /** What matches, or what's popular when nothing is typed. */
  search(query: string): Promise<Gif[]>;
}

const API = "https://api.klipy.com/v2";
const HOW_MANY = 24;
interface Format { url?: unknown; dims?: unknown }
interface Found { media_formats?: { gif?: Format; tinygif?: Format }; content_description?: unknown }

/** One of theirs as one of ours, or nothing when something is missing. */
function read({ media_formats: m, content_description: says }: Found): Gif[] {
  const url = m?.gif?.url, preview = m?.tinygif?.url, dims = m?.gif?.dims;
  if (!isGifAddress(url) || !isGifAddress(preview) || !Array.isArray(dims)) return [];
  const [w, h] = dims;
  if (!(w > 0 && h > 0)) return [];
  return [{ url, preview, w, h, title: typeof says === "string" ? says.slice(0, 80) : "" }];
}

export function liveGifs(key: string, get: typeof fetch): Gifs {
  return {
    async search(query) {
      const asked = new URLSearchParams({ key, limit: String(HOW_MANY), media_filter: "gif,tinygif", contentfilter: "medium", ...(query && { q: query }) });
      const found = await get(`${API}/${query ? "search" : "featured"}?${asked}`, { signal: AbortSignal.timeout(10_000) })
        .then(async (r) => (r.ok ? ((await r.json()) as { results?: Found[] }).results : null))
        .catch(() => null);
      if (!found) throw new HttpError(502, "Couldn't get GIFs. Try again in a minute.");
      return found.flatMap(read);
    },
  };
}
