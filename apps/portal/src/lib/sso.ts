/**
 * "Belépés SIRONIC fiókkal": authorization code + PKCE against `apps/auth`. The claims come from
 * the userinfo endpoint, fetched by this server with the token it just exchanged.
 */
import { createHash, randomBytes } from "node:crypto";
import { getPortalUrl } from "@erp/portal-auth";

export const SSO_COOKIE = "sironic-portal-sso";
export const SSO_PATH = "/api/auth/sironic";

export function ssoBeallitas() {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/+$/, "");
  const clientId = process.env.OIDC_CLIENT_ID?.trim();
  const secret = process.env.OIDC_CLIENT_SECRET?.trim();
  return issuer && clientId ? { issuer, clientId, secret } : null;
}
type Beallitas = NonNullable<ReturnType<typeof ssoBeallitas>>;

const redirectUri = () => `${getPortalUrl()}${SSO_PATH}/callback`;

export function ssoKeres(cfg: Beallitas) {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL(`${cfg.issuer}/api/oidc/authorize`);
  url.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return { url: url.toString(), cookie: `${state}.${verifier}` };
}

export async function ssoAzonositas(
  cfg: Beallitas,
  adat: { code: string; state: string; cookie: string },
) {
  const [state, verifier] = adat.cookie.split(".");
  if (!adat.code || !state || !verifier || adat.state !== state) return null;
  const init = { redirect: "error" as const, signal: AbortSignal.timeout(10_000) };
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: adat.code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
    client_id: cfg.clientId,
    ...(cfg.secret ? { client_secret: cfg.secret } : {}),
  });
  const token = await fetch(`${cfg.issuer}/api/oidc/token`, {
    ...init,
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!token.ok) return null;
  const { access_token } = (await token.json()) as { access_token?: string };
  if (!access_token) return null;
  const info = await fetch(`${cfg.issuer}/api/oidc/userinfo`, {
    ...init,
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!info.ok) return null;
  const u = (await info.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };
  return u.sub
    ? { sub: u.sub, email: u.email, emailVerified: u.email_verified === true }
    : null;
}
