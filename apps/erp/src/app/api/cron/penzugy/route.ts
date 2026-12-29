import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ensureCoreBootstrapped } from "@/lib/core-bootstrap";
import { ertesitPenzugy } from "@/lib/penzugy/ertesites";
import { ertesitEgeszseg } from "@/lib/egeszsegkep/ertesites";
import { szinkronizalOldalAdminok } from "@/lib/oldal-adminok";
import { bejovoApi } from "@erp/bizonylat";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const hash = (s: string) => createHash("sha256").update(s).digest();

/**
 * Scheduled job (there is no scheduler in the app): the `cron` service of the stack calls it
 * with `Authorization: Bearer $CRON_SECRET`. Without the variable the route does not exist.
 */
export async function POST(req: Request) {
  const titok = process.env.CRON_SECRET;
  if (!titok) return NextResponse.json({ ok: false }, { status: 404 });
  const kapott = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(hash(kapott), hash(`Bearer ${titok}`)))
    return NextResponse.json({ ok: false }, { status: 401 });
  ensureCoreBootstrapped();
  const penzugy = await ertesitPenzugy();
  const egeszsegkep = await ertesitEgeszseg();
  // Last, as it may take long: the warnings of the next hour see the new invoices.
  const nav = await bejovoApi.napiLetoltes().catch((e: unknown) => {
    console.error("[cron] NAV letöltés", e);
    return { fut: true as const, uj: 0, hiba: "váratlan hiba" };
  });
  // Catches changes made outside this app (portal users, CLI) and sites that were down.
  const oldalAdminok = await szinkronizalOldalAdminok({}, "cron").catch((e: unknown) => {
    console.error("[cron] oldal adminok", e);
    return { hiba: "váratlan hiba" };
  });
  return NextResponse.json({ ok: true, ...penzugy, egeszsegkep, nav, oldalAdminok });
}
