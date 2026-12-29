import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const exec = (v: unknown) => ({ select: () => ({ exec: async () => v }) });
  return {
    db: {
      connectDB: vi.fn(),
      Role: { findOne: () => exec({ _id: "r" }) },
      User: {
        find: (q: { roleIds?: string }) =>
          exec(
            q.roleIds
              ? [{ email: "staff@sironic.hu", name: "Staff" }]
              : [{ email: "staff@sironic.hu" }],
          ),
      },
    },
    infra: {
      adminCelok: vi.fn(),
      adminKapcsolat: vi.fn(),
      adminKuldes: vi.fn(),
      oldalHozzaferesek: vi.fn(),
      oldalSzinkronRogzit: vi.fn(),
    },
    portal: {
      PORTAL_ROLE_ADMIN: "partner-admin",
      listPortalUsers: vi.fn(),
      getPortalPasswordHashes: vi.fn(),
    },
  };
});
vi.mock("@erp/db-core", () => m.db);
vi.mock("@erp/infra", () => ({ infraApi: m.infra }));
vi.mock("@erp/portal-auth", () => m.portal);

import {
  oldalAdminLista,
  partnerJogosultak,
  szinkronizalOldalAdminok,
} from "./oldal-adminok";

const staff = [
  { email: "staff@sironic.hu", displayName: "Staff" },
  { email: "both@x.hu", displayName: "Both" },
];
const partner = [
  { email: "partner@x.hu", displayName: "Partner", role: "admin" as const },
  { email: "both@x.hu", displayName: "Both", role: "viewer" as const },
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
    // The partner's choice never lowers an ERP admin.
    expect(lista.find((a) => a.email === "both@x.hu")?.role).toBe("admin");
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

const user = (id: string, rolak: string[], status = "aktiv") => ({
  id,
  email: `${id}@x.hu`,
  name: id,
  rolak,
  status,
});
const users = [
  user("fonok", ["partner-admin"]),
  user("adott", ["partner-viewer"]),
  user("nem", ["partner-viewer"]),
  user("tiltott", ["partner-viewer"], "letiltva"),
];
const jogok = [
  { portalUserId: "adott", szerep: "editor" as const },
  { portalUserId: "tiltott", szerep: "admin" as const },
  { portalUserId: "idegen", szerep: "admin" as const },
];

describe("partnerJogosultak", () => {
  it("takes administrators and active grantees of this partner only", () => {
    expect(partnerJogosultak(users, jogok).map((p) => [p.email, p.role])).toEqual([
      ["fonok@x.hu", "admin"],
      ["adott@x.hu", "editor"],
    ]);
  });
});

describe("szinkronizalOldalAdminok", () => {
  const cel = { oldalId: "o1", nev: "Oldal", host: "o.hu", stackId: "s", partnerId: "p" };
  const beallit = () => {
    vi.clearAllMocks();
    process.env.SSO_URL = "https://auth.example";
    process.env.AUTH_PROVISION_TOKEN = "t".repeat(32);
    m.infra.adminCelok.mockResolvedValue([cel]);
    m.infra.adminKapcsolat.mockResolvedValue({
      cel,
      rejtettTamogatott: true,
      meglevok: [],
    });
    m.infra.adminKuldes.mockResolvedValue({ ok: true, uzenet: "" });
    m.infra.oldalHozzaferesek.mockResolvedValue(jogok);
    m.portal.listPortalUsers.mockResolvedValue(users);
    m.portal.getPortalPasswordHashes.mockResolvedValue(
      new Map([
        ["fonok@x.hu", "hash-fonok"],
        ["staff@sironic.hu", "hash-staff"],
      ]),
    );
  };

  it("sends nothing to a site when the grants cannot be read", async () => {
    beallit();
    m.infra.oldalHozzaferesek.mockRejectedValue(new Error("db"));
    const r = await szinkronizalOldalAdminok({}, "test");
    expect(m.infra.adminKuldes).not.toHaveBeenCalled();
    expect(r).toMatchObject({ kesz: 0, hibak: ["Oldal: nem érhető el."] });
  });

  it("carries portal passwords to the accounts, never an ERP user's", async () => {
    beallit();
    const fetch = vi.fn().mockResolvedValue(Response.json({ users: [] }));
    vi.stubGlobal("fetch", fetch);
    await szinkronizalOldalAdminok({}, "test");
    const { users: kert } = JSON.parse(fetch.mock.calls[0]![1].body);
    const byEmail = Object.fromEntries(kert.map((u: { email: string }) => [u.email, u]));
    expect(byEmail["fonok@x.hu"]).toMatchObject({
      passwordHash: "hash-fonok",
      invite: false,
    });
    expect(byEmail["staff@sironic.hu"].passwordHash).toBeUndefined();
    expect(byEmail["staff@sironic.hu"].invite).toBeUndefined();
    expect(Object.keys(byEmail)).not.toContain("nem@x.hu");
    vi.unstubAllGlobals();
  });
});
