import { type FormEvent, useState } from "react";
import { Facts, Field, Send } from "./ui.tsx";
import { NOT_HERE_YET, type Outfit, type Part, nameOf, plainOutfit, sameOutfit } from "../../shared/outfit.ts";
import { codeOf, outfitIn, wearable } from "../../shared/outfitCode.ts";

// Outfit codes, on Make your box: one for what's on, to send to someone, and a place to put in one that somebody sent.

/** `worn` is what they've had on for each part, and `label` what a part is called. `keep` is the button that keeps what's on. */
export function OutfitCode({ on, worn, label, keep, onPick }: { on: Outfit; worn: (part: Part) => readonly string[]; label: (part: Part) => string; keep: string; onPick: (outfit: Outfit) => void }) {
  const [open, setOpen] = useState<"send" | "use" | null>(null);
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState("");
  /** What the last code put on, and what was in it that stayed off. */
  const [put, setPut] = useState<{ outfit: Outfit; left: [label: string, name: string][] } | null>(null);
  const code = codeOf(on);

  const wear = (sent: Outfit) => {
    const { outfit, left } = wearable(sent, worn);
    setPut({ outfit, left: left.map((part) => [label(part), nameOf(part, sent[part])]) });
    if (!sameOutfit(outfit, on)) onPick(outfit);
  };
  const type = (value: string, field: HTMLInputElement) => {
    setWrong("");
    const sent = outfitIn(value);
    if (!sent || sent === "newer") return setText(value);
    // A whole code is enough. Nobody has to find the button too, and the keyboard goes away so they can see it.
    setText(codeOf(sent));
    field.blur();
    wear(sent);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const sent = outfitIn(text);
    if (sent === "newer") setWrong(NOT_HERE_YET);
    else if (sent) wear(sent);
    else setWrong("That isn't an outfit code. Check it and try again.");
  };
  const toggle = (which: "send" | "use") => (setOpen(open === which ? null : which), setText(""), setWrong(""), setPut(null));
  return (
    <>
      <div className="row">
        <button type="button" className="btn" aria-pressed={open === "send"} onClick={() => toggle("send")}>Share this outfit</button>
        <button type="button" className="btn" aria-pressed={open === "use"} onClick={() => toggle("use")}>Use a code</button>
      </div>
      {open === "send" && (
        <div className="note stack">
          <p className="outfit-code">{code}</p>
          <p>Whoever you send this code to can wear the same thing. Their box stays its own color.</p>
          <Send text={`To dress your popcorn box like mine, use this code: ${code}`} label="Send this code" copied="Copied. Paste it into a message." />
        </div>
      )}
      {open === "use" && (
        <form className="note stack" onSubmit={submit}>
          <Field label="Type or paste a code">
            {(id) => <input id={id} value={text} onChange={(e) => type(e.target.value, e.target)} placeholder={`e.g. ${codeOf(plainOutfit(0))}`} maxLength={300} autoFocus autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} required />}
          </Field>
          {wrong && <p className="bad" role="alert">{wrong}</p>}
          {put && sameOutfit(put.outfit, on) && (
            <div className="tight" role="status">
              <p>{!put.left.length ? "It's on." : put.left.length === 1 ? "It's on, except for this. It's put away until there's a show it suits." : "It's on, except for these. They're put away until there's a show they suit."}</p>
              {put.left.length > 0 && <Facts rows={put.left} />}
              <p>Tap {keep} to keep it.</p>
            </div>
          )}
          <button className="btn">Put it on</button>
        </form>
      )}
    </>
  );
}
