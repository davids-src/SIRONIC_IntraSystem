import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose, { Types } from "mongoose";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import { connectDB } from "@erp/db-core";
import { infraApi } from "./api";
import { InfraOldal, InfraStack } from "./models";

let mongo: MongoMemoryServer;
const TITOK = "mongodb://titok:jelszo@db/x";
const telepitesId = new Types.ObjectId();
let stackId = "";
let oldalId = "";

beforeAll(async () => {
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
  const stack = await InfraStack.create({ nev: "sakk", portainerStackId: 65 });
  const oldal = await InfraOldal.create({
    nev: "pelda.hu",
    hostnevek: ["pelda.hu"],
    szolgaltatas: "web",
    port: 3000,
    partnerId: "p1",
  });
  stackId = String(stack._id);
  oldalId = String(oldal._id);
  const db = mongoose.connection.db!;
  // Shape as `scripts/migrate/potlas-lib.ts` writes it: legacy fields plus regiId/partnerId.
  await db.collection("infra_regi_telepitesek").insertOne({
    _id: telepitesId,
    regiId: "r1",
    deployment_number: "DEP-000001",
    name: "pelda.hu",
    domain: "pelda.hu",
    status: "live",
    external_ids: { portainer_stack_id: 65 },
    stack: {
      stack_name: "sakk",
      template_id: "t1",
      compose_yaml: `services:\n  web:\n    environment: [X=${TITOK}]\n`,
      env: [{ name: "MONGODB_URI", value: TITOK }],
    },
    provision_token_encrypted: "iv:tag:ct",
    steps: [{ key: "proxy_host", status: "done" }],
    created_at: new Date("2026-01-02T00:00:00Z"),
  });
  await db.collection("infra_regi_esemenyek").insertOne({
    regiId: "e1",
    deployment_id: "r1",
    kind: "import",
    message: "Importálva",
    detail: { env: TITOK },
    created_at: new Date("2026-01-03T00:00:00Z"),
  });
  await db.collection("infra_regi_sablonok").insertOne({
    regiId: "t1",
    name: "Alap",
    compose_yaml: `x: ${TITOK}`,
    placeholders: [{ key: "URI", label: "URI", secret: true, default_value: TITOK }],
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("korábbi telepítések", () => {
  it("az élő stackhez, oldalhoz és partnerhez köti, titkok nélkül", async () => {
    const lista = await infraApi.listRegiTelepitesek({
      partnerNevek: new Map([["p1", "Példa Kft."]]),
    });
    expect(lista).toMatchObject([
      { azonosito: "DEP-000001", stackId, oldalId, partnerNev: "Példa Kft." },
    ]);
    expect(await infraApi.listRegiTelepitesek({ stackId })).toHaveLength(1);
    expect(await infraApi.listRegiTelepitesek({ oldalId })).toHaveLength(1);
    expect(await infraApi.listRegiTelepitesek({ partnerId: "p1" })).toHaveLength(1);
    expect(await infraApi.listRegiTelepitesek({ partnerId: "p2" })).toHaveLength(0);

    const d = await infraApi.getRegiTelepites(String(telepitesId));
    expect(d).toMatchObject({
      envNevek: ["MONGODB_URI"],
      vanCompose: true,
      sablonNev: "Alap",
      esemenyek: [{ fajta: "import", uzenet: "Importálva" }],
    });
    const sablonok = await infraApi.listRegiSablonok();
    expect(JSON.stringify([lista, d, sablonok])).not.toContain("jelszo");
    expect(JSON.stringify(d)).not.toContain("iv:tag:ct");
  });

  it("a titkokat csak a külön hívás adja vissza", async () => {
    const t = await infraApi.getRegiTelepitesTitkok(String(telepitesId));
    expect(t.env).toEqual([{ name: "MONGODB_URI", value: TITOK }]);
    expect(t.compose).toContain(TITOK);
    const [s] = await infraApi.listRegiSablonok({ titkok: true });
    expect(s?.compose).toContain(TITOK);
    expect(await infraApi.getRegiTelepites("nem-id")).toBeNull();
  });
});
