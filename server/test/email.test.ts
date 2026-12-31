import { describe, expect, it } from "vitest";
import { compose } from "../src/mail.ts";
import { setup } from "./helpers.ts";

/** Ben's emails for a date for a show that has a picture, as the first one is set. */
async function setDate(called = false) {
  const a = await setup();
  await a.Ana.post("/api/titles", { kind: "show", name: "Magnolia Motel", season: 2, to: "now" });
  a.db.exec("DELETE FROM notices; UPDATE titles SET art = 'https://static.tvmaze.com/uploads/images/motel.jpg'");
  a.db.prepare("UPDATE people SET emails = 1 WHERE id = ?").run(a.ids.Ben);
  await a.agree();
  if (called) await a.Ana.post(`/api/nights/${(a.db.prepare("SELECT id FROM nights").get() as { id: string }).id}/cancel`);
  await a.deliver();
  return a.mailer.sent;
}

describe("an email about a date", () => {
  it("shows the show's picture, name, season, date and time", async () => {
    const [mail] = await setDate();
    for (const part of ["motel.jpg", "Magnolia Motel", "Season 2", ">Thu, Dec 3<", ">8:30 PM<"]) expect(mail.html).toContain(part);
    expect(mail.html).toContain(">It's a date</h1>");
    // The subject and the plain version still say when in words.
    expect(mail.subject).toContain("8:30 PM");
    expect(mail.text).toContain("It's set: Magnolia Motel, season 2");
    expect(mail.html).not.toContain("It's set:");
    expect(mail.html).toContain("to=%2Fsettings%2Fnotifications");
  });

  it("shows the show and no date once the date is called off", async () => {
    const [mail] = await setDate(true);
    expect(mail.subject).toContain("is off");
    expect(mail.html).toContain("motel.jpg");
    // The words say which date it was, and the ticket has none.
    expect(mail.html).toContain("Ana called off Thu, Dec 3 at 8:30 PM.");
    expect(mail.html).not.toContain(">Thu, Dec 3<");
  });
});

describe("an email's words", () => {
  const email = (subject: string, body: string) => compose("https://p.example", "ben@example.com", "Friday Club", { subject, body, button: "Go", href: "https://p.example/a", off: "https://p.example/b" }).html;
  const lines = (html: string) => [...html.matchAll(/<p class="ink"[^>]*>([^<]*)<\/p>/g)].map((m) => m[1]);

  it("doesn't say the subject again under it", () => {
    expect(lines(email("Vote on what's next", "One episode left. Vote on what's next. It takes about a minute."))).toEqual(["One episode left. It takes about a minute."]);
    expect(lines(email("Yaz joined", "Yaz joined. Say hello."))).toEqual(["Say hello."]);
  });
  it("leaves a sentence that only ends with the subject", () => {
    expect(lines(email("Friday at 8:30", "It's set: Heat, Friday at 8:30. Episodes 1 and 2."))).toEqual(["It's set: Heat, Friday at 8:30. Episodes 1 and 2."]);
  });
});
