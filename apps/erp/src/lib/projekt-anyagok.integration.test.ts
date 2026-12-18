// @vitest-environment node
/** Project material list end to end: list, reservation, release and purchase order drafts. */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB, User } from "@erp/db-core";
import { arlistaApi } from "@erp/arlista";
import { createTermekSchema } from "@erp/arlista/validation";
import { keszletApi } from "@erp/keszlet";
import { partnerApi } from "@erp/partner";
import { projektApi } from "@erp/projekt";
import { projektSchema } from "@erp/projekt/validation";
import {
  anyagFeloldas,
  anyagFoglalas,
  anyagMegrendelok,
  anyagOsszesites,
} from "./projekt-anyagok";

let mongo: MongoMemoryServer;
let actor: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "sironic_erp_projekt_anyagok";
  await connectDB();
}, 120_000);

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

async function seed() {
  const u = await User.create({
    email: `t${Math.random()}@x.hu`,
    name: "Teszt Elek",
    passwordHash: "x",
    isActive: true,
  } as never);
  actor = String(u._id);
  const t = await arlistaApi.createTermek(
    createTermekSchema.parse({
      nev: "IP kamera",
      kategoria: "Kamera",
      egyseg: "db",
      nettoAr: 50_000,
    }),
  );
  if (!t.ok || !t.id) throw new Error("termék létrehozása sikertelen");
  const p = await projektApi.createProjekt(projektSchema.parse({ nev: "Iroda" }), {
    id: actor,
    nev: "Teszt Elek",
  });
  if (!p.ok || !p.id) throw new Error("projekt létrehozása sikertelen");
  return { termekId: t.id, projektId: p.id };
}

async function raktarban(termekId: string, mennyiseg: number) {
  const r = await keszletApi.bevetelez(
    [
      {
        arlistaTermekId: termekId,
        mennyiseg,
        termek: { nev: "IP kamera", kod: "K-1", egyseg: "db" },
      },
    ],
    { referenceType: "kezi", referenceId: `b-${termekId}` },
    actor,
  );
  expect(r.ok).toBe(true);
}

const foglaltKeszlet = async (termekId: string) =>
  (await keszletApi.termekSorok([termekId])).reduce((s, x) => s + x.foglalt, 0);

async function felvesz(projektId: string, termekId: string, szukseges: number) {
  const r = await projektApi.addAnyag(projektId, {
    arlistaTetelId: termekId,
    nev: "IP kamera",
    egyseg: "db",
    szukseges,
  });
  expect(r.ok).toBe(true);
  return (await projektApi.listAnyagok(projektId))[0]!.id;
}

describe("projekt anyagigény", () => {
  it("foglal és felold a készlettel együtt, ismételt kérés nem duplikál", async () => {
    const { termekId, projektId } = await seed();
    await raktarban(termekId, 5);
    const id = await felvesz(projektId, termekId, 8);

    expect((await anyagFoglalas(projektId, id, 6, "m1", actor)).ok).toBe(false);
    expect((await anyagFoglalas(projektId, id, 4, "m2", actor)).ok).toBe(true);
    expect((await anyagFoglalas(projektId, id, 4, "m2", actor)).ok).toBe(true);
    expect(await foglaltKeszlet(termekId)).toBe(4);
    expect((await projektApi.listAnyagok(projektId))[0]!.foglalt).toBe(4);

    expect((await projektApi.removeAnyag(projektId, id)).ok).toBe(false);
    expect((await projektApi.setAnyagSzukseges(projektId, id, 3)).ok).toBe(false);
    expect((await projektApi.deleteProjekt(projektId)).ok).toBe(false);

    expect((await anyagFeloldas(projektId, id, 5, "m3", actor)).ok).toBe(false);
    expect((await anyagFeloldas(projektId, id, 4, "m4", actor)).ok).toBe(true);
    expect((await anyagFeloldas(projektId, id, 4, "m4", actor)).ok).toBe(true);
    expect(await foglaltKeszlet(termekId)).toBe(0);
    expect((await projektApi.removeAnyag(projektId, id)).ok).toBe(true);
  });

  it("azonosító nélküli, migrált foglalt tételt felold, más projekt foglalását nem bántja", async () => {
    const { termekId, projektId } = await seed();
    await raktarban(termekId, 10);
    // Legacy reservation: in stock without any project reference, on the project without `_id`.
    await keszletApi.foglal(
      [{ arlistaTermekId: termekId, mennyiseg: 3 }],
      { referenceType: "kezi", referenceId: "migracio:s1" },
      actor,
    );
    await keszletApi.foglal(
      [{ arlistaTermekId: termekId, mennyiseg: 2 }],
      { referenceType: "projekt", referenceId: "masik:a:m" },
      actor,
    );
    await mongoose.connection.collection("projekt_projektek").updateOne(
      { _id: new mongoose.Types.ObjectId(projektId) },
      {
        $set: {
          szuksegesAnyagok: [
            {
              arlistaTetelId: termekId,
              nev: "IP kamera",
              egyseg: "db",
              szukseges: 3,
              foglalt: 3,
            },
          ],
        },
      },
    );
    const [elso] = await projektApi.listAnyagok(projektId);
    const [masodik] = await projektApi.listAnyagok(projektId);
    expect(elso!.id).toBe(masodik!.id);

    expect((await anyagFeloldas(projektId, elso!.id, 3, "m1", actor)).ok).toBe(true);
    expect(await foglaltKeszlet(termekId)).toBe(2);
  });

  it("a hiányzó mennyiségről egyszer készít megrendelőlap-piszkozatot", async () => {
    const { termekId, projektId } = await seed();
    await raktarban(termekId, 2);
    const id = await felvesz(projektId, termekId, 5);
    await anyagFoglalas(projektId, id, 2, "m1", actor);
    const b = await partnerApi.listPartnerOptions();
    expect(b).toHaveLength(0);
    await mongoose.connection
      .collection("partnerek")
      .insertOne({ nev: "Besz Kft.", archivalt: false });
    const [beszallito] = await partnerApi.listPartnerOptions();

    const rendel = () =>
      anyagMegrendelok(
        projektId,
        [{ anyagId: id, beszallitoId: beszallito!.id }],
        { id: actor, nev: "Teszt Elek" },
        { userId: actor, permissions: [] },
      );
    expect((await rendel()).ok).toBe(true);
    expect((await rendel()).ok).toBe(false);

    const { anyagok, rendelesek } = await anyagOsszesites(projektId);
    expect(rendelesek).toHaveLength(1);
    expect(anyagok[0]).toMatchObject({ rendelve: 3, hianyzik: 0 });
  });
});
