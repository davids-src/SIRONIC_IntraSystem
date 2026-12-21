import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  PORTAL_COOKIE_NAME,
  PORTAL_SESSION_MAX_AGE_SEC,
  getPortalIdentity,
  listPortalMemberships,
  type PortalMembershipInfo,
  getPortalSecret,
  signPortalSession,
  verifyPortalSession,
  type PortalIdentity,
  type PortalPermission,
} from "@erp/portal-auth";
import { partnerApi } from "@erp/partner";
import type { PortalMenu } from "@erp/partner/client";
import { buildPortalNezo, can, lathato, type PortalNezo } from "./nezo";

async function readIdentity(): Promise<PortalIdentity | null> {
  const jar = await cookies();
  const token = jar.get(PORTAL_COOKIE_NAME)?.value;
  const claims = await verifyPortalSession(token, process.env.PORTAL_AUTH_SECRET);
  if (!claims) return null;
  // The DB is the source of truth: deactivation and role changes apply at once, and the
  // partner is taken from the DB row, never from the token alone.
  // The ACTIVE partner is the one in the signed cookie; the DB must confirm the membership.
  return getPortalIdentity(claims.portalUserId, claims.partnerId);
}

/**
 * THE way a page or action obtains its viewer. Derived from the signed session cookie only —
 * never from request params, headers or form fields. Redirects to the login when there is none.
 */
export async function getPortalNezo(): Promise<PortalNezo> {
  const identity = await readIdentity();
  if (!identity) redirect("/login");
  const nezo = buildPortalNezo(identity);
  return buildPortalNezo(identity, await partnerApi.portalTiltottMenuk(nezo));
}

/**
 * Every partner the signed-in account can act for, each with its own viewer — for the
 * overview page. Each viewer is rebuilt from the DB for that partner, so the data of one
 * partner is never read through another partner's viewer.
 */
export async function getPortalNezoOsszes(): Promise<{
  aktiv: PortalNezo;
  partnerek: PortalNezo[];
}> {
  const aktiv = await getPortalNezo();
  const lista = await listPortalMemberships(aktiv.portalUserId);
  const partnerek: PortalNezo[] = [];
  for (const m of lista) {
    if (m.partnerId === aktiv.partnerId) {
      partnerek.push(aktiv);
      continue;
    }
    const identity = await getPortalIdentity(aktiv.portalUserId, m.partnerId);
    if (!identity) continue;
    const nezo = buildPortalNezo(identity);
    partnerek.push(buildPortalNezo(identity, await partnerApi.portalTiltottMenuk(nezo)));
  }
  return { aktiv, partnerek };
}

/** The partners for the header switcher (empty / one entry: no switcher needed). */
export async function getPortalPartnerek(
  portalUserId: string,
): Promise<PortalMembershipInfo[]> {
  return listPortalMemberships(portalUserId);
}

/**
 * Switches the active partner: only to one the account is an active member of (checked
 * against the DB), then re-issues the session cookie.
 */
export async function switchPortalPartner(partnerId: string): Promise<boolean> {
  const current = await readIdentity();
  if (!current) return false;
  const identity = await getPortalIdentity(current.portalUserId, partnerId);
  if (!identity) return false;
  await startPortalSession(identity);
  return true;
}

/** Like `getPortalNezo`, but 404s when the menu is switched off for the partner. */
export async function requirePortalMenu(menu: PortalMenu): Promise<PortalNezo> {
  const nezo = await getPortalNezo();
  if (!lathato(nezo, menu)) notFound();
  return nezo;
}

/** Like `getPortalNezo`, but 404s unless the viewer holds the permission. */
export async function requirePortalPermission(
  permission: PortalPermission,
): Promise<PortalNezo> {
  const nezo = await getPortalNezo();
  if (!can(nezo, permission)) notFound();
  return nezo;
}

/** Non-redirecting variant for pages that behave differently when logged in (login page). */
export async function hasPortalSession(): Promise<boolean> {
  return (await readIdentity()) !== null;
}

function secureCookie(): boolean {
  const url = process.env.PORTAL_URL || process.env.APP_URL || process.env.AUTH_URL || "";
  return url.startsWith("https://");
}

export async function startPortalSession(identity: PortalIdentity): Promise<void> {
  const token = await signPortalSession(
    {
      portalUserId: identity.portalUserId,
      partnerId: identity.partnerId,
      rolak: identity.rolak,
    },
    getPortalSecret(),
  );
  const jar = await cookies();
  jar.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie(),
    path: "/",
    maxAge: PORTAL_SESSION_MAX_AGE_SEC,
  });
}

export async function endPortalSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(PORTAL_COOKIE_NAME);
}
