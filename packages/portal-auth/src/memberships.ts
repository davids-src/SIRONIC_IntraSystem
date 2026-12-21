/**
 * Partner memberships of a portal account (T-28): one account per e-mail, many partners.
 * Pure helpers — no DB access — shared by the API, the migration and the tests.
 */
import type { IPortalMembership } from "./models";

export type MembershipSource = {
  partnerek?: IPortalMembership[] | null;
  partnerId?: string | null;
  partnerNev?: string | null;
  rolak?: string[] | null;
  isActive?: boolean | null;
};

/** The memberships of an account; falls back to the legacy single-partner fields. */
export function membershipsOf(u: MembershipSource): IPortalMembership[] {
  if (u.partnerek && u.partnerek.length > 0) return u.partnerek;
  if (!u.partnerId) return [];
  return [
    {
      partnerId: u.partnerId,
      partnerNev: u.partnerNev ?? "",
      rolak: u.rolak ?? [],
      isActive: u.isActive !== false,
    },
  ];
}

export function membershipOf(
  u: MembershipSource,
  partnerId: string,
): IPortalMembership | undefined {
  return membershipsOf(u).find((m) => m.partnerId === partnerId);
}

/**
 * Mongo filter for "accounts that belong to this partner (optionally with these membership
 * fields)", for both the new `partnerek` form and a not yet migrated legacy row.
 */
export function memberFilter(
  partnerId: string,
  extra: Partial<Pick<IPortalMembership, "isActive">> & { rolak?: string } = {},
): Record<string, unknown> {
  const elem = { partnerId, ...extra };
  return {
    $or: [
      { partnerek: { $elemMatch: elem } },
      { ...elem, "partnerek.0": { $exists: false } },
    ],
  };
}

/** What the migration writes for an account that has no `partnerek` yet; null when nothing to do. */
export function planMembershipMigration(
  u: MembershipSource,
): IPortalMembership[] | null {
  if (u.partnerek && u.partnerek.length > 0) return null;
  const legacy = membershipsOf(u);
  return legacy.length > 0 ? legacy : null;
}
