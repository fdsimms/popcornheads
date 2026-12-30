/**
 * Your own answer about a night, under everyone's popcornheads. The buttons are stacked, because two side by side each sat under
 * somebody's popcornhead and read as their answer. Once you've answered, your popcornhead says which it is, and all that's left is a
 * small link to say otherwise (the owner's choice, 30 December 2026, over a Yes or No switch, a "Your answer" heading over both buttons,
 * and a big "Can't make it" button under an answer of yes).
 */
export function Answering({ mine, say, busy, yes, no, when }: { mine: boolean | undefined; say: (can: boolean) => void; busy: boolean; yes: string; no: string; /** Which night, where a page has several. */ when?: string }) {
  if (mine === undefined) {
    return (
      <div className="stack" style={{ gap: "0.625rem" }}>
        <button className="btn" disabled={busy} onClick={() => say(true)} aria-label={when && `I can make ${when}`}>{yes}</button>
        <button className="btn" disabled={busy} onClick={() => say(false)} aria-label={when && `I can't make ${when}`}>{no}</button>
      </div>
    );
  }
  const text = mine ? "I can't make it anymore" : "I can make it after all";
  return <button className="link change" disabled={busy} onClick={() => say(!mine)} aria-label={when && `${text}: ${when}`}>{text}</button>;
}
