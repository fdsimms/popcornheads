import { keepTyping } from "./keyboard.ts";
import { parts, shortLink } from "../../shared/links.ts";

/** What someone said, with each link in it as one that opens outside the chat. */
export const Linked = ({ words }: { words: string }) =>
  parts(words).map((p, i) => (p.href ? <a key={i} className="said-link" href={p.href} target="_blank" rel="noreferrer" onMouseDown={keepTyping}>{shortLink(p.text)}</a> : p.text));
