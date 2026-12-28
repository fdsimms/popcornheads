import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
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
const deliver = () => void sendNotices(db, mailer, push, webUrl, now()).catch(oops("Couldn't send messages"));

const cards = createCards(db, apple ?? new NoCards(), now);

const gifs = env.KLIPY_API_KEY ? liveGifs(env.KLIPY_API_KEY, fetch) : undefined;
const keys = keysIn(env);
const files = keys ? movedOver(dirname(path), bucket(keys, now)) : diskFiles(dirname(path));

const app = createApp({ db, gifs, files, lookAt: looksAt(get), sources, mailer, push, cards, webUrl, readLink, setupCode: env.SETUP_CODE || null, developer: env.DEVELOPER_EMAIL, now, deliver, demos: createDemos({ sources, gifs, webUrl, now }) });

// The built app itself. Every address that isn't a file is the app, which reads it to pick the screen.
app.use("/*", serveStatic({ root: "dist", onFound: (file, c) => c.header("Cache-Control", file.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache") }));
app.get("/*", serveStatic({ root: "dist", path: "index.html" }));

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
  remind(db, now());
  sweepVotes(db, now());
  deliver();
  void cards.sweep().catch(oops("Couldn't change the cards"));
  void readLinks(db, readLink, now, webUrl).catch(oops("Couldn't read calendars"));
  void lookUpAll()
    .then(() => fillIn(db, sources, now))
    .then(() => checkOut(db, sources, now))
    .then(() => checkBack(db, sources, now))
    .then(deliver)
    .then(() => readPictures(db, sources, now))
    .catch(oops("Couldn't look up new seasons"));
}
function daily() {
  sweepLinks(db, now());
  sweepCodes(db, now());
  void files.sweep(fileNames(db)).catch(oops("Couldn't clear away photos"));
  db.prepare("DELETE FROM notices WHERE created_at < ? AND sent_at IS NOT NULL AND about LIKE 'tonight:%'").run(new Date(Date.now() - 30 * 86_400_000).toISOString());
  try {
    backUp(db, env.BACKUP_DIR || join(dirname(path), "backups"), now().toISOString().slice(0, 10), Number(env.BACKUP_KEEP) || DEFAULT_KEEP);
  } catch (e) {
    oops("Couldn't back up")(e);
  }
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
