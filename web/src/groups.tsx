import { useEffect, useState } from "react";
import { api, messageOf } from "./api.ts";
import { useApp } from "./app.tsx";
import { Box } from "./popcorn.tsx";
import { bringPush, canPush } from "./push.ts";
import { A, DEMO } from "./route.tsx";
import { Sure } from "./ui.tsx";
import type { Membership } from "../../shared/types.ts";

// Being in more than one group. A device can be signed in to several, and one of them is open at a time (server/src/keys.ts). Opening another loads
// the page again, so nothing on screen is left over from the last one.

/** The other groups this device is signed in to. Null until they're here. */
export function useGroups(): Membership[] | null {
  const { s } = useApp();
  const [groups, setGroups] = useState<Membership[] | null>(null);
  useEffect(() => void api<Membership[]>("GET", "/groups").then(setGroups, () => setGroups([])), [s.me.id]);
  return groups;
}

/** Notifications on this device are from the group that's open on it. */
export function useBringPush() {
  const { s } = useApp();
  const id = DEMO || s.visit || !canPush(s) ? null : s.me.id;
  useEffect(() => {
    // It's tried again the next time the app opens.
    if (id) void bringPush(id).catch(() => {});
  }, [id]);
}

/** One of your groups, by who you are in it, to pick from a list. */
export const GroupButton = ({ of, onClick }: { of: Membership; onClick: () => void }) => (
  <button type="button" className="btn tall" style={{ justifyContent: "flex-start", gap: "1rem" }} onClick={onClick}>
    <Box of={of} size="2.2rem" />
    <span className="lines" style={{ textAlign: "left", overflowWrap: "anywhere" }}>
      <span>{of.group}</span>
      <span style={{ fontWeight: 400 }}>{of.name}</span>
    </span>
  </button>
);

/** `/settings/groups`: the other groups you're in, and getting into or starting one. */
export function Groups() {
  const { s, say } = useApp();
  const groups = useGroups();
  const leaveFor = (doing: Promise<unknown>) => doing.then(() => location.assign("/"), (e) => say(messageOf(e)));
  if (!groups) return null;
  return (
    <section className="stack">
      {groups.length ? (
        <>
          <p>You're in <b>{s.group.name}</b> now. Tap another group to switch to it.</p>
          {groups.map((g) => <GroupButton key={g.id} of={g} onClick={() => void leaveFor(api("POST", "/switch", { person: g.id }))} />)}
          {(s.pushKey || s.pushApp) && <p>Notifications on this device only come from the group you're in now. Messages from the others go to your email, unless you've turned those off there.</p>}
        </>
      ) : (
        <p>You can be in more than one, and switch between them here.</p>
      )}
      <A href="/sign-in" className="btn">Sign in to another group</A>
      <A href="/start" className="btn">Start a new group</A>
      {s.people.length > 1 ? (
        <p>To delete {s.group.name}, remove everyone else from it first.</p>
      ) : (
        <Sure ask={`Delete ${s.group.name}`} warn={`Everything in ${s.group.name} is deleted: the shelf, nights, History and what was said during shows. You can't get it back.`} yes="Delete it" no="Keep it" onYes={() => void leaveFor(api("POST", "/group/delete"))} />
      )}
    </section>
  );
}
