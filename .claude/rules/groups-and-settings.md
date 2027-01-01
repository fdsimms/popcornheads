---
paths:
  - "server/src/addresses.ts"
  - "server/src/codes.ts"
  - "server/src/guests.ts"
  - "server/src/keys.ts"
  - "server/src/mail.ts"
  - "server/src/members.ts"
  - "server/src/notices.ts"
  - "server/src/push.ts"
  - "shared/mail.ts"
  - "web/public/sw.js"
  - "web/src/codes.tsx"
  - "web/src/email.tsx"
  - "web/src/groups.tsx"
  - "web/src/guests.tsx"
  - "web/src/notifications.tsx"
  - "web/src/push.ts"
  - "web/src/settingsParts.tsx"
  - "web/src/welcome.tsx"
  - "web/src/screens/Devices.tsx"
  - "web/src/screens/Guest.tsx"
  - "web/src/screens/Join.tsx"
  - "web/src/screens/Services.tsx"
  - "web/src/screens/Settings*.tsx"
  - "server/test/groups.test.ts"
  - "server/test/guests.test.ts"
  - "server/test/mail.test.ts"
  - "server/test/people.test.ts"
---

# Groups, guests, signing in and Settings

- **Settings is a short list that says how everything is now**, sorted by who a change is for (you, your TV, the group, the app), with those people's popcornheads standing on it, and each row opens a page of
  its own (`web/src/screens/Settings.tsx`, `SettingsPages.tsx`, made from `web/src/settingsParts.tsx`; the owner's choice, 27 December 2026, over rows that open in place, a tab for each of
  you, your TV and the group, and everything open on one long page). So a new setting is a row with what it's set to, under whoever it changes things for, and its page. A red button in the list is only for something
  that needs doing. What's picked from a few things is saved as it's tapped (`useTapped`), and only a form has a Save button. A link to something in Settings goes to its page, never to the list.
- **A household is only the people who say they watch in the same room** (the owner's choice: where someone is doesn't matter, so nobody is asked).
  It has a number and no name, so a sentence about one names the people ("Cam and Dee don't have HBO Max").
- **Everyone in the group adds themselves** from the invite link (`join`, `members.ts`). Nobody makes a place for somebody else, and the others are told.
- **A device can be signed in to several groups, with one open at a time** (`server/src/keys.ts`, `web/src/groups.tsx`). Its cookie has a key for each, the open one
  first, and only `keys.ts` reads or writes it. A connection that stays open is held to the one key it was opened with, or somebody who's removed would go on
  hearing that group through another they're in. Opening another group loads the page again. Anything a device keeps for itself about a group goes under who it's
  for (`keyOf`, `Paste.tsx`), and a link in a message says who it's for (`as`, `notices.ts`), so it opens the group it's about.
- **The group's name opens a list of your groups**, at the top of Now and beside the name in a wide window's bar (`GroupSwitch`, `groups.tsx`; the
  owner's choice, 29 December 2026, a menu under the name over a sheet from the bottom). Someone in one group gets the name alone.
- **Your groups lists every group your email is in, and says which ones this device isn't signed in to** (`elsewhere`, `members.ts`). It used to leave those out, so a
  group started on a phone was missing on a computer with nothing said. Tapping one emails a code rather than opening it, because a device that came in by a
  link has never shown that the email is theirs.
- **An email about one show, game or movie has its picture and name on it, and the date when it's about one** (`titleId` and `onNight` on a `tell`; `ticketFor`,
  `notices.ts`). Give a new message whichever it's about. The page is white and the yellow is in pictures, because Gmail's dark mode recolors everything else
  (`mail.ts`, which has the owner's choice).
- **Notifications come from the group that's open on a device** (`bringPush`, `web/src/push.ts`), so tapping one never opens the wrong group. The others' go to email.
- **Emails can run out: the plan this app is on sends 100 a day, for everybody together.** So 30 of them are kept for codes, or nobody could sign in (`ResendMailer`, `mail.ts`), and what's nice to know but needs
  nobody to do anything, such as that somebody joined, is a notification and never an email (`pushOnly`, `tell`). Somebody who can't get a code is told when to try again. What couldn't be sent is tried again for a day,
  further and further apart (`notices.ts`), unless it was about a night that has begun.
- **Only the last person in a group can delete it** (`deleteGroup`, `members.ts`), so nobody's History goes with somebody else's tap. A new table goes with its group
  by `ON DELETE CASCADE`, and `server/test/groups.test.ts` says so when something is left behind.
- **A guest comes for one night and is never in the group** (`server/src/guests.ts`, the owner's choice, 27 December 2026). They get in with that night's
  link and a name (over signing in with an email, so anyone who has the link can come), and they have only that night: no shelf, votes, History or Settings
  (over letting them look around). They're a row in `people` with `guest` set, so `getPeople` leaves them out, and `thereOn` and `guestsOf` are who's there on a night.
  Count, message or show everyone with `getPeople`, and use `thereOn` only for what happens during a night. A new route refuses a guest unless it's in `FOR_GUESTS` (`app.ts`,
  tested), and what a guest is sent is written out on its own in `guestState` (`views.ts`), never the group's with things taken out.
- **A guest's link lasts through the day after the night, and removing a guest makes a new one**, so whoever else had it can't come either. Anyone in the
  group can invite and remove. A guest gets no messages at all, so whatever moves or calls off a night says to let them know (`tellOfGuests`, `actions.ts`, and
  `untold`, `web/src/guests.tsx`). They're on their own line under everyone's answers, never in the front row of boxes on Now. All of this is the owner's choice, 27 December 2026.
- **An email and its code are the one way in** (`EmailCode`, `web/src/email.tsx`; `codes.ts`), for signing in, joining, starting a group and
  changing an address. It used to take a link made on a device that was already in, which was too confusing. An address is only saved once
  it has given its code. The email has no link, because an iPhone would open it in Safari, never in the Home Screen app, which
  starts signed out and is where notifications work, apart from the iPhone app.
- **For the group, two links still sign someone in** (`/in/:token`), and both wait for a tap, because chat and email apps open links to preview them: the
  button in a message by email, and the one others can make for somebody who joined before signing in took an email and hasn't added theirs.
- **The group's calendar link can be replaced** (Settings, Calendar), because somebody who was removed still has the old one. Everyone has to add the new one after that, so removing somebody only says that it can be done.
