---
paths:
  - "shared/pictures.ts"
  - "shared/stickers.ts"
  - "server/src/stickers.ts"
  - "web/src/arriving.tsx"
  - "web/src/decorated.tsx"
  - "web/src/decorating.ts"
  - "web/src/stickers.ts"
  - "web/src/screens/Decorate.tsx"
  - "server/test/stickers.test.ts"
---

# Stickers on a show's picture

The owner's idea, 29 December 2026: a mustache on somebody in the picture. What's allowed follows from whose picture it is, so ask before loosening any of the first four.

- **Only a show's picture, from TVmaze** (`pictureOf`): the wide one, or the tall one when TVmaze has no wide one (the owner's choice, 30 December 2026, over no stickers there). Its license lets a picture be used and adapted with credit. TMDB's terms for its API don't allow anything made from its pictures, and IGDB's couldn't be
  confirmed, so movies and games have no pencil.
- **The picture is never changed.** Only which sticker, where, how big and how far turned is saved, and it's drawn on top.
- **It stays in the group.** The people in it are real. So a guest is sent none (`guestState`, `guests.test.ts`), nothing about a sticker goes in a message or a card, and there's no way to save or send the picture with
  them on it.
- **Only the app's own drawings** (`STICKERS`, drawn in `web/src/stickers.ts`), never an upload. One that has shipped is never renamed or taken away, because its id is what's saved.
- **Anyone in the group can change or remove any of them**, and tapping one says who added it. Removing is undone with Undo, which puts back the same one from the same person. What was removed is forgotten after a day.
- **They go with the picture's address, not with the title**, so every season has the same ones and they're there again when a show comes back.
- **Where they are is in parts of the picture**, 0 to 1. `Poster` cuts a picture to fit, so `Decorated` needs its real shape (`onShape`) and the same `object-position` (`--at`, `styles.css`, or `TALL_AT` in `ui.tsx` for a tall picture): change one, change the other. A page that
  shows the tall picture on a wide window in place of the wide one shows no stickers there and no pencil (`deco-swaps`).
- **They're put on in a screen of their own** (`/decorate/:id`; the owner's choice from a mock, 29 December 2026, over the stickers opening under the picture on its card). On a phone the picture is wider than the screen there and slides, because a
  face on a card is too small to hit.
- **What a finger hits is worked out** (`hitBy`, tested), never left to the drawing: at least 44 pixels, and the one that's picked first. The frame around the picked one is never smaller than 96 by 84, or a finger on a small one gets a corner.
- **A change shows at once and is sent when it's let go of**, or half a second after the last tap or key (`useStickers`). Two people can be at it at once, so only the one that changed is sent, never the list.
- **In the demo the picture is the app's own** (`web/public/magnolia-motel.svg`), with nobody real in it. One of them adds a sticker after you have (`stick`, `cast.ts`).
