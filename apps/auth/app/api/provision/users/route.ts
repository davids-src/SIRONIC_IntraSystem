// ERP → auth: make sure these people have an account, and invite the new ones to set a password.
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  connectAuthDb,
  ensureProvisionedAccount,
  markInvited,
} from "@crm/auth-core/server";
import { sendPasswordMail } from "@/lib/password-mail";

const bodySchema = z.object({
  users: z
    .array(
      z.object({
        email: z.string().email(),
        displayName: z.string().max(200).nullish(),
        /** bcrypt hash of the person's partner portal password. */
        passwordHash: z.string().max(100).nullish(),
        invite: z.boolean().optional(),
      }),
    )
    .max(500),
});

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const expected = process.env.AUTH_PROVISION_TOKEN?.trim();
  // Not configured (or too weak to be a machine secret) → the endpoint does not exist.
  if (!expected || expected.length < 32) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!timingSafeEqual(digest(given), digest(expected))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 422 });
  }
  await connectAuthDb();
  const users = [];
  for (const u of parsed.data.users) {
    const account = await ensureProvisionedAccount(u.email, u.displayName ?? null, {
      portalPasswordHash: u.passwordHash,
      invite: u.invite,
    });
    let invited = false;
    let inviteFailed = false;
    if (account.inviteToken) {
      try {
        await sendPasswordMail(account.email, account.inviteToken, "invite");
        await markInvited(account.id);
        invited = true;
      } catch (e) {
        // Not marked as invited: the next sync tries again.
        console.error(e);
        inviteFailed = true;
      }
    }
    users.push({
      email: account.email,
      id: account.id,
      created: account.created,
      invited,
      inviteFailed,
    });
  }
  return NextResponse.json({ users });
}
