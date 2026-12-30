import type { NewTitle } from "./actions.ts";
import type { AnswerKind } from "../../shared/questions.ts";
import type { Reaction } from "../../shared/talk.ts";
import type { Stuck } from "../../shared/stickers.ts";
import type { Vote } from "../../shared/types.ts";

// Everything that's made up for the demo (demo.ts): who's in it, what they've watched, and what they say. The shows aren't real ones, so
// nothing here can give anything away. What the pretend people do with it is cast.ts.

/** Three people in two homes: the first two share a TV. The next is a guest, on the third one's. More names than that, since one could be yours. */
export const NAMES = ["Olive", "Gus", "Pearl", "Hank", "Mabel"];
/** One of them, in that order. */
export type Them = 0 | 1 | 2;
export type Who = Them | "you";
/** Tonight there's the guest too, after them. */
export const GUEST = 3;
export type Talker = Them | typeof GUEST;

const base = { season: null, episodes: null, nights: null, whereOn: "", art: null, wide: null, source: null, sourceId: null };
const show = (name: string, season: number, episodes: number, whereOn: string): NewTitle => ({ ...base, kind: "show", name, season, episodes, whereOn });

/** Its picture is one of the app's own, with nobody real in it (web/public). */
export const ON: NewTitle = { ...show("Magnolia Motel", 1, 8, "Netflix"), wide: "/magnolia-motel.svg" };
/** The stickers on it: one that's there from the start, and one that's added after you've put one on. */
export const STUCK: { by: Them; is: Omit<Stuck, "id"> }[] = [
  { by: 1, is: { sticker: "curled-mustache", color: "brown", x: 0.3325, y: 0.34, wide: 0.075, turn: 0, flip: false } },
  { by: 0, is: { sticker: "party", color: "yellow", x: 0.69, y: 0.1, wide: 0.085, turn: 8, flip: false } },
];
/** How many episodes they've seen of it, so tonight is the last two. */
export const WATCHED = 6;
/** The episode everyone was there for last week, to read back, and the one you missed. */
export const THERE = 5;
export const MISSED = 6;

/** Newest first, with how they've voted, in order. Yours is the last vote, and then it's your turn to pick. */
export const SHELF: { t: NewTitle; by: Who; votes: [Vote, Vote, Vote] }[] = [
  { t: { ...show("Marmalade Street", 1, 6, "Hulu"), why: "Everybody at work is talking about the marmalade" }, by: 2, votes: ["want", "fine", "want"] },
  { t: { ...base, kind: "movie", name: "Goose Chase", nights: 1, whereOn: "Netflix" }, by: 0, votes: ["want", "want", "fine"] },
  { t: { ...base, kind: "game", name: "Tiny Lighthouse", nights: 3, why: "It's only 3 sessions, and one of us gets to be the foghorn" }, by: 1, votes: ["no", "want", "no"] },
  { t: show("The Understudies", 2, 10, "Netflix"), by: "you", votes: ["fine", "want", "no"] },
];
/** What they have the game on, in order. */
export const COPIES = [null, "PC", "Switch"];
/** What they gave each one, in order, what they said about it, and their favorite episodes. You haven't rated the first one yet. */
export const PAST: { t: NewTitle; daysAgo: number; theirs: [stars: number, line: string, hearts: number[]][]; yours?: number }[] = [
  { t: show("Lanternfish", 2, 8, "Hulu"), daysAgo: 16, theirs: [[5, "I need the next season by Friday", [6, 8]], [4, "It took me three episodes. Then I was gone", [6]], [2, "I still don't know whose boat it was", []]] },
  { t: show("Second Breakfast Club", 1, 10, "Netflix"), daysAgo: 48, theirs: [[3, "It made me hungry, and that's all", [2]], [5, "I've made the waffles from episode 4 twice", [4, 9]], [4, "", [4]]], yours: 4 },
  { t: show("Lanternfish", 1, 8, "Hulu"), daysAgo: 121, theirs: [[4, "The boat was the best part", [3]], [5, "I called it in episode 2 and nobody listened", [2, 8]], [4, "", []]], yours: 5 },
];
/** What they say about what you finish tonight, once they've rated it, and their favorite episodes of it. */
export const VERDICTS: [stars: number, line: string, hearts: number[]][] = [[5, "Nobody talk to me for a week", [5, 7]], [4, "I'm never trusting a motel dog again", [8]], [4, "I'd still stay there for one night", [3, 8]]];
/** What each home can watch: yours, theirs, and then the one who lives alone. */
export const HAVE = [["Netflix", "Hulu"], ["Netflix", "Hulu"], ["Netflix"]];
/** What each home plays games on, the same way. You haven't said. */
export const PLAYS_ON = [null, ["PC"], ["Switch"]];

/** Something said, or a number of pieces thrown at someone or up in the air. The time is what the TV said. */
type Said = [at: string, by: Who, what: string | number, to?: Who];

export const GUESSED: Record<number, [Them, string][]> = {
  [THERE]: [[0, "The clerk used to be a guest"], [1, "It's the sister"], [2, "Nobody checks out"]],
  [MISSED]: [[0, "The pool is a door"], [2, "The dog runs the place"]],
};
export const SAID: Record<number, Said[]> = {
  [THERE]: [
    ["0:08", 1, "I missed this theme song"], ["0:41", 0, "Hi, dog"], ["3:12", 2, "She's not even a guest there"], ["5:30", 1, 3], ["7:55", 0, "Count the keys on the wall"], ["8:04", 2, "There are only eight"],
    ["11:20", 1, "So where's nine?"], ["14:46", 0, 5, 1], ["14:58", 1, "I'm sitting right here"], ["19:33", 2, "He said he was from Ohio"], ["22:10", 0, "Nobody packs that light"], ["24:47", 1, 6], ["27:15", 2, "Don't answer it"],
    ["30:52", 0, "Don't answer it"], ["31:02", 2, 12], ["31:05", 1, 11], ["31:08", "you", 9], ["31:11", 0, 12], ["31:20", 1, "What?!"], ["33:40", 2, "I had to stand up"], ["36:25", 0, "So the pool was never full"],
    ["39:18", 2, 7, 0], ["41:50", 1, "Okay, I liked that"], ["43:36", 0, "Same time next week"],
  ],
  // Close together at the start, for hearing them as they come.
  [MISSED]: [
    ["0:03", 0, "We miss you already"], ["0:09", 2, "Did they change the sign?"], ["0:16", 1, "It used to say vacancy"], ["0:24", 1, 5], ["0:31", 0, "The dog is wearing a tie"], ["0:38", 2, "Best episode"],
    ["0:47", 2, 8, "you"], ["0:53", 0, "That suitcase is empty"], ["1:02", 1, "Then why is it so heavy?"], ["1:13", 2, "Look at the clock behind her"], ["1:25", 0, 6, 1], ["1:36", 1, "Why me?"], ["1:50", 0, "He never blinks"],
    ["2:06", 2, "Now I can't stop looking"], ["2:24", 1, "Somebody's in the laundry room"], ["2:45", 0, "No no no"], ["2:49", 2, 10], ["3:10", 1, "It was the dog"], ["8:32", 0, "I need that lamp"], ["15:07", 2, "He's lying"],
    ["22:41", 1, "She has the ninth key"], ["22:48", 0, 12], ["22:50", 2, 12], ["29:30", 2, "Take the stairs"], ["37:16", 0, "I can't look"], ["43:20", 1, "They can't stop there"],
  ],
};
/** What they've said about each since the end, and what that was a reply to. For the one you missed, it's there once you've finished it. */
export const SINCE: Record<number, [Who, string, string?][]> = {
  [THERE]: [[1, "I keep thinking about the pool"], [0, "Go back and look at the clerk's hands"], [2, "I did. I wish I hadn't", "Go back and look at the clerk's hands"]],
  [MISSED]: [[2, "So nobody was driving the van"], [1, "The dog was driving the van", "So nobody was driving the van"], [0, "😱🐕"]],
};
/** What was put on some of that: when, who by, which one, and what they'd said. */
export const REACTED: Record<number, [string, Who, Reaction, string][]> = {
  [THERE]: [
    ["0:45", 1, "heart", "Hi, dog"], ["0:47", "you", "heart", "Hi, dog"], ["8:10", 1, "wow", "There are only eight"], ["11:26", 0, "what", "So where's nine?"], ["19:40", 0, "haha", "He said he was from Ohio"], ["22:16", 1, "haha", "Nobody packs that light"],
    ["22:19", 2, "haha", "Nobody packs that light"], ["41:58", "you", "up", "Okay, I liked that"], ["43:40", 1, "heart", "Same time next week"], ["43:41", 2, "heart", "Same time next week"], ["43:44", "you", "up", "Same time next week"],
  ],
  [MISSED]: [
    ["0:06", 1, "heart", "We miss you already"], ["0:07", 2, "heart", "We miss you already"], ["0:20", 0, "up", "It used to say vacancy"], ["0:35", 2, "haha", "The dog is wearing a tie"], ["0:43", 0, "heart", "Best episode"], ["1:07", 2, "what", "Then why is it so heavy?"],
    ["1:39", 0, "haha", "Why me?"], ["3:14", 0, "haha", "It was the dog"], ["15:12", 1, "down", "He's lying"], ["22:45", 0, "wow", "She has the ninth key"],
  ],
};

/**
 * What's been asked about it, in the order they asked: after which episode, and which one guesses lock before. `guesses` are theirs, in order,
 * and then yours, and one with nothing in it is still to come. `happened` is what one of them says once it's over, or already has. The one for
 * the prize is the first, and nobody else has got all of it right, so you can. Olive has two of the four right, and if that's as close as anyone gets
 * and you're level, there's a vote.
 */
export const ASKED: { by: Them; kind?: AnswerKind; words: string; choices: string[]; one: boolean; after: number; locks: number; prize: boolean; guesses: (number[] | string | null)[]; happened: number[] | string; said: boolean }[] = [
  { by: 0, words: "Who turns out to be in on it?", choices: ["The clerk", "The sister", "The man from Ohio", "The dog"], one: false, after: 2, locks: 7, prize: true, guesses: [[0, 1], [2], null, null], happened: [0, 3], said: false },
  { by: 1, words: "Who does the clerk call?", choices: ["The sister", "The man from Ohio", "Nobody, the phone is broken"], one: true, after: 4, locks: 5, prize: false, guesses: [[0], [2], [1], [2]], happened: [2], said: true },
  { by: 2, words: "What does the ninth key open?", choices: ["The pool", "The laundry room", "The suitcase", "The dog's room"], one: true, after: 5, locks: 7, prize: false, guesses: [[2], null, [3], null], happened: [3], said: false },
  // Everyone votes on whose is the closest, and there's no prize for it.
  { by: 1, kind: "own", words: "What's the last line?", choices: [], one: true, after: 5, locks: 8, prize: false, guesses: ["No vacancy.", "Stay, boy.", null, null], happened: "Stay. Good boy.", said: false },
];
/** What they write when it's in their own words, whatever it's about. */
export const WRITES = ["Somebody turns off the sign.", "The dog says it.", "We should have stayed in Ohio."];

/**
 * Something one of them does tonight, once it has been on for that many seconds. `ads` stops their TV or starts it again, `pause`
 * pauses everyone and says why, `uses` is what they're holding (HOLDS, demo.ts), and `reacts` is to words that have been said by then. So is
 * what a reply is to (`re`), and what they give other words (`edits`).
 */
export type Beat = { after: number; by: Talker } & ({ say: string; re?: string } | { edits: string; to: string } | { throws: number; at?: Who } | { uses: true } | { ads: boolean } | { pause: string } | { reacts: Reaction; to: string });
export interface Night {
  /** While everyone gets ready: a sealed guess each, and something to say. */
  guesses: string[];
  before: { by: Talker; say: string }[];
  beats: Beat[];
  /** About all of it, once you've finished and they have too. `after` is how long after you, in seconds. */
  since: { after: number; by: Talker; say: string; re?: string }[];
}
/** Tonight's episodes, in order. */
export const TONIGHT: Night[] = [
  {
    guesses: ["There is no room nine", "The clerk has a twin", "The dog did it"],
    before: [{ by: 0, say: "Popcorn's in the microwave" }, { by: 2, say: "Turning the lights off" }, { by: 3, say: "Thanks for having me" }],
    beats: [
      { after: 4, by: 0, say: "Here we go" },
      { after: 10, by: 1, say: "That's not the same clerk" },
      { after: 13, by: 0, reacts: "wow", to: "That's not the same clerk" },
      { after: 16, by: 2, say: "Is that a different lobby?" },
      { after: 21, by: 0, throws: 4 },
      { after: 27, by: 1, say: "WHY IS THE ICE MACHINE ON" },
      { after: 32, by: 2, say: "Ads already" },
      { after: 34, by: 2, ads: true },
      { after: 39, by: 0, say: "Nobody gets ice at 3 AM", re: "WHY IS THE ICE MACHINE ON" },
      { after: 42, by: 1, reacts: "haha", to: "Nobody gets ice at 3 AM" },
      { after: 45, by: 1, throws: 5, at: 0 },
      // The umbrella goes up, and the rest bounces off it.
      { after: 48, by: 0, uses: true },
      { after: 50, by: 1, throws: 3, at: 0 },
      { after: 54, by: 0, throws: 4, at: "you" },
      { after: 57, by: 1, say: "The dog knows" },
      { after: 60, by: 2, ads: false },
      { after: 61, by: 0, reacts: "heart", to: "The dog knows" },
      { after: 63, by: 3, say: "Is the dog always there?" },
      { after: 65, by: 2, say: "I'm back, don't tell me anything" },
      { after: 70, by: 2, reacts: "haha", to: "Nobody gets ice at 3 AM" },
      { after: 73, by: 0, say: "She still has the key" },
      { after: 77, by: 3, say: "I've seen ten minutes and I love him" },
      { after: 80, by: 1, say: "awww" },
      { after: 83, by: 2, uses: true },
      { after: 90, by: 1, pause: "Sorry, someone's at the door" },
      { after: 95, by: 1, say: "It was the nieghbor" },
      { after: 99, by: 1, edits: "It was the nieghbor", to: "It was the neighbor" },
      { after: 101, by: 2, throws: 7, at: 1 },
      // With this it's three of them at once, so everyone goes off (shared/acting.ts).
      { after: 104, by: 3, throws: 5 },
      { after: 106, by: 1, say: "hahahaha stop" },
      { after: 108, by: 0, say: "What is in room nine?" },
      { after: 117, by: 2, say: "It's another lobby", re: "What is in room nine?" },
      { after: 121, by: 3, say: "😱" },
      { after: 126, by: 1, throws: 9 },
      { after: 134, by: 0, say: "Noooooo" },
      { after: 143, by: 2, say: "Called it" },
      { after: 146, by: 1, reacts: "down", to: "Called it" },
      { after: 151, by: 1, say: "You did not call it", re: "Called it" },
      { after: 154, by: 0, reacts: "haha", to: "You did not call it" },
    ],
    since: [
      { after: 10, by: 2, say: "WAIT. The dog knew the whole time??" },
      { after: 17, by: 1, say: "Go back to the lobby in the first minute. He barks at the clerk before anybody else has even looked up, and then he goes and sits in front of room nine", re: "WAIT. The dog knew the whole time??" },
      { after: 24, by: 0, say: "I'm not over it" },
      { after: 31, by: 3, say: "I only came for the snacks and now I need a week off" },
    ],
  },
  {
    guesses: ["They open a second motel", "Everyone was the clerk", "The dog gets the motel"],
    before: [{ by: 1, say: "Refilled the popcorn" }, { by: 0, say: "Last one. I'm not ready" }],
    beats: [
      { after: 4, by: 2, say: "It's snowing now?" },
      { after: 11, by: 0, say: "It was June a minute ago", re: "It's snowing now?" },
      { after: 14, by: 1, reacts: "haha", to: "It was June a minute ago" },
      { after: 18, by: 1, throws: 5 },
      { after: 25, by: 1, say: "EVERY ROOM IS NINE" },
      { after: 28, by: 2, reacts: "wow", to: "EVERY ROOM IS NINE" },
      { after: 31, by: 0, ads: true },
      { after: 38, by: 2, say: "Look at the dog" },
      { after: 41, by: 3, say: "awwww" },
      { after: 42, by: 1, reacts: "heart", to: "Look at the dog" },
      { after: 46, by: 2, throws: 8, at: "you" },
      { after: 52, by: 0, ads: false },
      { after: 58, by: 0, say: "What did we miss?" },
      { after: 63, by: 3, say: "The dog has a hat now" },
      { after: 68, by: 2, say: "Watch the door" },
      { after: 78, by: 1, say: "He finally blinked" },
      { after: 84, by: 2, say: "hahaha finally" },
      { after: 86, by: 1, throws: 4, at: 2 },
      { after: 88, by: 0, throws: 10 },
      { after: 92, by: 1, uses: true },
      { after: 97, by: 2, say: "I'm keeping the dog" },
      { after: 101, by: 1, reacts: "heart", to: "I'm keeping the dog" },
      { after: 103, by: 0, reacts: "heart", to: "I'm keeping the dog" },
    ],
    since: [
      { after: 10, by: 0, say: "That can't be the end" },
      { after: 16, by: 2, say: "The dog gets the motel. I'm happy", re: "That can't be the end" },
      { after: 23, by: 1, say: "Who's feeding him though?" },
    ],
  },
];
/** For when they've said all of that, and it's still on. */
export const CHATTER = [
  "Who left that door open?", "I need more popcorn", "He's lying", "I can't look", "That dog deserves an award", "My neighbors can hear me", "Nobody trusts the clerk, right?", "I forgot to blink", "This is my favorite one", "Don't go in there",
];
/** What they say back to you, and to a question. */
export const BACK = ["Right?!", "I know", "Ha!", "That's what I said", "Exactly", "Same"];
export const NO_IDEA = ["No idea", "I was about to ask that", "I think we're about to find out"];
/** What they put on what you say, and on a question. */
export const LIKES: Reaction[] = ["heart", "up", "haha", "wow"];
export const WONDERS: Reaction[] = ["what", "wow", "haha"];
