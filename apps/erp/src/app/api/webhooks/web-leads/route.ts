import { after, NextResponse } from "next/server";
import {
  ensureWeboldalUser,
  feldolgozWebErdeklodo,
  WEB_LEAD_MAX_BODY_BYTES,
  WEB_LEAD_SECRET_PREFIX,
} from "@erp/partner/web-leads";
import { logSystemSecretUse, systemSecretValueByName } from "@erp/secrets/system";
import { ertesitWebesErdeklodo } from "@/lib/web-erdeklodo-ertesites";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Web lead webhook (contract v1). Raw body is verified (timestamp window + HMAC-SHA256 with the per-site
 * secret from the Titoktár entry `web-leads:<siteId>`) before anything is parsed. Logic: `@erp/partner/web-leads`.
 */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > WEB_LEAD_MAX_BODY_BYTES)
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const rawBody = await req.text();
  const valasz = await feldolgozWebErdeklodo(rawBody, req.headers, {
    getSecret: (siteId) => systemSecretValueByName(`${WEB_LEAD_SECRET_PREFIX}${siteId}`),
    onVerified: async (siteId) => {
      const actor = await ensureWeboldalUser();
      await logSystemSecretUse(`${WEB_LEAD_SECRET_PREFIX}${siteId}`, {
        id: actor.id,
        name: actor.nev,
      });
    },
  });
  // Only a new lead is announced (not a redelivery), after the site already has its answer.
  if (valasz.status === 201)
    after(() => ertesitWebesErdeklodo(String(valasz.body.erdeklodoId)));
  return NextResponse.json(valasz.body, { status: valasz.status });
}
