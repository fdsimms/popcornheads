import { expect, test } from "vitest";
import { linkIn } from "../../shared/links.ts";
import { newKey } from "../src/db.ts";

test("a pasted link opens its page, with or without the words around it", () => {
  for (let i = 0; i < 50; i++) {
    const key = newKey();
    expect(linkIn(`https://crew.example/join/${key}`)).toBe(`/join/${key}`);
    expect(linkIn(`Join Popcornheads: https://crew.example/join/${key}\n`)).toBe(`/join/${key}`);
    expect(linkIn(`Dee, here's your link to get into Popcornheads: https://crew.example/in/${key}.`)).toBe(`/in/${key}`);
    expect(linkIn(`crew.example/in/${key}?to=%2Fvote`)).toBe(`/in/${key}`);
  }
});

test("anything else isn't a link", () => {
  for (const no of ["", "hello", "https://crew.example/", "https://crew.example/join/", "https://crew.example/login/abcdefghijkl", "https://crew.example/vote"]) expect(linkIn(no)).toBeNull();
});
