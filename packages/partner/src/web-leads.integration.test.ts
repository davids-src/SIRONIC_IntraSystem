import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import { connectDB, User } from "@erp/db-core";
import { Erdeklodo } from "./models/Erdeklodo";
import { Partner } from "./models/Partner";
import { partnerApi } from "./api";
import { partnerSchema } from "./validation";
import {
  WEBOLDAL_EMAIL,
  feldolgozWebErdeklodo,
  mapWebLead,
  webLeadSchema,
  webLeadSignature,
  webLeadSignatureValid,
} from "./web-leads";

let mongo: MongoMemoryServer;
const SECRET = "titok-".repeat(6);
const NOW = new Date("2026-11-26T12:00:00Z");
const ts = String(Math.floor(NOW.getTime() / 1000));

beforeAll(async () => {
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
  await Erdeklodo.init();
});
afterEach(async () => {
  await Erdeklodo.deleteMany({});
  await User.deleteMany({});
  await Partner.deleteMany({});
});
afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const payload = (o: Record<string, unknown> = {}) => ({
  version: 1,
  externalId: "7b0c4f7a-1c52-4a5e-9d3e-0f5d9a1b2c3d",
  siteId: "kamerafehervar",
  domain: "kamerafehervar.hu",
  brand: "SIROTECH",
  formId: "contact",
  intent: "contact",
  submittedAt: "2026-11-26T11:59:00.000Z",
  locale: "hu",
  contact: {
    name: "Teszt Elek",
    email: "t@example.hu",
    phone: "+36301234567",
    company: "",
    city: "Székesfehérvár",
  },
  message: "Kamerát kérek",
  fields: { db: 4 },
  consent: { privacy: true, marketing: false, textVersion: "2026-11" },
  attribution: {
    utm_source: "google",
    utm_medium: "cpc",
    landingPage: "https://kamerafehervar.hu/",
  },
  ...o,
});

function call(
  body: unknown,
  over: { secret?: string | null; ts?: string; sig?: string; site?: string } = {},
) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const t = over.ts ?? ts;
  const headers = new Headers({
    "x-sironic-site": over.site ?? "kamerafehervar",
    "x-sironic-timestamp": t,
    "x-sironic-signature": over.sig ?? webLeadSignature(SECRET, t, raw),
  });
  return feldolgozWebErdeklodo(raw, headers, {
    getSecret: async () => (over.secret === undefined ? SECRET : over.secret),
    now: () => NOW,
  });
}

describe("web lead signature (pure)", () => {
  it("accepts a valid signature and rejects tampering / wrong secret / stale ts", () => {
    const raw = "{}";
    const sig = webLeadSignature(SECRET, ts, raw);
    const base = {
      secret: SECRET,
      timestamp: ts,
      signature: sig,
      rawBody: raw,
      nowSeconds: Number(ts),
    };
    expect(webLeadSignatureValid(base)).toBe(true);
    expect(webLeadSignatureValid({ ...base, rawBody: "{ }" })).toBe(false);
    expect(webLeadSignatureValid({ ...base, secret: "x" })).toBe(false);
    expect(webLeadSignatureValid({ ...base, nowSeconds: Number(ts) + 301 })).toBe(false);
    expect(webLeadSignatureValid({ ...base, signature: null })).toBe(false);
  });
});

describe("mapWebLead (pure)", () => {
  it("maps brand, source and status; quote -> arajanlat_szukseges", () => {
    const quote = mapWebLead(
      webLeadSchema.parse(payload({ intent: "quote", formId: "quote" })),
    );
    expect(quote.allapot).toBe("arajanlat_szukseges");
    expect(quote.forras).toBe("web:kamerafehervar.hu/quote");
    expect(quote.uzletiEgyseg).toBe("Sirotech");
    expect(quote.cegNev).toBe("Teszt Elek");
    expect(mapWebLead(webLeadSchema.parse(payload())).allapot).toBe("cel");
  });
});

describe("POST web-leads handler", () => {
  it("401 on bad signature, unknown site, stale timestamp — nothing stored", async () => {
    expect((await call(payload(), { sig: "sha256=" + "0".repeat(64) })).status).toBe(401);
    expect((await call(payload(), { secret: null })).status).toBe(401);
    expect((await call(payload(), { ts: String(Number(ts) - 600) })).status).toBe(401);
    expect(await Erdeklodo.countDocuments()).toBe(0);
  });

  it("422 on schema error and site mismatch (signed)", async () => {
    expect((await call({ version: 1 })).status).toBe(422);
    expect((await call("not json")).status).toBe(422);
    expect((await call(payload({ siteId: "masik" }))).status).toBe(422);
    expect(await Erdeklodo.countDocuments()).toBe(0);
  });

  it("201 creates the Erdeklodo with system user, snapshot, attribution", async () => {
    const r = await call(payload());
    expect(r.status).toBe(201);
    const doc = (await Erdeklodo.findById(r.body.erdeklodoId).lean())!;
    expect(doc.status.key).toBe("cel");
    expect(doc.forras).toBe("web:kamerafehervar.hu/contact");
    expect(doc.uzletiEgyseg).toBe("Sirotech");
    expect(doc.siteId).toBe("kamerafehervar");
    expect(doc.attribution?.utm_source).toBe("google");
    expect((doc.webPayload as { externalId: string }).externalId).toBe(
      payload().externalId,
    );
    const sys = (await User.findOne({ email: WEBOLDAL_EMAIL }).lean())!;
    expect(sys.name).toBe("Weboldal");
    expect(sys.isActive).toBe(false);
    expect(String(doc.status.changedBy)).toBe(String(sys._id));
    expect(doc.tevekenysegek[0]!.felhasznaloNev).toBe("Weboldal");
  });

  it("quote intent starts at arajanlat_szukseges", async () => {
    const r = await call(payload({ intent: "quote", formId: "quote" }));
    expect((await Erdeklodo.findById(r.body.erdeklodoId).lean())!.status.key).toBe(
      "arajanlat_szukseges",
    );
  });

  it("idempotent: same externalId -> 200 duplicate, one document; concurrent too", async () => {
    const first = await call(payload());
    const second = await call(payload());
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ erdeklodoId: first.body.erdeklodoId, duplicate: true });
    await Erdeklodo.deleteMany({});
    const both = await Promise.all([call(payload()), call(payload())]);
    expect(both.map((x) => x.status).sort()).toEqual([200, 201]);
    expect(await Erdeklodo.countDocuments()).toBe(1);
  });

  it("same externalId on another site is a different lead", async () => {
    await call(payload());
    const other = await call(payload({ siteId: "itfehervar" }), { site: "itfehervar" });
    expect(other.status).toBe(201);
    expect(await Erdeklodo.countDocuments()).toBe(2);
  });
});

describe("from web lead to partner and offer", () => {
  const me = { id: "64b000000000000000000001", nev: "Teszt" };
  const create = async (o: Record<string, unknown> = {}) =>
    String((await call(payload(o))).body.erdeklodoId);

  it("an invalid visitor e-mail does not block the conversion; a person stays a person", async () => {
    const id = await create({
      contact: { name: "Teszt Elek", email: "nem-email", phone: "" },
    });
    const lead = (await partnerApi.getErdeklodo(id))!;
    expect(lead.email).toBeUndefined();
    expect(lead.megjegyzes).toContain("nem-email");
    const r = await partnerApi.convertErdeklodoToPartner(id, me);
    expect(r.ok).toBe(true);
    expect((await Partner.findOne().lean())!.tipus).toBe("magansemely");
  });

  it("links an existing partner once, then the offer made from the lead", async () => {
    const partner = await partnerApi.createPartner(
      partnerSchema.parse({ tipus: "ceg", nev: "Régi Ügyfél Kft." }),
    );
    if (!partner.ok) throw new Error(partner.message);
    const id = await create();
    const offer = { id: "64b0000000000000000000aa", partnerId: partner.id };

    expect((await partnerApi.linkErdeklodoAjanlat(id, offer, me)).ok).toBe(false);
    expect((await partnerApi.linkErdeklodoPartner(id, partner.id, me)).ok).toBe(true);
    expect((await partnerApi.linkErdeklodoPartner(id, partner.id, me)).ok).toBe(false);
    expect((await partnerApi.linkErdeklodoAjanlat(id, offer, me)).ok).toBe(true);
    const newer = { ...offer, id: "64b0000000000000000000bb" };
    await partnerApi.linkErdeklodoAjanlat(id, newer, me);

    expect((await partnerApi.getErdeklodo(id))!.ajanlatId).toBe(newer.id);
    for (const a of [offer.id, newer.id])
      expect((await partnerApi.getErdeklodoByAjanlat(a))?.id).toBe(id);
    expect(await partnerApi.getErdeklodoByAjanlat("masik")).toBeNull();
  });

  it("the secret is audited only for a correctly signed request", async () => {
    const used: string[] = [];
    const raw = JSON.stringify(payload());
    const send = (sig: string) =>
      feldolgozWebErdeklodo(
        raw,
        new Headers({
          "x-sironic-site": "kamerafehervar",
          "x-sironic-timestamp": ts,
          "x-sironic-signature": sig,
        }),
        {
          getSecret: async () => SECRET,
          onVerified: async (s) => void used.push(s),
          now: () => NOW,
        },
      );
    await send("sha256=" + "0".repeat(64));
    expect(used).toEqual([]);
    await send(webLeadSignature(SECRET, ts, raw));
    expect(used).toEqual(["kamerafehervar"]);
  });
});
