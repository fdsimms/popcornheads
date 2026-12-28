import { addressOf } from "./api.ts";
import { keepTyping } from "./keyboard.ts";
import { parts, shortLink } from "../../shared/links.ts";
import type { Preview } from "../../shared/talk.ts";
import { Arriving } from "./arriving.tsx";

/** What someone said, with each link in it as one that opens outside the chat. */
export const Linked = ({ words }: { words: string }) =>
  parts(words).map((p, i) => (p.href ? <a key={i} className="said-link" href={p.href} target="_blank" rel="noreferrer" onMouseDown={keepTyping}>{shortLink(p.text)}</a> : p.text));

/** What a link goes to: the page's picture and title, and whose it is. The picture's size is known before it has loaded, so nothing jumps. */
export const LinkCard = ({ of: { line, url, title, site, w, h } }: { of: Preview }) => (
  <a className="link-card" href={url} target="_blank" rel="noreferrer" draggable={false} onMouseDown={keepTyping}>
    {w && h && <Arriving src={addressOf(`/link/${line}`)} alt="" width={w} height={h} style={{ aspectRatio: `${w} / ${h}` }} draggable={false} />}
    <span><b>{title}</b>{site}</span>
  </a>
);
