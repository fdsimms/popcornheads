import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { MIGRATIONS } from "../src/db.ts";

// A migration that has run on the real database can't change: the database wouldn't get the difference. Add yours at the end
// of MIGRATIONS, and its hash at the end here (the failing test prints it).
const SHIPPED: string[] = ["16e2528766d9f181", "4e1da17685cbbb8c", "af5d3c5534c282d3"];

it("never changes a migration that has shipped", () => {
  expect(MIGRATIONS.map((m) => createHash("sha256").update(m).digest("hex").slice(0, 16))).toEqual(SHIPPED);
});
