import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { connectAuthDb } from "../src/connection";
import { PlatformUserModel } from "../src/models/platform-user";
import {
  ensureProvisionedAccount,
  markInvited,
  requestPasswordReset,
  setPasswordWithToken,
} from "../src/account-store";
import { hashPassword, verifyPassword } from "../src/password";

let mongod: MongoMemoryServer;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.AUTH_MONGODB_URI = mongod.getUri();
  await connectAuthDb();
  await PlatformUserModel.init();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

const load = (email: string) =>
  PlatformUserModel.findOne({ email }).lean<{
    password_hash: string | null;
    email_verified_at: Date | null;
  }>();

describe("provisioned accounts", () => {
  it("invites a new account once, and the link sets a password and verifies the address", async () => {
    const first = await ensureProvisionedAccount("New@Partner.hu", "New");
    expect(first).toMatchObject({ email: "new@partner.hu", created: true });
    await markInvited(first.id);

    const again = await ensureProvisionedAccount("new@partner.hu");
    expect(again).toMatchObject({ id: first.id, created: false, inviteToken: null });

    const token = first.inviteToken!;
    expect(await setPasswordWithToken("new@partner.hu", token, "short")).toBe(false);
    expect(await setPasswordWithToken("new@partner.hu", token, "long-enough-1")).toBe(
      true,
    );
    expect(await setPasswordWithToken("new@partner.hu", token, "long-enough-2")).toBe(
      false,
    );

    const user = (await load("new@partner.hu"))!;
    expect(user.email_verified_at).toBeInstanceOf(Date);
    expect(await verifyPassword("long-enough-1", user.password_hash!)).toBe(true);
  });

  it("never invites or resets a disabled account", async () => {
    await PlatformUserModel.create({ email: "off@partner.hu", status: "disabled" });
    expect((await ensureProvisionedAccount("off@partner.hu")).inviteToken).toBeNull();
    expect(await requestPasswordReset("off@partner.hu")).toBeNull();
    expect(await requestPasswordReset("nobody@partner.hu")).toBeNull();
  });

  it("follows the portal password until one is set here", async () => {
    const email = "portal@partner.hu";
    const sync = (portalPasswordHash?: string) =>
      ensureProvisionedAccount(email, null, { portalPasswordHash, invite: false });
    const works = async (pw: string) =>
      verifyPassword(pw, (await load(email))!.password_hash!);

    expect((await sync()).inviteToken).toBeNull();
    await sync("not-a-hash");
    expect((await load(email))!.password_hash).toBeNull();

    await sync(await hashPassword("portal-pass-1"));
    expect(await works("portal-pass-1")).toBe(true);
    expect((await load(email))!.email_verified_at).toBeInstanceOf(Date);
    await sync(await hashPassword("portal-pass-2"));
    expect(await works("portal-pass-2")).toBe(true);

    const token = (await requestPasswordReset(email))!;
    await setPasswordWithToken(email, token, "own-password-1");
    await sync(await hashPassword("portal-pass-3"));
    expect(await works("own-password-1")).toBe(true);
  });

  it("does not issue reset links back to back", async () => {
    await PlatformUserModel.create({ email: "twice@partner.hu" });
    expect(await requestPasswordReset("twice@partner.hu")).not.toBeNull();
    expect(await requestPasswordReset("twice@partner.hu")).toBeNull();
  });
});
