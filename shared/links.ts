/** The page to open for a pasted invite or sign-in link, with or without the message it came in. Null when there's no link in it. */
export function linkIn(text: string): string | null {
  const found = /\/(join|in)\/([\w-]{8,})/.exec(text);
  return found ? `/${found[1]}/${found[2]}` : null;
}
