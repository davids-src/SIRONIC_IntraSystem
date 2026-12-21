import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import { connectDB, User } from "@erp/db-core";
import { eszkozApi } from "./api";
import { Eszkoz } from "./models/Eszkoz";
import { EszkozMozgas } from "./models/EszkozMozgas";

let mongo: MongoMemoryServer;

async function felhasznalo(name: string, isActive = true) {
  const u = await User.create({
    email: `${name.toLowerCase()}@example.com`,
    name,
    roleIds: [],
    isActive,
  });
  return String(u._id);
}

async function ujEszkoz(actor: string, megnevezes = "Fúrógép") {
  const r = await eszkozApi.createEszkoz(
    { megnevezes, marka: "Bosch", fizikaiAllapot: "uj" },
    actor,
  );
  if (!r.ok || !r.id) throw new Error("create failed");
  return r.id;
}

beforeAll(async () => {
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("eszkozApi", () => {
  it("full lifecycle writes the movement log and notifies the recipient", async () => {
    const admin = await felhasznalo("Admin");
    const bela = await felhasznalo("Bela");
    const id = await ujEszkoz(admin);

    const ki = await eszkozApi.checkOut(id, bela, "Építkezésre", admin);
    expect(ki.ok).toBe(true);
    if (ki.ok) {
      expect(ki.ertesitesek).toHaveLength(1);
      expect(ki.ertesitesek[0]!.userIds).toEqual([bela]);
    }
    let d = await eszkozApi.getEszkoz(id);
    expect(d?.allapot).toBe("kiadva");
    expect(d?.birtokosId).toBe(bela);

    expect((await eszkozApi.checkIn(id, "megfelelo", undefined, admin)).ok).toBe(true);
    d = await eszkozApi.getEszkoz(id);
    expect(d?.allapot).toBe("raktaron");
    expect(d?.birtokosId).toBeUndefined();
    expect(d?.fizikaiAllapot).toBe("megfelelo");

    expect((await eszkozApi.startMaintenance(id, "Szénkefe", admin)).ok).toBe(true);
    expect((await eszkozApi.endMaintenance(id, undefined, admin, "jo")).ok).toBe(true);
    expect((await eszkozApi.markLost(id, undefined, admin)).ok).toBe(true);
    expect((await eszkozApi.retire(id, undefined, admin)).ok).toBe(true);

    d = await eszkozApi.getEszkoz(id);
    expect(d?.allapot).toBe("kivonva");
    expect(d?.mozgasok.map((m) => m.tipus).reverse()).toEqual([
      "kiadas",
      "visszavetel",
      "szerviz_kezdete",
      "szerviz_vege",
      "elveszett",
      "kivonas",
    ]);
    expect(d?.mozgasok.at(-1)?.celNev).toBe("Bela");
  });

  it("enforces invariants", async () => {
    const admin = await felhasznalo("Admin");
    const bela = await felhasznalo("Bela");
    const inaktiv = await felhasznalo("Ina", false);
    const id = await ujEszkoz(admin);

    expect((await eszkozApi.checkIn(id, "jo", undefined, admin)).ok).toBe(false);
    expect((await eszkozApi.endMaintenance(id, undefined, admin)).ok).toBe(false);
    expect((await eszkozApi.checkOut(id, inaktiv, undefined, admin)).ok).toBe(false);
    expect((await eszkozApi.checkOut(id, bela, undefined, admin)).ok).toBe(true);
    expect((await eszkozApi.checkOut(id, admin, undefined, admin)).ok).toBe(false);

    await eszkozApi.retire(id, undefined, admin);
    for (const r of [
      await eszkozApi.checkOut(id, bela, undefined, admin),
      await eszkozApi.checkIn(id, "jo", undefined, admin),
      await eszkozApi.startMaintenance(id, undefined, admin),
      await eszkozApi.markLost(id, undefined, admin),
      await eszkozApi.retire(id, undefined, admin),
    ]) {
      expect(r.ok).toBe(false);
    }
    expect(
      (await eszkozApi.updateEszkoz(id, { megnevezes: "X", fizikaiAllapot: "jo" })).ok,
    ).toBe(false);
  });

  it("concurrent double check-out: exactly one wins", async () => {
    const admin = await felhasznalo("Admin");
    const a = await felhasznalo("Aron");
    const b = await felhasznalo("Bela");
    const id = await ujEszkoz(admin);

    const results = await Promise.all([
      eszkozApi.checkOut(id, a, undefined, admin),
      eszkozApi.checkOut(id, b, undefined, admin),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await EszkozMozgas.countDocuments({ eszkozId: id, tipus: "kiadas" })).toBe(1);
    const doc = await Eszkoz.findById(id).lean();
    expect(doc?.statusHistory.filter((s) => s.key === "kiadva")).toHaveLength(1);
  });

  it("listMyAssignments returns held tools as assignments", async () => {
    const admin = await felhasznalo("Admin");
    const bela = await felhasznalo("Bela");
    const id = await ujEszkoz(admin);
    await ujEszkoz(admin, "Fűrész");
    await eszkozApi.checkOut(id, bela, undefined, admin);

    const refs = await eszkozApi.listMyAssignments(bela);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({ module: "eszkoz", kind: "assignment", entityId: id });
    await eszkozApi.checkIn(id, "jo", undefined, admin);
    expect(await eszkozApi.listMyAssignments(bela)).toHaveLength(0);
  });

  it("delete only without history, and the log is append-only", async () => {
    const admin = await felhasznalo("Admin");
    const bela = await felhasznalo("Bela");
    const tiszta = await ujEszkoz(admin, "Tiszta");
    expect((await eszkozApi.deleteEszkoz(tiszta)).ok).toBe(true);

    const id = await ujEszkoz(admin);
    await eszkozApi.checkOut(id, bela, undefined, admin);
    const r = await eszkozApi.deleteEszkoz(id);
    expect(r.ok).toBe(false);
    expect(await Eszkoz.exists({ _id: id })).not.toBeNull();

    await expect(EszkozMozgas.deleteMany({})).rejects.toThrow();
    await expect(
      EszkozMozgas.updateOne({ eszkozId: id }, { jegyzet: "x" }),
    ).rejects.toThrow();
  });

  it("summary counts and duplicate gyári szám", async () => {
    const admin = await felhasznalo("Admin");
    const bela = await felhasznalo("Bela");
    const a = await ujEszkoz(admin, "A");
    const b = await ujEszkoz(admin, "B");
    await ujEszkoz(admin, "C");
    await eszkozApi.checkOut(a, bela, undefined, admin);
    await eszkozApi.startMaintenance(b, undefined, admin);
    expect(await eszkozApi.getOsszegzes()).toEqual({
      osszes: 3,
      kiadva: 1,
      szervizben: 1,
      elveszett: 0,
    });

    expect(
      (
        await eszkozApi.updateEszkoz(a, {
          megnevezes: "A",
          gyariSzam: "SN1",
          fizikaiAllapot: "jo",
        })
      ).ok,
    ).toBe(true);
    const dup = await eszkozApi.createEszkoz(
      { megnevezes: "D", gyariSzam: "SN1", fizikaiAllapot: "jo" },
      admin,
    );
    expect(dup.ok).toBe(false);
  });
});

describe("createEszkoz from a document line", () => {
  it("returns the same record when the same source is booked again", async () => {
    const actor = new mongoose.Types.ObjectId().toString();
    const input = { megnevezes: "IP kamera", fizikaiAllapot: "uj" as const };
    const a = await eszkozApi.createEszkoz(input, actor, "nav:x:0:0");
    const b = await eszkozApi.createEszkoz(input, actor, "nav:x:0:0");
    const c = await eszkozApi.createEszkoz(input, actor);
    expect(a).toMatchObject({ ok: true });
    expect(b).toMatchObject({ ok: true, id: a.ok ? a.id : "" });
    expect(c.ok && a.ok && c.id !== a.id).toBe(true);
  });
});

describe("beszerzés (purchase cost)", () => {
  const ar = {
    nap: "2027-02-03",
    netto: 100_000,
    afaKulcs: 27,
    penznem: "HUF" as const,
    bizonylatMediaId: "m1",
  };

  it("stores the cost with the asset and lists it for the finances", async () => {
    const admin = await felhasznalo("Admin");
    const r = await eszkozApi.createEszkoz(
      { megnevezes: "Fúrógép", fizikaiAllapot: "uj", beszerzes: ar },
      admin,
    );
    expect(r.ok).toBe(true);
    const id = r.ok ? r.id! : "";
    expect((await eszkozApi.getEszkoz(id))?.beszerzes).toMatchObject(ar);
    await ujEszkoz(admin, "Ár nélkül");
    const lista = await eszkozApi.listBeszerzesek();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ id, navKonyvelt: false });
    const sor = (await eszkozApi.listEszkozok({ page: 1, pageSize: 50 } as never)).data;
    expect(sor.find((x) => x._id === id)?.beszerzesNetto).toBe(100_000);
  });

  it("marks tools created by an invoice line and rejects a negative price", async () => {
    const admin = await felhasznalo("Admin");
    const r = await eszkozApi.createEszkoz(
      { megnevezes: "Daru", fizikaiAllapot: "uj", beszerzes: ar },
      admin,
      "nav:abc:0:0",
    );
    expect(r.ok).toBe(true);
    expect((await eszkozApi.listBeszerzesek())[0]!.navKonyvelt).toBe(true);
    const rossz = await eszkozApi.createEszkoz(
      { megnevezes: "X", fizikaiAllapot: "uj", beszerzes: { ...ar, netto: -1 } },
      admin,
    );
    expect(rossz.ok).toBe(false);
  });

  it("updates, links to an invoice, unlinks and clears the cost", async () => {
    const admin = await felhasznalo("Admin");
    const id = await ujEszkoz(admin);
    expect((await eszkozApi.kapcsolSzamla(id, "n1")).ok).toBe(false); // no cost yet
    const alap = { megnevezes: "Fúrógép", fizikaiAllapot: "uj" as const };
    expect((await eszkozApi.updateEszkoz(id, { ...alap, beszerzes: ar })).ok).toBe(true);
    expect(
      (await eszkozApi.kapcsolSzamla(id, "n1", { szamlaszam: "B-1", szallito: "Nagyker" }))
        .ok,
    ).toBe(true);
    expect((await eszkozApi.getEszkoz(id))?.beszerzes).toMatchObject({
      bejovoSzamlaId: "n1",
      szamlaszam: "B-1",
    });
    expect((await eszkozApi.listSzamlaEszkozei("n1"))[0]?.id).toBe(id);
    await eszkozApi.kapcsolSzamla(id, null);
    expect((await eszkozApi.getEszkoz(id))?.beszerzes?.bejovoSzamlaId).toBeUndefined();
    await eszkozApi.updateEszkoz(id, alap);
    expect((await eszkozApi.getEszkoz(id))?.beszerzes).toBeUndefined();
  });

  it("does not change a retired tool", async () => {
    const admin = await felhasznalo("Admin");
    const id = await ujEszkoz(admin);
    await eszkozApi.retire(id, undefined, admin);
    const r = await eszkozApi.updateEszkoz(id, {
      megnevezes: "Fúrógép",
      fizikaiAllapot: "uj",
      beszerzes: ar,
    });
    expect(r.ok).toBe(false);
  });
});

