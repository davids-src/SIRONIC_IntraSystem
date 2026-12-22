import { NextResponse } from "next/server";
import { z } from "zod";
import { connectAuthDb, requestPasswordReset } from "@crm/auth-core/server";
import { sendPasswordMail } from "@/lib/password-mail";

const bodySchema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Érvénytelen email cím." }, { status: 400 });
    }
    const email = parsed.data.email.toLowerCase();
    await connectAuthDb();
    const token = await requestPasswordReset(email);
    if (token) await sendPasswordMail(email, token, "reset");
    // Always ok: never reveal whether the email exists.
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Kérés sikertelen." }, { status: 500 });
  }
}
