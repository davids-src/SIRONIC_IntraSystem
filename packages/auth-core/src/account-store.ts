import { PlatformUserModel } from "./models/platform-user";
import { findOrCreatePlatformUserByEmail } from "./platform-user-store";
import {
  generateVerificationToken,
  hashToken,
  PASSWORD_RESET_TTL_MS,
} from "./magic-link";
import { hashPassword } from "./password";
import { resetLockout } from "./lockout";

export const PASSWORD_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const PASSWORD_MIN_LENGTH = 10;

type AccountLean = {
  _id: unknown;
  email: string;
  display_name: string | null;
  status: string;
  password_hash: string | null;
  password_source?: string | null;
  invited_at: Date | null;
  reset_token_expires: Date | null;
};

const byEmail = (email: string) =>
  PlatformUserModel.findOne({
    email: email.toLowerCase().trim(),
  }).lean<AccountLean | null>();

async function issuePasswordToken(id: unknown, ttlMs: number): Promise<string> {
  const { token, token_hash, expires_at } = generateVerificationToken(ttlMs);
  await PlatformUserModel.updateOne(
    { _id: id },
    { $set: { reset_token_hash: token_hash, reset_token_expires: expires_at } },
  );
  return token;
}

const BCRYPT = /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/;

/**
 * Makes sure an account exists. `portalPasswordHash` (from the partner portal, where the person
 * set it through a mailed link, which also proves the address) is taken over unless the account
 * already has a password of its own. `invite: false` sends no set-password link. `inviteToken` is returned only the first time an active account
 * without a password is seen; the caller mails it and then calls `markInvited`.
 */
export async function ensureProvisionedAccount(
  email: string,
  displayName: string | null = null,
  opts: { portalPasswordHash?: string | null; invite?: boolean } = {},
): Promise<{ id: string; email: string; created: boolean; inviteToken: string | null }> {
  const before = await byEmail(email);
  await findOrCreatePlatformUserByEmail(email, displayName);
  let user = (await byEmail(email))!;
  const hash = opts.portalPasswordHash;
  if (
    hash &&
    BCRYPT.test(hash) &&
    hash !== user.password_hash &&
    user.status === "active" &&
    (!user.password_hash || user.password_source === "portal")
  ) {
    await PlatformUserModel.updateOne(
      { _id: user._id },
      { $set: { password_hash: hash, password_source: "portal", ...resetLockout() } },
    );
    await markEmailVerified(user._id);
    user = (await byEmail(email))!;
  }
  const needsInvite =
    opts.invite !== false &&
    user.status === "active" &&
    !user.password_hash &&
    !user.invited_at;
  return {
    id: String(user._id),
    email: user.email,
    created: !before,
    inviteToken: needsInvite
      ? await issuePasswordToken(user._id, PASSWORD_INVITE_TTL_MS)
      : null,
  };
}

export async function markInvited(id: string): Promise<void> {
  await PlatformUserModel.updateOne({ _id: id }, { $set: { invited_at: new Date() } });
}

/**
 * "Forgot password" link. Null for unknown or inactive accounts, and when a link was issued in
 * the last two minutes (so the public form cannot be used to flood a mailbox).
 */
export async function requestPasswordReset(email: string): Promise<string | null> {
  const user = await byEmail(email);
  if (!user || user.status !== "active") return null;
  const left = (user.reset_token_expires?.getTime() ?? 0) - Date.now();
  if (left <= PASSWORD_RESET_TTL_MS && left > PASSWORD_RESET_TTL_MS - 2 * 60_000)
    return null;
  return issuePasswordToken(user._id, PASSWORD_RESET_TTL_MS);
}

/**
 * Single use. Opening the mailed link proves the address, so it also verifies the e-mail.
 * Deliberately does not sign in: the normal login still applies (second factor included).
 */
export async function setPasswordWithToken(
  email: string,
  token: string,
  password: string,
): Promise<boolean> {
  if (password.length < PASSWORD_MIN_LENGTH) return false;
  const password_hash = await hashPassword(password);
  const user = await PlatformUserModel.findOneAndUpdate(
    {
      email: email.toLowerCase().trim(),
      reset_token_hash: hashToken(token),
      reset_token_expires: { $gt: new Date() },
      status: "active",
    },
    {
      $set: { password_hash, password_source: null, ...resetLockout() },
      $unset: { reset_token_hash: "", reset_token_expires: "" },
    },
    { new: true },
  ).lean<{ _id: unknown } | null>();
  if (!user) return false;
  await markEmailVerified(user._id);
  return true;
}

/** Keeps the date of the first verification. */
export async function markEmailVerified(id: unknown): Promise<void> {
  await PlatformUserModel.updateOne(
    { _id: id, email_verified_at: null },
    { $set: { email_verified_at: new Date() } },
  );
}
