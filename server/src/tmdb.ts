// Movie posters and running times, and what's like a show or a movie, from TMDB (https://developer.themoviedb.org). A movie is
// found by the TMDB number Wikidata has for it and a show by its IMDb number, never by guessing from a title.

export interface Tmdb {
  /** Null when TMDB doesn't have that number. */
  movie(id: string): Promise<{ art: string | null; minutes: number | null } | null>;
  /** TMDB's number for a show, from its IMDb one. */
  showByImdb(imdb: string): Promise<string | null>;
  imdbOfShow(id: string): Promise<string | null>;
  /** The numbers of the shows or movies TMDB recommends after one, its best first. */
  like(kind: "tv" | "movie", id: string): Promise<string[]>;
  /** The YouTube key of a trailer: a movie's, a show's, or one season's of a show. */
  trailer(kind: "tv" | "movie", id: string, season: number | null): Promise<string | null>;
  /** Who's in a movie, the biggest parts first. */
  cast(movie: string): Promise<string[]>;
}

/** `key` is either of the two things TMDB hands out: the short API key, or the long read access token. */
export function liveTmdb(key: string, fetcher: typeof fetch = fetch): Tmdb {
  const token = key.startsWith("eyJ");
  /** Null when TMDB doesn't have what was asked for. */
  async function ask(path: string, query = ""): Promise<any> {
    const q = [query, token ? "" : `api_key=${encodeURIComponent(key)}`].filter(Boolean).join("&");
    const res = await fetcher(`https://api.themoviedb.org/3/${path}${q ? `?${q}` : ""}`, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${key}` } : {}) }, signal: AbortSignal.timeout(8_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`TMDB answered ${res.status}`);
    return res.json();
  }
  const number = (x: unknown) => /^\d{1,9}$/.test(String(x));
  const imdbNumber = (x: unknown): x is string => typeof x === "string" && /^tt\d{1,10}$/.test(x);
  return {
    async movie(id) {
      if (!number(id)) return null;
      const r = (await ask(`movie/${id}`)) as { poster_path?: string | null; runtime?: number | null } | null;
      if (!r) return null;
      const path = String(r.poster_path ?? "");
      return {
        art: /^\/[\w-]+\.jpg$/i.test(path) ? `https://image.tmdb.org/t/p/w342${path}` : null,
        minutes: r.runtime && r.runtime > 0 ? r.runtime : null,
      };
    },
    async showByImdb(imdb) {
      if (!imdbNumber(imdb)) return null;
      const id = (await ask(`find/${imdb}`, "external_source=imdb_id"))?.tv_results?.[0]?.id;
      return number(id) ? String(id) : null;
    },
    async imdbOfShow(id) {
      if (!number(id)) return null;
      const imdb = (await ask(`tv/${id}/external_ids`))?.imdb_id;
      return imdbNumber(imdb) ? imdb : null;
    },
    async like(kind, id) {
      if (!number(id)) return [];
      const r = await ask(`${kind}/${id}/recommendations`);
      return ((r?.results ?? []) as any[]).map((x) => String(x.id)).filter(number);
    },
    async trailer(kind, id, season) {
      if (!number(id)) return null;
      const r = await ask(`${kind}/${id}${kind === "tv" && season ? `/season/${Math.trunc(season)}` : ""}/videos`);
      const videos = ((r?.results ?? []) as any[]).filter((v) => v.site === "YouTube" && /^[\w-]{11}$/.test(String(v.key)) && (v.type === "Trailer" || v.type === "Teaser"));
      // A trailer before a teaser, the maker's own before anyone else's, and the first one out.
      const rank = (v: any) => `${v.type === "Trailer" ? 0 : 1}${v.official ? 0 : 1}${v.published_at ?? ""}`;
      return videos.sort((a, b) => rank(a).localeCompare(rank(b)))[0]?.key ?? null;
    },
    async cast(movie) {
      if (!number(movie)) return [];
      const r = await ask(`movie/${movie}/credits`);
      return ((r?.cast ?? []) as any[]).map((x) => String(x.name ?? "")).filter(Boolean);
    },
  };
}
