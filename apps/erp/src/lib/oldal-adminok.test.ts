import { describe, expect, it, vi } from "vitest";

vi.mock("@erp/db-core", () => ({ connectDB: vi.fn(), Role: {}, User: {} }));
vi.mock("@erp/infra", () => ({ infraApi: {} }));
vi.mock("@erp/portal-auth", () => ({ listPortalUsers: vi.fn() }));

import { oldalAdminLista } from "./oldal-adminok";

const staff = [
  { email: "staff@sironic.hu", displayName: "Staff" },
  { email: "both@x.hu", displayName: "Both" },
];
const partner = [
  { email: "partner@x.hu", displayName: "Partner" },
  { email: "both@x.hu", displayName: "Both" },
];
const rejtett = (l: ReturnType<typeof oldalAdminLista>) =>
  Object.fromEntries(l.map((a) => [a.email, a.hidden]));

describe("oldalAdminLista", () => {
  it("hides ERP admins, lists the partner's people (also an admin who is one of them)", () => {
    const lista = oldalAdminLista(staff, partner, {
      rejtettTamogatott: true,
      meglevok: [],
    });
    expect(rejtett(lista)).toEqual({
      "partner@x.hu": false,
      "both@x.hu": false,
      "staff@sironic.hu": true,
    });
  });

  it("adds no ERP admin to a site that would list them, but keeps one already there", () => {
    const regi = { rejtettTamogatott: false, meglevok: [] };
    expect(oldalAdminLista(staff, [], regi)).toEqual([]);
    const megvan = {
      rejtettTamogatott: false,
      meglevok: [{ email: "staff@sironic.hu", role: "admin" as const }],
    };
    expect(oldalAdminLista(staff, [], megvan).map((a) => a.email)).toEqual([
      "staff@sironic.hu",
    ]);
  });
});
