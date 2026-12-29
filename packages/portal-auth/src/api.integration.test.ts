import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import { connectDB } from "@erp/db-core";
import {
  acceptPortalInvitation,
  checkPortalToken,
  getPortalIdentity,
  invitePortalUser,
  getPortalPasswordHashes,
  linkPortalOidcIdentity,
  listPortalColleagues,
  listPortalMemberships,
  listPortalUsers,
  sendPortalAccessInvite,
  setPortalUserActive,
  setPortalUserRoles,
  portalLogin,
  requestPortalPasswordReset,
  resetPortalPassword,
  setPortalColleagueActive,
  setPortalColleagueRoles,
} from "./api";
import { PortalToken, PortalUser } from "./models";
import { LOGIN_MAX_FAILED } from "./constants";

let mongo: MongoMemoryServer;
beforeAll(async () => {
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  delete process.env.SMTP_HOST;
  await connectDB();
  await PortalUser.init();
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await PortalUser.init();
});
afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const base = {
  partnerId: "p1",
  partnerNev: "Acme Kft.",
  invitedBy: "staff",
  inviterName: "Admin",
};
const PW = "Titkos-jelszo-123";

/** Invites and returns the raw token (SMTP is off in tests, so the dev link carries it). */
async function invite(email: string, rolak = ["partner-admin"], partnerId = "p1") {
  const r = await invitePortalUser({ ...base, partnerId, email, name: "Teszt", rolak });
  if (!r.ok) throw new Error(r.message);
  const token = r.devLink?.split("token=")[1] ?? "";
  return { id: r.id, token };
}

describe("invitation + set-password", () => {
  it("only stores the token hash; accept sets the password once", async () => {
    const { id, token } = await invite("a@acme.hu");
    expect(token.length).toBeGreaterThan(30);
    const raw = JSON.stringify(await PortalToken.find().lean());
    expect(raw).not.toContain(token);
    expect(await checkPortalToken(token, "invite")).toMatchObject({ email: "a@acme.hu" });

    expect((await portalLogin("a@acme.hu", PW)).ok).toBe(false); // no password yet
    expect((await acceptPortalInvitation(token, "rovid")).ok).toBe(false);
    const ok = await acceptPortalInvitation(token, PW);
    expect(ok.ok).toBe(true);
    expect((await acceptPortalInvitation(token, PW)).ok).toBe(false); // single use
    const login = await portalLogin("A@Acme.hu", PW);
    expect(login.ok && login.identity.portalUserId).toBe(id);
    expect(login.ok && login.identity.partnerAdmin).toBe(true);
  });

  it("refuses a second invitation of a member of the same partner", async () => {
    const { token } = await invite("a@acme.hu");
    await acceptPortalInvitation(token, PW);
    const r = await invitePortalUser({
      ...base,
      email: "a@acme.hu",
      name: "X",
      rolak: ["partner-viewer"],
    });
    expect(r.ok).toBe(false);
  });

  it("rejects unknown roles", async () => {
    const r = await invitePortalUser({
      ...base,
      email: "b@acme.hu",
      name: "B",
      rolak: ["root"],
    });
    expect(r.ok).toBe(false);
  });
});

describe("login", () => {
  it("locks after repeated failures and refuses deactivated users", async () => {
    const { token } = await invite("a@acme.hu");
    await acceptPortalInvitation(token, PW);
    for (let i = 0; i < LOGIN_MAX_FAILED; i++)
      expect((await portalLogin("a@acme.hu", "rossz-jelszo-123")).ok).toBe(false);
    const locked = await portalLogin("a@acme.hu", PW);
    expect(locked).toMatchObject({ ok: false, code: "zarolt" });
    const later = await portalLogin("a@acme.hu", PW, new Date(Date.now() + 16 * 60_000));
    expect(later.ok).toBe(true);

    await PortalUser.updateOne({ email: "a@acme.hu" }, { isActive: false });
    expect((await portalLogin("a@acme.hu", PW)).ok).toBe(false);
    const u = await PortalUser.findOne({ email: "a@acme.hu" });
    expect(await getPortalIdentity(String(u!._id))).toBeNull();
  });

  it("does not reveal whether an account exists", async () => {
    const a = await portalLogin("nincs@acme.hu", PW);
    const { token } = await invite("a@acme.hu");
    await acceptPortalInvitation(token, PW);
    const b = await portalLogin("a@acme.hu", "rossz-jelszo-123");
    expect(a).toEqual(b);
  });
});

describe("password reset", () => {
  it("issues a one-time token for active users and answers ok for unknown ones", async () => {
    const { token } = await invite("a@acme.hu");
    await acceptPortalInvitation(token, PW);
    expect(await requestPortalPasswordReset("nincs@acme.hu")).toEqual({ ok: true });
    await requestPortalPasswordReset("a@acme.hu");
    // SMTP is off: read the pending token's presence only; craft a known one for the flow.
    const pending = await PortalToken.findOne({ purpose: "reset" });
    expect(pending).not.toBeNull();
    const { createHash } = await import("node:crypto");
    const known = "k".repeat(43);
    await PortalToken.updateOne(
      { _id: pending!._id },
      { tokenHash: createHash("sha256").update(known).digest("hex") },
    );
    expect((await resetPortalPassword(known, "Uj-jelszo-12345")).ok).toBe(true);
    expect((await resetPortalPassword(known, "Masik-jelszo-123")).ok).toBe(false);
    expect((await portalLogin("a@acme.hu", "Uj-jelszo-12345")).ok).toBe(true);
    expect((await portalLogin("a@acme.hu", PW)).ok).toBe(false);
  });
});

describe("colleague management is scoped by the caller's partner", () => {
  it("cannot touch another partner's users; last admin is protected", async () => {
    const a = await invite("a@acme.hu");
    const b = await invite("b@acme.hu", ["partner-viewer"]);
    const other = await invite("x@other.hu", ["partner-admin"], "p2");
    expect((await listPortalColleagues("p1")).map((c) => c.email).sort()).toEqual([
      "a@acme.hu",
      "b@acme.hu",
    ]);
    expect((await setPortalColleagueActive("p1", a.id, other.id, false)).ok).toBe(false);
    expect(
      (await setPortalColleagueRoles("p1", a.id, other.id, ["partner-viewer"])).ok,
    ).toBe(false);
    expect((await setPortalColleagueActive("p1", a.id, a.id, false)).ok).toBe(false);
    expect((await setPortalColleagueRoles("p1", a.id, a.id, ["partner-viewer"])).ok).toBe(
      false,
    );
    expect((await setPortalColleagueRoles("p1", a.id, b.id, ["partner-admin"])).ok).toBe(
      true,
    );
    expect((await setPortalColleagueActive("p1", a.id, b.id, false)).ok).toBe(true);
  });
});

describe("staff management", () => {
  const carried = (passwordHash: string, email = "regi@acme.hu") =>
    PortalUser.create({
      email,
      name: "Átvett",
      partnerId: "p1",
      partnerNev: "Acme Kft.",
      rolak: ["partner-viewer"],
      passwordHash,
      isActive: false,
    });

  it("activates a carried-over account with its old password", async () => {
    const u = await carried(await bcrypt.hash(PW, 4));
    expect((await portalLogin("regi@acme.hu", PW)).ok).toBe(false);
    expect(await setPortalUserActive("masik", String(u._id), true)).toMatchObject({
      ok: false,
    });
    expect((await setPortalUserActive("p1", String(u._id), true)).ok).toBe(true);
    expect((await portalLogin("regi@acme.hu", PW)).ok).toBe(true);
  });

  it("treats a legacy placeholder as no password: only the invitation opens it", async () => {
    const u = await carried("PENDING_INVITE");
    const id = String(u._id);
    expect((await setPortalUserActive("p1", id, true)).ok).toBe(false);
    expect((await sendPortalAccessInvite("masik", id, "Admin")).ok).toBe(false);
    const r = await sendPortalAccessInvite("p1", id, "Admin");
    if (!r.ok) throw new Error(r.message);
    expect((await listPortalUsers("p1"))[0]).toMatchObject({
      status: "meghivott",
      hasPassword: false,
      isActive: true,
    });
    const token = r.devLink?.split("token=")[1] ?? "";
    expect((await acceptPortalInvitation(token, PW)).ok).toBe(true);
  });

  it("deactivating kills pending links", async () => {
    const { id, token } = await invite("a@acme.hu");
    expect((await setPortalUserActive("p1", id, true)).ok).toBe(false);
    await PortalUser.updateOne({ _id: id }, { passwordHash: await bcrypt.hash(PW, 4) });
    expect((await setPortalUserActive("p1", id, false)).ok).toBe(true);
    await setPortalUserActive("p1", id, true);
    expect((await acceptPortalInvitation(token, PW)).ok).toBe(false);
  });

  it("sets known roles only, within the partner", async () => {
    const { id } = await invite("a@acme.hu");
    expect((await setPortalUserRoles("p1", id, ["nincs"])).ok).toBe(false);
    expect((await setPortalUserRoles("masik", id, ["partner-viewer"])).ok).toBe(false);
    expect((await setPortalUserRoles("p1", id, ["partner-viewer"])).ok).toBe(true);
    expect((await listPortalUsers())[0].rolak).toEqual(["partner-viewer"]);
  });
});

describe("one e-mail, several partners (T-28)", () => {
  const second = { ...base, partnerId: "p2", partnerNev: "Beta Zrt." };

  async function twoPartners() {
    const { id, token } = await invite("a@acme.hu", ["partner-admin"], "p1");
    await acceptPortalInvitation(token, PW);
    const r = await invitePortalUser({
      ...second,
      email: "A@acme.hu",
      name: "Más név",
      rolak: ["partner-viewer"],
    });
    if (!r.ok) throw new Error(r.message);
    return { id, r };
  }

  it("an invitation for a known e-mail adds a membership, keeping password and name", async () => {
    const { id, r } = await twoPartners();
    expect(r.id).toBe(id);
    expect(r.emailSent).toBe(false); // already has a password: no mail needed
    expect(await PortalUser.countDocuments()).toBe(1);
    const u = await PortalUser.findById(id).lean();
    expect(u?.name).toBe("Teszt");
    expect(u?.partnerek.map((m) => m.partnerId)).toEqual(["p1", "p2"]);
    expect((await listPortalMemberships(id)).map((m) => m.partnerId)).toEqual([
      "p1",
      "p2",
    ]);
  });

  it("the identity is scoped by the ACTIVE partner; a foreign partner cannot be selected", async () => {
    const { id } = await twoPartners();
    const a = await getPortalIdentity(id, "p1");
    const b = await getPortalIdentity(id, "p2");
    expect(a).toMatchObject({ partnerId: "p1", partnerAdmin: true });
    expect(b).toMatchObject({
      partnerId: "p2",
      partnerAdmin: false,
      partnerNev: "Beta Zrt.",
    });
    expect(b?.rolak).toEqual(["partner-viewer"]);
    expect(await getPortalIdentity(id, "p3")).toBeNull();
    expect((await getPortalIdentity(id))?.partnerId).toBe("p1");
  });

  it("colleague lists and edits stay inside the partner they are called for", async () => {
    const { id } = await twoPartners();
    expect((await listPortalColleagues("p1")).map((c) => c.id)).toEqual([id]);
    expect((await listPortalColleagues("p2"))[0]?.rolak).toEqual(["partner-viewer"]);
    // a role change at p2 must not touch the membership at p1
    expect((await setPortalColleagueRoles("p2", "other", id, ["partner-admin"])).ok).toBe(
      true,
    );
    expect((await getPortalIdentity(id, "p1"))?.rolak).toEqual(["partner-admin"]);
    expect((await getPortalIdentity(id, "p2"))?.rolak).toEqual(["partner-admin"]);
    expect((await setPortalColleagueRoles("p3", "x", id, ["partner-viewer"])).ok).toBe(
      false,
    );
  });

  it("deactivating one partner keeps the other usable; the staff list shows the other partners", async () => {
    const { id } = await twoPartners();
    expect((await setPortalUserActive("p2", id, false)).ok).toBe(true);
    expect(await getPortalIdentity(id, "p2")).toBeNull();
    expect(await getPortalIdentity(id, "p1")).not.toBeNull();
    const login = await portalLogin("a@acme.hu", PW);
    expect(login.ok && login.identity.partnerId).toBe("p1");
    const rows = await listPortalUsers("p1");
    expect(rows[0]?.tobbiPartner).toEqual([{ partnerId: "p2", partnerNev: "Beta Zrt." }]);
    expect((await listPortalUsers()).length).toBe(2);
    expect((await setPortalUserActive("p1", id, false)).ok).toBe(true);
    expect((await portalLogin("a@acme.hu", PW)).ok).toBe(false);
  });

  it("reads and edits a not yet migrated single-partner row", async () => {
    const hash = await bcrypt.hash(PW, 4);
    const legacy = await PortalUser.collection.insertOne({
      email: "old@acme.hu",
      name: "Régi",
      partnerId: "p1",
      partnerNev: "Acme Kft.",
      rolak: ["partner-viewer"],
      isActive: true,
      passwordHash: hash,
      failedLoginCount: 0,
    });
    const id = String(legacy.insertedId);
    expect((await portalLogin("old@acme.hu", PW)).ok).toBe(true);
    expect((await listPortalColleagues("p1")).map((c) => c.id)).toEqual([id]);
    expect((await setPortalColleagueRoles("p1", "x", id, ["partner-admin"])).ok).toBe(
      true,
    );
    expect((await getPortalIdentity(id, "p1"))?.rolak).toEqual(["partner-admin"]);
    const u = await PortalUser.findById(id).lean();
    expect(u?.partnerek).toHaveLength(1);
  });
});

describe("SSO login", () => {
  const member = async () => {
    const r = await invitePortalUser({
      ...base,
      email: "sso@x.hu",
      name: "Sso",
      rolak: ["partner-viewer"],
    });
    if (!r.ok) throw new Error(r.message);
    return r.id;
  };
  const link = (sub: string, emailVerified = true, email = "SSO@x.hu") =>
    linkPortalOidcIdentity({ sub, email, emailVerified });

  it("links an invited account by verified e-mail only, then by its subject", async () => {
    const id = await member();
    expect(await link("sub-1", false)).toBeNull();
    expect(await link("sub-1", true, "nobody@x.hu")).toBeNull();
    expect((await link("sub-1"))?.portalUserId).toBe(id);
    expect((await link("sub-1", false, "changed@x.hu"))?.portalUserId).toBe(id);
    expect(await link("sub-2")).toBeNull();
    expect(await PortalUser.countDocuments()).toBe(1);
  });

  it("refuses a deactivated account, and gives no hash for one without a password", async () => {
    const id = await member();
    expect((await getPortalPasswordHashes("p1")).size).toBe(0);
    await setPortalUserActive("p1", id, false);
    expect(await link("sub-1")).toBeNull();
  });
});
