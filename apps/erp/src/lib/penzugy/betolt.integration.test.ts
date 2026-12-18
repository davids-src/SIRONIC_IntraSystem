// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB } from "@erp/db-core";
import { ertekesitesApi, ertekesitesCashflowApi } from "@erp/ertekesites";
import { ajanlatAllapotSchema, ajanlatSchema } from "@erp/ertekesites/validation";
import { projektApi, projektKapcsolatApi } from "@erp/projekt";
import { betoltCashflow } from "./betolt";

let mongo: MongoMemoryServer;
const userId = new mongoose.Types.ObjectId().toString();
const szereplo = { id: userId, nev: "Teszt Elek" };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "sironic_erp_cashflow";
  await connectDB();
  await mongoose.connection.syncIndexes();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("cash flow chain against MongoDB", () => {
  it("joins an accepted offer, its payment plan and its project", async () => {
    const { id } = await ertekesitesApi.createAjanlat(
      ajanlatSchema.parse({
        cim: "Kamerarendszer",
        partnerId: "p1",
        sorok: [
          {
            forras: "kezi",
            sorTipus: "termek",
            leiras: "Kamera",
            mennyiseg: 1,
            egyseg: "db",
            nettoEgysegar: 1000,
            afaKulcs: 27,
            beszerzesiEgysegar: 600,
          },
        ],
      }),
      { partnerNev: "Acme Kft." },
      szereplo,
    );
    for (const allapot of ["elkuldve", "elfogadva"] as const)
      await ertekesitesApi.changeAjanlatAllapot(
        id,
        ajanlatAllapotSchema.parse({ allapot }),
        szereplo,
      );

    const nap = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
    const ment = (tetelek: unknown) =>
      ertekesitesCashflowApi.mentUtemezes("ajanlat", id, tetelek, userId);
    expect(await ment([{ esedekes: "", osszeg: 1 }])).toMatchObject({ ok: false });
    expect(await ment([{ esedekes: nap, osszeg: 100 }])).toEqual({ ok: true });
    expect(await ment([{ esedekes: nap, osszeg: 1270 }])).toEqual({ ok: true });

    const projekt = await projektApi.createProjekt(
      { nev: "Kamera projekt", felelosId: "" },
      szereplo,
    );
    if (!projekt.ok) throw new Error(projekt.message);
    const projektId = projekt.id!;
    expect(await projektKapcsolatApi.setAjanlat(projektId, id)).toBe(true);
    expect(await projektKapcsolatApi.setAjanlat(projektId, "masik")).toBe(false);

    const c = await betoltCashflow();
    expect(c.tetelek).toMatchObject([
      { nap, osszeg: 1270, fedezet: 400, fajta: "terv", fuggoben: false },
    ]);
    expect(c.ajanlatok[0]!.projektek.map((p) => p.id)).toEqual([projektId]);

    expect(await projektKapcsolatApi.setAjanlat(projektId, null, id)).toBe(true);
    expect(await ment([])).toEqual({ ok: true });
    expect(await ertekesitesCashflowApi.getUtemezes("ajanlat", id)).toEqual([]);
  });
});
