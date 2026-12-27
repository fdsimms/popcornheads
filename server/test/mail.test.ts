import { describe, expect, it } from "vitest";
import { mailButton } from "../../shared/mail.ts";

describe("the button that opens somebody's email", () => {
  it("opens the app on an iPhone and the website elsewhere", () => {
    expect(mailButton("cam@gmail.com", true)).toEqual({ label: "Open Gmail", href: "googlegmail://" });
    expect(mailButton("cam@gmail.com", false)).toEqual({ label: "Open Gmail", href: "https://mail.google.com/" });
    expect(mailButton("cam@hotmail.co.uk", true)).toEqual({ label: "Open Outlook", href: "ms-outlook://" });
    expect(mailButton(" Cam@iCloud.com ", true)).toEqual({ label: "Open Mail", href: "message://" });
  });
  it("says nothing for an address that could be read anywhere", () => {
    for (const email of ["cam@example.com", "cam@gmail.com.example.com", "cam@notgmail.com", "gmail.com@example.com", ""]) expect(mailButton(email, true)).toBeNull();
  });
});
