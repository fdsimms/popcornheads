// Game covers and how long games take, from IGDB (https://api-docs.igdb.com), which is Twitch's. It needs a Twitch app's
// client id and secret. A game is found by the IGDB name Wikidata has for it, never by guessing from its title.

export interface Igdb {
  /** By IGDB slug. A slug it doesn't know is left out. */
  games(slugs: string[]): Promise<Map<string, { art: string | null; hours: number | null }>>;
  /** The slugs of the games IGDB says are like one. */
  like(slug: string): Promise<string[]>;
  /** The YouTube key of a game's trailer. */
  trailer(slug: string): Promise<string | null>;
}

const SLUG = /^[a-z0-9]+(-+[a-z0-9]+)*$/;

export function liveIgdb(id: string, secret: string, fetcher: typeof fetch = fetch): Igdb {
  let token: { value: string; until: number } | null = null;
  const signal = () => AbortSignal.timeout(8_000);
  async function key(): Promise<string> {
    if (token && Date.now() < token.until) return token.value;
    const res = await fetcher("https://id.twitch.tv/oauth2/token", { method: "POST", body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }), signal: signal() });
    if (!res.ok) throw new Error(`Twitch answered ${res.status}`);
    const r = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 };
    return token.value;
  }
  async function ask(what: string, query: string): Promise<any[]> {
    const res = await fetcher(`https://api.igdb.com/v4/${what}`, { method: "POST", headers: { "Client-ID": id, Authorization: `Bearer ${await key()}` }, body: query, signal: signal() });
    if (res.status === 401) token = null;
    if (!res.ok) throw new Error(`IGDB answered ${res.status}`);
    return (await res.json()) as any[];
  }
  return {
    async like(slug) {
      if (!SLUG.test(slug)) return [];
      const [game] = await ask("games", `fields similar_games.slug; where slug = "${slug}"; limit 1;`);
      return ((game?.similar_games ?? []) as any[]).map((g) => String(g.slug)).filter((s) => SLUG.test(s));
    },
    async trailer(slug) {
      if (!SLUG.test(slug)) return null;
      const [game] = await ask("games", `fields videos.name,videos.video_id; where slug = "${slug}"; limit 1;`);
      const videos = ((game?.videos ?? []) as any[]).filter((v) => /^[\w-]{11}$/.test(String(v.video_id)));
      // IGDB keeps gameplay and interviews in the same list, told apart only by name.
      return videos.find((v) => /trailer/i.test(String(v.name)))?.video_id ?? null;
    },
    async games(slugs) {
      const clean = [...new Set(slugs)].filter((s) => SLUG.test(s)).slice(0, 500);
      if (!clean.length) return new Map();
      const games = await ask("games", `fields slug,cover.image_id; where slug = (${clean.map((s) => `"${s}"`).join(",")}); limit 500;`);
      if (!games.length) return new Map();
      const times = await ask("game_time_to_beats", `fields game_id,hastily,normally; where game_id = (${games.map((g) => Number(g.id)).join(",")}); limit 500;`);
      return new Map(
        games.map((g) => {
          const t = times.find((x) => x.game_id === g.id);
          // In seconds, and 0 or missing when nobody has said.
          const seconds = Number(t?.normally || t?.hastily || 0);
          const image = String(g.cover?.image_id ?? "");
          return [
            String(g.slug),
            {
              art: /^[a-z0-9]+$/i.test(image) ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${image}.jpg` : null,
              hours: seconds > 0 ? Math.max(0.5, Math.round(seconds / 1800) / 2) : null,
            },
          ];
        }),
      );
    },
  };
}
