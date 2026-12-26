import { HttpError } from "./errors.ts";
import type { Found, FoundSeason } from "../../shared/types.ts";
import { type SeasonFacts, episodeCount, hasCome, seasonDates } from "../../shared/rules.ts";
import { nameKey } from "../../shared/paste.ts";

// Where new seasons and sequels come from. Shows are from TVmaze (https://www.tvmaze.com/api) and games from Wikidata
// (https://www.wikidata.org). Neither needs an account. Both are kept up by volunteers, so a date can be missing or late.

export interface ShowFacts {
  id: string;
  name: string;
  art: string | null;
  /** A picture wider than it is tall, for the top of a screen. */
  wide: string | null;
  whereOn: string;
  ended: boolean;
  /** What it's about, to read before watching. Empty when TVmaze doesn't say. */
  about: string;
  seasons: (SeasonFacts & { about: string })[];
}
export interface GameFacts {
  id: string;
  name: string;
  /** The day it was finished, and the day it could first be played unfinished. Either can be only a year or a month. */
  full: string | null;
  early: string | null;
  /** Games Wikidata says follow this one. */
  followedBy: string[];
  series: string[];
}
export interface Sources {
  findShows(q: string): Promise<Found[]>;
  findGames(q: string): Promise<Found[]>;
  show(id: string): Promise<ShowFacts | null>;
  games(ids: string[]): Promise<GameFacts[]>;
  /** The games in some series, by the series' ids. */
  inSeries(series: string[]): Promise<string[]>;
  /** The file at one of TVmaze's picture addresses. Null when there isn't one, or it's too big to be a poster. */
  picture(url: string): Promise<Uint8Array | null>;
}

type Get = (url: string) => Promise<Response>;
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const BUSY = "Couldn't look that up right now. Try again in a minute, or add it by name.";

/** One request at a time to each site, waiting when it says to. `patience` is how long it may wait in all. */
function polite(get: Get, gapMs: number) {
  let line: Promise<unknown> = Promise.resolve();
  let nextAt = 0;
  return (url: string, patience: number): Promise<any> => {
    // Counted from when it was asked, so a search doesn't sit behind the daily lookup while that waits its turn.
    const until = Date.now() + patience;
    const mine = line.then(async () => {
      for (let tries = 0; ; tries++) {
        const wait = nextAt - Date.now();
        if (Math.max(nextAt, Date.now()) > until) throw new HttpError(502, BUSY);
        if (wait > 0) await sleep(wait);
        nextAt = Date.now() + gapMs;
        let res: Response;
        try {
          res = await get(url);
        } catch {
          if (tries >= 2) throw new HttpError(502, BUSY);
          nextAt = Date.now() + 1000;
          continue;
        }
        if (res.status === 404) return null;
        if (res.ok) return res.json();
        await res.body?.cancel();
        if (res.status !== 429 && res.status < 500) throw new HttpError(502, BUSY);
        if (tries >= 20) throw new HttpError(502, BUSY);
        nextAt = Date.now() + Math.max(1, Number(res.headers.get("retry-after")) || 5) * 1000;
      }
    });
    line = mine.catch(() => {});
    let timer: NodeJS.Timeout;
    const late = new Promise<never>((_, no) => {
      timer = setTimeout(() => no(new HttpError(502, BUSY)), patience + 5000);
      timer.unref();
    });
    return Promise.race([mine, late]).finally(() => clearTimeout(timer));
  };
}

// ===== TVmaze =====

const TV = "https://api.tvmaze.com";
const whereOf = (s: any): string => s.webChannel?.name ?? s.network?.name ?? "";
/** Only TVmaze's own pictures, over https, since this goes straight into the page. */
const ours = (raw: unknown): string | null => {
  const url = String(raw ?? "").replace(/^http:/, "https:");
  return isPicture(url) ? url : null;
};
export const isPicture = (url: unknown): url is string => typeof url === "string" && url.length < 300 && url.startsWith("https://static.tvmaze.com/");
const artOf = (s: any) => ours(s.image?.medium);
/** The smallest one that's still sharp across a phone: some are 3840 across, and several megabytes. */
const wideOf = (s: any): string | null => {
  const all = ((s._embedded?.images ?? []) as any[]).filter((i) => i.type === "background").map((i) => i.resolutions?.original).filter((o) => o?.url && o.width >= 1000);
  return ours(all.sort((a, b) => a.width - b.width)[0]?.url);
};

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
/** The first paragraph of one of TVmaze's summaries, as plain words. Some seasons go on to list the cast and how it's set up, which is more than to read first. */
export function blurb(html: unknown): string {
  const first = String(html ?? "").split(/<\/p>|<br\s*\/?>/i).map((p) => p.replace(/<[^>]*>/g, "")).find((p) => p.trim()) ?? "";
  return first
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e: string) => {
      if (e[0] !== "#") return NAMED[e.toLowerCase()] ?? all;
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : all;
    })
    .replace(/\s+/g, " ")
    .trim();
}

export function showFacts(s: any): ShowFacts {
  const episodes = (s._embedded?.episodes ?? []) as any[];
  return {
    id: String(s.id),
    name: s.name,
    art: artOf(s),
    wide: wideOf(s),
    whereOn: whereOf(s),
    ended: s.status === "Ended",
    about: blurb(s.summary),
    seasons: ((s._embedded?.seasons ?? []) as any[])
      .filter((x) => Number.isInteger(x.number) && x.number > 0)
      .map((x) => ({
        number: x.number,
        startOn: x.premiereDate || null,
        endOn: x.endDate || null,
        order: x.episodeOrder || null,
        about: blurb(x.summary),
        // Specials air whenever they like (one of The Bear's came out seven weeks before its season), so they don't count.
        dates: episodes.filter((e) => e.season === x.number && e.type === "regular" && e.airdate).map((e) => e.airdate as string),
      })),
  };
}

/** The seasons to choose from when adding a show. */
export const seasonChoices = (s: ShowFacts, today: string): FoundSeason[] =>
  s.seasons.map((x, i) => {
    const { state } = seasonDates(x, s.seasons[i - 1] ?? null, today);
    return { number: x.number, episodes: episodeCount(x, state), out: x.dates.some((d) => hasCome(d, today)) || hasCome(x.startOn, today), over: state === "out", about: x.about };
  });

// ===== Wikidata =====

const WD = "https://www.wikidata.org/w/api.php";
const GAME = "Q7889";
const EARLY_ACCESS = "Q17042291";
/** Downloadable extras and expansions, which Wikidata sometimes lists as what follows a game. */
const EXTRAS = ["Q1066707", "Q209163"];
const isId = (x: unknown): x is string => typeof x === "string" && /^Q\d{1,12}$/.test(x);

const claims = (e: any, p: string): any[] => (e.claims?.[p] ?? []).filter((c: any) => c.rank !== "deprecated");
const linked = (e: any, p: string): string[] => claims(e, p).map((c) => c.mainsnak?.datavalue?.value?.id).filter(isId);
const qualified = (c: any, p: string): string[] => (c.qualifiers?.[p] ?? []).map((q: any) => q.datavalue?.value?.id).filter(isId);
const label = (e: any): string => e.labels?.en?.value ?? e.labels?.mul?.value ?? "";

/** The earliest of some dates, as exact as Wikidata has it: 2026-11-19, 2026-11 or 2028. */
function earliest(cs: any[]): string | null {
  const dates = cs
    .map((c) => c.mainsnak?.datavalue?.value)
    .filter((v) => v?.time && v.precision >= 9)
    .map((v) => String(v.time).slice(1, v.precision >= 11 ? 11 : v.precision === 10 ? 8 : 5));
  // A bare year sorts before any day in it, so exact dates come first when there are any.
  const exact = dates.filter((d) => d.length === 10);
  return (exact.length ? exact : dates).sort()[0] ?? null;
}

export function gameFacts(e: any): GameFacts {
  const dates = claims(e, "P577");
  const isEarly = (c: any) => qualified(c, "P3831").includes(EARLY_ACCESS);
  return {
    id: e.id,
    name: label(e),
    full: earliest(dates.filter((c) => !isEarly(c))),
    early: earliest(dates.filter(isEarly)),
    followedBy: [...new Set([...linked(e, "P156"), ...claims(e, "P179").flatMap((c) => qualified(c, "P156"))])],
    series: [...new Set(linked(e, "P179"))],
  };
}


/** What was typed exactly comes first ("hades" is Hades before Hades II), and otherwise the site's own order stands. */
const exactFirst = (q: string) => (a: { name: string }, b: { name: string }) => {
  const is = (x: { name: string }) => Number(nameKey(x.name) === nameKey(q));
  return is(b) - is(a);
};

/** `about` names this app to the sites, as they ask. */
export function liveSources(about: string, fetcher: typeof fetch = fetch): Sources {
  const get: Get = (url) => fetcher(url, { headers: { "User-Agent": about, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  // TVmaze allows 20 requests in 10 seconds.
  const tv = polite(get, 550);
  const wd = polite(get, 1200);
  // Someone is waiting for a search. Nobody is for the daily lookup, so it can sit out a long wait.
  const SOON = 9_000;
  const LATER = 10 * 60_000;
  // Adding a show asks for it twice: for its seasons, then for what's next.
  const kept = new Map<string, { at: number; show: ShowFacts }>();
  const KEEP = 10 * 60_000;
  const wiki = (q: Record<string, string>, patience: number) => wd(`${WD}?${new URLSearchParams({ format: "json", ...q })}`, patience);
  const entities = async (ids: string[], patience: number): Promise<any[]> => {
    const out: any[] = [];
    const clean = [...new Set(ids)].filter(isId);
    for (let i = 0; i < clean.length; i += 50) {
      const r = await wiki({ action: "wbgetentities", ids: clean.slice(i, i + 50).join("|"), props: "claims|labels|descriptions", languages: "en|mul" }, patience);
      out.push(...Object.values(r?.entities ?? {}));
    }
    return out.filter((e) => !("missing" in e));
  };
  return {
    // Not one of their lookups: pictures are plain files from their own server, with no limit on them.
    async picture(url) {
      if (!isPicture(url)) return null;
      const res = await fetcher(url, { headers: { "User-Agent": about }, redirect: "error", signal: AbortSignal.timeout(10_000) });
      if (res.status >= 500) throw new Error(`TVmaze answered ${res.status}`);
      if (!res.ok || Number(res.headers.get("content-length") ?? 0) > 2_000_000) return null;
      return new Uint8Array(await res.arrayBuffer());
    },
    async findShows(q) {
      const r = ((await tv(`${TV}/search/shows?q=${encodeURIComponent(q)}`, SOON)) ?? []) as any[];
      return r.slice(0, 6).map(({ show: s }) => ({
        source: "tvmaze" as const,
        sourceId: String(s.id),
        kind: "show" as const,
        name: s.name,
        about: [s.premiered?.slice(0, 4), whereOf(s), s.network?.country?.name].filter(Boolean).join(", "),
        year: s.premiered?.slice(0, 4) ?? null,
        weight: Number(s.weight) || 0,
        art: artOf(s),
        whereOn: whereOf(s),
      })).sort(exactFirst(q));
    },
    async findGames(q) {
      const plain = q.replace(/["\\:|~*?]/g, " ").trim();
      if (!plain) return [];
      const r = await wiki({ action: "query", list: "search", srsearch: `${plain} haswbstatement:P31=${GAME}`, srlimit: "15", srnamespace: "0" }, SOON);
      const ids = ((r?.query?.search ?? []) as any[]).map((x) => x.title);
      if (!ids.length) return [];
      const found = await entities(ids, SOON);
      return found
        .filter((e) => label(e))
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .map((e) => {
          const f = gameFacts(e);
          const year = (f.full ?? f.early)?.slice(0, 4) ?? null;
          return { source: "wikidata" as const, sourceId: e.id, kind: "game" as const, name: f.name, about: ["Game", year].filter(Boolean).join(", "), year, weight: 0, art: null, whereOn: "" };
        })
        .sort(exactFirst(q))
        .slice(0, 6);
    },
    async show(id) {
      if (!/^\d{1,9}$/.test(id)) return null;
      for (const [k, v] of kept) if (Date.now() - v.at > KEEP) kept.delete(k);
      const had = kept.get(id);
      if (had) return had.show;
      const s = await tv(`${TV}/shows/${id}?embed[]=seasons&embed[]=episodes&embed[]=images`, LATER);
      if (!s) return null;
      const show = showFacts(s);
      kept.set(id, { at: Date.now(), show });
      return show;
    },
    games: async (ids) => (await entities(ids, LATER)).filter((e) => label(e) && !linked(e, "P31").some((x) => EXTRAS.includes(x))).map(gameFacts),
    async inSeries(series) {
      const out: string[] = [];
      const clean = series.filter(isId);
      for (let i = 0; i < clean.length; i += 5) {
        const any = clean.slice(i, i + 5).map((q) => `P179=${q}`).join("|");
        const r = await wiki({ action: "query", list: "search", srsearch: `haswbstatement:${any} haswbstatement:P31=${GAME}`, srlimit: "200", srnamespace: "0" }, LATER);
        out.push(...((r?.query?.search ?? []) as any[]).map((x) => x.title).filter(isId));
      }
      return [...new Set(out)];
    },
  };
}
