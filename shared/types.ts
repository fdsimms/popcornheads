import type { Busy } from "./busy.ts";
import type { ItemId, Weekly, WeeklySetup } from "./weekly.ts";
import type { Suits } from "./kinds.ts";
import type { AnswerKind } from "./questions.ts";
// What the server answers with and the web app draws. One GET /api/state holds everything a screen needs, and every
// change answers with the new one, so the two never disagree.

import type { Drawing } from "./checklist.ts";
import type { Colors } from "./look.ts";
import type { Outfit, ShowId } from "./outfit.ts";
import type { Light } from "./daylight.ts";
import type { BackgroundId, Placed, ThingId } from "./scenery.ts";
import type { StuckBy } from "./stickers.ts";
import type { Unveil } from "./unveil.ts";
import type { Edited, Line, Place, Preview, Reacted } from "./talk.ts";
import type { Play } from "./together.ts";
import type { WornAt } from "./wanted.ts";

/** A movie or something else takes one night. */
export type Kind = "show" | "game" | "movie" | "other";
export type Vote = "want" | "fine" | "no" | "veto";
/** When a new season or an early access game goes on the shelf: as soon as it begins, or once there's all of it. */
export type When = "start" | "all";

export interface Person {
  /** What they are holding in their other hand, as far as this person has seen (weekly.ts). */
  left?: ItemId;
  /** They've used the scroll, so it's torn. */
  spent?: true;
  id: string;
  name: string;
  /** Who they watch with: everyone in the same room has the same number. */
  household: number;
  /** What color their popcorn box is, as an index into BOXES (shared/boxes.ts). Nobody else in the group has it. A guest's is GUEST_BOX. */
  box: number;
  /** What it's dressed in. Anyone can wear the same. */
  outfit: Outfit;
  /** False only for someone who joined before signing in took an email, and hasn't added theirs. */
  hasEmail: boolean;
}

export interface Group {
  name: string;
  tz: string;
  inviteUrl: string;
  calendarUrl: string;
  /** What each household can watch, by its number. Null until somebody in it has said. */
  services: (string[] | null)[];
  /** What each household plays games on, the same way. */
  playsOn: (string[] | null)[];
  /** How long a usual night is, to say how many nights a game takes. */
  nightMinutes: number;
  /** Someone counts everyone down out loud before a show or movie, instead of the app. */
  ownCountdown: boolean;
}

export interface Title {
  /** The questions that ask themselves every week, when somebody has set them up. */
  weekly?: WeeklySetup;
  /** What those pass around, when it isn't just what's drawn for the show (`itemOn`, weekly.ts). */
  item?: ItemId;
  id: string;
  kind: Kind;
  name: string;
  season: number | null;
  /** Which show it's a season of, the same for every season of one. Null for anything else. */
  show: string | null;
  episodes: number | null;
  /** How many episodes they watch in a night. */
  perNight: number;
  /** Roughly how many nights it takes, worked out from the episodes, or a game's time to beat, when nobody said. */
  nights: number | null;
  /** How long a game takes to beat, when that's known. */
  hours: number | null;
  whereOn: string;
  art: string | null;
  /** The same, wider than it is tall. */
  wide: string | null;
  /** What its pages are drawn in, from its picture. Null when there isn't one, or it hasn't been read. */
  colors: Colors | null;
  /** Whose idea it was. Null for something the app put there, or from someone who isn't in the group anymore. */
  addedBy: string | null;
  /** Why they added it, in their own words. Empty when they haven't said, and for a guest. */
  why?: string;
  /** The app put it there: a new season, or a sequel. */
  fromApp: boolean;
  /** It was looked up, so there may be something to read about it. */
  hasAbout: boolean;
  /** The day it was added, in the group's own time zone. */
  addedOn: string;
  /** An idea that can't be watched or played yet, and the day it can be (a day, a month or a year) when anyone has said. */
  notOut: { on: string | null } | null;
  watched: number;
  /** Waiting under On hiatus. */
  hiatus?: boolean;
  /** When it's back, while it waits: the day new episodes start ('2027-02-04') when that was looked up, or the month somebody said ('2027-02'). */
  back: string | null;
  /** For a game: what each person has it on ("" for something else), or null when they don't have it. Someone missing hasn't said. */
  copies: Record<string, string | null>;
}

export interface Exile {
  /** Whoever was voted off, and whoever did it. */
  who: string;
  by: string;
  /** Which vote it was, so a phone can tell the next one from the one it has shown already. */
  vote: string;
}

export interface Night {
  id: string;
  /** What it's for. */
  of: Title;
  /** YYYY-MM-DD and HH:MM, in the group's time zone. */
  on: string;
  at: string;
  /** What they'll watch that night: "Episodes 5 and 6". Empty for a game. */
  what: string;
  /** How many episodes it's for. */
  perNight: number;
  /** Each person's answer, by id. Someone missing hasn't said. */
  answers: Record<string, boolean>;
  /** It has started, so the app asks how far they got. */
  begun: boolean;
  /** Something from the shelf they're doing that night while what's on waits, because someone can't make it. */
  instead: Title | null;
  /** Who's coming that isn't in the group. They're in, or they wouldn't be here. */
  guests: Person[];
  /** What to send someone so they can be a guest that night. Null until it's set. Guests don't get it. */
  guestUrl: string | null;
  /** Who else has something in their calendar then. Guests don't get it. */
  busy: string[];
}

/** What you've connected of your own calendar (shared/busy.ts). Nobody else is told about it. */
export interface MyCalendar {
  events: Busy[];
  /** `failed` is when the link couldn't be read the last time. */
  link: { failed: boolean } | null;
  /** The iPhone app reads it. */
  phone: boolean;
}
/** What a guest is here for: one night, and nothing else of the group's. */
export interface Visit {
  title: Title;
  night: Night;
  /** When it begins, in milliseconds. The night's own time is the group's, and a guest can be somewhere else. */
  startsAt: number;
}

export interface Tally {
  title: Title;
  wants: number;
  nos: number;
}

export interface Round {
  id: string;
  state: "voting" | "picking" | "picked";
  options: Title[];
  /** My own votes, by title id. Nobody else's are ever sent. */
  mine: Record<string, Vote>;
  /** Who has voted on everything. */
  voted: string[];
  pickerId: string;
  /** I can end the voting without whoever hasn't voted. */
  canEnd: boolean;
  /** Who it would be after the picker, when I can pass the turn of one who hasn't picked. */
  passTo: string | null;
  /** The vote picked it by itself. */
  byVote?: boolean;
  /** Once the voting is over, how many things are left to pick from. */
  remaining: number;
  /** What they are, which is the ones tied for best. Only for whoever is picking, and so are the next two. */
  left: Tally[];
  /** Names of what was vetoed, and of what two people would rather not do. */
  vetoed: string[];
  dropped: string[];
  picked: Title | null;
}

export type ReleaseState = "undated" | "dated" | "early" | "airing" | "out";

export interface Release {
  id: string;
  kind: Kind;
  name: string;
  season: number | null;
  art: string | null;
  wide: string | null;
  colors: Colors | null;
  state: ReleaseState;
  /** YYYY-MM-DD, or only a year or a month (2028, 2028-05) when that's all anyone has said. */
  startOn: string | null;
  endOn: string | null;
  /** The end date is worked out from how often episodes come, rather than announced. */
  endGuessed: boolean;
  episodes: number | null;
  whereOn: string;
  when: When;
  /** In the same series, but nothing says it's the sequel. */
  maybe: boolean;
  onShelf: boolean;
  /** What everyone gave the last one, lowest and highest, once you've rated it yourself. */
  liked: [number, number] | null;
  /** The last one, which this follows: its id in History. */
  after: string | null;
}

/** Something like what they've finished. */
export interface Suggestion {
  id: string;
  kind: Kind;
  name: string;
  art: string | null;
  wide: string | null;
  colors: Colors | null;
  whereOn: string;
  /** A movie's length. */
  hours: number | null;
  /** How many nights a game takes. */
  nights: number | null;
  /** What they finished that it's like. */
  because: string;
  /** The one this is like, which they finished: its id in History. */
  after: string | null;
}

export interface Past {
  title: Title;
  finishedOn: string | null;
  addedBy: string | null;
  /** Ratings by person. Empty until you've given yours. */
  ratings: Record<string, number>;
  /** What each of them says about it, and the episodes they gave a heart, for whoever has said. Empty until you've given your rating, as those are. */
  lines?: Record<string, string>;
  hearts?: Record<string, number[]>;
  /** The first of each one's hearts, for a page opened before there were hearts. */
  favorites?: Record<string, number>;
  rated: number;
  quit: boolean;
  /** It can still go back to how it was before it was finished: how many were watched, and the name of what would wait its turn again. */
  putBack: { watched: number; next: string | null } | null;
  /** Who couldn't make it, when it was done while what was on waited. */
  missed: string[];
  /** The scenery it was left with, to visit (shared/scenery.ts), but for what's from an episode you haven't seen. `later` is as in `Around`. */
  scene: (Pick<Around, "things" | "background" | "later"> & { /** What light it was in when it was finished. */ light: Light }) | null;
}

/** What a show's page has from TVmaze (server/src/titles.ts). */
export interface ShowMore {
  /** Only the episodes you've seen, because a name can give one away. Without one, it's just a number. */
  episodes: { number: number; name: string; on: string | null }[];
  /** The day the season started. */
  startOn: string | null;
  /** How long an episode of the season usually is. */
  minutes: number | null;
  /** The show's other seasons, and which of them is here already, by id. */
  seasons: { number: number; episodes: number | null; out: boolean; year: string | null; id: string | null }[];
}
/** How much was said and thrown during an episode you've seen (`loudIn`, server/src/titles.ts). */
export interface Loud {
  episode: number;
  much: number;
  /** How far in it was at its loudest, in milliseconds, and something that was said around then. */
  at: number;
  said: { by: string; words: string } | null;
}

/** Pressing play at the same time tonight: where everyone is (shared/together.ts), and who's there. */
export interface Together extends Play {
  /** Which night it is, by id. */
  night: string;
  title: Title;
  /** Tonight's guests. */
  guests: Person[];
  /** Who has this open right now. */
  here: string[];
  /** Who said they can't make it. */
  out: string[];
  /** The group's `ownCountdown`, so an open phone hears when it changes. */
  ownCountdown: boolean;
  /** The last episode they're watching that night. Null for what has none. */
  last: number | null;
}
/** What a phone with it open is sent whenever it changes. */
export type Live = Pick<State, "sentAt" | "together">;

/** What a phone with a talk open is sent: only what its person can hear so far. */
export interface Heard {
  title: Title;
  episode: number | null;
  /** Where your TV is. Null until you've started watching it. */
  place: Omit<Place, "seen"> | null;
  /** You were watching alone and stopped without saying so, so it doesn't know where you are. */
  lost: boolean;
  /** You've seen it, so nothing is kept back from you. */
  done: boolean;
  /** Where the TV of everyone else who's watching with the group is. */
  tvs: Record<string, Pick<Place, "position" | "startsAt">>;
  /** What's new to this phone since it was last sent something, or all of it when it's the `first` time. */
  lines: Line[];
  reactions: Reacted[];
  edits: Edited[];
  previews: Preview[];
  first: boolean;
  /** Which of those are gone, by id. */
  gone: string[];
  /** Yours, and everyone's once you've seen it. */
  guesses: Record<string, string>;
  /** Who has made one. */
  sealed: string[];
  /** Who has finished it, by id, once you have. */
  finished: string[];
}
/** An episode or a movie the group has finished, with something said about it. */
export interface Talked {
  title: string;
  episode: number | null;
  /** The last day anything was said. */
  on: string;
  /** Whether you've seen it, and so can read all of it. */
  done: boolean;
}

/** Something somebody asked everyone about what's on, with answers to pick from (shared/questions.ts). */
export interface Question {
  /** Only on one that asks itself every week (weekly.ts). */
  weekly?: Weekly;
  /** What kind of answer it takes (shared/questions.ts). Missing for answers somebody typed. */
  kind?: AnswerKind;
  /** How long it is in minutes, when what's asked is when something happens and that's known. */
  minutes?: number;
  /** Who each of `choices` is, by id, when it's one of us. Somebody can have left the group. */
  who?: string[];
  /** For one answered in people's own words: mine, everyone's by id once `guesses` is there, and what happened once `answer` is. */
  wrote?: { mine: string | null; all: Record<string, string> | null; happened: string | null };
  /** The minute I marked while it was on. Nobody else hears of it before they've seen that far. */
  marked?: number;
  /** What the app would say happened, from what it counted or somebody marked. Only once I've seen it, and until somebody has said. */
  counted?: number[];
  id: string;
  /** The id of what it's about. */
  title: string;
  /** Null once they've left the group. */
  by: string | null;
  words: string;
  choices: string[];
  /** Only one can be picked. */
  one: boolean;
  /** Guesses lock before this episode, or this night of a game. */
  locks: number;
  /** Whoever is closest wins the prize (`closest`, shared/questions.ts). */
  prize: boolean;
  /** About the whole season of a show, so nobody is asked what happened until it's over. */
  season: boolean;
  /** Whether guesses are locked: everyone's, or only mine because I'm ahead. */
  locked: "all" | "me" | null;
  /** What I guessed, as places in `choices`, or the number itself when that's what it asks for. Empty for none of them, and null when I haven't. */
  mine: number[] | null;
  /** Who has guessed. */
  guessed: string[];
  /** What everyone guessed. Null until they're locked and there's nothing in them I haven't seen. */
  guesses: Record<string, number[]> | null;
  /** The first episode others have watched and I haven't, when it matters to this. */
  behind: number | null;
  /** Somebody has said what happened. */
  answered: boolean;
  /** What happened. Null until I've asked to be told. */
  answer: number[] | null;
  /** Who tied for the prize, so that everyone votes on who gets it. Null when nobody did, and until I've asked to be told what happened. */
  tied: string[] | null;
  /** That vote, while it's going on. Who has voted, what I voted, and the last day to. How anybody else voted is never told. */
  vote: { voters: string[]; voted: string[]; mine: string | null; by: string } | null;
  /** Who won the prize, or with no prize, who was right. Null until I've asked to be told, and after a vote, until I've asked who it gave it to. */
  won: string[] | null;
}
/** Something somebody won by having the closest guess. */
export interface Prize {
  id: string;
  person: string;
  /** What it was about, which says which prize it is (`showFor`, shared/outfit.ts). */
  kind: Kind;
  name: string;
  /** What was asked, and what they guessed. */
  words: string;
  picked: string[];
  on: string;
}

/** Something to wear that somebody would like drawn (shared/wanted.ts). */
export interface Wanted {
  id: string;
  /** Null when they've left the group. */
  by: string | null;
  words: string;
  at: WornAt;
  /** The id of the show it's for. */
  title: string;
  /** Which episode it's from, when it was suggested after one. */
  episode: number | null;
  /** The day it was suggested. */
  on: string;
  /** Who else wants it, in the order they said so. */
  too: string[];
}
export interface Wants {
  /** Who draws them. Null when they've left, and then nothing can be suggested. */
  drawer: string | null;
  /** The id of the show that something can be suggested for: the one that's on. Null when there isn't one, or nobody to draw it. */
  show: string | null;
  /** Every one I can be shown, the most wanted first. `later` is where there's one that waits until I've seen as far as that episode. */
  list: Wanted[];
  later: { title: string; episode: number }[];
}

/** What the group has around everyone's boxes on Now (shared/scenery.ts), as far as I can know about it. */
export interface Around {
  things: Placed[];
  /** What's behind all of it. */
  background: BackgroundId;
  /** The ones I can pick. A page from before there was a choice of which doesn't read it. */
  backgrounds: BackgroundId[];
  /** Everything I can put there. */
  offered: ThingId[];
  /** The episode I have to have seen for the rest of it, when the group already has. */
  later: number | null;
}

/** What somebody is notified of from the chat. */
export interface Pings {
  /** Replies to them during a show. */
  replies: boolean;
  /** Everything after the end, of what they've finished. */
  after: boolean;
}
export interface State {
  /** What there is still to draw, only for whoever gets reminded: whoever has been in the group longest. */
  drawings: { title: string; name: string; missing: Drawing[] }[];
  /** What they've said they won't add art for, only for them too. */
  noArt: string[];
  /** I'm the one who has things drawn, so I can look at what there is to ask for (shared/checklist.ts). */
  keeper: boolean;
  /** There's a Test panel (server/src/testing.ts): only in the developer's own demo. */
  testing?: { light: Light | null; plain: string };
  /** When the server sent this, in milliseconds, to tell which of two is newer. */
  sentAt: number;
  /** Null when there's nothing to start together today. */
  together: Together | null;
  /**
   * `email` is what you sign in with, empty until you've added it. `emails` is whether messages can go there. `outfits` are the ones
   * you've saved to put back on, newest first. `pushOn` is whether any of your devices gets notifications, and `pings` is which you get from the chat.
   * Nobody else is told about them.
   */
  me: { id: string; email: string; emails: boolean; pushOn: boolean; pings: Pings; outfits: { id: string; outfit: Outfit }[] };
  /** Why a guest can see any of this. Null for everyone in the group. */
  visit: Visit | null;
  group: Group;
  people: Person[];
  /** Everyone who has been a guest, for the names on what they said. */
  guests: Person[];
  /** Today in the group's time zone. */
  today: string;
  now: Title | null;
  /** What else is on, besides the pinned one. */
  aside: Title[];
  night: Night | null;
  /** The night after that, when the first is for something else. */
  after: Night | null;
  /** Every night that's set, soonest first. `night` and `after` are the first two, for a page from before. */
  coming: Night[];
  /** Nights to answer about, until one is set. */
  nights: Night[];
  /** The time to start from when picking a night, as HH:MM. */
  nightTime: string;
  calendar: MyCalendar;
  /** Who has sent their answers about those nights. */
  answered: string[];
  shelf: Title[];
  releases: Release[];
  suggestions: Suggestion[];
  round: Round | null;
  /** Whoever picks next, for when there's no vote on. */
  nextPickerId: string;
  /** The last thing finished, while you haven't rated it. */
  toRate: Title | null;
  /** Popcorn thrown at you that you haven't seen land yet, oldest first. */
  hits: { id: string; from: string; pieces: number }[];
  history: Past[];
  talked: Talked[];
  /** What I've finished that there's still something to say about, and how many messages about it are new. Null once the next one has started. */
  chat: { title: string; episode: number | null; fresh: number } | null;
  /** Everything I can be shown, oldest first. `later` is where there's one that waits until I've seen as far as that episode. */
  questions: Question[];
  later: { title: string; episode: number | null }[];
  /** Which shows there are things to wear from. */
  sets: ShowId[];
  /** Null when there's nothing to put around what's on. With nothing on, it's a living room. */
  scenery: Around | null;
  /** The stickers on the group's pictures (shared/stickers.ts), by the picture's address, the ones on top last. Empty for a guest. */
  stickers: Record<string, StuckBy[]>;
  /** What light that's in, or the place behind the chat (shared/daylight.ts). */
  light: Light;
  /** What I haven't seen yet of what's on (shared/unveil.ts). Null when nothing is. */
  unveil: Unveil | null;
  /** Who has been voted off the island until the next night starts, and who did it (exile.ts), as far as I can know. */
  exile: Exile | null;
  /** Who's waiting at the beach for a race to start (race.ts), when it's something I can know about. */
  atRiver: string[];
  /** What everyone has won, as far as I can know about it. */
  prizes: Prize[];
  wants: Wants;
  /** What a browser needs to get notifications, and whether the iPhone app can get them. */
  pushKey: string | null;
  pushApp: boolean;
  /** Whether there are GIFs to send in the chat. */
  gifs: boolean;
  /** And videos. */
  videos: boolean;
  /** The night an iPhone with the app should have a card for on its Lock Screen (web/src/phone.ts). */
  card: string | null;
  /** When new seasons were last looked up, as an instant. */
  checkedAt: string | null;
}

export interface Found {
  source: "tvmaze" | "wikidata";
  sourceId: string;
  kind: Kind;
  name: string;
  /** "2022, Apple TV", to tell apart things with the same name. */
  about: string;
  year: string | null;
  /** How well known a show is, 0 to 100, to tell the one everybody means from others with its name. */
  weight: number;
  art: string | null;
  whereOn: string;
  /** How long a game takes to beat. */
  hours?: number | null;
}

/** A show's seasons to choose from, and its wide picture. */
export interface FoundShow {
  /** What the show is about. Empty when TVmaze doesn't say. */
  about: string;
  seasons: FoundSeason[];
  wide: string | null;
}

export interface FoundSeason {
  number: number;
  episodes: number | null;
  out: boolean;
  /** Every episode is out, so they could have finished it. */
  over: boolean;
  /** The year it started. */
  year: string | null;
  /** What happens going in, when TVmaze says. It can give away the seasons before, so it waits for a tap. */
  about: string;
}

/** What something is about, asked for to read. `show` is the show, game or movie itself. Either can be empty. */
export interface About {
  show: string;
  season: string;
}
/** What to ask every week about a show (shared/kinds.ts), and what goes in the answers. */
export interface KindsFor extends Suits {
  /** Who's in it, when the parts have names. One of them can be from a later season. */
  cast: string[];
  /** How long an episode, or a movie, is. */
  minutes: number | null;
}
/** More about something suggested, for its page (screens/Suggested.tsx). */
export interface MoreAbout extends About {
  genres: string[];
  /** The year it first aired or came out. */
  year: string | null;
  /** How many seasons a show has that have started. */
  seasons: number | null;
  /** How long an episode of a show usually is. */
  minutes: number | null;
  /** Actors' names only, since who they play can give something away. */
  cast: string[];
  /** A trailer on YouTube. */
  trailer: string | null;
}

/** What someone who opens the invite link sees before they've joined. */
export interface JoinView {
  group: string;
  people: Joined[];
}
type Joined = Pick<Person, "id" | "name" | "household" | "box" | "outfit">;
/** What a night's link shows, before someone has joined as a guest. `in` is for somebody who's in already, who goes straight to the app. */
export type GuestView =
  | { state: "in" | "over"; group: string }
  | {
      state: "open";
      group: string;
      today: string;
      visit: Visit;
      /** Everyone they could be in the same room as: the group, and the other guests. */
      people: Joined[];
      /** Who their phone knows them as, from another night. */
      back: Pick<Person, "name" | "box" | "outfit"> | null;
    };
/** Who you are in one of your groups, and what that group is called. */
export type Membership = Pick<Person, "id" | "name" | "box" | "outfit"> & { group: string };
/** Another of your groups. `email` is there when this device isn't signed in to that one, and it's where a code for it goes. */
export type OtherGroup = Membership & { email?: string };
/** The answer to an email and its code: you're in, you need to add yourself, or that email is in several groups and it's for you to say which. */
export type SignedIn = { ok: true } | { join: true } | { which: Membership[] };
