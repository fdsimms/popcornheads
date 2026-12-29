import { prizeOf, showFor } from "./outfit.ts";
import { hasWay, placeOf } from "./scenery.ts";
import type { Title } from "./types.ts";
import { hasItem } from "./weekly.ts";

// What there is to have drawn for a show, best before a season of it starts (the owner asked for it, 27 December 2026). All of it is drawn by hand when it's
// asked for, so it's a list for one person: whoever has been in the group longest (`isKeeper`, server/src/weekly.ts). They're reminded on Now and by message
// once a show is picked, has a night or is on, and can look at it before that for any show on the shelf (web/src/screens/Drawings.tsx).
//
// Whether something is there is always asked of what draws it, so nothing has to be checked off. The first three only ever come together, as a show's set.
// Another season of a show has all of that already, and its scenery too when it's in the same place.

export const DRAWINGS = {
  set: ["Things to wear", "Hats, faces, clothes, shoes and things to hold"],
  title: ["The title", "The name in letters of its own"],
  scene: ["A scene for who won", "It plays when you find out who guessed right"],
  prize: ["The prize", "An accessory prize for the final winner"],
  place: ["Scenery", "Where this season is, behind everyone on Now"],
  way: ["The reveal", "How the scenery is first shown. Until then a curtain opens"],
  item: ["The item that gets passed around", "Easier once you've seen a few episodes"],
} as const satisfies Record<string, readonly [name: string, what: string]>;
export type Drawing = keyof typeof DRAWINGS;

/** Everything there is to draw for a show, and whether it has been. `passes` is whether something gets passed around every week. Games and movies have none of it. */
export function checklistFor(t: Pick<Title, "kind" | "name">, passes: boolean): { what: Drawing; done: boolean }[] {
  if (t.kind !== "show") return [];
  const show = showFor(t), place = placeOf(t), set = !!show;
  const list: { what: Drawing; done: boolean }[] = [{ what: "set", done: set }, { what: "title", done: set }, { what: "scene", done: set }, { what: "prize", done: !!prizeOf(show) }, { what: "place", done: !!place }, { what: "way", done: hasWay(place) }];
  return passes ? [...list, { what: "item", done: hasItem(show) }] : list;
}
export const missingIn = (list: readonly { what: Drawing; done: boolean }[]) => list.filter((x) => !x.done).map((x) => x.what);
/**
 * Whether it's too soon to ask for one. The prize waits until they're halfway through the season, when there's a better idea of what it should be (the owner's
 * choice, 29 December 2026, over asking before the start with the rest). With no count of episodes there's no halfway, so it's asked for with the rest.
 */
export const tooSoon = (what: Drawing, t: Pick<Title, "episodes" | "watched">) => what === "prize" && !!t.episodes && t.watched * 2 < t.episodes;
/** What's missing that can be asked for now. */
export const toAsk = (list: readonly { what: Drawing; done: boolean }[], t: Pick<Title, "episodes" | "watched">) => missingIn(list).filter((what) => !tooSoon(what, t));
/** What to ask for, to paste to whoever draws them. */
export const askFor = (name: string, missing: readonly Drawing[]) => `Draw these for ${name} in Popcornheads:\n${missing.map((m) => `- ${DRAWINGS[m].join(": ")}`).join("\n")}`;
