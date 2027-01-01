import { HttpError } from "./errors.ts";
import type { Igdb } from "./igdb.ts";
import type { Tmdb } from "./tmdb.ts";
import type { Found, FoundSeason, MoreAbout } from "../../shared/types.ts";
import { type SeasonFacts, episodeCount, hasCome, runtimeText, seasonDates } from "../../shared/rules.ts";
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
  /** Its IMDb number, which is how TMDB knows it. */
  imdb: string | null;
  /** What it's about, to read before watching. Empty when TVmaze doesn't say. */
  about: string;
  genres: string[];
  /** The day it first aired. */
  premiered: string | null;
  /** What TVmaze calls it: "Scripted", "Reality", "Animation" and so on. Empty when it doesn't say. */
  type: string;
  cast: string[];
  /** The parts they play. Anyone can be in it, from any season. */
  characters: string[];
  seasons: (SeasonFacts & { about: string; /** How long an episode of it usually is. */ minutes: number | null; /** Specials left out. A name is empty while there's none, or when it's only the number again. */ episodes: { number: number; name: string; on: string | null }[] })[];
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
/** A picture and how long it takes, for a game or a movie. */
export interface Detail {
  art: string | null;
  /** To beat a game, or to watch a movie. */
  hours: number | null;
}
/** A show, a game or a movie like another, as it would be added. */
export interface Similar {
  sourceId: string;
  name: string;
  art: string | null;
  wide: string | null;
  whereOn: string;
  /** How long a game takes to beat, or a movie to watch. */
  hours: number | null;
}
export interface Sources {
  /**
   * Who's in something, its trailer and the rest of what's on its page while it's only suggested. `season` is the one a show is suggested at: another
   * season's trailer can give it away, so only that one's is taken. Anything that can't be asked is left empty.
   */
  more(kind: "show" | "game" | "movie", sourceId: string, season: number | null): Promise<MoreAbout>;
  /** Things like one, the best match first, as numbers for `lookLike`. Shows and movies are TMDB's and games are IGDB's, so none without their keys. */
  like(kind: "show" | "game" | "movie", sourceId: string): Promise<string[]>;
  /** One of those, found where it's added from. Null when it isn't there, or isn't out. */
  lookLike(kind: "show" | "game" | "movie", ref: string, today: string): Promise<Similar | null>;
  findShows(q: string): Promise<Found[]>;
  findGames(q: string): Promise<Found[]>;
  findMovies(q: string): Promise<Found[]>;
  /** By Wikidata id. One that couldn't be asked about is left out, and one nothing is known about has nulls. */
  details(kind: "game" | "movie", ids: string[]): Promise<Map<string, Detail>>;
  /** What a game or a movie is about, by its Wikidata id. Empty when Wikipedia doesn't say. */
  about(id: string): Promise<string>;
  show(id: string): Promise<ShowFacts | null>;
  games(ids: string[]): Promise<GameFacts[]>;
  /** The games in some series, by the series' ids. */
  inSeries(series: string[]): Promise<string[]>;
  /** The file at one of the picture addresses. Null when there isn't one, or it's too big to be a poster. */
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
export const PICTURE_HOSTS = ["https://static.tvmaze.com", "https://images.igdb.com", "https://image.tmdb.org"];
export const isPicture = (url: unknown): url is string => typeof url === "string" && url.length < 300 && PICTURE_HOSTS.some((h) => url.startsWith(`${h}/`));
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

/** The average of its episodes' running times, to the minute. One that isn't listed yet goes by the show's own. */
function usualMinutes(episodes: any[], otherwise: unknown): number | null {
  const all = episodes.map((e) => e.runtime).filter((m): m is number => typeof m === "number" && m > 0);
  if (all.length) return Math.round(all.reduce((sum, m) => sum + m, 0) / all.length);
  return typeof otherwise === "number" && otherwise > 0 ? otherwise : null;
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
    imdb: s.externals?.imdb ?? null,
    about: blurb(s.summary),
    genres: (s.genres ?? []).map(String),
    premiered: s.premiered || null,
    type: String(s.type ?? ""),
    cast: [...new Set(((s._embedded?.cast ?? []) as any[]).map((c) => String(c.person?.name ?? "")).filter(Boolean))],
    characters: [...new Set(((s._embedded?.cast ?? []) as any[]).map((c) => String(c.character?.name ?? "")).filter(Boolean))],
    seasons: ((s._embedded?.seasons ?? []) as any[])
      .filter((x) => Number.isInteger(x.number) && x.number > 0)
      .map((x) => ({
        number: x.number,
        startOn: x.premiereDate || null,
        endOn: x.endDate || null,
        order: x.episodeOrder || null,
        about: blurb(x.summary),
        minutes: usualMinutes(episodes.filter((e) => e.season === x.number && e.type === "regular"), s.averageRuntime),
        // Specials air whenever they like (one of The Bear's came out seven weeks before its season), so they don't count.
        dates: episodes.filter((e) => e.season === x.number && e.type === "regular" && e.airdate).map((e) => e.airdate as string),
        episodes: episodes
          .filter((e) => e.season === x.number && e.type === "regular" && Number.isInteger(e.number))
          .map((e) => ({ number: e.number as number, name: /^(episode \d+|tba)$/i.test(String(e.name ?? "").trim()) ? "" : String(e.name ?? "").trim(), on: e.airdate || null })),
      })),
  };
}

/** The seasons to choose from when adding a show. */
export const seasonChoices = (s: ShowFacts, today: string): FoundSeason[] =>
  s.seasons.map((x, i) => {
    const { state } = seasonDates(x, s.seasons[i - 1] ?? null, today);
    return { number: x.number, episodes: episodeCount(x, state), out: x.dates.some((d) => hasCome(d, today)) || hasCome(x.startOn, today), over: state === "out", about: x.about, year: ([...x.dates].sort()[0] ?? x.startOn)?.slice(0, 4) ?? null };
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


// ===== Wikipedia =====

const WP = "https://en.wikipedia.org/w/api.php";
/** A film, and the kinds of film Wikidata files on their own: feature, animated, animated feature, made for TV, documentary. */
const FILMS = ["Q11424", "Q24869", "Q202866", "Q29168811", "Q506240", "Q93204"];
/** A sentence that says what happens or who's in it. */
const STORY = /\b(follows|follow|centers on|centres on|revolves around|tells the story|is set|set in|takes place|the plot|the story|players? (control|take|play)|stars|starring|leads|led by)\b/i;
/** A stop that doesn't end a sentence: an initial, or a title before a name. */
const SHORT = /(\b[A-Z]|\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|vs))\.$/;

/**
 * What to read first from the top of an article: what it is, then what it's about. The rest goes on to how it was received,
 * endings included, so only sentences about the story are taken, never whatever comes next.
 */
export function premise(intro: string): string {
  const sentences: string[] = [];
  for (const part of intro.replace(/\s+/g, " ").trim().split(/(?<=[.!?]) (?=["A-Z0-9])/)) {
    const last = sentences.at(-1);
    if (last && SHORT.test(last)) sentences[sentences.length - 1] = `${last} ${part}`;
    else if (part) sentences.push(part);
  }
  const [first, ...rest] = sentences;
  if (!first) return "";
  return [first, ...rest.filter((s) => STORY.test(s) && !/\b(acclaim|review|critic|gross|award|nominat|ending)/i.test(s)).slice(0, 3)].join(" ");
}

/** What was typed exactly comes first ("hades" is Hades before Hades II), and otherwise the site's own order stands. */
const exactFirst = (q: string) => (a: { name: string }, b: { name: string }) => {
  const is = (x: { name: string }) => Number(nameKey(x.name) === nameKey(q));
  return is(b) - is(a);
};

/** `about` names this app to the sites, as they ask. */
export function liveSources(about: string, fetcher: typeof fetch = fetch, also: { igdb?: Igdb; tmdb?: Tmdb } = {}): Sources {
  const get: Get = (url) => fetcher(url, { headers: { "User-Agent": about, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  // TVmaze allows 20 requests in 10 seconds.
  const tv = polite(get, 550);
  const wd = polite(get, 1200);
  const wp = polite(get, 1200);
  // Someone is waiting for a search. Nobody is for the daily lookup, so it can sit out a long wait.
  const SOON = 9_000;
  const LATER = 10 * 60_000;
  // Adding a show asks for it twice: for its seasons, then for what's next.
  const kept = new Map<string, { at: number; show: ShowFacts }>();
  const KEEP = 10 * 60_000;
  const wiki = async (q: Record<string, string>, patience: number) => {
    const r = await wd(`${WD}?${new URLSearchParams({ format: "json", ...q })}`, patience);
    // It says that it's too busy, or broken, with a 200. Taken for an answer, everything it knows would seem to be gone.
    if (r?.error) throw new HttpError(502, BUSY);
    return r;
  };
  const entities = async (ids: string[], patience: number): Promise<any[]> => {
    const out: any[] = [];
    const clean = [...new Set(ids)].filter(isId);
    for (let i = 0; i < clean.length; i += 50) {
      const r = await wiki({ action: "wbgetentities", ids: clean.slice(i, i + 50).join("|"), props: "claims|labels|descriptions", languages: "en|mul" }, patience);
      out.push(...Object.values(r?.entities ?? {}));
    }
    return out.filter((e) => !("missing" in e));
  };
  /** Wikidata's items of some kinds that match what was typed, in its order. */
  const search = async (q: string, kinds: string[]): Promise<any[]> => {
    const plain = q.replace(/["\\:|~*?]/g, " ").trim();
    if (!plain) return [];
    const r = await wiki({ action: "query", list: "search", srsearch: `${plain} haswbstatement:${kinds.map((k) => `P31=${k}`).join("|")}`, srlimit: "15", srnamespace: "0" }, SOON);
    const ids = ((r?.query?.search ?? []) as any[]).map((x) => x.title);
    if (!ids.length) return [];
    return (await entities(ids, SOON)).filter((e) => label(e)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  };
  const abouts = new Map<string, { at: number; text: string }>();
  /** The pictures and times of some Wikidata items. A site that's down only means going without. */
  const detailsOf = async (kind: "game" | "movie", items: any[]): Promise<Map<string, Detail>> => {
    const out = new Map<string, Detail>();
    const value = (e: any, p: string): string | null => {
      const v = claims(e, p)[0]?.mainsnak?.datavalue?.value;
      return typeof v === "string" ? v : null;
    };
    const none = { art: null, hours: null };
    try {
      if (kind === "game" && also.igdb) {
        // P5794 is Wikidata's "IGDB game ID", which is the slug in the game's address there.
        const found = await also.igdb.games(items.map((e) => value(e, "P5794")).filter((s) => s !== null));
        for (const e of items) out.set(e.id, found.get(value(e, "P5794") ?? "") ?? none);
      }
      if (kind === "movie" && also.tmdb) {
        // P4947 is Wikidata's "TMDB movie ID".
        await Promise.all(
          items.map(async (e) => {
            const id = value(e, "P4947");
            const m = id ? await also.tmdb!.movie(id) : null;
            out.set(e.id, m ? { art: m.art, hours: m.minutes && m.minutes / 60 } : none);
          }),
        );
      }
    } catch (e) {
      console.error(`Couldn't get a ${kind}'s picture and time:`, e instanceof Error ? e.message : e);
    }
    return out;
  };
  /** The Wikidata item that has a value, like its number at TMDB or its name at IGDB. */
  const itemWith = async (property: string, value: string): Promise<any | null> => {
    const r = await wiki({ action: "query", list: "search", srsearch: `haswbstatement:${property}=${value}`, srlimit: "1", srnamespace: "0" }, LATER);
    const id = r?.query?.search?.[0]?.title;
    return id ? ((await entities([id], LATER))[0] ?? null) : null;
  };
  const textOf = (e: any, p: string): string | null => {
    const v = claims(e, p)[0]?.mainsnak?.datavalue?.value;
    return typeof v === "string" ? v : null;
  };
  const showById = async (id: string): Promise<ShowFacts | null> => {
    if (!/^\d{1,9}$/.test(id)) return null;
    for (const [k, v] of kept) if (Date.now() - v.at > KEEP) kept.delete(k);
    const had = kept.get(id);
    if (had) return had.show;
    const s = await tv(`${TV}/shows/${id}?embed[]=seasons&embed[]=episodes&embed[]=images&embed[]=cast`, LATER);
    if (!s) return null;
    const show = showFacts(s);
    kept.set(id, { at: Date.now(), show });
    return show;
  };
  const youtube = (key: string | null) => (key ? `https://www.youtube.com/watch?v=${key}` : null);
  /** A site that's down only means the page says less. */
  const without = <T>(asked: Promise<T>, none: T): Promise<T> =>
    asked.catch((e) => {
      console.error("Couldn't get more about something:", e instanceof Error ? e.message : e);
      return none;
    });
  const aboutOf = async (id: string): Promise<string> => {
    if (!isId(id)) return "";
    const had = abouts.get(id);
    if (had && Date.now() - had.at < 24 * 60 * 60_000) return had.text;
    const r = await wiki({ action: "wbgetentities", ids: id, props: "sitelinks", sitefilter: "enwiki" }, SOON);
    const page = r?.entities?.[id]?.sitelinks?.enwiki?.title;
    let text = "";
    if (page) {
      const q = new URLSearchParams({ action: "query", prop: "extracts", exintro: "1", explaintext: "1", redirects: "1", format: "json", formatversion: "2", titles: page });
      text = premise(String((await wp(`${WP}?${q}`, SOON))?.query?.pages?.[0]?.extract ?? ""));
    }
    abouts.set(id, { at: Date.now(), text });
    return text;
  };
  const CAST = 6;
  const trailerOfShow = async (show: ShowFacts, season: number | null): Promise<string | null> => {
    const id = also.tmdb && show.imdb ? await also.tmdb.showByImdb(show.imdb) : null;
    if (!id) return null;
    const own = await also.tmdb!.trailer("tv", id, season);
    // With only the one season, the show's own trailer can't be for a later one.
    return own ?? (show.seasons.length === 1 ? also.tmdb!.trailer("tv", id, null) : null);
  };
  return {
    async more(kind, sourceId, season) {
      if (kind === "show") {
        const s = await showById(sourceId);
        const started = s?.seasons.filter((x) => x.startOn || x.dates.length).length;
        return {
          show: s?.about ?? "",
          season: s?.seasons.find((x) => x.number === season)?.about ?? "",
          genres: s?.genres ?? [],
          year: s?.premiered?.slice(0, 4) ?? null,
          seasons: started || null,
          minutes: s?.seasons.find((x) => x.number === season)?.minutes ?? null,
          cast: s?.cast.slice(0, CAST) ?? [],
          trailer: youtube(s ? await without(trailerOfShow(s, season), null) : null),
        };
      }
      const show = await aboutOf(sourceId);
      const item = isId(sourceId) ? (await without(entities([sourceId], SOON), []))[0] : null;
      const ref = item && textOf(item, kind === "movie" ? "P4947" : "P5794");
      const kinds = item ? linked(item, "P136").slice(0, 3) : [];
      const genres = (await without(entities(kinds, SOON), [])).map(label).filter(Boolean).map((g) => g[0].toUpperCase() + g.slice(1));
      const year = item ? (earliest(claims(item, "P577"))?.slice(0, 4) ?? null) : null;
      const [cast, key] = await Promise.all([
        kind === "movie" && ref && also.tmdb ? without(also.tmdb.cast(ref), []) : [],
        ref ? without((kind === "movie" ? also.tmdb?.trailer("movie", ref, null) : also.igdb?.trailer(ref)) ?? Promise.resolve(null), null) : null,
      ]);
      return { show, season: "", genres, year, seasons: null, minutes: null, cast: cast.slice(0, CAST), trailer: youtube(key) };
    },
    async like(kind, sourceId) {
      if (kind === "show") {
        const imdb = also.tmdb && (await showById(sourceId))?.imdb;
        const id = imdb ? await also.tmdb!.showByImdb(imdb) : null;
        return id ? also.tmdb!.like("tv", id) : [];
      }
      if (kind === "movie" ? !also.tmdb : !also.igdb) return [];
      const item = isId(sourceId) ? (await entities([sourceId], LATER))[0] : null;
      const ref = item && textOf(item, kind === "movie" ? "P4947" : "P5794");
      if (!ref) return [];
      return kind === "movie" ? also.tmdb!.like("movie", ref) : also.igdb!.like(ref);
    },
    async lookLike(kind, ref, today) {
      if (kind === "show") {
        const imdb = await also.tmdb?.imdbOfShow(ref);
        // TVmaze sends this on to the show itself.
        const found = imdb ? await tv(`${TV}/lookup/shows?imdb=${imdb}`, LATER) : null;
        const s = found && (await showById(String(found.id)));
        const first = s && seasonChoices(s, today)[0];
        return s && first?.out ? { sourceId: s.id, name: s.name, art: s.art, wide: s.wide, whereOn: s.whereOn, hours: null } : null;
      }
      if (kind === "movie" ? !/^\d{1,9}$/.test(ref) : !/^[a-z0-9-]+$/.test(ref)) return null;
      const item = await itemWith(kind === "movie" ? "P4947" : "P5794", ref);
      if (!item || !label(item)) return null;
      // Movies are on Wikidata with their dates, the same as games.
      const { full, early } = gameFacts(item);
      if (!hasCome(full, today) && !hasCome(early, today)) return null;
      const d = (await detailsOf(kind, [item])).get(item.id);
      return { sourceId: item.id, name: label(item), art: d?.art ?? null, wide: null, whereOn: "", hours: d?.hours ?? null };
    },
    async findMovies(q) {
      const items = (await search(q, FILMS)).sort((a, b) => exactFirst(q)({ name: label(a) }, { name: label(b) })).slice(0, 6);
      const more = await detailsOf("movie", items);
      return items.map((e) => {
        const year = earliest(claims(e, "P577"))?.slice(0, 4) ?? null;
        const d = more.get(e.id);
        // Wikidata's few words ("2019 film by Rian Johnson") tell two with one name apart.
        const words = e.descriptions?.en?.value ?? ["Movie", year].filter(Boolean).join(", ");
        return { source: "wikidata" as const, sourceId: e.id, kind: "movie" as const, name: label(e), about: d?.hours ? `${words}, ${runtimeText(d.hours)}` : words, year, weight: 0, art: d?.art ?? null, whereOn: "" };
      });
    },
    details: async (kind, ids) => detailsOf(kind, await entities(ids, LATER)),
    about: aboutOf,
    // Not one of their lookups: pictures are plain files from their own server, with no limit on them.
    async picture(url) {
      if (!isPicture(url)) return null;
      const res = await fetcher(url, { headers: { "User-Agent": about }, redirect: "error", signal: AbortSignal.timeout(10_000) });
      if (res.status >= 500) throw new Error(`${new URL(url).host} answered ${res.status}`);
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
      const items = (await search(q, [GAME])).sort((a, b) => exactFirst(q)({ name: label(a) }, { name: label(b) })).slice(0, 6);
      const more = await detailsOf("game", items);
      return items.map((e) => {
        const f = gameFacts(e);
        const year = (f.full ?? f.early)?.slice(0, 4) ?? null;
        const d = more.get(e.id);
        return { source: "wikidata" as const, sourceId: e.id, kind: "game" as const, name: f.name, about: ["Game", year].filter(Boolean).join(", "), year, weight: 0, art: d?.art ?? null, hours: d?.hours ?? null, whereOn: "" };
      });
    },
    show: showById,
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
