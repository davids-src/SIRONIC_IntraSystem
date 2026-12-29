import type { PortalMenu } from "@erp/partner/client";
import type { PortalIdentity, PortalPermission } from "@erp/portal-auth";
import { PORTAL_PERMISSIONS } from "@erp/portal-auth/constants";

/**
 * The viewer every facade call of this app receives. It is a structural superset of the
 * `NezoPortal` of projekt / szerviz / bizonylat / deployments, so one object satisfies all of them.
 * Built ONLY from a verified portal identity (see `portal-nezo.ts`) — never from request input.
 */
export type PortalNezo = Readonly<{
  kind: "portal";
  partnerId: string;
  portalUserId: string;
  partnerAdmin: boolean;
  /** Display / audit data (not used for scoping). */
  partnerNev: string;
  nev: string;
  email: string;
  permissions: readonly string[];
  /** Menus switched off for the partner on its ERP page. */
  tiltottMenuk: readonly PortalMenu[];
}>;

/** Permissions that are lost together with a switched-off menu. */
const MENU_JOGOK: Partial<Record<PortalMenu, string[]>> = {
  menu_tickets: [PORTAL_PERMISSIONS.ticketCreate, PORTAL_PERMISSIONS.ticketComment],
  menu_completion_certificates: [PORTAL_PERMISSIONS.certificateDecide],
  menu_team: [PORTAL_PERMISSIONS.usersManage],
  menu_deployments: [PORTAL_PERMISSIONS.accessManage],
};

export function buildPortalNezo(
  identity: PortalIdentity,
  tiltottMenuk: readonly PortalMenu[] = [],
): PortalNezo {
  const tiltott = tiltottMenuk.flatMap((m) => MENU_JOGOK[m] ?? []);
  return Object.freeze({
    kind: "portal" as const,
    partnerId: identity.partnerId,
    portalUserId: identity.portalUserId,
    partnerAdmin: identity.partnerAdmin,
    partnerNev: identity.partnerNev,
    nev: identity.name,
    email: identity.email,
    permissions: Object.freeze(identity.permissions.filter((p) => !tiltott.includes(p))),
    tiltottMenuk: Object.freeze([...tiltottMenuk]),
  });
}

export function lathato(nezo: PortalNezo, menu: PortalMenu): boolean {
  return !nezo.tiltottMenuk.includes(menu);
}

export function can(nezo: PortalNezo, permission: PortalPermission): boolean {
  return nezo.permissions.includes(permission);
}
