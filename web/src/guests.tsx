import { useComings } from "./comings.ts";
import { useState } from "react";
import { useApp } from "./app.tsx";
import { Box } from "./popcorn.tsx";
import { DEMO } from "./route.tsx";
import { Send } from "./ui.tsx";
import type { Night, Person } from "../../shared/types.ts";
import { MOST_GUESTS, addDays, dayText, listText, timeText } from "../../shared/rules.ts";

// People who come for one night without being in the group (server/src/guests.ts), as the group sees them. What a guest sees is screens/Guest.tsx.

/**
 * A night's guests, and the way to invite one. Anyone in the group can invite or remove them. It's by itself under everyone's answers, never
 * among the group's boxes (the owner's choice, 27 December 2026). `what` is what's on, and `url` is null once nobody new can be invited.
 */
export function Guests({ night, on, at, guests, url, what, begun }: { night: string; on: string; at: string; guests: Person[]; url: string | null; what: string; begun: boolean }) {
  const { s, act, busy, say } = useApp();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const comings = useComings();
  const day = dayText(on, s.today);
  // Pretend people have no one to send a link to, so the demo comes with a guest.
  const invites = url && !DEMO;
  if (!guests.length && !invites) return null;
  const remove = async (g: Person) => {
    setAsking(null);
    if (await act(`/nights/${night}/guests/remove`, { person: g.id })) say(`${g.name} isn't coming anymore.`);
  };
  return (
    <div ref={comings} className="stack guests" style={{ gap: "0.5rem" }}>
      {guests.map((g) => (
        <div key={g.id} className="stack" style={{ gap: "0.5rem" }}>
          <div className="guest">
            <Box of={g} size="2.6rem" />
            <span className="lines"><b>{g.name}</b><span>{on === s.today ? "Guest today" : "Guest that day"}</span></span>
            {asking !== g.id && <button type="button" className="link" aria-label={`Remove ${g.name}`} onClick={() => setAsking(g.id)}>Remove</button>}
          </div>
          {asking === g.id && (
            <div className="note stack">
              <p>{g.name} won't be able to open this anymore{begun ? `, and what ${g.name} said during it gets deleted` : ""}.</p>
              <p>The link you sent stops working too. Anyone who hasn't used it yet needs a new one.</p>
              <div className="row">
                <button type="button" className="btn main" disabled={busy} onClick={() => void remove(g)}>Remove</button>
                <button type="button" className="btn" onClick={() => setAsking(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      ))}
      {!invites ? null : guests.length >= MOST_GUESTS ? <span>{MOST_GUESTS} guests is the most for one date.</span> : !open ? (
        <button type="button" className="link" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>Invite a guest</button>
      ) : (
        <div className="note stack">
          <div className="tight" style={{ gap: "0.5rem" }}>
            <h3>Invite a guest</h3>
            <p>They can watch and talk with you on {day} without joining the group. The link works through {dayText(addDays(on, 1), s.today)}.</p>
          </div>
          <div className="row">
            <Send text={`Join us for ${what} on ${day} at ${timeText(at)}:`} path={url} label="Send link" copied="Copied. Paste it into a message to them." main />
            <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** For before a night with guests is moved or called off, which they get no message about. Starts with a space, to go after a sentence. */
export const untold = (nights: Night[], today: string) =>
  nights.filter((n) => n.guests.length && !n.begun).map((n) => ` ${listText(n.guests.map((g) => g.name))} ${n.guests.length === 1 ? "is coming as a guest" : "are coming as guests"} on ${dayText(n.on, today)} and won't get a message, so let them know.`).join("");
