/**
 * Web lead intake (contract v1: reports/05-forms-contract.md §2–3). Server only (node:crypto).
 *
 * `feldolgozWebErdeklodo` is a pure-ish handler: the route passes the raw body + headers and injects the
 * per-site secret lookup (Titoktár `web-leads:<siteId>`). Order: header sanity → secret → timestamp window →
 * HMAC (constant time) → JSON → schema → idempotent create. 401 for anything auth-related, 422 schema (no
 * retry), 5xx only for storage problems (the site retries).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Types } from "mongoose";
import { connectDB, nextSequence, User } from "@erp/db-core";
import { Erdeklodo } from "./models/Erdeklodo";
import { erdeklodoSchema } from "./validation";
import type { ErdeklodoAllapot } from "./constants";

export const WEB_LEAD_SITE_HEADER = "x-sironic-site";
export const WEB_LEAD_TIMESTAMP_HEADER = "x-sironic-timestamp";
export const WEB_LEAD_SIGNATURE_HEADER = "x-sironic-signature";
export const WEB_LEAD_MAX_SKEW_SECONDS = 300;
export const WEB_LEAD_MAX_BODY_BYTES = 128 * 1024;

export const WEB_LEAD_SECRET_PREFIX = "web-leads:";
export const WEBOLDAL_EMAIL = "weboldal@rendszer.sironic.local";
export const WEBOLDAL_NEV = "Weboldal";

export const WEB_LEAD_BRANDS = [
  "SIROVED",
  "SIROTECH",
  "SIROSOFT",
  "SIROVILL",
  "SIRONIC",
  "ITFEHERVAR",
  "EGYEDIERP",
] as const;
export type WebLeadBrand = (typeof WEB_LEAD_BRANDS)[number];

/** Brand -> `uzletiEgyseg` (free text on the lead, ≤120). */
export const BRAND_UZLETI_EGYSEG: Record<WebLeadBrand, string> = {
  SIROVED: "Siroved",
  SIROTECH: "Sirotech",
  SIROSOFT: "Sirosoft",
  SIROVILL: "Sirovill",
  SIRONIC: "Sironic",
  ITFEHERVAR: "ITFehérvár",
  EGYEDIERP: "Egyedi ERP",
};

const txt = (max: number) => z.string().trim().max(max).default("");
const SITE_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

export const webLeadSchema = z.object({
  version: z.literal(1),
  externalId: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
  siteId: z.string().regex(SITE_RE),
  domain: z.string().trim().min(3).max(253),
  brand: z.enum(WEB_LEAD_BRANDS),
  formId: z.string().regex(/^[a-z][a-z0-9-]{0,62}$/),
  intent: z.enum(["contact", "quote", "callback"]),
  submittedAt: z.string().datetime({ offset: true }),
  locale: txt(10),
  contact: z
    .object({
      name: txt(200),
      email: txt(254),
      phone: txt(60),
      company: txt(200),
      city: txt(120),
    })
    .default({ name: "", email: "", phone: "", company: "", city: "" }),
  message: txt(10_000),
  fields: z
    .record(
      z.string().max(80),
      z.union([z.string().max(4000), z.number(), z.boolean(), z.null()]),
    )
    .default({}),
  consent: z.object({
    privacy: z.boolean(),
    marketing: z.boolean().default(false),
    textVersion: txt(40),
  }),
  attribution: z.record(z.string().max(40), z.string().max(2000)).default({}),
});
export type WebLead = z.infer<typeof webLeadSchema>;

export function webLeadSignature(
  secret: string,
  timestamp: string | number,
  rawBody: string,
): string {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex")}`;
}

export function webLeadSignatureValid(opts: {
  secret: string;
  timestamp: string | null | undefined;
  signature: string | null | undefined;
  rawBody: string;
  nowSeconds: number;
}): boolean {
  const { secret, timestamp, signature, rawBody, nowSeconds } = opts;
  if (!secret || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > WEB_LEAD_MAX_SKEW_SECONDS) return false;
  const given = signature
    .trim()
    .replace(/^sha256=/i, "")
    .toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(given)) return false;
  const expected = Buffer.from(
    webLeadSignature(secret, timestamp, rawBody).slice(7),
    "hex",
  );
  const got = Buffer.from(given, "hex");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** The lead fields derived from a payload (pure; unit-tested). */
export function mapWebLead(lead: WebLead): {
  cegNev: string;
  kapcsolattartoNev?: string;
  email?: string;
  telefon?: string;
  weboldal: string;
  forras: string;
  uzletiEgyseg: string;
  megjegyzes: string;
  allapot: ErdeklodoAllapot;
} {
  const c = lead.contact;
  const lines: string[] = [];
  if (lead.message) lines.push(lead.message);
  for (const [k, v] of Object.entries(lead.fields)) {
    if (v !== null && v !== "")
      lines.push(`${k}: ${typeof v === "boolean" ? (v ? "igen" : "nem") : v}`);
  }
  // A lead must stay editable and convertible: an invalid address goes into the note instead.
  const email = erdeklodoSchema.shape.email.safeParse(c.email).data;
  if (c.email && !email) lines.push(`E-mail (hibás formátum): ${c.email}`);
  if (c.city) lines.push(`Település: ${c.city}`);
  const a = lead.attribution;
  const camp = [a.utm_source, a.utm_medium, a.utm_campaign].filter(Boolean).join(" / ");
  if (camp) lines.push(`Kampány: ${camp}`);
  if (a.landingPage) lines.push(`Landing: ${a.landingPage}`);
  return {
    cegNev: (c.company || c.name || c.email || c.phone || "Webes érdeklődő").slice(
      0,
      200,
    ),
    kapcsolattartoNev: c.name.slice(0, 160) || undefined,
    email,
    telefon: c.phone || undefined,
    weboldal: lead.domain.slice(0, 200),
    forras: `web:${lead.domain}/${lead.formId}`.slice(0, 120),
    uzletiEgyseg: BRAND_UZLETI_EGYSEG[lead.brand],
    megjegyzes: lines.join("\n").slice(0, 4000),
    allapot: lead.intent === "quote" ? "arajanlat_szukseges" : "cel",
  };
}

/** The system user "Weboldal" (inactive, no password: cannot sign in). Idempotent. */
export async function ensureWeboldalUser(): Promise<{ id: string; nev: string }> {
  await connectDB();
  const doc = await User.findOneAndUpdate(
    { email: WEBOLDAL_EMAIL },
    {
      $setOnInsert: {
        email: WEBOLDAL_EMAIL,
        name: WEBOLDAL_NEV,
        isActive: false,
        roleIds: [],
        directPermissionKeys: [],
      },
    },
    { upsert: true, returnDocument: "after" },
  ).exec();
  return { id: String(doc._id), nev: doc.name };
}

export type WebLeadDeps = {
  /** Secret of a site (Titoktár `web-leads:<siteId>`); null = unknown site. */
  getSecret: (siteId: string) => Promise<string | null>;
  /** Called once the signature checked out — the place to audit the use of the secret. */
  onVerified?: (siteId: string) => Promise<void>;
  now?: () => Date;
};

export type WebLeadResponse = { status: number; body: Record<string, unknown> };

const fail = (
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
): WebLeadResponse => ({
  status,
  body: { ok: false, error, ...extra },
});

export async function feldolgozWebErdeklodo(
  rawBody: string,
  headers: { get(name: string): string | null },
  deps: WebLeadDeps,
): Promise<WebLeadResponse> {
  if (Buffer.byteLength(rawBody, "utf8") > WEB_LEAD_MAX_BODY_BYTES)
    return fail(413, "too_large");
  const siteHeader = headers.get(WEB_LEAD_SITE_HEADER)?.trim() ?? "";
  if (!SITE_RE.test(siteHeader)) return fail(401, "unauthorized");

  let secret: string | null;
  try {
    secret = await deps.getSecret(siteHeader);
  } catch {
    return fail(503, "secret_store_unavailable");
  }
  const now = (deps.now ?? (() => new Date()))();
  if (
    !secret ||
    !webLeadSignatureValid({
      secret,
      timestamp: headers.get(WEB_LEAD_TIMESTAMP_HEADER),
      signature: headers.get(WEB_LEAD_SIGNATURE_HEADER),
      rawBody,
      nowSeconds: Math.floor(now.getTime() / 1000),
    })
  ) {
    return fail(401, "unauthorized");
  }

  await deps.onVerified?.(siteHeader).catch(() => undefined);

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return fail(422, "invalid_json");
  }
  const parsed = webLeadSchema.safeParse(json);
  if (!parsed.success) {
    return fail(422, "invalid_payload", {
      issues: parsed.error.issues
        .slice(0, 10)
        .map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  const lead = parsed.data;
  if (lead.siteId !== siteHeader) return fail(422, "site_mismatch");

  try {
    await connectDB();
    const existing = await Erdeklodo.findOne({
      siteId: lead.siteId,
      externalId: lead.externalId,
    })
      .select("_id")
      .lean()
      .exec();
    if (existing)
      return {
        status: 200,
        body: { erdeklodoId: String(existing._id), duplicate: true },
      };

    const actor = await ensureWeboldalUser();
    const m = mapWebLead(lead);
    const when = new Date(lead.submittedAt);
    const stamp = Number.isNaN(when.getTime()) ? now : when;
    const azonosito = `E-${await nextSequence("partner:erdeklodo", 6)}`;
    const by = new Types.ObjectId(actor.id);
    try {
      const doc = await Erdeklodo.create({
        azonosito,
        cegNev: m.cegNev,
        kapcsolattartoNev: m.kapcsolattartoNev,
        email: m.email,
        telefon: m.telefon,
        weboldal: m.weboldal,
        forras: m.forras,
        uzletiEgyseg: m.uzletiEgyseg,
        megjegyzes: m.megjegyzes,
        externalId: lead.externalId,
        siteId: lead.siteId,
        webPayload: lead as unknown as Record<string, unknown>,
        attribution: lead.attribution,
        status: { key: m.allapot, changedAt: now, changedBy: by },
        statusHistory: [{ key: m.allapot, changedAt: now, changedBy: by }],
        tevekenysegek: [
          {
            tipus: "jegyzet",
            idopont: stamp,
            felhasznaloId: by,
            felhasznaloNev: actor.nev,
            szoveg: `Webes űrlap beérkezett: ${lead.domain}/${lead.formId} (${lead.intent})`,
          },
        ],
      });
      return { status: 201, body: { erdeklodoId: String(doc._id) } };
    } catch (error) {
      // A concurrent delivery of the same externalId won the unique index: report it as a duplicate.
      if ((error as { code?: number })?.code === 11000) {
        const winner = await Erdeklodo.findOne({
          siteId: lead.siteId,
          externalId: lead.externalId,
        })
          .select("_id")
          .lean()
          .exec();
        if (winner)
          return {
            status: 200,
            body: { erdeklodoId: String(winner._id), duplicate: true },
          };
      }
      throw error;
    }
  } catch (error) {
    console.error(
      "[web-leads] storage failed",
      error instanceof Error ? error.message : error,
    );
    return fail(503, "storage_failed");
  }
}
