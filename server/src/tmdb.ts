// Movie posters and running times, from TMDB (https://developer.themoviedb.org). A movie is found by the TMDB number
// Wikidata has for it, never by guessing from its title.

export interface Tmdb {
  /** Null when TMDB doesn't have that number. */
  movie(id: string): Promise<{ art: string | null; minutes: number | null } | null>;
}

/** `key` is either of the two things TMDB hands out: the short API key, or the long read access token. */
export function liveTmdb(key: string, fetcher: typeof fetch = fetch): Tmdb {
  const token = key.startsWith("eyJ");
  return {
    async movie(id) {
      if (!/^\d{1,9}$/.test(id)) return null;
      const url = `https://api.themoviedb.org/3/movie/${id}${token ? "" : `?api_key=${encodeURIComponent(key)}`}`;
      const res = await fetcher(url, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${key}` } : {}) }, signal: AbortSignal.timeout(8_000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`TMDB answered ${res.status}`);
      const r = (await res.json()) as { poster_path?: string | null; runtime?: number | null };
      const path = String(r.poster_path ?? "");
      return {
        art: /^\/[\w-]+\.jpg$/i.test(path) ? `https://image.tmdb.org/t/p/w342${path}` : null,
        minutes: r.runtime && r.runtime > 0 ? r.runtime : null,
      };
    },
  };
}
