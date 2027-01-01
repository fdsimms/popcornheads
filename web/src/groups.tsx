import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, messageOf } from "./api.ts";
import { useApp, useAppIfIn } from "./app.tsx";
import { useDropdown } from "./dropdown.ts";
import { codeFor } from "./email.tsx";
import { Box } from "./popcorn.tsx";
import { bringPush, canPush } from "./push.ts";
import { A, DEMO, go } from "./route.tsx";
import { ICONS, Icon, Sure } from "./ui.tsx";
import type { Membership, OtherGroup } from "../../shared/types.ts";

// Being in more than one group. A device can be signed in to several, and one of them is open at a time (server/src/keys.ts). Opening another loads
// the page again, so nothing on screen is left over from the last one.

// The last answer, so the arrow by the group's name is there as soon as the next page is.
let seen: { me: string; groups: OtherGroup[] } | null = null;

/** Your other groups, whether or not this device is signed in to them. Null until they're here, and when they can't be loaded, which `failed` is told. A guest has none. */
export function useGroups(failed?: (why: string) => void): OtherGroup[] | null {
  const s = useAppIfIn()?.s, me = s && !s.visit ? s.me.id : null;
  const [groups, setGroups] = useState<OtherGroup[] | null>(seen && seen.me === me ? seen.groups : null);
  const tell = useRef(failed);
  tell.current = failed;
  useEffect(() => {
    if (!me) return;
    let over = false;
    const load = () => api<OtherGroup[]>("GET", "/groups").then((g) => {
      if (over) return;
      seen = { me, groups: g };
      setGroups(g);
      tell.current?.("");
    }, (e) => void (over || tell.current?.(messageOf(e))));
    void load();
    addEventListener("online", load);
    return () => {
      over = true;
      removeEventListener("online", load);
    };
  }, [me]);
  return groups;
}

/** Opens another of your groups. One this device isn't signed in to gets a code by email first. */
function useOpenGroup() {
  const { say } = useApp();
  const [sending, setSending] = useState(false);
  const open = async (g: OtherGroup) => {
    setSending(true);
    try {
      if (g.email) {
        await codeFor(g.email, "/sign-in");
        go(`/sign-in?as=${g.id}`);
      } else {
        await api("POST", "/switch", { person: g.id });
        location.assign("/");
      }
    } catch (e) {
      say(messageOf(e));
      setSending(false);
    }
  };
  return { open, sending };
}

/** The arrow by the group's name, and the list of your groups that opens under it (the owner's choice, 29 December 2026, over a sheet from the
 * bottom). There's nothing to press when you're only in one group: it's `plain` then. */
export function GroupSwitch({ className, label, plain = null, children }: { className: string; label?: string; plain?: ReactNode; children: ReactNode }) {
  const { s } = useApp(), groups = useGroups(), { open, sending } = useOpenGroup();
  const button = useRef<HTMLButtonElement>(null), { at, list, toggle, close } = useDropdown(button);
  if (!groups?.length) return plain;
  const row = (of: Membership, note?: string) => (
    <>
      <Box of={of} size="min(2.2rem, 11vw)" />
      <span className="lines">
        <b>{of.group}</b>
        <span>{of.name}</span>
        {note && <span>{note}</span>}
      </span>
    </>
  );
  return (
    <>
      <button type="button" ref={button} className={className} aria-label={label} aria-expanded={!!at} onClick={toggle}>{children}</button>
      {at && createPortal(
        <div ref={list} className="group-list" style={{ top: at.top, maxHeight: `calc(100dvh - ${at.top + 8}px)`, "--from": `${at.left}px` } as CSSProperties}>
          <button type="button" aria-current="true" onClick={close}>{row({ ...s.people.find((p) => p.id === s.me.id)!, group: s.group.name })}<Icon d={ICONS.check} size={20} /></button>
          {groups.map((g) => <button key={g.id} type="button" disabled={sending} onClick={() => void open(g)}>{row(g, g.email && "Tap to get a code by email")}</button>)}
          <A href="/settings/groups" className="link">Your groups</A>
        </div>,
        at.in,
      )}
    </>
  );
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
export const GroupButton = ({ of, disabled, onClick }: { of: Membership; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="btn tall" disabled={disabled} style={{ justifyContent: "flex-start", gap: "1rem" }} onClick={onClick}>
    <Box of={of} size="2.2rem" />
    <span className="lines" style={{ textAlign: "left", overflowWrap: "anywhere" }}>
      <span>{of.group}</span>
      <span style={{ fontWeight: 400 }}>{of.name}</span>
    </span>
  </button>
);

/** `/settings/groups`: the other groups you're in, on this device or not, and getting into or starting one. */
export function Groups() {
  const { s, say } = useApp();
  const [wrong, setWrong] = useState("");
  const groups = useGroups(setWrong), { open, sending } = useOpenGroup();
  const leaveFor = (doing: Promise<unknown>) => doing.then(() => location.assign("/"), (e) => say(messageOf(e)));
  if (!groups) return wrong ? <p className="bad" role="alert">{wrong}</p> : null;
  const here = groups.filter((g) => !g.email), away = groups.filter((g) => g.email);
  const [these, them, one] = away.length === 1 ? ["this group", "it", "it"] : ["these groups", "them", "one"];
  return (
    <section className="stack">
      {groups.length ? (
        <>
          <p>You're in <b>{s.group.name}</b> now.{here.length > 0 && " Tap another group to switch to it."}</p>
          {here.map((g) => <GroupButton key={g.id} of={g} disabled={sending} onClick={() => void open(g)} />)}
          {away.length > 0 && <p>You're also in {these}, but not signed in to {them} on this device. Tap {one} and we'll email you a code.</p>}
          {away.map((g) => <GroupButton key={g.id} of={g} disabled={sending} onClick={() => void open(g)} />)}
          {(s.pushKey || s.pushApp) && <p>Notifications on this device only come from the group you're in now. Messages from the others go to your email, unless you've turned those off there.</p>}
        </>
      ) : (
        <>
          <p>You can be in more than one, and switch between them here.</p>
          {s.me.email && <p style={{ overflowWrap: "anywhere" }}><b>{s.me.email}</b> is only in this one. If you joined another group with a different email, sign in to it here.</p>}
        </>
      )}
      <A href="/sign-in" className="btn">Sign in to another group</A>
      <A href="/start" className="btn">Start a new group</A>
      {s.people.length > 1 ? (
        <p>To delete {s.group.name}, remove everyone else from it first.</p>
      ) : (
        <Sure ask={`Delete ${s.group.name}`} warn={`Everything in ${s.group.name} is deleted: the shelf, dates, History and what was said during shows. You can't get it back.`} yes="Delete" no="Keep" onYes={() => void leaveFor(api("POST", "/group/delete"))} />
      )}
    </section>
  );
}
