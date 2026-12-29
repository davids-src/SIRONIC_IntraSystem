/**
 * Portal identity facade: login (bcrypt, lockout), invitation + set-password, reset, colleague
 * management. Every colleague operation is scoped by the CALLER's `partnerId`, never by input.
 *
 * SSO: the central IdP (`apps/auth`) authenticates the person, `linkPortalOidcIdentity` maps the
 * identity to an EXISTING, invited PortalUser (`platformUserId` = its `sub`); never creates one.
 * Permissions and `partnerId` always stay local to `portal_users`.
 */
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@erp/db-core";
import { getAppUrl, isSmtpConfigured, sendMail } from "@erp/mail";
import {
  DEFAULT_PORTAL_ROLES,
  INVITE_VALID_DAYS,
  LOGIN_LOCK_MINUTES,
  LOGIN_MAX_FAILED,
  PASSWORD_MIN_LENGTH,
  PORTAL_PERMISSIONS,
  PORTAL_ROLE_ADMIN,
  RESET_VALID_MINUTES,
} from "./constants";
import { membershipOf, membershipsOf, memberFilter } from "./memberships";
import {
  PortalRole,
  PortalToken,
  PortalUser,
  type IPortalMembership,
  type IPortalUser,
  type PortalTokenPurpose,
} from "./models";

export type PortalResult<T = Record<never, never>> =
  ({ ok: true } & T) | { ok: false; message: string; code?: string };

const fail = (message: string, code?: string) => ({ ok: false as const, message, code });

/** What the app derives a viewer (`Nezo`) from. */
export type PortalIdentity = {
  portalUserId: string;
  email: string;
  name: string;
  partnerId: string;
  partnerNev: string;
  rolak: string[];
  permissions: string[];
  partnerAdmin: boolean;
};

/** A partner an account can act for (one entry of the partner switcher / overview). */
export type PortalMembershipInfo = { partnerId: string; partnerNev: string };

export type PortalColleague = {
  id: string;
  email: string;
  name: string;
  rolak: string[];
  isActive: boolean;
  status: "meghivott" | "aktiv" | "letiltva";
  lastLoginAt?: string;
};

const emailSchema = z.string().trim().toLowerCase().email("Érvénytelen e-mail cím");
const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A jelszó legalább ${PASSWORD_MIN_LENGTH} karakter legyen`)
  .max(200);
const inviteSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(1, "A név kötelező").max(120),
  rolak: z.array(z.string()).min(1, "Legalább egy szerepkör kötelező"),
});

/** Only a bcrypt hash can log in; carried-over accounts may hold a legacy placeholder. */
const hasPassword = (u: IPortalUser) => /^\$2[aby]\$/.test(u.passwordHash ?? "");

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function getPortalUrl(): string {
  return (process.env.PORTAL_URL?.trim() || getAppUrl()).replace(/\/+$/, "");
}

// ── Roles (data) ────────────────────────────────────────────────────────────────

/** Inserts the default roles that are missing; existing rows are never overwritten. */
export async function ensurePortalRoles(): Promise<void> {
  await connectDB();
  for (const r of DEFAULT_PORTAL_ROLES) {
    await PortalRole.updateOne(
      { key: r.key },
      { $setOnInsert: r },
      { upsert: true },
    ).exec();
  }
}

async function permissionsOf(rolak: string[]): Promise<string[]> {
  await ensurePortalRoles();
  const roles = await PortalRole.find({ key: { $in: rolak } })
    .lean()
    .exec();
  return [...new Set(roles.flatMap((r) => r.permissions))];
}

async function identityOf(u: IPortalUser, m: IPortalMembership): Promise<PortalIdentity> {
  const permissions = await permissionsOf(m.rolak);
  return {
    portalUserId: String(u._id),
    email: u.email,
    name: u.name,
    partnerId: m.partnerId,
    partnerNev: m.partnerNev,
    rolak: m.rolak,
    permissions,
    partnerAdmin: m.rolak.includes(PORTAL_ROLE_ADMIN),
  };
}

const activeMemberships = (u: IPortalUser) =>
  u.isActive ? membershipsOf(u).filter((m) => m.isActive) : [];

/**
 * Current identity from the DB (so deactivation / role changes apply immediately), for the
 * ACTIVE partner `partnerId` (default: the first active partner). Null unless the account is
 * active AND is an active member of that partner — this is also the partner-switch check.
 */
export async function getPortalIdentity(
  id: string,
  partnerId?: string,
): Promise<PortalIdentity | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  await connectDB();
  const u = await PortalUser.findById(id).exec();
  if (!u) return null;
  const active = activeMemberships(u);
  const m = partnerId ? active.find((x) => x.partnerId === partnerId) : active[0];
  return m ? identityOf(u, m) : null;
}

/** Every partner the account can currently act for (empty when the account is inactive). */
export async function listPortalMemberships(id: string): Promise<PortalMembershipInfo[]> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return [];
  await connectDB();
  const u = await PortalUser.findById(id).exec();
  if (!u) return [];
  return activeMemberships(u)
    .map((m) => ({ partnerId: m.partnerId, partnerNev: m.partnerNev }))
    .sort((a, b) => a.partnerNev.localeCompare(b.partnerNev, "hu"));
}

// ── Login ───────────────────────────────────────────────────────────────────────

const BAD_LOGIN = "Hibás e-mail cím vagy jelszó";

export async function portalLogin(
  email: string,
  password: string,
  now = new Date(),
): Promise<PortalResult<{ identity: PortalIdentity }>> {
  const e = emailSchema.safeParse(email);
  if (!e.success || !password) return fail(BAD_LOGIN, "hibas");
  await connectDB();
  const u = await PortalUser.findOne({ email: e.data }).exec();
  if (!u || !u.passwordHash) return fail(BAD_LOGIN, "hibas");
  if (u.lockedUntil && u.lockedUntil > now)
    return fail(
      "A fiók átmenetileg zárolva van túl sok sikertelen próbálkozás miatt. Próbálja később.",
      "zarolt",
    );
  const valid = await bcrypt.compare(password, u.passwordHash);
  if (!valid) {
    const fails = (u.failedLoginCount ?? 0) + 1;
    const lock = fails >= LOGIN_MAX_FAILED;
    await PortalUser.updateOne(
      { _id: u._id },
      lock
        ? {
            $set: {
              failedLoginCount: 0,
              lockedUntil: new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000),
            },
          }
        : { $set: { failedLoginCount: fails } },
    ).exec();
    return fail(BAD_LOGIN, "hibas");
  }
  // Deactivated accounts are refused only after the password check (no account-state oracle).
  const active = activeMemberships(u);
  if (active.length === 0) return fail(BAD_LOGIN, "letiltva");
  await PortalUser.updateOne(
    { _id: u._id },
    { $set: { failedLoginCount: 0, lastLoginAt: now }, $unset: { lockedUntil: 1 } },
  ).exec();
  return { ok: true, identity: await identityOf(u, active[0]!) };
}

// ── SSO ─────────────────────────────────────────────────────────────────────────

/**
 * The identity of an IdP login: the account already linked to `sub`, else (first time) the
 * account with the same VERIFIED e-mail. Null: unknown, unverified, deactivated, or the account
 * is linked to another `sub`.
 */
export async function linkPortalOidcIdentity(identity: {
  sub: string;
  email?: string | null;
  emailVerified?: boolean | null;
}): Promise<PortalIdentity | null> {
  if (!identity.sub) return null;
  await connectDB();
  let u = await PortalUser.findOne({ platformUserId: identity.sub }).exec();
  if (!u) {
    const email = emailSchema.safeParse(identity.email);
    if (!email.success || identity.emailVerified !== true) return null;
    u = await PortalUser.findOne({ email: email.data }).exec();
    if (!u || u.platformUserId || activeMemberships(u).length === 0) return null;
    const res = await PortalUser.updateOne(
      { _id: u._id, platformUserId: null as unknown as undefined },
      { $set: { platformUserId: identity.sub } },
    ).exec();
    if (res.modifiedCount !== 1) return null;
  }
  const active = activeMemberships(u);
  if (active.length === 0) return null;
  await PortalUser.updateOne(
    { _id: u._id },
    { $set: { lastLoginAt: new Date() } },
  ).exec();
  return identityOf(u, active[0]!);
}

/**
 * Bcrypt hashes of one partner's usable accounts, by e-mail. For the ERP's SSO provisioning
 * only: never send these to a browser or a site.
 */
export async function getPortalPasswordHashes(
  partnerId: string,
): Promise<Map<string, string>> {
  if (!partnerId) return new Map();
  await connectDB();
  const rows = await PortalUser.find(memberFilter(partnerId)).exec();
  return new Map(
    rows
      .filter(
        (u) =>
          hasPassword(u) && activeMemberships(u).some((m) => m.partnerId === partnerId),
      )
      .map((u) => [u.email, u.passwordHash!]),
  );
}

// ── Tokens, invitation, reset ───────────────────────────────────────────────────

async function issueToken(
  portalUserId: string,
  purpose: PortalTokenPurpose,
  validMs: number,
): Promise<string> {
  // A new token of the same purpose invalidates the older ones.
  await PortalToken.deleteMany({
    portalUserId,
    purpose,
    usedAt: { $exists: false },
  }).exec();
  const token = newToken();
  await PortalToken.create({
    tokenHash: sha256(token),
    purpose,
    portalUserId,
    expiresAt: new Date(Date.now() + validMs),
  });
  return token;
}

async function findValidToken(token: string, purpose: PortalTokenPurpose) {
  if (!token || token.length < 20) return null;
  await connectDB();
  return PortalToken.findOne({
    tokenHash: sha256(token),
    purpose,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).exec();
}

/** For the set-password page: is the link usable, and whose is it? Never logs the token. */
export async function checkPortalToken(
  token: string,
  purpose: PortalTokenPurpose,
): Promise<{ name: string; email: string } | null> {
  const t = await findValidToken(token, purpose);
  if (!t) return null;
  const u = await PortalUser.findById(t.portalUserId).exec();
  return u && activeMemberships(u).length > 0 ? { name: u.name, email: u.email } : null;
}

type MailOutcome = { emailSent: boolean; devLink?: string };

async function deliver(
  to: string,
  subject: string,
  html: string,
  link: string,
): Promise<MailOutcome> {
  if (!isSmtpConfigured())
    return {
      emailSent: false,
      devLink: process.env.NODE_ENV === "production" ? undefined : link,
    };
  const r = await sendMail({ to, subject, html });
  return {
    emailSent: r.sent,
    devLink: r.sent || process.env.NODE_ENV === "production" ? undefined : link,
  };
}

async function sendInviteMail(
  u: IPortalUser,
  inviterName: string,
  partnerNev: string,
): Promise<MailOutcome> {
  const token = await issueToken(String(u._id), "invite", INVITE_VALID_DAYS * 86_400_000);
  const link = `${getPortalUrl()}/meghivo?token=${token}`;
  const html = `<p>Kedves ${escapeHtml(u.name)}!</p><p>${escapeHtml(inviterName)} meghívta a SIRONIC partnerportálra (${escapeHtml(partnerNev)}).</p><p><a href="${link}">Jelszó beállítása és belépés</a></p><p>A hivatkozás ${INVITE_VALID_DAYS} napig érvényes.</p>`;
  return deliver(u.email, "Meghívó a SIRONIC partnerportálra", html, link);
}

export type InviteInput = {
  email: string;
  name: string;
  rolak: string[];
  /** The CALLER's partner — the new user can only ever join it. */
  partnerId: string;
  partnerNev: string;
  invitedBy: string;
  inviterName: string;
};

/** Staff-side (first partner admin) and partner-admin invitations both end up here. */
export async function invitePortalUser(
  input: InviteInput,
): Promise<PortalResult<{ id: string } & MailOutcome>> {
  const p = inviteSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Érvénytelen adatok");
  if (!input.partnerId) return fail("A partner nem azonosítható");
  await connectDB();
  await ensurePortalRoles();
  const known = await PortalRole.find({ key: { $in: p.data.rolak } })
    .lean()
    .exec();
  if (known.length !== new Set(p.data.rolak).size) return fail("Ismeretlen szerepkör");

  const existing = await PortalUser.findOne({ email: p.data.email }).exec();
  if (existing) {
    // One account per e-mail: an address that is already known joins THIS partner as an extra
    // membership (own roles, own on/off switch) and keeps its single password.
    const mine = membershipOf(existing, input.partnerId);
    if (mine && hasPassword(existing))
      return fail("Ez a felhasználó már tagja a partnernek.");
    await materialize(existing);
    if (!mine)
      existing.partnerek.push({
        partnerId: input.partnerId,
        partnerNev: input.partnerNev,
        rolak: p.data.rolak,
        isActive: true,
      });
    await existing.save();
    // Re-send for a pending invitation (no password yet); a known password needs no mail.
    if (!hasPassword(existing)) {
      const m = await sendInviteMail(existing, input.inviterName, input.partnerNev);
      return { ok: true, id: String(existing._id), ...m };
    }
    return { ok: true, id: String(existing._id), emailSent: false };
  }
  const u = await PortalUser.create({
    email: p.data.email,
    name: p.data.name,
    partnerek: [
      {
        partnerId: input.partnerId,
        partnerNev: input.partnerNev,
        rolak: p.data.rolak,
        isActive: true,
      },
    ],
    rolak: [],
    isActive: true,
    invitedBy: input.invitedBy,
  });
  const m = await sendInviteMail(u, input.inviterName, input.partnerNev);
  return { ok: true, id: String(u._id), ...m };
}

export async function acceptPortalInvitation(
  token: string,
  password: string,
): Promise<PortalResult<{ identity: PortalIdentity }>> {
  const pw = passwordSchema.safeParse(password);
  if (!pw.success) return fail(pw.error.issues[0]?.message ?? "Érvénytelen jelszó");
  const t = await findValidToken(token, "invite");
  if (!t) return fail("A meghívó érvénytelen vagy lejárt.", "token");
  // Single use: claim the token with a conditional update before doing anything else.
  const claimed = await PortalToken.updateOne(
    { _id: t._id, usedAt: { $exists: false } },
    { $set: { usedAt: new Date() } },
  ).exec();
  if (claimed.modifiedCount !== 1)
    return fail("A meghívó érvénytelen vagy lejárt.", "token");
  const u = await PortalUser.findById(t.portalUserId).exec();
  const active = u ? activeMemberships(u) : [];
  if (!u || active.length === 0) return fail("A fiók nem aktív.", "letiltva");
  u.passwordHash = await bcrypt.hash(pw.data, 12);
  u.failedLoginCount = 0;
  u.lockedUntil = undefined;
  await u.save();
  return { ok: true, identity: await identityOf(u, active[0]!) };
}

/** Always answers ok: no account-existence oracle. */
export async function requestPortalPasswordReset(email: string): Promise<{ ok: true }> {
  const e = emailSchema.safeParse(email);
  if (!e.success) return { ok: true };
  await connectDB();
  const u = await PortalUser.findOne({ email: e.data }).exec();
  if (!u || activeMemberships(u).length === 0 || !u.passwordHash) return { ok: true };
  const token = await issueToken(String(u._id), "reset", RESET_VALID_MINUTES * 60_000);
  const link = `${getPortalUrl()}/jelszo-visszaallitas?token=${token}`;
  const html = `<p>Kedves ${escapeHtml(u.name)}!</p><p>Jelszó-visszaállítást kért a SIRONIC partnerportálon.</p><p><a href="${link}">Új jelszó megadása</a></p><p>A hivatkozás ${RESET_VALID_MINUTES} percig érvényes. Ha nem Ön kérte, hagyja figyelmen kívül.</p>`;
  await deliver(u.email, "Jelszó-visszaállítás — SIRONIC partnerportál", html, link);
  return { ok: true };
}

export async function resetPortalPassword(
  token: string,
  password: string,
): Promise<PortalResult<{ partnerIds: string[] }>> {
  const pw = passwordSchema.safeParse(password);
  if (!pw.success) return fail(pw.error.issues[0]?.message ?? "Érvénytelen jelszó");
  const t = await findValidToken(token, "reset");
  if (!t) return fail("A hivatkozás érvénytelen vagy lejárt.", "token");
  const claimed = await PortalToken.updateOne(
    { _id: t._id, usedAt: { $exists: false } },
    { $set: { usedAt: new Date() } },
  ).exec();
  if (claimed.modifiedCount !== 1)
    return fail("A hivatkozás érvénytelen vagy lejárt.", "token");
  const u = await PortalUser.findById(t.portalUserId).exec();
  if (!u || activeMemberships(u).length === 0)
    return fail("A fiók nem aktív.", "letiltva");
  u.passwordHash = await bcrypt.hash(pw.data, 12);
  u.failedLoginCount = 0;
  u.lockedUntil = undefined;
  await u.save();
  return { ok: true, partnerIds: activeMemberships(u).map((m) => m.partnerId) };
}

// ── Colleague management (partner admin) — always scoped by the caller's partner ─

/** Gives a not yet migrated (legacy single-partner) row its `partnerek` before it is edited. */
async function materialize(u: IPortalUser): Promise<void> {
  if (u.partnerek.length === 0) u.partnerek = membershipsOf(u).map((m) => ({ ...m }));
}

function toColleague(u: IPortalUser, m: IPortalMembership): PortalColleague {
  const isActive = u.isActive && m.isActive;
  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    rolak: m.rolak,
    isActive,
    status: !isActive ? "letiltva" : hasPassword(u) ? "aktiv" : "meghivott",
    lastLoginAt: u.lastLoginAt?.toISOString(),
  };
}

export async function listPortalColleagues(
  partnerId: string,
): Promise<PortalColleague[]> {
  if (!partnerId) return [];
  await connectDB();
  const rows = await PortalUser.find(memberFilter(partnerId)).sort({ name: 1 }).exec();
  return rows.flatMap((u) => {
    const m = membershipOf(u, partnerId);
    return m ? [toColleague(u, m)] : [];
  });
}

export async function getPortalColleague(
  partnerId: string,
  userId: string,
): Promise<PortalColleague | null> {
  const u = await findOfPartner(partnerId, userId);
  const m = u && membershipOf(u, partnerId);
  return u && m ? toColleague(u, m) : null;
}

async function otherActiveAdmins(partnerId: string, exceptId: string): Promise<number> {
  return PortalUser.countDocuments({
    ...memberFilter(partnerId, { isActive: true, rolak: PORTAL_ROLE_ADMIN }),
    isActive: true,
    _id: { $ne: exceptId },
  }).exec();
}

/** Loads the membership of `partnerId` of a user for editing (null: not a member). */
async function editable(partnerId: string, userId: string) {
  const u = await findOfPartner(partnerId, userId);
  if (!u) return null;
  await materialize(u);
  const m = u.partnerek.find((x) => x.partnerId === partnerId);
  return m ? { u, m } : null;
}

export async function setPortalColleagueActive(
  partnerId: string,
  actorId: string,
  userId: string,
  active: boolean,
): Promise<PortalResult> {
  if (userId === actorId) return fail("Saját fiókját nem tilthatja le.");
  const e = await editable(partnerId, userId);
  if (!e) return fail("A felhasználó nem található.");
  if (
    !active &&
    e.m.rolak.includes(PORTAL_ROLE_ADMIN) &&
    (await otherActiveAdmins(partnerId, userId)) === 0
  )
    return fail("Az utolsó aktív adminisztrátor nem tiltható le.");
  e.m.isActive = active;
  await e.u.save();
  return { ok: true };
}

export async function setPortalColleagueRoles(
  partnerId: string,
  actorId: string,
  userId: string,
  rolak: string[],
): Promise<PortalResult> {
  const e = await editable(partnerId, userId);
  if (!e) return fail("A felhasználó nem található.");
  if (rolak.length === 0) return fail("Legalább egy szerepkör kötelező.");
  await ensurePortalRoles();
  const known = await PortalRole.find({ key: { $in: rolak } })
    .lean()
    .exec();
  if (known.length !== new Set(rolak).size) return fail("Ismeretlen szerepkör");
  if (
    e.m.rolak.includes(PORTAL_ROLE_ADMIN) &&
    !rolak.includes(PORTAL_ROLE_ADMIN) &&
    (userId === actorId || (await otherActiveAdmins(partnerId, userId)) === 0)
  )
    return fail("Az utolsó adminisztrátor jogosultsága nem vonható vissza.");
  e.m.rolak = rolak;
  await e.u.save();
  return { ok: true };
}

// ── Staff management (ERP) — the CALLER must check the staff permission ─────────

export type PortalStaffUser = PortalColleague & {
  partnerId: string;
  partnerNev: string;
  /** The account's OTHER partners (one e-mail can belong to several). */
  tobbiPartner: PortalMembershipInfo[];
  /** False: the account can only get in through an invitation link. */
  hasPassword: boolean;
};

const toStaffUser = (u: IPortalUser, m: IPortalMembership): PortalStaffUser => ({
  ...toColleague(u, m),
  partnerId: m.partnerId,
  partnerNev: m.partnerNev,
  tobbiPartner: membershipsOf(u)
    .filter((x) => x.partnerId !== m.partnerId)
    .map((x) => ({ partnerId: x.partnerId, partnerNev: x.partnerNev })),
  hasPassword: hasPassword(u),
});

const NOT_FOUND = "A felhasználó nem található.";

async function findOfPartner(partnerId: string, userId: string) {
  if (!partnerId || !/^[a-f0-9]{24}$/i.test(userId)) return null;
  await connectDB();
  return PortalUser.findOne({ _id: userId, ...memberFilter(partnerId) }).exec();
}

/**
 * Portal accounts of one partner, or of every partner when `partnerId` is omitted (then an
 * account with several partners appears once per partner).
 */
export async function listPortalUsers(partnerId?: string): Promise<PortalStaffUser[]> {
  if (partnerId === "") return [];
  await connectDB();
  const rows = await PortalUser.find(partnerId ? memberFilter(partnerId) : {})
    .sort({ name: 1 })
    .exec();
  return rows
    .flatMap((u) =>
      membershipsOf(u)
        .filter((m) => !partnerId || m.partnerId === partnerId)
        .map((m) => toStaffUser(u, m)),
    )
    .sort(
      (a, b) =>
        a.partnerNev.localeCompare(b.partnerNev, "hu") ||
        a.name.localeCompare(b.name, "hu"),
    );
}

export async function listPortalRoles(): Promise<
  Array<{ key: string; nev: string; permissions: string[] }>
> {
  await connectDB();
  await ensurePortalRoles();
  const roles = await PortalRole.find().sort({ key: 1 }).lean().exec();
  return roles.map((r) => ({
    key: r.key,
    nev: r.nev,
    permissions: [...r.permissions],
  }));
}

/**
 * Activates the account and mails a set-password link. An existing password stays valid
 * until the link is used.
 */
export async function sendPortalAccessInvite(
  partnerId: string,
  userId: string,
  inviterName: string,
): Promise<PortalResult<MailOutcome>> {
  const e = await editable(partnerId, userId);
  if (!e) return fail(NOT_FOUND);
  e.u.isActive = true;
  e.m.isActive = true;
  e.u.failedLoginCount = 0;
  e.u.lockedUntil = undefined;
  await e.u.save();
  return { ok: true, ...(await sendInviteMail(e.u, inviterName, e.m.partnerNev)) };
}

export async function setPortalUserActive(
  partnerId: string,
  userId: string,
  active: boolean,
): Promise<PortalResult> {
  const e = await editable(partnerId, userId);
  if (!e) return fail(NOT_FOUND);
  if (active && !hasPassword(e.u))
    return fail("A fióknak még nincs jelszava: küldjön meghívót.");
  e.m.isActive = active;
  if (active) e.u.isActive = true;
  await e.u.save();
  // Pending links must not come back to life with a later re-activation (only when the
  // account has no other active partner left that still needs the link).
  if (!active && activeMemberships(e.u).length === 0)
    await PortalToken.deleteMany({
      portalUserId: userId,
      usedAt: { $exists: false },
    }).exec();
  return { ok: true };
}

export async function setPortalUserRoles(
  partnerId: string,
  userId: string,
  rolak: string[],
): Promise<PortalResult> {
  const e = await editable(partnerId, userId);
  if (!e) return fail(NOT_FOUND);
  const wanted = [...new Set(rolak)];
  if (wanted.length === 0) return fail("Legalább egy szerepkör kötelező.");
  const known = (await listPortalRoles()).map((r) => r.key);
  if (wanted.some((r) => !known.includes(r))) return fail("Ismeretlen szerepkör");
  e.m.rolak = wanted;
  await e.u.save();
  return { ok: true };
}

export { PORTAL_PERMISSIONS };
export { membershipsOf } from "./memberships";
