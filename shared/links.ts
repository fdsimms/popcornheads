// Links in what someone says. A pasted address is often longer than anything anyone would type, so each one counts as only a few characters.

/** How much a link counts toward the most that can be said (`mostWords`, talk.ts), however long it is. */
const COUNTS_AS = 23;
/** The most that's ever sent, links written out. */
export const MOST_SENT = 2000;

/** One run of what was said: words, or a link with where it goes. */
export interface Part {
  text: string;
  href?: string;
}
/** An address with "https://" or "www." in front. Anything less is too easy to mistake for two sentences with no space between them. */
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;

/** A full stop or a bracket around a link isn't part of it, unless the bracket opens inside it, as on Wikipedia. */
function trimmed(link: string): string {
  let out = link;
  for (;;) {
    const next = out.replace(/[.,!?;:'’”\]}]+$/, "");
    const open = next.split("(").length, shut = next.split(")").length;
    const cut = next.endsWith(")") && shut > open ? next.slice(0, -1) : next;
    if (cut === out) return out;
    out = cut;
  }
}

export function parts(words: string): Part[] {
  const out: Part[] = [];
  let from = 0;
  for (const m of words.matchAll(LINK)) {
    const text = trimmed(m[0]);
    const href = /^www\./i.test(text) ? `https://${text}` : text;
    if (!URL.canParse(href) || !new URL(href).hostname.includes(".")) continue;
    if (m.index > from) out.push({ text: words.slice(from, m.index) });
    out.push({ text, href });
    from = m.index + text.length;
  }
  if (from < words.length) out.push({ text: words.slice(from) });
  return out;
}

/** Where the first link in it goes. */
export const firstLink = (words: string) => parts(words).find((p) => p.href)?.href;
/** What's left to read once the first link is shown as what it goes to. One in the middle of a sentence is part of it, so that one stays. */
export function besideLink(words: string): string {
  const all = parts(words), at = all.findIndex((p) => p.href);
  return at === 0 || at === all.length - 1 ? all.filter((_, i) => i !== at).map((p) => p.text).join("").trim() : words;
}
export const hasLink = (words: string) => parts(words).some((p) => p.href);
/** Whether there's more of it than `most`. */
export const tooLong = (words: string, most: number) => words.length > MOST_SENT || parts(words).reduce((n, p) => n + (p.href ? Math.min(p.text.length, COUNTS_AS) : p.text.length), 0) > most;

const SHOWN = 34;
/** A link as it's shown: without "https://" or "www.", and cut off when it's long. */
export function shortLink(link: string): string {
  const bare = link.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
  return bare.length > SHOWN ? `${bare.slice(0, SHOWN - 1)}…` : bare;
}
