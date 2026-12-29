import { NextResponse } from "next/server";
import { getPortalUrl } from "@erp/portal-auth";
import { SSO_COOKIE, SSO_PATH, ssoBeallitas, ssoKeres } from "@/lib/sso";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = ssoBeallitas();
  if (!cfg) return new NextResponse(null, { status: 404 });
  const { url, cookie } = ssoKeres(cfg);
  const res = NextResponse.redirect(url);
  res.cookies.set(SSO_COOKIE, cookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: getPortalUrl().startsWith("https://"),
    path: SSO_PATH,
    maxAge: 600,
  });
  return res;
}
