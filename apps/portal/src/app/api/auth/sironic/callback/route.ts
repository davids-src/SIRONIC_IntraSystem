import { NextResponse, type NextRequest } from "next/server";
import {
  getPortalUrl,
  linkPortalOidcIdentity,
  listPortalMemberships,
} from "@erp/portal-auth";
import { startPortalSession } from "@/lib/portal-nezo";
import { SSO_COOKIE, SSO_PATH, ssoAzonositas, ssoBeallitas } from "@/lib/sso";

export const dynamic = "force-dynamic";

const ide = (path: string) => {
  const res = NextResponse.redirect(`${getPortalUrl()}${path}`);
  res.cookies.set(SSO_COOKIE, "", { path: SSO_PATH, maxAge: 0 });
  return res;
};

export async function GET(req: NextRequest) {
  const cfg = ssoBeallitas();
  if (!cfg) return new NextResponse(null, { status: 404 });
  const q = req.nextUrl.searchParams;
  const azonossag = await ssoAzonositas(cfg, {
    code: q.get("code") ?? "",
    state: q.get("state") ?? "",
    cookie: req.cookies.get(SSO_COOKIE)?.value ?? "",
  }).catch((e: unknown) => {
    console.error("[sso]", e);
    return null;
  });
  if (!azonossag) return ide("/login?sso=hiba");
  const identity = await linkPortalOidcIdentity(azonossag);
  if (!identity) return ide("/login?sso=ismeretlen");
  await startPortalSession(identity);
  const partnerek = await listPortalMemberships(identity.portalUserId);
  return ide(partnerek.length > 1 ? "/partnerek" : "/");
}
