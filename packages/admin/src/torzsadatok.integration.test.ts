import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import {
  CegAdat,
  connectDB,
  dokumentumCegnev,
  getCegesBranding,
  getNativeClient,
  getTorzslistak,
  mentTorzslista,
  updateBranding,
} from "@erp/db-core";
import { partnerCimkeListaSchema, termekKategoriaListaSchema } from "./validation";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await getNativeClient().close();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

/** What the T-1 migration left behind. */
const migralt = () =>
  CegAdat.collection.insertOne({
    kulcs: "alap",
    nev: "SIROTECH Kft.",
    weboldal: "sironic.eu",
    iban: null,
    projektKategoriak: ["Telepítés"],
    termekKategoriak: [{ nev: "IT - Vezeték", elotag: "ITV" }],
  });

describe("törzslisták", () => {
  it("reads the migrated lists and saves one without touching the rest", async () => {
    await migralt();
    await mentTorzslista("projektKategoriak", ["Fejlesztés", "Telepítés"]);
    const l = await getTorzslistak();
    expect(l.projektKategoriak).toEqual(["Fejlesztés", "Telepítés"]);
    expect(l.termekKategoriak).toEqual([{ nev: "IT - Vezeték", elotag: "ITV" }]);
    expect(l.munkalapKategoriak).toEqual([]);
    expect((await CegAdat.collection.findOne({}))?.nev).toBe("SIROTECH Kft.");
  });

  it("rejects duplicates, bad prefixes and tags with a comma", () => {
    const kat = (nev: string, elotag: string) => ({ nev, elotag });
    expect(termekKategoriaListaSchema.safeParse([kat("A", "bzt")]).data).toEqual([
      kat("A", "BZT"),
    ]);
    expect(termekKategoriaListaSchema.safeParse([kat("A", "1X")]).success).toBe(false);
    expect(
      termekKategoriaListaSchema.safeParse([kat("A", ""), kat("a", "")]).success,
    ).toBe(false);
    expect(partnerCimkeListaSchema.safeParse(["a,b"]).success).toBe(false);
  });
});

describe("company name on documents", () => {
  it("prefers the legal name, and keeps a field cleared in Arculat empty", async () => {
    await updateBranding({ companyName: "SIROTECH ERP" });
    expect(dokumentumCegnev(await getCegesBranding())).toBe("SIROTECH ERP");

    await migralt();
    const b = await getCegesBranding();
    expect(dokumentumCegnev(b)).toBe("SIROTECH Kft.");
    expect(b.cegWeboldal).toBe("sironic.eu");
    expect(b.cegIban).toBeUndefined();

    await updateBranding({ cegNev: "Más Kft.", cegWeboldal: "" });
    const c = await getCegesBranding();
    expect(dokumentumCegnev(c)).toBe("Más Kft.");
    expect(c.cegWeboldal).toBe("");
  });
});
