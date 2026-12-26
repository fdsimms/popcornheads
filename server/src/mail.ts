import { randomUUID } from "node:crypto";

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** A calendar event to attach. */
  ics?: string;
}
export interface Mailer {
  /** False when there's nothing to send with. Nobody can sign in then, so asking for a code says so. */
  ready: boolean;
  send(email: Email): Promise<void>;
}

/** How far apart emails go, so many at once stay under the 10 requests a second Resend takes from one account. */
const GAP_MS = 125;
/** Tries for an email Resend didn't answer about, or had a problem with. */
const TRIES = 3;
/** The longest one waits for Resend to take more. Told to wait longer than this, the day's limit is probably used up. */
const LONGEST_WAIT_MS = 60_000;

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
    const started = Date.now();
    // The same for every try, so one that went out before its answer was lost isn't sent twice.
    const key = randomUUID();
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
      if (res.ok) return;
      const problem = new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      if (res.status === 429) {
        // Too many: everyone in line waits, or they'd be refused too.
        const wait = (Number(res.headers.get("retry-after")) || 1) * 1000;
        if (Date.now() + wait - started > LONGEST_WAIT_MS) throw problem;
        this.nextAt = Math.max(this.nextAt, Date.now() + wait);
      } else {
        if (res.status < 500 || ++tries >= TRIES) throw problem;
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

const C = { page: "#ffe9a8", card: "#fff7e0", ink: "#2b1020", muted: "#63393f", main: "#c8203a" };
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const line = (size: number, color: string, text: string, margin = "12px 0 0") => `<p style="margin:${margin};font:400 ${size}px/1.5 ${FONT};color:${color}">${text}</p>`;
/** An email's page: a card with whose it is, a heading, and what's inside, which is HTML already. */
const card = (from: string, heading: string, inside: string[]) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px"><tr><td bgcolor="${C.card}" style="padding:28px 24px;background:${C.card};border-radius:22px">
<p style="margin:0 0 20px;font:700 15px/1.4 ${FONT};color:${C.main}">${esc(from)}</p>
<h1 style="margin:0 0 12px;font:800 28px/1.15 ${FONT};color:${C.ink}">${esc(heading)}</h1>
${inside.join("\n")}
</td></tr></table></td></tr></table></body></html>`;

/** One heading, one line and one button, written once and made into a plain and an HTML version. */
export function compose(to: string, group: string, e: { subject: string; body: string; button: string; href: string; note?: string; ics?: string }): Email {
  const note = e.note ?? "This link signs you in, so don't forward it.";
  return {
    to,
    subject: e.subject,
    ics: e.ics,
    text: [e.body, `${e.button}:\n${e.href}`, note, `--\n${group}`].join("\n\n"),
    html: card(group, e.subject, [
      line(17, C.ink, esc(e.body), "0 0 20px"),
      `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${C.main}"><a href="${esc(e.href)}" style="display:inline-block;padding:14px 28px;font:700 17px/1.2 ${FONT};color:#ffffff;text-decoration:none">${esc(e.button)}</a></td></tr></table>`,
      line(13, C.muted, `If the button doesn't work, copy this into your browser:<br><a href="${esc(e.href)}" style="color:${C.ink};word-break:break-all">${esc(e.href)}</a>`, "16px 0 0"),
      line(13, C.muted, esc(note)),
    ]),
  };
}

/**
 * The code to sign in with, first in the subject so a notification shows it. No link: on an iPhone that would open in Safari,
 * and sign that in instead of the Home Screen app that's waiting.
 */
export function codeEmail(to: string, code: string, minutes: number): Email {
  const subject = `${code} is your code`;
  const body = `Type it where you're signing in. It works for ${minutes} minutes.`;
  const note = "If you didn't ask for it, you can ignore this email.";
  return {
    to,
    subject,
    text: [`Your code is ${code}`, body, note, "--\nPopcornheads"].join("\n\n"),
    html: card("Popcornheads", "Your code", [
      `<p style="margin:0 0 16px;font:800 40px/1.1 ${FONT};letter-spacing:6px;color:${C.ink}">${code}</p>`,
      line(17, C.ink, body, "0"),
      line(13, C.muted, note),
    ]),
  };
}
