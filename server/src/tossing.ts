// Phones that have Now open, or Start together before it starts. When someone throws popcorn, the others see it right away. Kept in memory, like
// live.ts. Nothing says who's here: only throwing shows it.

export interface Tossing {
  /** Adds a phone. Call what it answers with once it's gone. */
  join(groupId: string, personId: string, send: (data: string) => void): () => void;
  /** Sends something to every phone in a group but those of whoever did it, who has seen it already. `what` is what one person is sent. */
  tell(groupId: string, by: string, what: (personId: string) => unknown): void;
}

export function createTossing(): Tossing {
  const phones = new Set<{ groupId: string; personId: string; send: (data: string) => void }>();
  return {
    join(groupId, personId, send) {
      const phone = { groupId, personId, send };
      phones.add(phone);
      // Something has to be sent for the phone to hear that it's connected.
      send("null");
      return () => void phones.delete(phone);
    },
    tell(groupId, by, what) {
      for (const p of phones) if (p.groupId === groupId && p.personId !== by) p.send(JSON.stringify(what(p.personId)));
    },
  };
}
