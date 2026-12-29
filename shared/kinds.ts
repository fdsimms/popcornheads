import { type AnswerKind, LIST_PICKS } from "./questions.ts";

// What each kind of question is called, what it could ask, and which of them suit a show. What counts as right is shared/questions.ts.

export interface AboutKind {
  name: string;
  /** What it could ask, the first of them as the example. */
  eg: string[];
  /** Who wins. */
  wins: string;
}
/** What the app counts by itself while everyone watches together, so it can say who it was. They're only known by their words. */
export const MOST_THROWN = "Which of us throws the most popcorn?", MOST_SAID = "Which of us says the most?";
export const KINDS: Record<AnswerKind, AboutKind> = {
  many: { name: "How many", eg: ["How many people cry?", "How many times does somebody fall over?"], wins: "Whoever's number is the closest." },
  own: { name: "In your own words", eg: ["What's the last line?", "How does it end?"], wins: "Everyone votes on whose is the closest. Nobody can vote for themselves." },
  list: { name: "What happens", eg: ["Which of these happen?"], wins: "Whoever picked the most that happen." },
  when: { name: "When something happens", eg: ["When's the first kiss?", "When does the first person cry?"], wins: "Whoever's minute is the closest. If it never happens, anyone who said so." },
  two: { name: "Pick two people", eg: ["Who kisses?", "Who gets engaged?", "Who has a fight?"], wins: "Anyone with both right. If nobody has both, one is enough." },
  us: { name: "One of us", eg: ["Which of us cries first?", MOST_THROWN, MOST_SAID], wins: "Anyone who picked the right person." },
  leaves: { name: "Who leaves", eg: ["Who goes home?", "Who gets voted off?"], wins: "Anyone who named somebody who left. If two people leave, either name is right." },
  person: { name: "Pick a person", eg: ["Who cries first?", "Who wins the challenge?"], wins: "Anyone who named the right person. If it's two people, either name is right." },
  yesno: { name: "Yes or no", eg: ["Does it end on a cliffhanger?", "Does anyone propose?", "Does anyone quit?"], wins: "Anyone who was right." },
};
export const isKind = (value: unknown): value is AnswerKind => typeof value === "string" && Object.hasOwn(KINDS, value);
/** What to pick from in "What happens", until somebody writes their own. */
export const STARTER = ["Somebody lies", "The lights go out", "A door is locked", "Somebody runs", "A phone rings", "It rains", "Somebody goes missing"];

/** What somebody is asked to do, or with `happened`, whoever is saying what did. */
export function howTo(kind: AnswerKind | null, one: boolean, happened: boolean): string {
  switch (kind) {
    case "yesno": return happened ? "Pick what happened." : "Pick one answer.";
    case "leaves": return happened ? "Pick everyone who left." : "Pick one person.";
    case "person": case "us": return happened ? "Pick who it was. If it was more than one person, pick them all." : "Pick one person.";
    case "two": return happened ? "Pick both of them. If it was more than two, pick them all." : "Pick two people.";
    case "many": return happened ? "Say how many there were." : "Say how many.";
    case "when": return happened ? "Say how many minutes in it was." : "Say how many minutes in.";
    case "list": return happened ? "Pick everything that happened." : `Pick ${LIST_PICKS}.`;
    case "own": return happened ? "Type what happened." : "Type your guess.";
    case null: return happened ? (one ? "Pick what happened." : "Pick everything that happened.") : one ? "Pick one answer." : "Pick everything you think will happen.";
  }
}

/** How its prize is won, before anybody has: what to do, who that is, who it was, and what happens when that isn't one person. */
export function prizeWords(kind: AnswerKind | null, one: boolean): { win: string; wins: string; won: string; tie: string } {
  const vote = "everyone votes on the winner";
  if (kind === "own") return { win: "Be the closest", wins: "is the closest", won: "was the closest", tie: "Everyone votes on whose is the closest" };
  if (kind === "many" || kind === "when") return { win: "Be the closest", wins: "is the closest", won: "was the closest", tie: `If there's a tie, ${vote}` };
  if (kind === null ? !one : kind === "two" || kind === "list") return { win: "Get the most right", wins: "gets the most right", won: "got the most right", tie: `If there's a tie, ${vote}` };
  return { win: "Guess right", wins: "guesses right", won: "guessed right", tie: `If nobody does, ${vote}` };
}

export interface Suits {
  /** The kinds that go with it best. The rest can still be picked. */
  fits: AnswerKind[];
  /** What to start with. The first is for the item that's passed around. */
  asks: { kind: AnswerKind; words: string }[];
}
/** Whether the people in it are parts somebody plays, so TVmaze's list of them has names people would know them by. */
export const isScripted = (type: string) => type === "Scripted" || type === "Animation";
const asking = (kind: AnswerKind, words = KINDS[kind].eg[0]) => ({ kind, words });
/** What suits a show, from the type and the genres TVmaze has for it. Both can be empty, for one that was only typed in. */
export function suits(type: string, genres: string[], name: string): Suits {
  const has = (...any: string[]) => any.some((g) => genres.includes(g));
  if (type === "Reality") {
    if (has("Romance")) return { fits: ["two", "many", "yesno", "when", "person"], asks: [asking("two", "Who gets engaged?"), asking("many"), asking("yesno", "Does anyone propose?")] };
    return { fits: ["leaves", "person", "yesno", "many", "list"], asks: [asking("leaves"), asking("person"), asking("yesno", "Does anyone quit?")] };
  }
  if (isScripted(type) && has("Mystery", "Crime", "Thriller", "Horror", "Science-Fiction", "Supernatural")) return { fits: ["list", "own", "when", "yesno", "person"], asks: [asking("list"), asking("own"), asking("yesno")] };
  // Hats are the easiest thing in it to count.
  if (isScripted(type)) return { fits: ["many", "own", "yesno", "two", "when"], asks: [asking("many", /^emily in paris\b/i.test(name) ? "How many berets are there?" : undefined), asking("own"), asking("yesno")] };
  return { fits: ["own", "many", "yesno", "us"], asks: [asking("own"), asking("many"), asking("us")] };
}

/** A page sends this when it knows what kinds are. One that was opened before there were any doesn't, and is still running what it was then. */
export const KNOWS_KINDS = "x-knows-kinds";
