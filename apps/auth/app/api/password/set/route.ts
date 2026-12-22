import { NextResponse } from "next/server";
import { z } from "zod";
import {
  connectAuthDb,
  setPasswordWithToken,
  PASSWORD_MIN_LENGTH,
} from "@crm/auth-core/server";

const bodySchema = z.object({
  email: z.string().email(),
  token: z.string().min(1),
  password: z.string().min(PASSWORD_MIN_LENGTH).max(200),
});

export async function POST(req: Request) {
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: `A jelszó legalább ${PASSWORD_MIN_LENGTH} karakter legyen.` },
        { status: 400 },
      );
    }
    const { email, token, password } = parsed.data;
    await connectAuthDb();
    if (!(await setPasswordWithToken(email, token, password))) {
      return NextResponse.json(
        { error: "A link érvénytelen vagy lejárt." },
        { status: 401 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "A jelszó mentése sikertelen." }, { status: 500 });
  }
}
