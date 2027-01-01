import type { Night, Release, ReleaseState, State, Title, Vote, When } from "./types.ts";

// The rules the group agreed on, and the dates they're worked out from. Nothing here reads a clock or a database:
// `today` is always passed in, as the group's own day (YYYY-MM-DD).

// ===== Days =====

const utc = (ymd: string) => new Date(`${ymd}T12:00:00Z`);
export const addDays = (ymd: string, n: number) => new Date(utc(ymd).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (ymd: string) => utc(ymd).getUTCDay();
export const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);
/** How many weeks an idea has sat on the shelf before it gets a cobweb (web/src/lively.tsx). */
export const DUSTY_WEEKS = 8;
/** How many weeks an idea has been waiting, once that's long enough for a cobweb, or null. One that isn't out yet isn't waiting on anybody. */
export function dustyWeeks(t: { addedOn: string; notOut: unknown }, today: string): number | null {
  const weeks = Math.floor(daysBetween(t.addedOn, today) / 7);
  return !t.notOut && weeks >= DUSTY_WEEKS ? weeks : null;
}
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime()) && utc(s).toISOString().slice(0, 10) === s;
export const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Thu, Jan 7", with the year when it isn't this one. A date that's only a year or a month stays that vague. */
export function dayText(date: string, today: string): string {
  const [y, m, d] = date.split("-");
  if (!m) return y;
  if (!d) return `${MONTHS[Number(m) - 1]} ${y}`;
  const year = y === today.slice(0, 4) || Math.abs(daysBetween(today, date)) < 180 ? "" : `, ${y}`;
  return `${DAYS[weekday(date)]}, ${MONTHS[Number(m) - 1]} ${Number(d)}${year}`;
}

const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "February", from "2027-02". Only for a month in the year to come, so it needs no year. */
export const monthText = (month: string) => LONG_MONTHS[Number(month.slice(5, 7)) - 1];
/** When one that's waiting is back (`Title.back`). */
export const backText = (back: string, today: string) =>
  back.length === 7 ? `Back in ${monthText(back)}` : back <= today ? "New episodes are out" : `Back ${dayText(back, today)}`;
/** This month and the eleven after it, to say when something is back. */
export const comingMonths = (today: string) =>
  Array.from({ length: 12 }, (_, i) => {
    const m = Number(today.slice(5, 7)) - 1 + i;
    return `${Number(today.slice(0, 4)) + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
  });

/** "8:30 PM", from "20:30". */
export function timeText(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Whether a date has come. One that's only a year or a month hasn't until it's over, since nobody knows which day. */
export const hasCome = (date: string | null, today: string): boolean => {
  if (!date) return false;
  if (date.length === 10) return date <= today;
  return date < today.slice(0, date.length);
};

// ===== The vote =====

/** How long everyone waits for one person before anybody can go ahead without them, in milliseconds (the owner's choice, 1 January 2027, over only the picker ever being able to). */
const PATIENCE = 24 * 3_600_000;
export const waitedEnough = (since: string, now: Date) => now.getTime() - new Date(since).getTime() >= PATIENCE;

/** How many people have to "rather not" before something is off the list. A veto needs only one. */
export const RATHER_NOTS = 2;

export interface Counted {
  id: string;
  wants: number;
  nos: number;
}

/** Each answer in a vote, as the person who gave it reads it. */
export const VOTE_SAYS: Record<Vote, string> = { want: "Want to", fine: "Fine with me", no: "Rather not", veto: "Vetoed" };

/**
 * What's left after a vote. One veto takes something off the list this time, and so do two rather-nots. The rest are best
 * liked first: how many want it, less how many would rather not.
 */
export function countVotes(optionIds: string[], votes: { titleId: string; vote: Vote }[]): { left: Counted[]; vetoed: string[]; dropped: string[] } {
  const left: Counted[] = [];
  const vetoed: string[] = [];
  const dropped: string[] = [];
  for (const id of optionIds) {
    const on = votes.filter((v) => v.titleId === id).map((v) => v.vote);
    const nos = on.filter((v) => v === "no").length;
    const wants = on.filter((v) => v === "want").length;
    if (on.includes("veto")) vetoed.push(id);
    else if (nos >= RATHER_NOTS) dropped.push(id);
    else left.push({ id, wants, nos });
  }
  left.sort((a, b) => b.wants - b.nos - (a.wants - a.nos));
  return { left, vetoed, dropped };
}

const score = (c: Counted) => c.wants - c.nos;

/**
 * What a vote picks by itself: the one that did better than every other, as long as somebody wants to. `left` is as `countVotes`
 * gives it. The owner's choice, 29 December 2026, over whoever's turn it was picking anything that was left.
 */
export function winnerOf(left: Counted[]): Counted | null {
  const [first, second] = left;
  return first && first.wants > 0 && (!second || score(second) < score(first)) ? first : null;
}

/** With no winner, what whoever's turn it is picks from: the ones tied for best. */
export const topOf = (left: Counted[]): Counted[] => left.filter((c) => score(c) === score(left[0]));

/** Enough for a couple of friends in a couple of homes, and few enough that a guest link that gets around can't fill the screen. */
export const MOST_GUESTS = 4;
/** How long it can be, in characters: what somebody says about something they've finished, and why they added it. */
export const MOST_LINE = 140;

/** The most things in one vote, so it stays about a minute. */
export const MOST_OPTIONS = 8;

/**
 * What goes to a vote when the shelf holds more than fits: new seasons and sequels first, then everyone's ideas in turn,
 * newest first, so nobody's long list crowds out someone's only idea.
 */
export function pickOptions<T extends { id: string; addedBy: string | null; createdAt: string }>(shelf: T[], most = MOST_OPTIONS): T[] {
  const newest = [...shelf].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const out = newest.filter((t) => t.addedBy === null).slice(0, most);
  const piles = [...new Set(newest.map((t) => t.addedBy).filter((x) => x !== null))].map((who) => newest.filter((t) => t.addedBy === who));
  for (let i = 0; out.length < most && piles.some((p) => p.length > i); i++) {
    for (const p of piles) if (p[i] && out.length < most) out.push(p[i]);
  }
  return out;
}

/** The people who watch in the same room, together: one list for each household, in the order they joined. */
export const householdsOf = <T extends { household: number }>(people: T[]): T[][] =>
  [...new Set(people.map((p) => p.household))].map((h) => people.filter((p) => p.household === h));

/**
 * The order people pick in, going back and forth between households: one person from each in turn. `people` are in the
 * order they were added.
 */
export function pickOrder<T extends { household: number }>(people: T[]): T[] {
  const homes = householdsOf(people);
  const out: T[] = [];
  for (let i = 0; homes.some((h) => h.length > i); i++) for (const h of homes) if (h[i]) out.push(h[i]);
  return out;
}

/** Whoever comes after `lastId` in that order, or the first person when nobody has picked yet. */
export function nextPicker<T extends { id: string; household: number }>(people: T[], lastId: string | null): T {
  const order = pickOrder(people);
  return order[(order.findIndex((p) => p.id === lastId) + 1) % order.length];
}

/** The lengths a usual night can be, in minutes. */
export const NIGHT_LENGTHS = [60, 90, 120, 150, 180, 240, 300];
export const hoursText = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;
/** How many nights a game takes, from how long it takes to beat. */
/** A movie's length, as 1 hr 34 min. */
export const runtimeText = (hours: number) => {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
};
export const gameNights = (hours: number, nightMinutes: number) => Math.max(1, Math.ceil((hours * 60) / nightMinutes));

/** Whether one night is all it takes, so it can be done while what's on waits. A game counts when somebody said it takes one. */
export const oneNight = (t: Pick<Title, "kind" | "nights">) => t.kind === "movie" || t.kind === "other" || (t.kind === "game" && t.nights === 1);

/** Whether someone has a say in what a night is for instead: not once they've said they can't make it. No answer yet still counts. */
export const picksInstead = (n: Pick<Night, "answers">, personId: string) => n.answers[personId] !== false;

/** The coming night something is already set for, in place of what's on. It sits out of the vote until then. */
export const nightFor = <N extends Pick<Night, "instead">>(nights: (N | null)[], titleId: string): N | null => nights.find((n) => n?.instead?.id === titleId) ?? null;
interface SetFor { of: string; on: string; at: string }
/** Whether setting a night takes one that was set already away: the one before for the same thing, unless that's for something else now, and whatever else there is that day at that time. One that has begun always stays. */
export const takesAway = (n: SetFor, x: SetFor & { instead: boolean }): boolean => (x.of === n.of && !x.instead) || (x.on === n.on && (x.instead || x.at === n.at));
/** The ideas a vote would be on: everything on the shelf that's out, and isn't set for a night already. */
export const upForVote = (s: Pick<State, "shelf" | "coming">): Title[] => s.shelf.filter((t) => !t.notOut && !nightFor(s.coming, t.id));
/** What's on: the pinned one, and everything else that isn't on hiatus. */
export const onList = (s: Pick<State, "now" | "aside">): Title[] => [...(s.now ? [s.now] : []), ...s.aside.filter((t) => !t.hiatus)];
/** What a vote comes after, when that's one thing that can be named: the pinned one, with nothing else on. */
export const onlyOn = (s: Pick<State, "now" | "aside">): Title | null => (onList(s).length === 1 ? s.now : null);

// ===== What they're watching =====

/** "Episodes 5 and 6", "Episodes 5 to 7", "Episode 8". Nothing for a game, or once it's over. */
export function episodesText(t: Pick<Title, "kind" | "episodes" | "perNight">, watched: number): string {
  if (t.kind !== "show") return "";
  const from = watched + 1;
  const to = t.episodes ? Math.min(watched + t.perNight, t.episodes) : watched + t.perNight;
  if (to < from) return "";
  return from === to ? `Episode ${from}` : to === from + 1 ? `Episodes ${from} and ${to}` : `Episodes ${from} to ${to}`;
}

/**
 * How far they are with a show, by the episode that's next (the owner's choice, 27 December 2026, over how many they've watched).
 * There isn't one when somebody has set the season to be as long as what they've watched, which doesn't finish it.
 */
export function nextEpisodeText(t: Pick<Title, "episodes" | "watched">): string {
  if (t.episodes && t.watched >= t.episodes) return t.episodes === 1 ? "1 episode watched" : `All ${t.episodes} episodes watched`;
  return `Next up: episode ${t.watched + 1}${t.episodes ? ` of ${t.episodes}` : ""}`;
}

/** One night of it is left, so it's time to vote on what's next. */
export const nearlyDone = (t: Pick<Title, "episodes" | "perNight">, watched: number) => !!t.episodes && watched < t.episodes && t.episodes - watched <= t.perNight;
/** How far along something is goes by episodes, and for a game, which has none, by nights, one at a time. */
export const pace = (t: Pick<Title, "kind" | "episodes" | "perNight" | "nights">) => (t.kind === "game" ? { episodes: t.nights, perNight: 1 } : { episodes: t.episodes, perNight: t.perNight });
/** A vote for after something with more than a night left, or with no telling how much is left. */
export function votingEarly(t: Pick<Title, "kind" | "episodes" | "perNight" | "nights">, watched: number): boolean {
  const { episodes, perNight } = pace(t);
  return !episodes || episodes - watched > perNight;
}
/** Halfway, so it's time to ask for ideas. */
export const halfway = (t: Pick<Title, "episodes">, watched: number) => !!t.episodes && watched * 2 >= t.episodes && watched < t.episodes;

/** "Severance, season 2", or a game's name. */
export const fullName = (t: { name: string; season: number | null }) => (t.season ? `${t.name}, season ${t.season}` : t.name);

/** What's in History, with every season of a show together, where the first of them is in it. Anything else is by itself. */
export function byShow<P extends { title: Pick<Title, "id" | "show"> }>(list: P[]): P[][] {
  const all = new Map<string, P[]>();
  for (const p of list) {
    const key = p.title.show ? `show ${p.title.show}` : p.title.id, had = all.get(key);
    if (had) had.push(p);
    else all.set(key, [p]);
  }
  return [...all.values()];
}

/** "A, B, and C" */
export const listText = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`);

// ===== Who can watch or play it =====

export const SERVICES = ["Netflix", "Hulu", "Disney+", "HBO Max", "Apple TV", "Prime Video", "Peacock", "Paramount+"];
/** What a game can be played on, for saying who has it. */
export const PLAY_ON = ["PC", "Mac", "PlayStation", "Xbox", "Switch", "Phone"];
/** What there is to pick from for a game: what the households said they play on, or all of them when nobody has named one. */
export function playOptions(devices: (string[] | null)[]): string[] {
  const had = PLAY_ON.filter((x) => devices.some((l) => l?.includes(x)));
  return had.length ? had : PLAY_ON;
}

/** Names the same service goes by, and HBO, whose shows are all on HBO Max. Other channels' shows could be anywhere. */
const ALSO: Record<string, string> = { max: "hbomax", hbo: "hbomax", prime: "primevideo", amazon: "primevideo", amazonprime: "primevideo", amazonprimevideo: "primevideo", apple: "appletv" };
/** "Apple TV+" and "apple tv plus" are one service. */
export function serviceKey(name: string): string {
  const k = name.toLowerCase().replace(/\bplus\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  return ALSO[k] ?? k;
}

/**
 * What to pick from for where something is: the services someone in the group has, then the other common ones. `picked` is the one
 * that's on now, spelled as it is in the list. Anything else it's on (a channel, "Hulu or Netflix") is listed by itself, so it isn't lost.
 */
export function whereChoices(whereOn: string, services: (string[] | null)[]): { had: string[]; others: string[]; own: string; picked: string } {
  const all = [...SERVICES, ...services.flatMap((l) => l ?? [])].filter((x, i, list) => list.findIndex((y) => serviceKey(y) === serviceKey(x)) === i);
  const has = (x: string) => services.some((l) => l?.some((y) => serviceKey(y) === serviceKey(x)));
  const match = whereOn && all.find((x) => serviceKey(x) === serviceKey(whereOn));
  return { had: all.filter(has), others: all.filter((x) => !has(x)), own: match ? "" : whereOn, picked: match || whereOn };
}

/**
 * Which households can't watch something, by their numbers. Only what's certain: a household that hasn't said what it has is left
 * out, and so is a show on something nobody has heard of here (TVmaze often names the channel it first aired on). When it's
 * on more than one ("Hulu or Netflix"), either will do.
 */
export function missingAt(whereOn: string, services: (string[] | null)[]): number[] {
  const on = whereOn.split(/,|\/|\bor\b|\band\b/i).map(serviceKey).filter(Boolean);
  const heardOf = new Set([...SERVICES, ...services.flatMap((l) => l ?? [])].map(serviceKey));
  if (!on.length || !on.every((k) => heardOf.has(k))) return [];
  return services.flatMap((l, i) => (l && !l.some((x) => on.includes(serviceKey(x))) ? [i] : []));
}

/** "Cam and Dee don't have Apple TV", or nothing. `people` are named as they should read ("You"). */
export function missingText(whereOn: string, services: (string[] | null)[], people: { name: string; household: number }[]): string {
  const at = missingAt(whereOn, services);
  const who = people.filter((p) => at.includes(p.household)).map((p) => p.name);
  return who.length ? `${listText(who)} ${who.length === 1 && who[0] !== "You" ? "doesn't" : "don't"} have ${whereOn}` : "";
}

/** "Ana and Ben have it on PC", "Cam doesn't have it". `people` are named as they should read ("You"), and anyone who hasn't said is left out. */
export function copiesText(copies: Record<string, string | null>, people: { id: string; name: string }[]): string[] {
  const said = people.filter((p) => p.id in copies);
  const one = (list: { name: string }[]) => list.length === 1 && list[0].name !== "You";
  const names = (list: { name: string }[]) => listText(list.map((p) => p.name));
  const have = said.filter((p) => copies[p.id] !== null);
  const on = [...new Set(have.map((p) => copies[p.id]))].map((what) => {
    const list = have.filter((p) => copies[p.id] === what);
    return `${names(list)} ${one(list) ? "has" : "have"} it${what ? ` on ${what}` : ""}`;
  });
  const not = said.filter((p) => copies[p.id] === null);
  return not.length ? [...on, `${names(not)} ${one(not) ? "doesn't" : "don't"} have it`] : on;
}

// ===== Nights =====

/** The time a night starts at until they've had one. After that it's whenever the last one was. */
export const FIRST_TIME = "20:30";

/** The seven days to choose from, starting `soonest` days from now. No group has a usual night, so every day of the week is in it. */
export const comingDays = (today: string, soonest: number) => Array.from({ length: 7 }, (_, i) => addDays(today, soonest + i));

/** The first night everybody can make. It doesn't wait for answers about later ones, only for whether everyone can make an earlier one. */
export function firstThatWorks<T extends Pick<Night, "on" | "at" | "answers">>(nights: T[], peopleIds: string[]): T | null {
  const open = nights.filter((n) => peopleIds.every((id) => n.answers[id] !== false)).sort((a, b) => (a.on + a.at).localeCompare(b.on + b.at))[0];
  return open && peopleIds.every((id) => open.answers[id]) ? open : null;
}

// ===== New seasons and sequels =====

export interface SeasonFacts {
  number: number;
  startOn: string | null;
  endOn: string | null;
  /** How many episodes were announced, when anyone has said. */
  order: number | null;
  /** The air date of every episode listed so far, specials left out. */
  dates: string[];
}

export interface Dates {
  state: ReleaseState;
  startOn: string | null;
  endOn: string | null;
  endGuessed: boolean;
}

/**
 * Where a season has got to. The season's own end date can't be trusted: with only the first episode listed, it's the
 * same as the start (The Pitt and Silo both looked "all out" on premiere night). So it's only all out once as many
 * episodes as were announced are listed and the last has aired. When no number was announced, the last one listed has to
 * be a week old with nothing after it. Double episodes are often announced as two and listed as one (The Office), so a season
 * that has had nothing new for a year is over too, whatever was announced. Until every date is known, the end is worked out from how often episodes come.
 */
export function seasonDates(s: SeasonFacts, before: SeasonFacts | null, today: string): Dates {
  const dates = [...s.dates].sort();
  const startOn = dates[0] ?? s.startOn;
  if (!startOn) return { state: "undated", startOn: null, endOn: null, endGuessed: false };
  const last = dates[dates.length - 1] ?? null;
  const complete = s.order !== null && dates.length >= s.order;
  const settled = last !== null && dates.length > 1 && daysBetween(last, today) > (s.order === null ? 7 : 365);
  const known = complete || settled;
  const endOn = known ? last : guessEnd(startOn, dates, s.order, before);
  const state: ReleaseState = known && hasCome(last, today) ? "out" : hasCome(startOn, today) ? "airing" : "dated";
  return { state, startOn, endOn, endGuessed: !known && endOn !== null };
}

/** How many episodes there are: the ones that aired once it's all out, and until then as many as were announced. */
export const episodeCount = (s: SeasonFacts, state: ReleaseState): number | null => (state === "out" ? s.dates.length : (s.order ?? s.dates.length)) || s.order || null;

/** The last episode's date, if this season keeps the pace of what's listed or, failing that, of the one before. */
function guessEnd(startOn: string, dates: string[], order: number | null, before: SeasonFacts | null): string | null {
  if (!order || startOn.length !== 10) return null;
  const pace = (d: string[]) => (d.length > 1 ? daysBetween(d[0], d[d.length - 1]) / (d.length - 1) : null);
  const mine = dates.length >= 3 ? pace(dates) : null;
  const each = mine ?? pace([...(before?.dates ?? [])].sort());
  return each === null ? null : addDays(startOn, Math.round(each * (order - 1)));
}

/** A new season or a sequel worth saying on Now: out in the last two months, and not on the shelf already, where it's one of the ideas (the owner's
 * choice, 28 December 2026, over saying it for the whole two months). Something older that they'd missed is on Suggestions, but it isn't news. */
export function isNews(r: Pick<Release, "state" | "startOn" | "endOn" | "when" | "maybe" | "onShelf">, today: string): boolean {
  if (r.maybe || r.onShelf) return false;
  const on = r.state === "out" ? r.endOn : r.state === "early" || (r.state === "airing" && r.when === "start") ? r.startOn : null;
  return !!on && on.length === 10 && daysBetween(on, today) <= 60;
}

/** Whether something should go on the shelf now, given what the group chose for it. */
export const isReady = (state: ReleaseState, when: When) => state === "out" || (when === "start" && (state === "airing" || state === "early"));

/** Where a game has got to: early access and the finished game are two dates, and the finished one is what "out" means. */
export function gameDates(full: string | null, early: string | null, today: string): Dates {
  if (hasCome(full, today)) return { state: "out", startOn: early ?? full, endOn: full, endGuessed: false };
  if (hasCome(early, today)) return { state: "early", startOn: early, endOn: full, endGuessed: false };
  if (full || early) return { state: "dated", startOn: early ?? full, endOn: full, endGuessed: false };
  return { state: "undated", startOn: null, endOn: null, endGuessed: false };
}

// ===== Suggestions =====

export const MOST_SUGGESTIONS = 6;
/** How many finished things are asked about, the latest first. */
export const MOST_SEEDS = 8;
/** Something rated under this on average isn't a reason to suggest more like it. */
const LIKED = 3;

/** What's worth finding more like: everything finished, the latest first, but not what they didn't care for. */
export const suggestionSeeds = <T extends { stars: number[] }>(finished: T[]): T[] =>
  finished.filter((t) => !t.stars.length || t.stars.reduce((a, b) => a + b, 0) / t.stars.length >= LIKED).slice(0, MOST_SEEDS);
