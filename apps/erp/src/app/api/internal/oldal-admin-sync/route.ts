import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ensureCoreBootstrapped } from "@/lib/core-bootstrap";
import { szinkronizalOldalAdminok } from "@/lib/oldal-adminok";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const hash = (s: string) => createHash("sha256").update(s).digest();

/**
 * The partner portal asks for one partner's sites to be brought up to date: the portal holds no
 * Portainer credentials. It only names the partner; who gets access is read from the database.
 */
export async function POST(req: Request) {
  const titok = process.env.PORTAL_SYNC_TOKEN?.trim();
  if (!titok || titok.length < 32)
    return NextResponse.json({ ok: false }, { status: 404 });
  const kapott = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(hash(kapott), hash(`Bearer ${titok}`)))
    return NextResponse.json({ ok: false }, { status: 401 });
  const adat = (await req.json().catch(() => null)) as { partnerId?: unknown } | null;
  const partnerId = adat?.partnerId;
  if (typeof partnerId !== "string" || !/^[a-f0-9]{24}$/i.test(partnerId))
    return NextResponse.json({ ok: false }, { status: 422 });
  ensureCoreBootstrapped();
  const r = await szinkronizalOldalAdminok({ partnerId }, "portal");
  return NextResponse.json({ ok: r.beallitva && r.hibak.length === 0 });
}
