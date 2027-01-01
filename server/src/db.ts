import { DatabaseSync, type StatementSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";

export type DB = DatabaseSync;

// Each entry runs once, in order; PRAGMA user_version records how many have run. Never edit one that has shipped: add a
// new entry instead. server/test/migrations.test.ts pins them.
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    households TEXT NOT NULL,            -- JSON: ["New York", "Boston"]
    tz TEXT NOT NULL,
    usual_day INTEGER NOT NULL,
    usual_time TEXT NOT NULL,
    invite_code TEXT NOT NULL UNIQUE,
    calendar_key TEXT NOT NULL UNIQUE,
    last_picker_id TEXT,
    checked_on TEXT,                     -- the group's day the last lookup of new seasons was for
    checked_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE people (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    household INTEGER NOT NULL,
    seat INTEGER NOT NULL,               -- the order they were added, which is also their color
    email TEXT NOT NULL DEFAULT '',
    joined_at TEXT
  );
  CREATE INDEX people_group ON people(group_id, seat);
  CREATE TABLE devices (
    key_hash TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );
  -- Links that sign a device in as somebody: in an email, or made in Settings for another phone.
  CREATE TABLE links (
    token_hash TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    once INTEGER NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE titles (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,                  -- show, game
    name TEXT NOT NULL,
    season INTEGER,
    episodes INTEGER,
    per_night INTEGER NOT NULL DEFAULT 2,
    nights INTEGER,
    where_on TEXT NOT NULL DEFAULT '',
    art TEXT,
    wide TEXT,
    source TEXT,                         -- tvmaze, wikidata, or null when it was typed
    source_id TEXT,
    added_by TEXT REFERENCES people(id) ON DELETE SET NULL,
    status TEXT NOT NULL,                -- shelf, picked, now, done, quit
    watched INTEGER NOT NULL DEFAULT 0,
    finished_on TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX titles_group ON titles(group_id, status);
  -- One thing at a time.
  CREATE UNIQUE INDEX titles_now ON titles(group_id) WHERE status = 'now';
  CREATE TABLE ratings (
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    stars INTEGER NOT NULL,
    PRIMARY KEY (title_id, person_id)
  );
  CREATE TABLE rounds (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    state TEXT NOT NULL,                 -- voting, picking, picked, over
    picker_id TEXT NOT NULL REFERENCES people(id),
    picked_id TEXT REFERENCES titles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX rounds_live ON rounds(group_id) WHERE state <> 'over';
  CREATE TABLE round_options (
    round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    place INTEGER NOT NULL,
    PRIMARY KEY (round_id, title_id)
  );
  CREATE TABLE votes (
    round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    vote TEXT NOT NULL,                  -- want, fine, no, veto
    PRIMARY KEY (round_id, title_id, person_id)
  );
  CREATE TABLE nights (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    on_date TEXT NOT NULL,
    at_time TEXT NOT NULL,
    state TEXT NOT NULL                  -- asked, set, done
  );
  CREATE INDEX nights_group ON nights(group_id, state);
  CREATE TABLE night_answers (
    night_id TEXT NOT NULL REFERENCES nights(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    can INTEGER NOT NULL,
    PRIMARY KEY (night_id, person_id)
  );
  -- The next season of a show they finished, or a game that follows one they played.
  CREATE TABLE releases (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    source TEXT NOT NULL,
    source_id TEXT NOT NULL,
    season INTEGER,
    after_id TEXT REFERENCES titles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    art TEXT,
    wide TEXT,
    where_on TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL,                 -- undated, dated, early, airing, out
    start_on TEXT,
    end_on TEXT,
    end_guessed INTEGER NOT NULL DEFAULT 0,
    episodes INTEGER,
    ready_when TEXT NOT NULL DEFAULT 'all',
    maybe INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    title_id TEXT REFERENCES titles(id) ON DELETE SET NULL,
    -- It has been on the shelf, so taking it off isn't undone by the next lookup.
    shelved INTEGER NOT NULL DEFAULT 0
  );
  CREATE UNIQUE INDEX releases_one ON releases(group_id, source, source_id, IFNULL(season, 0));
  CREATE TABLE notices (
    id TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    about TEXT NOT NULL,                 -- what it's about, so nobody is told the same thing twice
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    button TEXT NOT NULL,
    path TEXT NOT NULL,
    night_id TEXT REFERENCES nights(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    sent_at TEXT,
    tries INTEGER NOT NULL DEFAULT 0,
    UNIQUE (person_id, about)
  );
  CREATE TABLE push_devices (
    endpoint TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL
  );
  `,
  `
  -- JSON, one entry for each household: ["Netflix", "Hulu"], or null until somebody there has said.
  ALTER TABLE groups ADD COLUMN services TEXT NOT NULL DEFAULT '[]';
  -- Who has a game, and on what. titles.kind can now be movie or other too, and titles.status can be spare: a one-off.
  CREATE TABLE copies (
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    play_on TEXT,                        -- null when they don't have it
    PRIMARY KEY (title_id, person_id)
  );
  -- The one-off they're doing that night instead.
  ALTER TABLE nights ADD COLUMN instead_id TEXT REFERENCES titles(id) ON DELETE SET NULL;
  `,
  `
  -- Nobody has a usual night: each one is picked when the last is over.
  ALTER TABLE groups DROP COLUMN usual_day;
  ALTER TABLE groups DROP COLUMN usual_time;
  `,
  `
  -- Everyone adds themselves now, so nobody is in a group before they've joined it.
  DELETE FROM people WHERE joined_at IS NULL;
  ALTER TABLE people ADD COLUMN box INTEGER NOT NULL DEFAULT 0;  -- which popcorn box is theirs, from shared/boxes.ts
  UPDATE people SET box = seat;
  -- A household is only the people who say they watch together, by number. It has no name.
  ALTER TABLE groups DROP COLUMN households;
  CREATE UNIQUE INDEX people_box ON people(group_id, box);
  -- What each picture's page is colored from: two colors, or empty when it couldn't be read.
  CREATE TABLE pictures (
    url TEXT PRIMARY KEY,
    colors TEXT NOT NULL,
    read_at TEXT NOT NULL
  );
  `,
  `
  -- One-offs are ideas like any other now: on the shelf, voted on, and known by taking one night.
  UPDATE titles SET nights = 1 WHERE status = 'spare' OR kind IN ('movie', 'other');
  UPDATE titles SET status = 'shelf' WHERE status = 'spare';
  `,
  `
  -- Everyone signs in with their email, so it's compared, and always in lower case. Someone who joined before this may have none yet.
  UPDATE people SET email = lower(email);
  CREATE INDEX people_email ON people(email);
  ALTER TABLE people ADD COLUMN emails INTEGER NOT NULL DEFAULT 1;  -- 0 when they don't want messages by email
  -- The 6-digit code last emailed to each address.
  CREATE TABLE codes (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    tries INTEGER NOT NULL,              -- wrong guesses so far
    expires_at TEXT NOT NULL
  );
  `,
  `
  -- Where everyone is when they're watching together: shared/together.ts. Times are in milliseconds.
  CREATE TABLE plays (
    night_id TEXT PRIMARY KEY REFERENCES nights(id) ON DELETE CASCADE,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    episode INTEGER,                     -- null for a movie
    position INTEGER NOT NULL,
    starts_at INTEGER,                   -- null while it's stopped
    by_id TEXT REFERENCES people(id) ON DELETE SET NULL,
    ready TEXT NOT NULL                  -- JSON: who has said they're ready, by id
  );
  `,
  `
  -- Popcorn thrown at someone that hasn't reached them yet. It's gone once they've seen it land.
  CREATE TABLE hits (
    id TEXT PRIMARY KEY,
    to_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    from_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    pieces INTEGER NOT NULL
  );
  CREATE INDEX hits_to ON hits(to_id);
  `,
  `
  -- Where each person's TV is in an episode, which is how far they hear what's been said about it: shared/talk.ts. Episode 0 is a movie's.
  CREATE TABLE places (
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    episode INTEGER NOT NULL,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    starts_at INTEGER,                   -- null while it's stopped
    alone INTEGER NOT NULL,              -- 1 when they're watching it by themselves
    seen INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (title_id, episode, person_id)
  );
  -- What was said during it. A guess is about the whole episode, so it's at 0.
  CREATE TABLE said (
    id TEXT PRIMARY KEY,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    episode INTEGER NOT NULL,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,                  -- words, popcorn, guess
    words TEXT NOT NULL,
    pieces INTEGER NOT NULL,
    at INTEGER NOT NULL,
    said_on TEXT NOT NULL                -- the group's day
  );
  CREATE INDEX said_in ON said(title_id, episode, at);
  CREATE UNIQUE INDEX said_guess ON said(title_id, episode, person_id) WHERE kind = 'guess';
  `,
  `
  -- What their popcorn box is dressed in, as JSON: shared/outfit.ts. Empty until they've dressed it.
  ALTER TABLE people ADD COLUMN outfit TEXT NOT NULL DEFAULT '';
  `,
  `
  -- Who popcorn was thrown at. Null for words, and for popcorn thrown up in the air.
  ALTER TABLE said ADD COLUMN to_id TEXT REFERENCES people(id) ON DELETE SET NULL;
  `,
  `
  -- What each household plays games on, by its number like services: ["PC", "Switch"], or null until somebody there has said.
  ALTER TABLE groups ADD COLUMN plays_on TEXT NOT NULL DEFAULT '[]';
  `,
  `
  -- How long a game takes to beat, and when its picture and that were last asked about.
  ALTER TABLE titles ADD COLUMN hours REAL;
  ALTER TABLE titles ADD COLUMN looked_at TEXT;
  -- A usual night, which says how many nights a game takes.
  ALTER TABLE groups ADD COLUMN night_minutes INTEGER NOT NULL DEFAULT 120;
  -- How many episodes a night is for, when it isn't the usual number.
  ALTER TABLE nights ADD COLUMN episodes INTEGER;
  `,
  `
  -- Whether someone in the group counts everyone down out loud, instead of the app.
  ALTER TABLE groups ADD COLUMN own_countdown INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- What people put on what was said: shared/talk.ts. Changing one or taking it back adds a row, because someone whose TV is behind still has the one
  -- from before until they get there.
  CREATE TABLE reactions (
    id TEXT PRIMARY KEY,
    said_id TEXT NOT NULL REFERENCES said(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    at INTEGER NOT NULL,                 -- where their TV was, like said.at
    what TEXT                            -- null when they took it back
  );
  CREATE INDEX reactions_on ON reactions(said_id, person_id, at);
  `,
  `
  -- Outfits someone has saved for their popcorn box, as JSON like people.outfit.
  CREATE TABLE outfits (
    id TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    outfit TEXT NOT NULL
  );
  CREATE INDEX outfits_of ON outfits(person_id);
  `,
  `
  -- Guests, who are here for one night without joining the group (guests.ts). Each has a row in people like anyone, so what they say has a name on it
  -- and their phone knows them if they're invited again. Their box is -1, and their household is a number of their own below zero.
  ALTER TABLE people ADD COLUMN guest INTEGER NOT NULL DEFAULT 0;
  DROP INDEX people_box;
  CREATE UNIQUE INDEX people_box ON people(group_id, box) WHERE guest = 0;
  -- What a guest's link to a night ends in. Null until it's set.
  ALTER TABLE nights ADD COLUMN guest_code TEXT;
  UPDATE nights SET guest_code = lower(hex(randomblob(18))) WHERE state = 'set';
  CREATE UNIQUE INDEX nights_guest ON nights(guest_code);
  CREATE TABLE guests (
    night_id TEXT NOT NULL REFERENCES nights(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    with_id TEXT REFERENCES people(id) ON DELETE SET NULL,  -- whose room they're in that night. Null when it's their own.
    PRIMARY KEY (night_id, person_id)
  );
  CREATE INDEX guests_person ON guests(person_id);
  `,
  `
  -- Ideas that can't be watched or played yet (released.ts). out_on is the day it can be: a day, a month, a year, or null when nobody has said.
  ALTER TABLE titles ADD COLUMN not_out INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE titles ADD COLUMN out_on TEXT;
  ALTER TABLE titles ADD COLUMN out_set INTEGER NOT NULL DEFAULT 0;    -- someone in the group said whether it's out
  ALTER TABLE titles ADD COLUMN out_looked_at TEXT;
  `,
  `
  -- Things like what they've finished (suggest.ts), found once a day. One they've put on the shelf or turned down stays, hidden, so it isn't suggested again.
  CREATE TABLE suggestions (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    source TEXT NOT NULL,
    source_id TEXT NOT NULL,
    after_id TEXT REFERENCES titles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    art TEXT,
    wide TEXT,
    where_on TEXT NOT NULL DEFAULT '',
    hours REAL,
    place INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  );
  CREATE UNIQUE INDEX suggestions_one ON suggestions(group_id, source, source_id);
  -- The group's day they were last looked for.
  ALTER TABLE groups ADD COLUMN suggested_on TEXT;
  `,
  `
  -- Questions about what's on, with answers to pick from (questions.ts). asked_after and answered_after are how far whoever asked, and whoever said what
  -- happened, had got: nobody is shown anything from past where they are.
  CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    by_id TEXT REFERENCES people(id) ON DELETE SET NULL,
    words TEXT NOT NULL,
    choices TEXT NOT NULL,                  -- a JSON list
    one INTEGER NOT NULL,                   -- 1 when only one of them can be picked
    asked_after INTEGER NOT NULL,
    locks INTEGER NOT NULL,                 -- guesses lock before this episode, or this night of a game. 1 for a movie.
    prize INTEGER NOT NULL DEFAULT 0,
    answer TEXT,                            -- which of them happened, as a JSON list, or null until somebody says
    answered_after INTEGER,
    asked_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX questions_prize ON questions(title_id) WHERE prize = 1;
  CREATE INDEX questions_of ON questions(title_id);
  CREATE TABLE guesses (
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    picks TEXT,                             -- null for someone who only looked at what happened
    opened INTEGER NOT NULL DEFAULT 0,      -- 1 once they've looked
    PRIMARY KEY (question_id, person_id)
  );
  -- What someone has won, by what it was about, so it's there for a prize that's drawn later. It stays when that's removed from History.
  CREATE TABLE prizes (
    id TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    words TEXT NOT NULL,
    picked TEXT NOT NULL,                   -- a JSON list of what they'd guessed, in words
    won_on TEXT NOT NULL
  );
  CREATE UNIQUE INDEX prizes_one ON prizes(person_id, question_id);
  -- What someone had on where they're wearing a prize now, as JSON, for whoever hasn't seen what happened yet.
  ALTER TABLE people ADD COLUMN had_on TEXT NOT NULL DEFAULT '{}';
  `,
  `
  -- Cards on the Lock Screens of iPhones that have the app (cards.ts), one for each night. A card stays here when its night, person or device is
  -- gone, until its phone has been told to take it down.
  CREATE TABLE cards (
    key_hash TEXT PRIMARY KEY,           -- the phone has the key, which can only do what the card's button does
    device TEXT NOT NULL,                -- devices.key_hash
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    night_id TEXT NOT NULL,
    token TEXT,                          -- where Apple takes updates to it. Null until the phone has put it up
    test INTEGER NOT NULL DEFAULT 0,     -- 1 when that's Apple's service for builds that aren't from TestFlight or the App Store
    sent TEXT NOT NULL DEFAULT '',       -- JSON: what it was last told, or empty when that didn't get through
    created_at TEXT NOT NULL
  );
  CREATE INDEX cards_group ON cards(group_id);
  `,
  `
  -- Things to wear that people would like drawn (wanted.ts), for whoever started the group. Nobody wrote down who that was before this, so it's taken to
  -- be whoever has been in it the longest.
  ALTER TABLE groups ADD COLUMN started_by TEXT REFERENCES people(id) ON DELETE SET NULL;
  UPDATE groups SET started_by = (SELECT id FROM people WHERE group_id = groups.id AND guest = 0 ORDER BY seat LIMIT 1);
  CREATE TABLE wanted (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    by_id TEXT REFERENCES people(id) ON DELETE SET NULL,
    words TEXT NOT NULL,
    place TEXT NOT NULL,                 -- where it goes: PLACES in shared/wanted.ts
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,  -- the show it's for, which was on
    seen INTEGER NOT NULL,               -- how far whoever suggested it had got in that, so it can wait for everyone else
    made_at TEXT NOT NULL
  );
  CREATE INDEX wanted_group ON wanted(group_id);
  CREATE TABLE wanted_too (
    wanted_id TEXT NOT NULL REFERENCES wanted(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    PRIMARY KEY (wanted_id, person_id)
  );
  `,
  `
  -- When the closest guesses for a prize tie, everyone votes on who gets it (questions.ts). tied is who it's between, as a JSON list, and stays
  -- afterwards. vote_by is the last day to vote, and null once that's over.
  ALTER TABLE questions ADD COLUMN tied TEXT;
  ALTER TABLE questions ADD COLUMN vote_by TEXT;
  ALTER TABLE guesses ADD COLUMN vote TEXT REFERENCES people(id) ON DELETE SET NULL;
  -- opened is now 1 for someone who knows what happened and 2 for someone who knows who won too, which only a vote makes two different things.
  UPDATE guesses SET opened = 2 WHERE opened = 1;
  `,
  `
  -- Weekly questions (weekly.ts). A title's setup is JSON, and each question it asks says which of them it is.
  ALTER TABLE titles ADD COLUMN weekly TEXT;
  -- 1 once nobody wants to be reminded to have things drawn for it.
  ALTER TABLE titles ADD COLUMN no_drawings INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE questions ADD COLUMN weekly TEXT;
  ALTER TABLE questions ADD COLUMN yesno INTEGER NOT NULL DEFAULT 0;
  -- 1 when whoever it turns out to be is off the show after.
  ALTER TABLE questions ADD COLUMN leaves INTEGER NOT NULL DEFAULT 0;
  CREATE UNIQUE INDEX questions_weekly ON questions(title_id, locks, weekly) WHERE weekly IS NOT NULL;
  `,
  `
  -- What a group has around everyone's boxes on Now while a show is on (scenery.ts). There's no row until somebody changes it.
  CREATE TABLE scenery (
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    place TEXT NOT NULL,                 -- where the show is: PLACES in shared/scenery.ts
    things TEXT NOT NULL,                -- a JSON list
    PRIMARY KEY (group_id, place)
  );
  `,
  `
  -- How the scenery was when something was finished, to visit from History (scenery.ts). Null when there was none.
  ALTER TABLE titles ADD COLUMN scene TEXT;
  -- What was finished before this gets it as it is now.
  UPDATE titles SET scene = (SELECT things FROM scenery s WHERE s.group_id = titles.group_id AND s.place = 'jungle')
    WHERE kind = 'show' AND status IN ('done', 'quit') AND lower(name) LIKE 'outlast%jungle%';
  `,
  `
  -- Which episode a suggestion is from, when it was made after one (wanted.ts).
  ALTER TABLE wanted ADD COLUMN episode INTEGER;
  `,
  `
  -- What somebody has on, from their own calendar (busy.ts). A link is as good as a password to that calendar.
  CREATE TABLE calendars (
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    source TEXT NOT NULL,                -- 'link' or 'phone'
    url TEXT,                            -- the link, or null for the iPhone app
    events TEXT NOT NULL,                -- JSON: when, and for a link what
    read_at TEXT NOT NULL,
    failed INTEGER NOT NULL DEFAULT 0,   -- 1 when the link couldn't be read last time
    PRIMARY KEY (person_id, source)
  );
  `,
  `
  -- What each person has seen being unveiled on Now (unveil.ts). Until there's a row, what's on is still covered up for them.
  CREATE TABLE unveiled (
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    place TEXT NOT NULL,                 -- where it is: PLACES in shared/scenery.ts, or '' while it only has its picture
    things TEXT NOT NULL,                -- JSON: the ids of what was there by then
    PRIMARY KEY (person_id, title_id, place)
  );
  -- What was on before this has been seen by everyone already, with what was there.
  INSERT INTO unveiled (person_id, title_id, place, things)
    SELECT p.id, t.id, CASE WHEN jungle THEN 'jungle' ELSE '' END,
      CASE WHEN jungle THEN (SELECT json_group_array(j.value ->> 'id')
        FROM json_each(COALESCE((SELECT s.things FROM scenery s WHERE s.group_id = t.group_id AND s.place = 'jungle'), '[{"id":"crab-tree"},{"id":"lean-to"},{"id":"canoe"},{"id":"campfire"}]')) j
        WHERE t.watched >= 5 OR j.value ->> 'id' NOT IN ('crab-tree', 'canoe')) ELSE '[]' END
    FROM (SELECT *, kind = 'show' AND lower(name) LIKE 'outlast%jungle%' AS jungle FROM titles WHERE status = 'now') t JOIN people p ON p.group_id = t.group_id AND p.guest = 0;
  `,
  `
  -- Somebody who was voted off the island with the scroll (exile.ts), and which win was spent on that. When it's over is worked out from the nights.
  CREATE TABLE exiles (
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    by_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    who_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    upto INTEGER NOT NULL,               -- how many episodes the group will have seen after the night it was done on
    at TEXT NOT NULL,
    PRIMARY KEY (question_id, by_id)
  );
  `,
  `
  -- What a group has picked to be behind the scenery in each place (scenery.ts). It isn't with the things, because a row there also says that somebody has
  -- changed those. There's no row until somebody picks one.
  CREATE TABLE backgrounds (
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    place TEXT NOT NULL,                 -- where it is: PLACES in shared/scenery.ts
    background TEXT NOT NULL,            -- BACKGROUNDS in shared/scenery.ts
    PRIMARY KEY (group_id, place)
  );
  -- The one that was there when something was finished. Null when nobody had picked one.
  ALTER TABLE titles ADD COLUMN scene_background TEXT;
  `,
  `
  -- The light somebody picked for the scenery (LIGHTS in shared/daylight.ts), and until when it lasts. Without one, or after that, it goes by the clock.
  ALTER TABLE groups ADD COLUMN light TEXT;
  ALTER TABLE groups ADD COLUMN light_until TEXT;
  -- The one there was when something was finished. Null for what was finished before there was any but day.
  ALTER TABLE titles ADD COLUMN scene_light TEXT;
  `,
  `
  -- What it's a reply to. Null for what isn't one, and once that has been taken back.
  ALTER TABLE said ADD COLUMN re_id TEXT REFERENCES said(id) ON DELETE SET NULL;
  CREATE INDEX said_re ON said(re_id) WHERE re_id IS NOT NULL;
  -- When it was sent, in milliseconds, whatever minute of the show it's at. Null for what was said before this was kept.
  ALTER TABLE said ADD COLUMN sent_at INTEGER;
  -- Other words for something, from the minute they were changed: shared/talk.ts. Like a reaction, because someone whose TV is behind still has the words
  -- from before.
  CREATE TABLE edits (
    id TEXT PRIMARY KEY,
    said_id TEXT NOT NULL REFERENCES said(id) ON DELETE CASCADE,
    at INTEGER NOT NULL,                 -- where their TV was, like said.at
    words TEXT NOT NULL
  );
  CREATE INDEX edits_of ON edits(said_id, at);
  -- When each person last had what's said after the end open, for how much of it is new. Episode 0 is a movie's.
  CREATE TABLE caught_up (
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    episode INTEGER NOT NULL,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    at INTEGER NOT NULL,
    PRIMARY KEY (title_id, episode, person_id)
  );
  `,

  `
  -- What a link in something that was said goes to: previews.ts. \`w\` and \`h\` are its picture's, and null without one.
  CREATE TABLE previews (
    said_id TEXT PRIMARY KEY REFERENCES said(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    site TEXT NOT NULL,
    w INTEGER,
    h INTEGER
  );
  `,

  `
  -- What somebody is notified of from the chat, once they could read it there: pings.ts. Each row goes as that's settled.
  CREATE TABLE pings (
    said_id TEXT NOT NULL REFERENCES said(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    PRIMARY KEY (said_id, person_id)
  );
  CREATE INDEX pings_person ON pings (person_id);
  ALTER TABLE people ADD COLUMN ping_replies INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE people ADD COLUMN ping_after INTEGER NOT NULL DEFAULT 1;

  -- The iPhone apps that have notifications on, by the address Apple gave each. \`test\` is as it is for cards.
  CREATE TABLE iphones (
    token TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    test INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX iphones_person ON iphones (person_id);
  `,

  `
  -- What somebody says about something in one line, and their favorite episode of it. They go with their rating, so they're hidden wherever that is.
  ALTER TABLE ratings ADD COLUMN line TEXT NOT NULL DEFAULT '';
  ALTER TABLE ratings ADD COLUMN favorite INTEGER;
  -- Why whoever added it did.
  ALTER TABLE titles ADD COLUMN why TEXT NOT NULL DEFAULT '';
  `,

  `
  -- The episodes somebody gave a heart, as many as they like, in place of one favorite. \`favorite\` isn't read or written anymore.
  ALTER TABLE ratings ADD COLUMN hearts TEXT NOT NULL DEFAULT '[]';
  UPDATE ratings SET hearts = json_array(favorite) WHERE favorite IS NOT NULL;
  `,

  `
  -- titles.status can be aside: on, but not the one up front (actions.ts). This is the month somebody said it's back ('2027-02'), for one that's
  -- waiting on new episodes.
  ALTER TABLE titles ADD COLUMN back_on TEXT;
  `,

  `
  -- The stickers a group has put on a show's picture (stickers.ts), the ones on top last.
  CREATE TABLE stickers (
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    id TEXT NOT NULL,                    -- made up on the phone it was put there from
    picture TEXT NOT NULL,               -- the picture's address. Every season of a show has the same one
    sticker TEXT NOT NULL,               -- STICKERS in shared/stickers.ts
    color TEXT NOT NULL,
    x REAL NOT NULL,                     -- where its middle is, and how wide it is, as parts of the picture
    y REAL NOT NULL,
    wide REAL NOT NULL,
    turn REAL NOT NULL,
    flip INTEGER NOT NULL,
    by_id TEXT REFERENCES people(id) ON DELETE SET NULL,
    gone_at TEXT,                        -- when it was removed. It's kept for a day, for Undo
    UNIQUE (group_id, id)
  );
  `,
  // A round the vote settled by itself.
  `ALTER TABLE rounds ADD COLUMN by_vote INTEGER NOT NULL DEFAULT 0;`,
  // A question about a whole season, which nobody is asked to settle before it's over (questions.ts). A show's prize was always one.
  `ALTER TABLE questions ADD COLUMN season INTEGER NOT NULL DEFAULT 0;
  UPDATE questions SET season = 1 WHERE prize = 1 AND title_id IN (SELECT id FROM titles WHERE kind = 'show');`,
  `
  -- What kind of answer a question takes (shared/questions.ts), which says what a yes or no is too. Null for answers somebody typed.
  ALTER TABLE questions ADD COLUMN kind TEXT;
  -- How long it is, when what's asked is when something happens and that's known.
  ALTER TABLE questions ADD COLUMN minutes INTEGER;
  -- What happened, and what somebody guessed, in their own words. answer and picks are empty lists beside it.
  ALTER TABLE questions ADD COLUMN wrote TEXT;
  ALTER TABLE guesses ADD COLUMN wrote TEXT;
  -- The minute somebody marked while it was on, for a question about when something happens.
  ALTER TABLE guesses ADD COLUMN marked INTEGER;
  UPDATE questions SET kind = 'yesno' WHERE yesno = 1;
  ALTER TABLE questions DROP COLUMN yesno;
  -- Naming one person is enough now, in what nobody has said the answer to. One where somebody has named two stays as it was.
  UPDATE questions SET kind = CASE leaves WHEN 1 THEN 'leaves' ELSE 'person' END, one = 1
    WHERE weekly IS NOT NULL AND kind IS NULL AND answer IS NULL AND NOT EXISTS (SELECT 1 FROM guesses g WHERE g.question_id = questions.id AND json_array_length(g.picks) > 1);
  `,
  // Somebody tapped Take a break, so it's under On hiatus on Now (views.ts).
  `ALTER TABLE titles ADD COLUMN on_break INTEGER NOT NULL DEFAULT 0;`,
  `
  -- What a message's email shows a picture and a date of, and its shorter words beside them (notices.ts). No references, because a message about a date
  -- that's been called off is lined up after it's gone.
  ALTER TABLE notices ADD COLUMN title_id TEXT;
  ALTER TABLE notices ADD COLUMN on_night TEXT;
  ALTER TABLE notices ADD COLUMN heading TEXT;
  ALTER TABLE notices ADD COLUMN short TEXT;
  `,
  `
  -- When the group was through with something they'd had on together (places.ts), which says how far everyone's TV was then. A home that was behind is done
  -- once its own gets that far. Episode 0 is a movie, as in places.
  CREATE TABLE overs (
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    episode INTEGER NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (title_id, episode)
  );
  -- A message that couldn't be sent waits until this before it's tried again (notices.ts). One that's only for notifications never goes by email.
  ALTER TABLE notices ADD COLUMN next_at TEXT;
  ALTER TABLE notices ADD COLUMN push_only INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- The episode that back_on is the day of comes out soon after the one before it, as they do every week, so it isn't back from anything (back.ts).
  ALTER TABLE titles ADD COLUMN back_weekly INTEGER NOT NULL DEFAULT 0;
  -- What a date is called in somebody's calendar, when it took the place of another one that may be in there (calendar.ts). Null is its own id.
  ALTER TABLE nights ADD COLUMN calendar_id TEXT;
  `,
  `
  -- When somebody's turn to pick began, for how long they've had. Null is since the vote opened.
  ALTER TABLE rounds ADD COLUMN turn_at TEXT;
  -- How it was right before it was finished, as JSON, to put it back when that was a mistake (putBack in actions.ts).
  ALTER TABLE titles ADD COLUMN ended_from TEXT;
  `,
];

/** Far more than there are, unless one with a list in it turns up in every length. */
const MOST_KEPT = 1000;
export function openDb(path: string): DB {
  const db = new DatabaseSync(path), prepare = db.prepare.bind(db), kept = new Map<string, StatementSync>();
  // Reading what was asked takes longer than answering it, and one page asks the same few things about everything in History.
  db.prepare = (sql: string) => {
    let s = kept.get(sql);
    if (!s) {
      if (kept.size >= MOST_KEPT) kept.clear();
      kept.set(sql, (s = prepare(sql)));
    }
    return s;
  };
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    tx(db, () => {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
  return db;
}

/** Runs fn in one write transaction. node:sqlite is synchronous, so nothing else interleaves. Inside one already, fn joins it. */
export function tx<T>(db: DB, fn: () => T): T {
  if (db.isTransaction) return fn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export const newId = () => randomBytes(12).toString("base64url");
/** For links and device keys, which are as good as a password. */
export const newKey = () => randomBytes(24).toString("base64url");
export const hash = (key: string) => createHash("sha256").update(key).digest("base64url");
