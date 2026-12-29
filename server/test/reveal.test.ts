import { describe, expect, it } from "vitest";
import { type Guessed, allRight, closest, isNumber, isRight, rightIn, rightOf } from "../../shared/questions.ts";
import { NONE, fromTie, missedBy, orderOf, pastOf, revealOf, wonText } from "../../shared/reveal.ts";

/** The same made-up answers every time. */
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const some = (n: number, next: () => number) => Array.from({ length: n }, (_, i) => i).filter(() => next() < 0.5);
/** What there is to show, as the server would say it: for a prize, whoever is closest wins, and when that's a tie, `votes` says who gets it. Null for a vote that's still going on. */
const shown = (of: Guessed, prize: boolean, doors: boolean, votes: ((tied: string[]) => string[]) | null = (tied) => tied.slice(0, 1)) => {
  const right = allRight(of), close = prize ? closest(of) : right, tied = prize && !right.length && close.length > 1 ? close : null;
  return { ...of, prize, doors, tied, won: tied ? (votes ? votes(tied) : null) : close };
};

describe("showing who was right", () => {
  it("leaves exactly the people who won, and takes nobody off before they can't anymore", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed), choices = 2 + Math.floor(next() * 19), one = next() < 0.4, prize = next() < 0.5;
      const pick = () => (one ? (next() < 0.15 ? [] : [Math.floor(next() * choices)]) : some(choices, next));
      const happened = pick(), guesses = Array.from({ length: 1 + Math.floor(next() * 8) }, (_, i): [string, number[]] => [`p${i}`, next() < 0.4 ? happened : pick()]);
      const told = shown({ kind: null, choices, one, happened, guesses }, prize, false), all = revealOf(told), won = told.won!, tied = told.tied;
      // How many somebody can have wrong and still win.
      const spare = one || !prize ? 0 : Math.min(...guesses.map(([, g]) => choices - rightOf(g, happened, choices)));
      const end = all[all.length - 1];
      expect(end.is).toBe("end");
      expect(guesses.map(([id]) => id).filter((id) => !end.out.includes(id))).toEqual(won);
      expect(all.some((m) => m.is === "prize")).toBe(prize);
      expect(all.filter((m) => m.is === "tie").map((m) => guesses.map(([id]) => id).filter((id) => !m.out.includes(id)))).toEqual(tied ? [tied] : []);
      let before: string[] = [];
      for (const m of all) {
        expect(before.every((id) => m.out.includes(id))).toBe(true);
        for (const [id, g] of guesses) {
          if (!m.out.includes(id) || before.includes(id)) continue;
          // Whoever tied and wasn't voted for is only off at the very end.
          if (m.is === "end" && tied?.includes(id)) continue;
          // Only once it has been told, and only for the answer that's one too many.
          expect(m.is).toBe("told");
          if (one) expect(isRight(g, happened)).toBe(false);
          else {
            const so = all.slice(0, all.indexOf(m) + 1).filter((x) => x.is === "told" && g.includes(x.answer!) !== x.yes);
            expect([so.at(-1), so.length]).toEqual([m, spare + 1]);
          }
        }
        before = m.out;
        if (m.is === "told") expect(m.yes).toBe(m.answer === NONE ? !happened.length : happened.includes(m.answer!));
        else expect(m.yes).toBeUndefined();
      }
      // Nobody waits long, however much there was to guess.
      const length = all.reduce((n, m) => n + m.lasts, 0);
      expect(length).toBeGreaterThan(4);
      expect(length).toBeLessThan(25);
      if (one) all.slice(1).forEach((m, i) => { if (m.is === "spin" && all[i].answer !== null) expect(m.answer).not.toBe(all[i].answer); });
      else expect(all.filter((m) => m.is === "told").map((m) => m.answer).sort((a, b) => a! - b!)).toEqual(Array.from({ length: choices }, (_, n) => n));
    }
  });
  it("shows a flashback of everyone, and doesn't let on who's behind the doors until they open", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed), choices = 2 + Math.floor(next() * 19), one = next() < 0.4, prize = next() < 0.5;
      const pick = () => (one ? (next() < 0.15 ? [] : [Math.floor(next() * choices)]) : some(choices, next));
      const happened = pick(), guesses = Array.from({ length: 1 + Math.floor(next() * 8) }, (_, i): [string, number[]] => [`p${i}`, next() < 0.4 ? happened : pick()]);
      const told = shown({ kind: null, choices, one, happened, guesses }, prize, true), all = revealOf(told), open = all.findIndex((m) => m.is === "doors");
      expect(all.slice(1, 1 + guesses.length).map((m) => m.who)).toEqual(guesses.map(([id]) => id));
      expect(all.map((m) => m.is).slice(open - 1)).toEqual(["prize", "doors", ...(told.tied ? ["tie"] : []), "end"]);
      // Before that it's the same whoever was right, how long it takes included.
      const others = revealOf(shown({ kind: null, choices, one, happened, guesses: guesses.map(([id, g]) => [id, one && !g.length ? g : happened]) }, prize, true));
      expect(all.slice(0, open).every((m) => !m.out.length)).toBe(true);
      expect(all.slice(0, open).map((m) => [m.is, m.lasts])).toEqual(others.slice(0, open).map((m) => [m.is, m.lasts]));
      const but = (ids: string[]) => guesses.map(([id]) => id).filter((id) => !ids.includes(id));
      expect([all[open].out, all.at(-1)!.out]).toEqual([but(told.tied ?? told.won!), but(told.won!)]);
      const answers = all.filter((m) => m.is === "told");
      expect(answers.every((m) => m.yes === (m.answer === NONE ? !happened.length : happened.includes(m.answer!)))).toBe(true);
      expect(answers).toHaveLength(one ? 1 : choices);
      expect(all.reduce((n, m) => n + m.lasts, 0)).toBeLessThan(29);
    }
    // No two people get the same one until there are none left.
    for (const id of ["a", "TYsYKSuWjjWmvzdj", "9-_"]) expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((k) => pastOf(id, k, 8))).size).toBe(8);
  });
  it("gets to whoever won for every kind of question, and never takes long", () => {
    const next = random(7), any = (n: number) => Math.floor(next() * n);
    for (const kind of ["leaves", "person", "us", "yesno", "two", "list", "many", "when", "own"] as const) {
      for (let k = 0; k < 120; k++) {
        const choices = kind === "yesno" ? 2 : kind === "own" ? 9 : isNumber(kind) ? 0 : 4 + any(17), mix = (n: number) => { const all = Array.from({ length: choices }, (_, i) => i); return Array.from({ length: n }, () => all.splice(any(all.length), 1)[0]).sort((a, b) => a - b); };
        const guess = () => (isNumber(kind) ? (kind === "when" && next() < 0.2 ? [] : [any(60)]) : kind === "list" ? mix(3) : kind === "two" ? mix(next() < 0.1 ? 0 : 2) : mix(kind !== "yesno" && kind !== "own" && next() < 0.1 ? 0 : 1));
        const happened = isNumber(kind) || kind === "yesno" || kind === "own" ? guess() : mix(any(4) === 1 && kind === "two" ? 2 : any(4) || (kind === "two" ? 0 : 1)), prize = next() < 0.5, doors = next() < 0.3;
        const guesses = Array.from({ length: 1 + any(8) }, (_, i): [string, number[]] => [`p${i}`, guess()]), of: Guessed = { kind, choices, one: kind !== "two" && kind !== "list", happened, guesses };
        const close = prize || kind === "own" ? closest(of) : rightIn(of), tied = !allRight(of).length && (prize || kind === "own") && close.length > 2 ? close : null, won = tied ? tied.slice(0, 1) : close;
        const all = revealOf({ ...of, prize, doors, tied, won }), what = JSON.stringify({ of, prize, doors, tied });
        expect(guesses.map(([id]) => id).filter((id) => !all.at(-1)!.out.includes(id)), what).toEqual(won);
        // One at a time, and only once something has been told.
        all.forEach((m, i) => { if (i && !doors && m.is === "told" && !["two", "list"].includes(kind)) expect(m.out.length - all[i - 1].out.length, what).toBeLessThanOrEqual(1); });
        expect(all.slice(0, all.findIndex((m) => m.is === (doors ? "doors" : "told"))).every((m) => !m.out.length), what).toBe(true);
        for (const m of all) if (m.answer !== null && !isNumber(kind)) expect(m.answer === NONE || m.answer < choices, what).toBe(true);
        for (const m of all) if (m.is === "told") expect(m.yes, what).toBe(m.answer === NONE ? !happened.length : happened.includes(m.answer!));
        // Everything that happened is told, however few had said so.
        for (const n of happened) expect(all.some((m) => m.is === "told" && m.answer === n), what).toBe(true);
        expect(all.reduce((n, m) => n + m.lasts, 0), what).toBeLessThan(doors ? 29 : 25);
      }
    }
  });
  it("takes whoever was furthest off a number first, and counts up to it", () => {
    const all = revealOf({ kind: "many", choices: 0, one: true, happened: [5], guesses: [["a", [2]], ["b", [30]], ["c", [6]], ["d", [11]]], prize: false, doors: false, tied: null, won: ["c"] });
    expect(all.filter((m) => m.is === "told").map((m) => m.out)).toEqual([[], ["b"], ["b", "d"], ["b", "d", "a"]]);
    expect(all.filter((m) => m.is === "spin").map((m) => m.answer)).toEqual([0, 1, 2, 3, 4, 5]);
    // It never happened, so it goes past what everybody said.
    const never = revealOf({ kind: "when", choices: 0, one: true, happened: [], guesses: [["a", [20]], ["b", []]], prize: false, doors: false, tied: null, won: ["b"] });
    expect([never.filter((m) => m.is === "spin").at(-1)!.answer, never.find((m) => m.is === "told")]).toEqual([20, expect.objectContaining({ answer: NONE, yes: true })]);
  });
  it("ends on the answer somebody had wrong and nothing else", () => {
    // The first has only the second answer wrong, and the other has nearly all of them.
    expect(orderOf([0, 1, 2, 3, 4], [[0, 1, 2], [1, 3], [0, 2]].map((g) => missedBy({ kind: null, one: false, choices: 5, happened: [0, 2] }, g))).at(-1)).toBe(1);
    const all = revealOf(shown({ kind: null, choices: 5, one: false, happened: [0, 2], guesses: [["a", [0, 1, 2]], ["b", [1, 3]], ["c", [0, 2]]] }, true, false));
    const last = all.filter((m) => m.is === "told").at(-1)!, before = all.filter((m) => m.is === "ask").at(-1)!;
    expect([before.close, before.out, last.out]).toEqual([true, ["b"], ["b", "a"]]);
    // The same when nothing they had wrong was alone.
    expect(orderOf([0, 1, 2], [new Set([0, 1])])).toEqual([2, 1, 0]);
  });
  it("lets a wrong answer go when nobody got all of it right, and still ends on the one that decides it", () => {
    // The first has one wrong, the second has two, and the third has all of them, so they're off at their second.
    const all = revealOf(shown({ kind: null, choices: 4, one: false, happened: [0, 1], guesses: [["a", [0]], ["b", [2, 0]], ["c", [2, 3]]] }, true, false));
    const told = all.filter((m) => m.is === "told");
    expect(told.map((m) => m.out)).toEqual([[], ["c"], ["c"], ["c", "b"]]);
    expect(all.at(-1)).toMatchObject({ is: "end", out: ["b", "c"] });
  });
  it("ends on a tie while everyone votes, and picks up from there once they have", () => {
    const of: Guessed = { kind: null, choices: 3, one: true, happened: [2], guesses: [["a", [0]], ["b", [1]], ["c", []]] };
    for (const doors of [false, true]) {
      const going = revealOf(shown(of, true, doors, null)), done = revealOf(shown(of, true, doors, () => ["b"]));
      // Nobody is out, and nothing says that anybody has won.
      expect([going.at(-1), going.some((m) => m.is === "tie")]).toEqual([{ is: "end", answer: null, out: [], lasts: 0 }, false]);
      expect(done.slice(fromTie(done)).map((m) => [m.is, m.out])).toEqual(doors ? [["doors", []], ["tie", []], ["end", ["a", "c"]]] : [["tie", []], ["prize", []], ["end", ["a", "c"]]]);
    }
  });
  it("goes by every answer and stops at the right one, with none of them only when it matters", () => {
    const seen = (happened: number[], guess: number[]) => new Set(revealOf(shown({ kind: null, choices: 3, one: true, happened, guesses: [["a", guess]] }, false, false)).filter((m) => m.is === "spin").map((m) => m.answer));
    expect([...seen([1], [1])].sort()).toEqual([0, 1, 2]);
    expect(seen([1], []).has(NONE)).toBe(true);
    const none = revealOf(shown({ kind: null, choices: 3, one: true, happened: [], guesses: [["a", []], ["b", [2]]] }, true, false));
    expect(none.find((m) => m.is === "told")).toMatchObject({ answer: NONE, yes: true });
    expect(none.at(-1)!.out).toEqual(["b"]);
  });
  it("says who won", () => {
    const won = (me: boolean, others: string[], all = false, prize = true, near = false) => wonText({ me, others, all, prize, near });
    expect([won(true, []), won(false, ["Ben"]), won(true, ["Ben"]), won(false, ["Ben", "Cam", "Dee"]), won(true, ["Ben", "Cam", "Dee"])]).toEqual(["You won!", "Ben won!", "You and Ben won!", "Ben, Cam, and Dee won!", "You and 3 others won!"]);
    expect([won(false, []), won(true, ["Ben"], true), won(true, [], true)]).toEqual(["Nobody won", "Everyone won!", "You won!"]);
    expect([won(true, [], false, false), won(false, ["Ben"], false, false), won(false, ["Ben", "Cam"], false, false), won(true, ["Ben"], true, false), won(false, [], false, false)]).toEqual(["You were right!", "Ben was right!", "Ben and Cam were right!", "Everyone was right!", "Nobody was right"]);
    expect([won(true, [], false, false, true), won(false, ["Ben"], false, false, true), won(true, ["Ben"], false, false, true)]).toEqual(["You were the closest!", "Ben was the closest!", "You and Ben were the closest!"]);
  });
});
