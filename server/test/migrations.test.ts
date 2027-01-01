import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { MIGRATIONS, openDb } from "../src/db.ts";

// A migration that has run on the real database can't change: the database wouldn't get the difference. Add yours at the end
// of MIGRATIONS, and its hash at the end here (the failing test prints it).
const SHIPPED: string[] = ["16e2528766d9f181", "4e1da17685cbbb8c", "af5d3c5534c282d3", "1561674d9bb42172", "338506ad14c98e55", "595e7b933eb96637", "96ea2f215eaa8e62", "dd4543da765f0269", "89473c74eba172f7", "57793553eee7c41b", "6f6aa9f1543d9219", "8a17366cbd031099", "8304683ce45b368f", "8cb76ab4d885c555", "1547086b2aa8ae24", "2fcfb5eebf9b515d", "4f42e4b5ff4b8608", "ef88377b4968a498", "db2dbefe9f1f778e", "b0661fe90781527d", "15994d169edf224f", "f420342a14208b60", "901508c9ee56e403", "cd320bbbea805331", "97c2316e6e1129bb", "ecae183920cd8c1c", "43544839e0b73462", "b15fa4b8922e4862", "5f5b4aea39813630", "dc671eec66a91b2b", "9f74bb2da52e2d7b", "c190ce5f74be4177", "bd3bc60c3b076684", "eaf4b995f739e6e4", "abc2fdc11c0432fe", "4829fb58f363d017", "9f3f20682a923f53", "71a1ff1e9c7357f7", "0fb7d48a52847fa0", "91315523dec95c9c", "c360be7a01f9b3b4", "c430289adb7d5743", "2b8f49a68619ca4b", "31c86d96b742fe9d", "8e54d666ba9c796e", "4b2e079e2d1066ea", "985d8adf54482f80"];

it("never changes a migration that has shipped", () => {
  expect(MIGRATIONS.map((m) => createHash("sha256").update(m).digest("hex").slice(0, 16))).toEqual(SHIPPED);
});

it("keeps everyone who had joined, and drops names nobody took, when boxes arrive", () => {
  const dir = mkdtempSync(join(tmpdir(), "popcornheads-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  for (const m of MIGRATIONS.slice(0, 3)) old.exec(m);
  old.exec(`PRAGMA user_version = 3;
    INSERT INTO groups (id, name, households, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', '["Chicago"]', 'America/Chicago', 'i', 'c', '');
    INSERT INTO people (id, group_id, name, household, seat, email, joined_at) VALUES ('a', 'g', 'Ana', 0, 0, 'Ana@Example.com', '2026-12-01'), ('b', 'g', 'Ben', 0, 1, '', NULL), ('c', 'g', 'Cam', 0, 2, '', '2026-12-02');`);
  old.close();
  const db = openDb(path);
  // An address given before it was for signing in still works, however it was typed.
  expect(db.prepare("SELECT name, box, email, emails FROM people ORDER BY seat").all()).toEqual([{ name: "Ana", box: 0, email: "ana@example.com", emails: 1 }, { name: "Cam", box: 2, email: "", emails: 1 }]);
  db.close();
  rmSync(dir, { recursive: true });
});

it("gives a night that was already set a link for guests, and lets guests have the same box", () => {
  const dir = mkdtempSync(join(tmpdir(), "popcornheads-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  for (const m of MIGRATIONS.slice(0, 16)) old.exec(m);
  old.exec(`PRAGMA user_version = 16;
    INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', 'America/Chicago', 'i', 'c', '');
    INSERT INTO titles (id, group_id, kind, name, status, created_at) VALUES ('t', 'g', 'show', 'Heat', 'now', '');
    INSERT INTO nights (id, group_id, title_id, on_date, at_time, state) VALUES ('a', 'g', 't', '2026-12-01', '20:00', 'done'), ('b', 'g', 't', '2026-12-08', '20:00', 'set'), ('c', 'g', 't', '2026-12-09', '20:00', 'set');`);
  old.close();
  const db = openDb(path);
  const codes = (db.prepare("SELECT guest_code FROM nights ORDER BY id").all() as { guest_code: string | null }[]).map((n) => n.guest_code);
  expect(codes).toEqual([null, expect.stringMatching(/^[0-9a-f]{36}$/), expect.stringMatching(/^[0-9a-f]{36}$/)]);
  expect(codes[1]).not.toBe(codes[2]);
  // Guests all have the same box, and the group's are still one each.
  const add = db.prepare("INSERT INTO people (id, group_id, name, household, seat, box, email, emails, joined_at, guest) VALUES (?, 'g', ?, 0, 0, ?, '', 0, '', ?)");
  for (const [id, box, guest] of [["x", -1, 1], ["y", -1, 1], ["z", 2, 0]] as const) add.run(id, id, box, guest);
  expect(() => add.run("w", "w", 2, 0)).toThrow("UNIQUE");
  db.close();
  rmSync(dir, { recursive: true });
});

it("takes whoever has been in a group the longest to have started it, and never a guest", () => {
  const dir = mkdtempSync(join(tmpdir(), "popcornheads-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  const before = MIGRATIONS.findIndex((m) => m.includes("started_by"));
  for (const m of MIGRATIONS.slice(0, before)) old.exec(m);
  old.exec(`PRAGMA user_version = ${before};
    INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', 'America/Chicago', 'i', 'c', ''), ('h', 'H', 'America/Chicago', 'j', 'd', '');`);
  const add = old.prepare("INSERT INTO people (id, group_id, name, household, seat, box, email, emails, joined_at, guest) VALUES (?, ?, ?, 0, ?, ?, '', 0, '', ?)");
  for (const [id, group, seat, box, guest] of [["ben", "g", 2, 1, 0], ["ana", "g", 1, 0, 0], ["riley", "g", 0, -1, 1]] as const) add.run(id, group, id, seat, box, guest);
  old.close();
  const db = openDb(path);
  expect(db.prepare("SELECT id, started_by FROM groups ORDER BY id").all()).toEqual([{ id: "g", started_by: "ana" }, { id: "h", started_by: null }]);
  db.close();
  rmSync(dir, { recursive: true });
});

it("moves one-offs to the shelf as one night each", () => {
  const dir = mkdtempSync(join(tmpdir(), "popcornheads-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  for (const m of MIGRATIONS.slice(0, 4)) old.exec(m);
  old.exec(`PRAGMA user_version = 4;
    INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', 'America/Chicago', 'i', 'c', '');
    INSERT INTO titles (id, group_id, kind, name, status, created_at) VALUES ('m', 'g', 'movie', 'Heat', 'spare', ''), ('q', 'g', 'game', 'Quips', 'spare', ''), ('l', 'g', 'game', 'Lantern', 'shelf', '');`);
  old.close();
  const db = openDb(path);
  expect(db.prepare("SELECT id, status, nights FROM titles ORDER BY id").all()).toEqual([{ id: "l", status: "shelf", nights: null }, { id: "m", status: "shelf", nights: 1 }, { id: "q", status: "shelf", nights: 1 }]);
  db.close();
  rmSync(dir, { recursive: true });
});

it("gives weekly questions a kind, and leaves alone what somebody has named two people in", () => {
  const dir = mkdtempSync(join(tmpdir(), "popcornheads-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  const before = MIGRATIONS.findIndex((m) => m.includes("ADD COLUMN kind TEXT"));
  for (const m of MIGRATIONS.slice(0, before)) old.exec(m);
  old.exec(`PRAGMA user_version = ${before};
    INSERT INTO groups (id, name, tz, invite_code, calendar_key, created_at) VALUES ('g', 'G', 'America/Chicago', 'i', 'c', '');
    INSERT INTO people (id, group_id, name, household, seat, box, email, emails, joined_at) VALUES ('ana', 'g', 'Ana', 0, 0, 0, '', 0, '');
    INSERT INTO titles (id, group_id, kind, name, status, created_at) VALUES ('t', 'g', 'show', 'Rose Island', 'now', '');`);
  const add = old.prepare("INSERT INTO questions (id, title_id, words, choices, one, asked_after, locks, prize, answer, asked_at, weekly, yesno, leaves) VALUES (?, 't', ?, '[\"Bo\",\"Sol\"]', ?, 0, ?, 0, ?, '', ?, ?, ?)");
  add.run("asked", "Who wins?", 1, 1, null, null, 0, 0);
  add.run("over", "Who goes home?", 0, 2, "[0,1]", "home", 0, 1);
  add.run("open", "Who goes home?", 0, 3, null, "home", 0, 1);
  add.run("who", "Who cries?", 0, 3, null, "own:x", 0, 0);
  add.run("two", "Who fights?", 0, 3, null, "own:y", 0, 0);
  add.run("yes", "Does anyone propose?", 1, 3, null, "propose", 1, 0);
  old.exec("INSERT INTO guesses (question_id, person_id, picks) VALUES ('over', 'ana', '[0]'), ('open', 'ana', '[1]'), ('two', 'ana', '[0,1]')");
  old.close();
  const db = openDb(path);
  const rows = db.prepare("SELECT id, kind, one FROM questions ORDER BY rowid").all().map((x) => Object.values(x));
  expect(rows).toEqual([["asked", null, 1], ["over", null, 0], ["open", "leaves", 1], ["who", "person", 1], ["two", null, 0], ["yes", "yesno", 1]]);
  db.close();
  rmSync(dir, { recursive: true });
});
