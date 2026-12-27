import { type Ctx, everyone } from "./context.ts";
import { newId } from "./db.ts";
import { HttpError } from "./errors.ts";
import { sceneryOn } from "./scenery.ts";
import { CRABS, type Heard, type Race, SOONEST, isOn, isOver, readSpot, start, waiting } from "../../shared/race.ts";

// Racing down the river to a supply drop (shared/race.ts). It's kept in memory, as who has Now open is (tossing.ts): there's one race for a group at a time, and nothing about it is saved. Whoever is at the river has
// a connection open, which is also what puts them in a race that hasn't started. Nobody gets a message about it. The others only see that somebody is waiting there when they open Now.

/** The canoe is from an episode (`episode`, shared/scenery.ts), so there's only a race for those who've seen it, and nothing says so to anyone else. */
export const canRace = (ctx: Ctx) => !!sceneryOn(ctx)?.offered.includes("canoe");
export function mustRace(ctx: Ctx) {
  if (!canRace(ctx)) throw new HttpError(409, "There's nothing to race to right now.");
}
/** Everyone in the group who can know about it. */
export const racers = (ctx: Ctx): string[] => everyone(ctx).filter((me) => canRace({ ...ctx, me })).map((p) => p.id);

export interface Races {
  /** Who's waiting at the river for a race to start. */
  waiting(groupId: string): string[];
  /** Adds a phone, and its person to the race that's about to start. Call what it answers with once it's gone. */
  join(groupId: string, personId: string, send: (data: string) => void): () => void;
  /** Puts somebody who's at the river in the next race, once the last one is over. */
  again(groupId: string, personId: string): void;
  /** Starts it for everyone who's waiting. Two people tapping it at once is one start. */
  start(groupId: string, personId: string): void;
  /** Tells the others at the river where somebody's canoe is. */
  move(groupId: string, personId: string, said: Record<string, unknown>): void;
  /** Somebody's phone says they've got there, or that a crab has. Whoever the server hears from first was first. */
  got(groupId: string, personId: string, said: Record<string, unknown>): void;
}

interface Phone { personId: string; send: (data: string) => void }
interface At { race: Race; phones: Set<Phone> }

/** `changed` is called when somebody else is waiting at the river, or nobody is anymore, so that Now can say so. */
export function createRaces(now: () => Date, changed: (groupId: string) => void): Races {
  const rivers = new Map<string, At>();
  const time = () => now().getTime();
  const fresh = (crew: string[]) => waiting(Math.floor(Math.random() * 2 ** 31), newId(), crew);
  const there = (at: At, personId: string) => [...at.phones].some((p) => p.personId === personId);
  const tell = (at: At, heard: Heard, but?: string) => {
    const data = JSON.stringify(heard);
    for (const p of at.phones) if (p.personId !== but) p.send(data);
  };
  /** Changes the race and tells everyone at the river, and those on Now when who's waiting has changed. */
  function set(groupId: string, at: At, race: Race) {
    const were = waitingIn(at).join();
    at.race = race;
    tell(at, { race });
    if (waitingIn(at).join() !== were) changed(groupId);
  }
  const waitingIn = ({ race }: At) => (race.startsAt === null ? race.crew : []);
  /** The race somebody is in, or why they can't do that. */
  function mine(groupId: string, personId: string, id: unknown): At {
    const at = rivers.get(groupId);
    if (!at || at.race.id !== id || !at.race.crew.includes(personId)) throw new HttpError(409, "That race is over.");
    return at;
  }
  return {
    waiting: (groupId) => { const at = rivers.get(groupId); return at ? [...waitingIn(at)] : []; },
    join(groupId, personId, send) {
      const phone = { personId, send }, old = rivers.get(groupId);
      if (old) {
        old.phones.add(phone);
        if (old.race.startsAt === null && !old.race.crew.includes(personId)) set(groupId, old, { ...old.race, crew: [...old.race.crew, personId] });
        else send(JSON.stringify({ race: old.race } satisfies Heard));
      } else {
        const at: At = { race: fresh([personId]), phones: new Set([phone]) };
        rivers.set(groupId, at);
        send(JSON.stringify({ race: at.race } satisfies Heard));
        changed(groupId);
      }
      return () => {
        const at = rivers.get(groupId);
        if (!at?.phones.delete(phone) || there(at, personId)) return;
        if (!at.phones.size) {
          rivers.delete(groupId);
          if (at.race.startsAt === null) changed(groupId);
        } else if (at.race.startsAt === null) set(groupId, at, { ...at.race, crew: at.race.crew.filter((id) => id !== personId) });
        // Everyone who was racing has left. Whoever was only watching can have the river.
        else if (isOn(at.race, time()) && !at.race.crew.some((id) => there(at, id))) set(groupId, at, fresh([...new Set([...at.phones].map((p) => p.personId))]));
      };
    },
    again(groupId, personId) {
      const at = rivers.get(groupId);
      if (!at || !there(at, personId)) throw new HttpError(409, "Couldn't get back to the river. Go to Now, then try again.");
      if (at.race.crew.includes(personId) && at.race.startsAt === null) return;
      if (isOn(at.race, time())) throw new HttpError(409, "They're still racing.");
      set(groupId, at, isOver(at.race, time()) ? fresh([personId]) : { ...at.race, crew: [...at.race.crew, personId] });
    },
    start(groupId, personId) {
      const at = rivers.get(groupId);
      if (!at?.race.crew.includes(personId)) throw new HttpError(409, "That race is over.");
      if (at.race.startsAt === null) set(groupId, at, start(at.race, time()));
    },
    move(groupId, personId, said) {
      const at = mine(groupId, personId, said.id), spot = readSpot(said.spot);
      if (!spot) throw new HttpError(400, "Say where the canoe is.");
      if (isOn(at.race, time())) tell(at, { by: personId, spot }, personId);
    },
    got(groupId, personId, said) {
      const at = mine(groupId, personId, said.id), { race } = at;
      // Somebody else was sooner, and this phone hasn't heard yet.
      if (!isOn(race, time())) return;
      const took = (time() - race.startsAt!) / 1000, crab = said.crab;
      if (crab !== undefined && !(race.crabs && Number.isInteger(crab) && CRABS[crab as number])) throw new HttpError(400, "There's no such crab.");
      if (took < SOONEST) throw new HttpError(409, "That's too soon.");
      set(groupId, at, { ...race, got: { by: crab === undefined ? personId : null, crab: (crab as number | undefined) ?? null, took: Math.round(took * 10) / 10 } });
    },
  };
}
