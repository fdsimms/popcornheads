import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { serve } from "@hono/node-server";
import { settleAll } from "./actions.ts";
import { createApp } from "./app.ts";
import { readLink, readLinks } from "./busy.ts";
import { Apple, NoCards } from "./apple.ts";
import { DEFAULT_KEEP, backUp } from "./backups.ts";
import { createCards } from "./cards.ts";
import { sweepCodes } from "./codes.ts";
import { fillIn } from "./details.ts";
import { checkOut } from "./released.ts";
import { checkBack } from "./back.ts";
import { liveIgdb } from "./igdb.ts";
import { liveTmdb } from "./tmdb.ts";
import { openDb } from "./db.ts";
import { liveGifs } from "./klipy.ts";
import { bucket, keysIn } from "./bucket.ts";
import { diskFiles, movedOver } from "./files.ts";
import { get, looksAt } from "./previews.ts";
import { fileNames } from "./talk.ts";
import { createDemos } from "./demo.ts";
import { LogMailer, NoMailer, ResendMailer } from "./mail.ts";
import { sweepLinks } from "./members.ts";
import { remind, sendNotices } from "./notices.ts";
import { readPictures } from "./pictures.ts";
import { NoPush, WebPushSender } from "./push.ts";
import { sweepVotes } from "./questions.ts";
import { serveSite } from "./site.ts";
import { liveSources } from "./sources.ts";
import { dayIn, timeIn } from "./time.ts";
import { lookUp } from "./track.ts";
import { suggest } from "./suggest.ts";

const env = process.env;
const production = env.NODE_ENV === "production";
const port = Number(env.PORT) || 8787;
const webUrl = (env.WEB_URL || (production ? "" : "http://localhost:5173")).replace(/\/+$/, "");
if (!webUrl) throw new Error("Set WEB_URL to the address people open the app at, e.g. https://popcornheads.example.com");
if (production && !env.SETUP_CODE) throw new Error("Set SETUP_CODE, so only you can start a group on this server.");

const path = env.DATABASE_PATH || "data/popcornheads.db";
mkdirSync(dirname(path), { recursive: true });
const db = openDb(path);
if (production && !(env.RESEND_API_KEY && env.MAIL_FROM)) console.error("Nobody can sign in on a new device until RESEND_API_KEY and MAIL_FROM are set, because codes are emailed.");
const mailer = env.RESEND_API_KEY && env.MAIL_FROM ? new ResendMailer(env.RESEND_API_KEY, env.MAIL_FROM) : production ? new NoMailer() : new LogMailer();
// What the iPhone app is sent, which is its card and its notifications.
const apple = env.APPLE_KEY && env.APPLE_KEY_ID && env.APPLE_TEAM_ID ? new Apple(env.APPLE_KEY, env.APPLE_KEY_ID, env.APPLE_TEAM_ID) : null;
const push = env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? new WebPushSender(env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY, webUrl, apple) : new NoPush(apple);
const now = () => new Date();
// Who is asking, for TVmaze and Wikidata. Nothing about you goes to them unless you set LOOKUP_CONTACT.
// Says what kind of app this is, not its name: that's the group's own, and nobody else's business.
const kind = "TVAndGameTracker/1.0";
// Game covers and times to beat, movie posters and lengths, and suggestions. Each is left out until its key is set.
const sources = liveSources(env.LOOKUP_CONTACT ? `${kind} (${env.LOOKUP_CONTACT})` : kind, fetch, {
  igdb: env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET ? liveIgdb(env.TWITCH_CLIENT_ID, env.TWITCH_CLIENT_SECRET) : undefined,
  tmdb: env.TMDB_API_KEY ? liveTmdb(env.TMDB_API_KEY) : undefined,
});
const oops = (what: string) => (e: unknown) => console.error(`${what}:`, e);
/** One thing that's done by itself in the background. When it can't be, the log says so, and the rest still is: an error out here would stop the whole server, for everyone. */
const quietly = (what: string, fn: () => unknown) => {
  try {
    void Promise.resolve(fn()).catch(oops(what));
  } catch (e) {
    oops(what)(e);
  }
};
// Whatever nothing else caught. One that's only a promise leaves everything as it was, so the server goes on.
process.on("unhandledRejection", oops("Something went wrong in the background"));
const deliver = () => quietly("Couldn't send messages", () => sendNotices(db, mailer, push, webUrl, now()));

const cards = createCards(db, apple ?? new NoCards(), now);

const gifs = env.KLIPY_API_KEY ? liveGifs(env.KLIPY_API_KEY, fetch) : undefined;
const keys = keysIn(env);
const files = keys ? movedOver(dirname(path), bucket(keys, now)) : diskFiles(dirname(path));

const app = createApp({ db, gifs, files, lookAt: looksAt(get), sources, mailer, push, cards, webUrl, readLink, setupCode: env.SETUP_CODE || null, appleTeam: env.APPLE_TEAM_ID, developer: env.DEVELOPER_EMAIL, now, deliver, demos: createDemos({ sources, gifs, webUrl, now }) });

serveSite(app, "dist");

/** When the day's lookup of new seasons and suggestions happens, in each group's own time. */
const LOOK_AT = "06:00";
let looking = false;
/** When every lookup for a group failed, the sites are left alone for an hour. */
const restUntil = new Map<string, number>();
async function lookUpAll() {
  if (looking) return;
  looking = true;
  try {
    for (const g of db.prepare("SELECT id, tz, checked_on, suggested_on FROM groups").all() as { id: string; tz: string; checked_on: string | null; suggested_on: string | null }[]) {
      const at = now();
      const today = dayIn(g.tz, at);
      if ((g.checked_on === today && g.suggested_on === today) || timeIn(g.tz, at) < LOOK_AT || at.getTime() < (restUntil.get(g.id) ?? 0)) continue;
      if (g.checked_on !== today) await lookUp(db, sources, g.id, now);
      // After the sequels, which it leaves out.
      if (g.suggested_on !== today) await suggest(db, sources, g.id, now);
      restUntil.set(g.id, now().getTime() + 3_600_000);
      deliver();
    }
  } finally {
    looking = false;
  }
}

function sweep() {
  quietly("Couldn't settle dates", () => settleAll(db, now()));
  quietly("Couldn't line up reminders", () => remind(db, now()));
  quietly("Couldn't end votes", () => sweepVotes(db, now()));
  deliver();
  quietly("Couldn't change the cards", () => cards.sweep());
  quietly("Couldn't read calendars", () => readLinks(db, readLink, now, webUrl));
  // One after another, because they all ask the same few sites. One that can't be done doesn't hold up the next.
  quietly("Couldn't look things up", async () => {
    const steps: [string, () => Promise<unknown>][] = [
      ["Couldn't look up new seasons", lookUpAll],
      ["Couldn't fill in details", () => fillIn(db, sources, now)],
      ["Couldn't check what's out", () => checkOut(db, sources, now)],
      ["Couldn't check what's back", () => checkBack(db, sources, now)],
      ["Couldn't read pictures", () => readPictures(db, sources, now)],
    ];
    for (const [what, step] of steps) await step().catch(oops(what));
    deliver();
  });
}
/** The day it is for the first group there was, so a copy is made once their evening is over and not in the middle of it. */
const groupsDay = () => dayIn((db.prepare("SELECT tz FROM groups ORDER BY created_at, rowid LIMIT 1").get() as { tz: string } | undefined)?.tz ?? "UTC", now());
function daily() {
  quietly("Couldn't clear away old links", () => sweepLinks(db, now()));
  quietly("Couldn't clear away old codes", () => sweepCodes(db, now()));
  quietly("Couldn't clear away photos", () => files.sweep(fileNames(db)));
  quietly("Couldn't clear away old messages", () => db.prepare("DELETE FROM notices WHERE created_at < ? AND sent_at IS NOT NULL AND about LIKE 'tonight:%'").run(new Date(Date.now() - 30 * 86_400_000).toISOString()));
  quietly("Couldn't back up", () => backUp(db, env.BACKUP_DIR || join(dirname(path), "backups"), groupsDay(), Number(env.BACKUP_KEEP) || DEFAULT_KEEP));
}
sweep();
daily();
setInterval(sweep, 5 * 60_000).unref();
setInterval(daily, 3_600_000).unref();

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`Popcornheads is running on port ${port}. People open it at ${webUrl}`);
  if (!production) console.log("Emails are printed here unless RESEND_API_KEY and MAIL_FROM are set.");
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close();
    db.close();
    process.exit(0);
  });
}
