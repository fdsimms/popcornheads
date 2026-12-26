// Phones that are looking at Start together keep a connection open, so a pause reaches them right away instead of at their next refresh. Kept in
// memory: there's one server, and a phone connects again by itself after a restart.

export interface Live {
  /** Who is looking at it now. */
  here(groupId: string): string[];
  /** Adds a phone, and tells everyone it's there. Call what it answers with once it's gone. */
  join(groupId: string, personId: string, send: (data: string) => void): () => void;
  /** Sends everyone looking how things are now. */
  tell(groupId: string): void;
}

/** `view` is what a phone is sent. It's the same for everyone in a group, so nothing in it may be one person's own. */
export function createLive(view: (groupId: string) => unknown): Live {
  const groups = new Map<string, Set<{ personId: string; send: (data: string) => void }>>();
  const live: Live = {
    here: (groupId) => [...new Set([...(groups.get(groupId) ?? [])].map((p) => p.personId))],
    join(groupId, personId, send) {
      const phone = { personId, send };
      const phones = groups.get(groupId) ?? new Set();
      groups.set(groupId, phones.add(phone));
      live.tell(groupId);
      return () => {
        if (!phones.delete(phone)) return;
        if (!phones.size && groups.get(groupId) === phones) groups.delete(groupId);
        live.tell(groupId);
      };
    },
    tell(groupId) {
      const phones = groups.get(groupId);
      if (!phones) return;
      const data = JSON.stringify(view(groupId));
      for (const p of phones) p.send(data);
    },
  };
  return live;
}
