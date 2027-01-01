import { randomUUID } from "node:crypto";

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** A calendar event to attach. */
  ics?: string;
  /** What this one is, for one that's tried again later, so it can't arrive twice. */
  key?: string;
  /** Somebody is waiting for it to sign in, so it can use what's kept of the day's emails. */
  code?: true;
}
export interface Mailer {
  /** False when there's nothing to send with. Nobody can sign in then, so asking for a code says so. */
  ready: boolean;
  send(email: Email): Promise<void>;
}
/** No more emails can go out until `until`. That's null when nobody can say. */
export class NoneLeft extends Error {
  until: Date | null;
  constructor(message: string, until: Date | null) {
    super(message);
    this.until = until;
  }
}
/** There's something wrong with the address, so trying again won't help. */
export class BadAddress extends Error {}

/** How far apart emails go, so many at once stay under the 10 requests a second Resend takes from one account. */
const GAP_MS = 125;
/** Tries for an email Resend didn't answer about, or had a problem with. */
const TRIES = 3;
/** The longest one waits for Resend to take more. */
const LONGEST_WAIT_MS = 60_000;
/**
 * Resend's free plan sends 100 emails a day, counted from midnight UTC, for everything in one account. This many are kept for codes, or a busy
 * evening's messages would leave nobody able to sign in until the next day.
 */
const FREE_A_DAY = 100;
const KEPT_FOR_CODES = 30;
const A_DAY = 86_400_000;

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * Sends through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). Emails wait in line, and
 * one it doesn't take is tried again.
 */
export class ResendMailer implements Mailer {
  ready = true;
  apiKey: string;
  from: string;
  line: Promise<void> = Promise.resolve();
  nextAt = 0;
  /** How many have gone out today, by Resend's own count. It only says so on the free plan, so on any other this stays at none. */
  used = { day: 0, n: 0 };
  constructor(apiKey: string, from: string) {
    this.apiKey = apiKey;
    this.from = from;
  }
  /** Resolves when it's this email's turn. */
  turn(): Promise<void> {
    this.line = this.line.then(async () => {
      while (Date.now() < this.nextAt) await sleep(this.nextAt - Date.now());
      this.nextAt = Date.now() + GAP_MS;
    });
    return this.line;
  }
  async send(email: Email) {
    const started = Date.now(), today = () => Math.floor(Date.now() / A_DAY), tomorrow = () => new Date((today() + 1) * A_DAY);
    if (!email.code && this.used.day === today() && this.used.n >= FREE_A_DAY - KEPT_FOR_CODES) throw new NoneLeft("The rest of today's emails are kept for codes", tomorrow());
    // The same for every try, so one that went out before its answer was lost isn't sent twice.
    const key = email.key ?? randomUUID();
    let tries = 0;
    for (;;) {
      await this.turn();
      let res: Response;
      try {
        res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
          body: JSON.stringify({
            from: this.from,
            to: [email.to],
            subject: email.subject,
            text: email.text,
            html: email.html,
            ...(email.ics ? { attachments: [{ filename: "night.ics", content: Buffer.from(email.ics).toString("base64"), content_type: "text/calendar" }] } : {}),
          }),
          signal: AbortSignal.timeout(10_000),
        });
      } catch (e) {
        if (++tries >= TRIES) throw e;
        await sleep(tries * 1000);
        continue;
      }
      const used = Number.parseInt(res.headers.get("x-resend-daily-quota") ?? "", 10);
      if (used >= 0) this.used = { day: today(), n: used };
      if (res.ok) return;
      const said = (await res.text()).slice(0, 300), problem = new Error(`Resend answered ${res.status}: ${said}`);
      if (said.includes("daily_quota_exceeded")) {
        this.used = { day: today(), n: FREE_A_DAY };
        throw new NoneLeft(problem.message, tomorrow());
      }
      if (said.includes("monthly_quota_exceeded")) throw new NoneLeft(problem.message, null);
      // An earlier try got there after all. The link in this one is newer, so it isn't the same email to Resend, and the one they have works.
      if (said.includes("invalid_idempotent_request")) return;
      if (res.status === 422) throw new BadAddress(problem.message);
      if (res.status === 429) {
        // Too many: everyone in line waits, or they'd be refused too.
        const wait = (Number(res.headers.get("retry-after")) || 1) * 1000;
        if (Date.now() + wait - started > LONGEST_WAIT_MS) throw problem;
        this.nextAt = Math.max(this.nextAt, Date.now() + wait);
      } else {
        if ((res.status < 500 && !said.includes("concurrent_idempotent_requests")) || ++tries >= TRIES) throw problem;
        await sleep(tries * 1000);
      }
    }
  }
}

/** For local development and tests: keeps each email and prints it instead of sending it. */
export class LogMailer implements Mailer {
  ready = true;
  sent: Email[] = [];
  print: boolean;
  constructor(print = true) {
    this.print = print;
  }
  async send(email: Email) {
    this.sent.push(email);
    if (this.print) console.log(`\n--- email to ${email.to}: ${email.subject}\n${email.text}\n---\n`);
  }
}

/** For a server that's online and hasn't been set up to send email. Messages that would have gone out by email don't. */
export class NoMailer implements Mailer {
  ready = false;
  async send() {}
}

// How emails look. Gmail's dark mode recolors backgrounds and text, and turned a butter yellow page olive, but it leaves pictures alone. So the
// page is white and the yellow is in a picture, with a show's own picture and date on a ticket (the owner's choice, 31 December 2026, over a banner
// with no ticket and over the app's icon above centered text). The pictures and the heading's font are in web/public/email.
const C = { page: "#ffffff", ink: "#2b1020", muted: "#63393f", main: "#c8203a", soft: "#f6f3f4" };
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** For the mail apps that read it, which Gmail isn't one of: dark colors of our own, and the app's heading font. */
const styles = (web: string) => `<style>
@font-face{font-family:'Bagel Fat One';src:url('${web}/email/heading.woff2') format('woff2')}
@media (prefers-color-scheme: dark){
.page{background:#141216!important}.ink{color:#f4eef1!important}.muted,.muted a{color:#c3b4bb!important}.main{color:#e06a7a!important}
.soft{background:#242027!important}.button{background:#e06a7a!important}.button a{color:#1d1014!important}
}
</style>`;
const line = (size: number, color: "ink" | "muted", text: string, margin = "12px 0 0") => `<p class="${color}" style="margin:${margin};font:400 ${size}px/1.5 ${FONT};color:${C[color]}">${text}</p>`;
/** An email's page: a picture across the top, whose it is, a heading, and what's inside, which is HTML already. */
const page = (web: string, art: "banner" | "strip", from: string | null, heading: string, inside: string[]) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(heading)}</title>${styles(web)}</head>
<body class="page" bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page}">
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page}"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td><img src="${esc(web)}/email/${art}.png" width="520" alt="" style="display:block;width:100%;max-width:520px;height:auto"></td></tr>
<tr><td align="left" style="padding:20px 24px 28px">
${from === null ? "" : `<p class="main" style="margin:0 0 8px;font:700 14px/1.4 ${FONT};color:${C.main}">${esc(from)}</p>`}
<h1 class="ink" style="margin:0 0 12px;font:800 28px/1.15 'Bagel Fat One', ${FONT};color:${C.ink}">${esc(heading)}</h1>
${inside.join("\n")}
</td></tr></table></td></tr></table></body></html>`;

/** What an email about one show, game or movie shows of it. */
export interface Ticket {
  name: string;
  season: number | null;
  picture: string | null;
  /** For one that's about a date: "Fri, Jan 8" and "8:30 PM". */
  date?: string;
  time?: string;
}
const stub = (t: Ticket) => {
  const row = (color: "ink" | "muted", style: string, text: string) => `<div class="${color}" style="font:${style} ${FONT};color:${C[color]}">${esc(text)}</div>`;
  const words = [
    row("ink", "700 18px/1.35", t.name),
    t.season ? row("muted", "400 15px/1.5", `Season ${t.season}`) : "",
    t.date ? row("ink", "700 15px/1.5", t.date) : "",
    t.time ? row("ink", "700 15px/1.5", t.time) : "",
  ].join("");
  const picture = t.picture ? `<td width="92" valign="top" style="padding-right:14px"><img src="${esc(t.picture)}" width="92" alt="" style="display:block;width:92px;height:auto;border-radius:8px"></td>` : "";
  return `<table role="presentation" class="soft" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.soft}" style="margin:0 0 16px;background:${C.soft};border-radius:16px"><tr><td style="padding:12px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${picture}<td valign="top">${words}</td></tr></table></td></tr></table>`;
};

/** A body without the sentence that only says the subject again, which is right above it. */
const unsaid = (body: string, subject: string) => (body.startsWith(`${subject}. `) ? body.slice(subject.length + 2) : body.replace(`. ${subject}. `, ". "));

/** One heading, one line and one button, written once and made into a plain and an HTML version. `off` is where to turn emails off. */
export function compose(web: string, to: string, group: string, e: { subject: string; body: string; button: string; href: string; off: string; ics?: string; key?: string; ticket?: Ticket; heading?: string; short?: string }): Email {
  const note = "This link signs you in, so don't forward it.";
  const said = e.short ?? unsaid(e.body, e.subject);
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:${C.muted};text-decoration:underline">${text}</a>`;
  // With a ticket the button goes all the way across, as the ticket does.
  const wide = !!e.ticket;
  return {
    to,
    subject: e.subject,
    ics: e.ics,
    key: e.key,
    text: [e.body, `${e.button}:\n${e.href}`, note, `Turn off these emails:\n${e.off}`, `--\n${group}`].join("\n\n"),
    html: page(web, wide ? "strip" : "banner", group, e.heading ?? e.subject, [
      e.ticket ? stub(e.ticket) : "",
      said ? line(17, "ink", esc(said), "0 0 20px") : "",
      `<table role="presentation" cellpadding="0" cellspacing="0"${wide ? ' width="100%"' : ""}><tr><td class="button" align="center" style="border-radius:999px;background:${C.main}"><a href="${esc(e.href)}" style="display:${wide ? "block" : "inline-block"};padding:14px 34px;font:700 17px/1.2 ${FONT};color:#ffffff;text-decoration:none">${esc(e.button)}</a></td></tr></table>`,
      line(13, "muted", `${note}<br>${link(e.href, "Open in your browser")}<br>${link(e.off, "Turn off these emails")}`, "28px 0 0"),
    ]),
  };
}

/**
 * The code to sign in with, first in the subject so a notification shows it. No link: on an iPhone that would open in Safari,
 * and sign that in instead of the Home Screen app that's waiting.
 */
export function codeEmail(web: string, to: string, code: string, minutes: number): Email {
  const subject = `${code} is your code`;
  const body = `Type this code where you're signing in. The code works for ${minutes} minutes.`;
  const note = "If you didn't ask for a code, you can ignore this email.";
  return {
    to,
    subject,
    code: true,
    text: [`Your code is ${code}`, body, note, "--\nPopcornheads"].join("\n\n"),
    html: page(web, "strip", null, "Your code", [
      `<p class="ink soft" style="margin:0 0 18px;padding:18px 0;border-radius:14px;background:${C.soft};text-align:center;font:800 40px/1.1 ${FONT};letter-spacing:6px;color:${C.ink}">${code}</p>`,
      line(17, "ink", body, "0"),
      line(13, "muted", note, "20px 0 0"),
    ]),
  };
}
