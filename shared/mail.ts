// A button that opens the email a code went to. A page can't ask which email app somebody uses, so it goes by who the address is with, and
// says nothing for an address that could be read anywhere (a work or school one).

/** What the button opens on: an iPhone or iPad has the apps' own links, and everything else has the website. */
const WITH = [
  { name: "Gmail", of: /^(gmail|googlemail)\.com$/, app: "googlegmail://", web: "https://mail.google.com/" },
  { name: "Outlook", of: /^(outlook|hotmail|live|msn)\.(com|co\.uk|ca|de|es|fr|it)$/, app: "ms-outlook://", web: "https://outlook.live.com/mail/" },
  { name: "Mail", of: /^(icloud|me|mac)\.com$/, app: "message://", web: "https://www.icloud.com/mail/" },
];

/** The button for an address, or nothing when there's no telling where it's read. */
export function mailButton(email: string, iphone: boolean): { label: string; href: string } | null {
  const domain = email.trim().toLowerCase().split("@").pop()!;
  const found = WITH.find((w) => w.of.test(domain));
  return found ? { label: `Open ${found.name}`, href: iphone ? found.app : found.web } : null;
}
