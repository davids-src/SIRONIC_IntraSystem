import * as React from "react";
import { sendEmail } from "@sironic/emails";

function passwordUrl(email: string, token: string): string {
  const url = new URL(
    "/set-password",
    process.env.AUTH_URL || process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3005",
  );
  url.searchParams.set("email", email);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function sendPasswordMail(
  email: string,
  token: string,
  kind: "invite" | "reset",
): Promise<void> {
  const invite = kind === "invite";
  const h = React.createElement;
  await sendEmail({
    to: email,
    subject: invite ? "Sironic fiók: állíts be jelszót" : "Sironic jelszó-visszaállítás",
    template: h(
      "div",
      { style: { fontFamily: "Arial, sans-serif", lineHeight: "1.6", color: "#111827" } },
      h("h2", null, invite ? "Elkészült a Sironic fiókod" : "Új jelszó megadása"),
      h(
        "p",
        null,
        invite
          ? "Ezzel a fiókkal tudsz belépni az oldalad admin felületére. A hivatkozás 7 napig érvényes."
          : "A hivatkozás 1 óráig érvényes.",
      ),
      h("p", null, h("a", { href: passwordUrl(email, token) }, "Jelszó beállítása")),
      h(
        "p",
        { style: { fontSize: "12px", color: "#6b7280" } },
        "Ha a hivatkozás lejárt, a bejelentkezési oldalon az „Elfelejtett jelszó” gombbal kérhetsz újat.",
      ),
    ),
  });
}
