import { describe, expect, it } from "vitest";
import { membershipsOf, memberFilter, planMembershipMigration } from "./memberships";

const legacy = { partnerId: "p1", partnerNev: "Acme", rolak: ["partner-admin"], isActive: true };

describe("memberships", () => {
  it("falls back to the legacy single-partner fields", () => {
    expect(membershipsOf(legacy)).toEqual([
      { partnerId: "p1", partnerNev: "Acme", rolak: ["partner-admin"], isActive: true },
    ]);
    expect(membershipsOf({})).toEqual([]);
  });

  it("prefers partnerek once present", () => {
    const partnerek = [{ partnerId: "p2", partnerNev: "B", rolak: [], isActive: false }];
    expect(membershipsOf({ ...legacy, partnerek })).toEqual(partnerek);
  });

  it("migration plan: legacy rows only, idempotent", () => {
    expect(planMembershipMigration(legacy)).toEqual(membershipsOf(legacy));
    expect(planMembershipMigration({ ...legacy, partnerek: planMembershipMigration(legacy)! })).toBeNull();
    expect(planMembershipMigration({})).toBeNull();
  });

  it("memberFilter matches both forms", () => {
    expect(memberFilter("p1", { isActive: true })).toEqual({
      $or: [
        { partnerek: { $elemMatch: { partnerId: "p1", isActive: true } } },
        { partnerId: "p1", isActive: true, "partnerek.0": { $exists: false } },
      ],
    });
  });
});
