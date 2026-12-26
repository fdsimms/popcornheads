# Popcornheads

For a group of friends in different homes who watch one season, or play one game, at a time. It answers the two questions that
come up at every finale: what's next, and when.

- **Now**: what you're on, how far you are, the next night, and who's in.
- **Shelf**: ideas anyone can add at any time, and new seasons and sequels of what you've finished.
- **Voting** opens by itself with one night left. Everyone says "Want to", "Fine with it", "Rather not" or "Veto it" to each idea.
  A veto, or two "Rather not"s, takes it off this time, and it stays on the shelf. Nobody sees who voted for what.
- **Picking** goes round the group, a different household each time. A household is the people who watch in the same room. The picker chooses from what's left, and everyone hears right away.
- **The finale**: rate it from 1 to 5. You see the others' ratings once you've given yours.
- **Nights**: say which ones you can make, and the first that works for everyone gets set.
- **One night**: movies and anything else that's one night are ideas too, voted on with the rest, and so are games said to take one.
  When someone can't make it, the others can do one of these instead, and what you're watching waits.
- **Who can watch it**: each household says which streaming services it has, and an idea says when somebody doesn't have the one it's on.
  For a game, everyone says whether they have it, and on what.
- **History**: everything you've finished, with everyone's ratings. Paste a list to add years of it at once: each name is looked up, and any
  that could be more than one thing waits for you to say which.
- **Popcorn**: on Now, pull a piece off anyone's box and throw it. When it hits someone, it hits them too the next time they open the app.

There are no passwords. One person starts the group and sends the invite link, and everyone else adds themselves: their name, the popcorn box
that stands for them, and who they watch with. Up to eight people.

Messages (a vote is open, someone picked, a night is set, a new season is out, tonight at 8:30) go out as notifications on devices that
have them on, otherwise by email. Nights are also in a calendar anyone in the group can add (Settings).

## Running it

Needs Node 22.18 or later.

```bash
npm install
npm run dev:api      # the server on :8787, emails printed instead of sent
npm run dev:web      # the app at http://localhost:5173
npm run verify       # types, tests, build, git status
```

Without `SETUP_CODE`, anyone who can open the server can start a group. That's fine on your own computer, and refused in production.

## Settings

| Setting | What it's for |
|---|---|
| `WEB_URL` | The address people open. Required in production. |
| `SETUP_CODE` | What you type to start a group. Required in production. |
| `DATABASE_PATH` | The SQLite file. `data/popcornheads.db` unless set. |
| `RESEND_API_KEY`, `MAIL_FROM` | Emails, sent through [Resend](https://resend.com). Without both, none are sent. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Notifications. Without both, Settings doesn't offer them. |
| `LOOKUP_CONTACT` | An address or email told to TVmaze and Wikidata with each lookup, which Wikidata asks of busy apps. Nothing is told unless you set it. |
| `BACKUP_DIR`, `BACKUP_KEEP` | Where the daily copies of the database go, and how many are kept. |
| `PORT` | 8787 unless set. |

## Putting it online

One small server runs everything. `fly.toml` is set up for [Fly.io](https://fly.io), which charges for a machine that's always on.
The app's name there (`popcornheads`) has to be one nobody else on Fly has taken, and `WEB_URL` has to be your address: change both first.

```bash
fly apps create popcornheads
fly volumes create popcornheads_data --region iad --size 1
npx web-push generate-vapid-keys
fly secrets set SETUP_CODE=... RESEND_API_KEY=... VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=...
fly deploy --ha=false
fly certs add popcornheads.frankiesimms.com      # then add the DNS record it shows you
```

Then open the address, tap Start a new group, and send the invite link to the others.

To have every merge to `main` go online by itself, run `fly tokens create deploy` and save the answer as the repository's
`FLY_API_TOKEN` secret (Settings, Secrets and variables, Actions).

On an iPhone, notifications only work from the Home Screen: tap Share, then Add to Home Screen, and open it from there.
If it asks for a link, make one in Settings in Safari (Another device), copy it, and paste it there.

**Backups** are copies on the same volume as the database, so they help with a mistake, not with losing the volume.

## How it's built

One Node server (`server/`, Hono and Node's own SQLite) answers the API and serves the web app (`web/`, React and Vite). `shared/` has the
rules both use. Nothing on the server is compiled: Node runs the TypeScript as it is.

Shows come from [TVmaze](https://www.tvmaze.com) and games from [Wikidata](https://www.wikidata.org), looked up once a day after 6 AM.
Only the names searched for are sent to them. A page is drawn in the colors of its show's picture, which the server reads once. Volunteers keep both up to date, so a date can be missing or late, games most of all.
Where a show is comes from TVmaze too, and is often the channel it first aired on, so anyone can change it.
