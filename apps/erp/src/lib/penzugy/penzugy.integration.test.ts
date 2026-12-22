// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB } from "@erp/db-core";
import { penzugyApi } from "@erp/penzugy";
import { bejovoApi } from "@erp/bizonylat";
import { betoltCashflow } from "./betolt";
import { ertesitPenzugy } from "./ertesites";

let mongo: MongoMemoryServer;
const userId = new mongoose.Types.ObjectId().toString();
const most = new Date("2027-01-06T10:00:00Z");

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "sironic_erp_penzugy";
  await connectDB();
  await mongoose.connection.syncIndexes();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("finance data against MongoDB", () => {
  it("stores balances, items and rules as the form sends them", async () => {
    expect(
      await penzugyApi.mentEgyenleg({ nap: "2027-01-01", osszeg: "1000" }, userId),
    ).toEqual({ ok: true });
    // The same day again corrects it.
    await penzugyApi.mentEgyenleg(
      { nap: "2027-01-01", osszeg: "1500", megjegyzes: "" },
      userId,
    );
    expect(await penzugyApi.listEgyenlegek()).toMatchObject([{ osszeg: 1500 }]);

    const alap = {
      irany: "kiadas",
      megnevezes: "Bérleti díj",
      kategoria: "fix",
      osszeg: "2000",
      penznem: "HUF",
      projektId: "",
      partnerNev: "",
    };
    expect(
      await penzugyApi.mentTetel({ ...alap, irany: "bevetel" }, userId),
    ).toMatchObject({ ok: false });
    const uj = await penzugyApi.mentTetel(
      { ...alap, esedekes: "2027-01-20", fizetve: "2027-01-05" },
      userId,
    );
    if (!uj.ok) throw new Error(uj.message);
    // Saving with an emptied field removes it.
    await penzugyApi.mentTetel(
      { ...alap, esedekes: "2027-01-20", fizetve: "" },
      userId,
      uj.id,
    );
    expect((await penzugyApi.listTetelek())[0]!.fizetve).toBeUndefined();

    const szabaly = await penzugyApi.mentSzabaly(
      {
        ...alap,
        kezdet: "2027-01-01",
        vege: "",
        gyakorisag: "havi",
        minden: "1",
        napAHonapban: "15",
      },
      userId,
    );
    if (!szabaly.ok) throw new Error(szabaly.message);
    const kivetel = (o: object) =>
      penzugyApi.mentKivetel(szabaly.id!, { nap: "2027-01-15", ...o }, userId);
    await kivetel({ osszeg: "100" });
    await kivetel({ osszeg: "300", ujNap: "", fizetve: "" });
    expect((await penzugyApi.listSzabalyok())[0]!.kivetelek).toEqual([
      { nap: "2027-01-15", osszeg: 300 },
    ]);
    await kivetel({ osszeg: "", kihagyva: false });
    expect((await penzugyApi.listSzabalyok())[0]!.kivetelek).toEqual([]);

    const c = await betoltCashflow(most);
    expect(c.penznemek[0]!.hetek[2]).toMatchObject({ kiadas: 2000, zaro: -2500 });
  });

  it("announces a problem once, and again after it came back", async () => {
    const kuld = vi.fn(async () => {});
    const lista = async () => (await betoltCashflow(most)).figyelmeztetesek;
    const fuggosegek = {
      figyelmeztetesek: lista,
      jogosultak: async () => [userId],
      kuld,
    };
    const elso = await ertesitPenzugy(fuggosegek);
    expect(elso.uj).toBeGreaterThan(0);
    expect(await ertesitPenzugy(fuggosegek)).toMatchObject({ uj: 0 });
    expect(kuld).toHaveBeenCalledTimes(1);

    const gondok = await lista();
    await ertesitPenzugy({ ...fuggosegek, figyelmeztetesek: async () => [] });
    expect(
      await ertesitPenzugy({ ...fuggosegek, figyelmeztetesek: async () => gondok }),
    ).toMatchObject({ uj: elso.uj });
    // Nobody to tell: nothing is marked as told.
    await ertesitPenzugy({ ...fuggosegek, figyelmeztetesek: async () => [] });
    await ertesitPenzugy({ ...fuggosegek, jogosultak: async () => [] });
    expect(await ertesitPenzugy(fuggosegek)).toMatchObject({ uj: elso.uj });
  });

  it("fills the totals of earlier invoices and tracks payment and cancellation", async () => {
    const { BejovoSzamla } = mongoose.models;
    const alap = {
      szallitoAdoszam: "1",
      szallitoNev: "Nagyker",
      kiallitas: "2027-01-05",
      muvelet: "CREATE",
    };
    await BejovoSzamla!.create({ ...alap, kulcs: "1|A|", szamlaszam: "A" });
    await BejovoSzamla!.create({ ...alap, kulcs: "1|B|", szamlaszam: "B" });
    const nav = {
      kivonat: async () => ({ oldalak: 1, tetelek: [] }),
      adat: async () => ({
        penznem: "HUF",
        brutto: 127,
        afa: 27,
        fizetesiHatarido: "2027-01-19",
        fizetesiMod: "TRANSFER",
        sorok: [],
        elolegSzamla: false,
        elolegHivatkozasok: [],
      }),
    };
    expect(await bejovoApi.kiegeszit(nav)).toMatchObject({ kesz: 2, maradt: 0 });
    const kiadasok = async () =>
      (await betoltCashflow(most)).tetelek.filter((t) => t.fajta === "bejovo");
    expect(await kiadasok()).toHaveLength(2);

    await BejovoSzamla!.create({
      ...alap,
      muvelet: "STORNO",
      kulcs: "1|C|",
      szamlaszam: "C",
      eredetiSzamlaszam: "B",
    });
    expect((await kiadasok()).map((t) => t.megnevezes)).toEqual(["A"]);
    expect(await bejovoApi.fizetveElotte("2027-02-01")).toMatchObject({ ok: true });
    expect((await kiadasok()).every((t) => t.fizetve)).toBe(true);
  });
});
