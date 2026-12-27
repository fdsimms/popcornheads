import { describe, expect, it } from "vitest";
import { isRight } from "../../shared/questions.ts";
import { NONE, orderOf, pastOf, revealOf, wonText } from "../../shared/reveal.ts";

/** The same made-up answers every time. */
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const some = (n: number, next: () => number) => Array.from({ length: n }, (_, i) => i).filter(() => next() < 0.5);

describe("showing who was right", () => {
  it("leaves exactly the people who were right, and takes nobody off before what they got wrong", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed), choices = 2 + Math.floor(next() * 19), one = next() < 0.4, prize = next() < 0.5;
      const pick = () => (one ? (next() < 0.15 ? [] : [Math.floor(next() * choices)]) : some(choices, next));
      const happened = pick(), guesses = Array.from({ length: 1 + Math.floor(next() * 8) }, (_, i): [string, number[]] => [`p${i}`, next() < 0.4 ? happened : pick()]);
      const all = revealOf({ choices, one, happened, guesses, prize, doors: false }), right = guesses.filter(([, g]) => isRight(g, happened)).map(([id]) => id);
      const end = all[all.length - 1];
      expect(end.is).toBe("end");
      expect(guesses.map(([id]) => id).filter((id) => !end.out.includes(id))).toEqual(right);
      expect(all.some((m) => m.is === "prize")).toBe(prize && right.length > 0);
      let before: string[] = [];
      for (const m of all) {
        expect(before.every((id) => m.out.includes(id))).toBe(true);
        for (const [id, g] of guesses) {
          if (!m.out.includes(id) || before.includes(id)) continue;
          // Only once it has been told, and only for that answer.
          expect(m.is).toBe("told");
          expect(one ? !isRight(g, happened) : g.includes(m.answer!) !== m.yes).toBe(true);
        }
        before = m.out;
        if (m.is === "told") expect(m.yes).toBe(m.answer === NONE ? !happened.length : happened.includes(m.answer!));
        else expect(m.yes).toBeUndefined();
      }
      // Nobody waits long, however much there was to guess.
      const length = all.reduce((n, m) => n + m.lasts, 0);
      expect(length).toBeGreaterThan(4);
      expect(length).toBeLessThan(22);
      if (one) all.slice(1).forEach((m, i) => { if (m.is === "spin" && all[i].answer !== null) expect(m.answer).not.toBe(all[i].answer); });
      else expect(all.filter((m) => m.is === "told").map((m) => m.answer).sort((a, b) => a! - b!)).toEqual(Array.from({ length: choices }, (_, n) => n));
    }
  });
  it("shows a flashback of everyone, and doesn't let on who's behind the doors until they open", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed), choices = 2 + Math.floor(next() * 19), one = next() < 0.4, prize = next() < 0.5;
      const pick = () => (one ? (next() < 0.15 ? [] : [Math.floor(next() * choices)]) : some(choices, next));
      const happened = pick(), guesses = Array.from({ length: 1 + Math.floor(next() * 8) }, (_, i): [string, number[]] => [`p${i}`, next() < 0.4 ? happened : pick()]);
      const all = revealOf({ choices, one, happened, guesses, prize, doors: true }), open = all.findIndex((m) => m.is === "doors");
      expect(all.slice(1, 1 + guesses.length).map((m) => m.who)).toEqual(guesses.map(([id]) => id));
      expect(all.map((m) => m.is).slice(-3)).toEqual(["prize", "doors", "end"]);
      // Before that it's the same whoever was right, how long it takes included.
      const others = revealOf({ choices, one, happened, guesses: guesses.map(([id, g]) => [id, one && !g.length ? g : happened]), prize, doors: true });
      expect(all.slice(0, open).every((m) => !m.out.length)).toBe(true);
      expect(all.slice(0, open).map((m) => [m.is, m.lasts])).toEqual(others.slice(0, open).map((m) => [m.is, m.lasts]));
      const wrong = guesses.filter(([, g]) => !isRight(g, happened)).map(([id]) => id);
      expect([all[open].out, all.at(-1)!.out]).toEqual([wrong, wrong]);
      const told = all.filter((m) => m.is === "told");
      expect(told.every((m) => m.yes === (m.answer === NONE ? !happened.length : happened.includes(m.answer!)))).toBe(true);
      expect(told).toHaveLength(one ? 1 : choices);
      expect(all.reduce((n, m) => n + m.lasts, 0)).toBeLessThan(26);
    }
    // No two people get the same one until there are none left.
    for (const id of ["a", "TYsYKSuWjjWmvzdj", "9-_"]) expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((k) => pastOf(id, k, 8))).size).toBe(8);
  });
  it("ends on the answer somebody had wrong and nothing else", () => {
    // The first has only the second answer wrong, and the other has nearly all of them.
    expect(orderOf(5, [0, 2], [[0, 1, 2], [1, 3], [0, 2]]).at(-1)).toBe(1);
    const all = revealOf({ choices: 5, one: false, happened: [0, 2], guesses: [["a", [0, 1, 2]], ["b", [1, 3]], ["c", [0, 2]]], prize: true, doors: false });
    const last = all.filter((m) => m.is === "told").at(-1)!, before = all.filter((m) => m.is === "ask").at(-1)!;
    expect([before.close, before.out, last.out]).toEqual([true, ["b"], ["b", "a"]]);
    // The same when nothing they had wrong was alone.
    expect(orderOf(3, [], [[0, 1]])).toEqual([2, 1, 0]);
  });
  it("goes by every answer and stops at the right one, with none of them only when it matters", () => {
    const seen = (happened: number[], guess: number[]) => new Set(revealOf({ choices: 3, one: true, happened, guesses: [["a", guess]], prize: false, doors: false }).filter((m) => m.is === "spin").map((m) => m.answer));
    expect([...seen([1], [1])].sort()).toEqual([0, 1, 2]);
    expect(seen([1], []).has(NONE)).toBe(true);
    const none = revealOf({ choices: 3, one: true, happened: [], guesses: [["a", []], ["b", [2]]], prize: true, doors: false });
    expect(none.find((m) => m.is === "told")).toMatchObject({ answer: NONE, yes: true });
    expect(none.at(-1)!.out).toEqual(["b"]);
  });
  it("says who won", () => {
    const won = (me: boolean, others: string[], all = false, prize = true) => wonText({ me, others, all, prize });
    expect([won(true, []), won(false, ["Ben"]), won(true, ["Ben"]), won(false, ["Ben", "Cam", "Dee"]), won(true, ["Ben", "Cam", "Dee"])]).toEqual(["You won!", "Ben won!", "You and Ben won!", "Ben, Cam, and Dee won!", "You and 3 others won!"]);
    expect([won(false, []), won(true, ["Ben"], true), won(true, [], true)]).toEqual(["Nobody won", "Everyone won!", "You won!"]);
    expect([won(true, [], false, false), won(false, ["Ben"], false, false), won(false, ["Ben", "Cam"], false, false), won(true, ["Ben"], true, false), won(false, [], false, false)]).toEqual(["You were right!", "Ben was right!", "Ben and Cam were right!", "Everyone was right!", "Nobody was right"]);
  });
});
