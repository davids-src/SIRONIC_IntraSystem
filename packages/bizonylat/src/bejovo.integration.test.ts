import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createTestMongo } from "@erp/test-utils/mongo-memory";
import { connectDB } from "@erp/db-core";
import { bejovoApi, idoszakok } from "./bejovo-api";
import type { EszkozBeszerzesAdat, KonyvelesPortok, SorCel } from "./bejovo-shared";
import { bizonylatCashflowApi } from "./cashflow-api";
import { BejovoSzamla } from "./models/BejovoSzamla";
import { NavKapcsolat } from "./models/BejovoBeallitas";
import type { NavKivonat, NavPort } from "./nav/client";

let mongo: MongoMemoryServer;
const actor = new mongoose.Types.ObjectId().toString();
const MIND: SorCel[] = ["keszlet", "eszkoz", "koltseg"];
const MA = new Date().toISOString().slice(0, 10);
const prevKey = process.env.SECRETS_ENCRYPTION_KEY;

beforeAll(async () => {
  process.env.SECRETS_ENCRYPTION_KEY = "0".repeat(64);
  mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
});
afterEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
});
afterAll(async () => {
  process.env.SECRETS_ENCRYPTION_KEY = prevKey;
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const kivonat = (
  szamlaszam: string,
  o: Partial<NavKivonat> = {},
): NavKivonat & { sor?: number; egyseg?: string; eredeti?: string } => ({
  szamlaszam,
  muvelet: "CREATE",
  kiallitas: MA,
  szallitoAdoszam: "87654321",
  szallitoNev: "Kamera Kft.",
  penznem: "HUF",
  nettoHuf: 20000,
  ...o,
});

function nav(szamlak: Array<ReturnType<typeof kivonat>>): NavPort {
  return {
    async kivonat() {
      return { oldalak: 1, tetelek: szamlak };
    },
    async adat(k) {
      const sz = szamlak.find((s) => s.szamlaszam === k.szamlaszam)!;
      return {
        penznem: "HUF",
        elolegSzamla: false,
        elolegHivatkozasok: [],
        eredetiSzamlaszam: sz.eredeti,
        sorok: [
          {
            sorszam: 1,
            megnevezes: "IP kamera",
            cikkszam: "CAM-1",
            mennyiseg: sz.sor ?? 2,
            egyseg: sz.egyseg ?? "db",
            nettoHuf: 20000,
            netto: 20000,
            afaKulcs: 27,
          },
        ],
      };
    },
  };
}

function portok(o: { keszletHiba?: boolean; eszkozDob?: number } = {}) {
  const koltsegek: Array<EszkozBeszerzesAdat | undefined> = [];
  const keszlet = new Map<string, { mennyiseg: number; egysegarHuf?: number }>();
  const eszkozok = new Map<string, string>();
  let eszkozHivas = 0;
  const p: KonyvelesPortok = {
    async keszlet(be) {
      if (o.keszletHiba) return { ok: false, message: "Ismeretlen raktárhely." };
      keszlet.set(be.referencia, be);
      return { ok: true, cimke: "IP kamera (T-1)" };
    },
    async eszkoz(be) {
      if (++eszkozHivas === o.eszkozDob) throw new Error("hálózat");
      koltsegek.push(be.beszerzes);
      if (!eszkozok.has(be.forrasKulcs))
        eszkozok.set(be.forrasKulcs, new mongoose.Types.ObjectId().toString());
      return { ok: true, id: eszkozok.get(be.forrasKulcs)! };
    },
    async termek() {
      return { nev: "IP kamera", egyseg: "db" };
    },
  };
  return { p, keszlet, eszkozok, koltsegek };
}

const letolt = (port: NavPort, p: KonyvelesPortok, szabad: SorCel[] = MIND) =>
  bejovoApi.letolt({ datumTol: MA, datumIg: MA }, actor, p, szabad, port);
const idk = async () =>
  (await BejovoSzamla.find().sort({ createdAt: 1 }).lean()).map((s) => String(s._id));
const sor = async (id: string) => (await bejovoApi.getSzamla(id))!.sorok[0]!;

describe("incoming invoices", () => {
  it("splits a range into NAV's at most 35-day windows", () => {
    expect(idoszakok("2026-01-01", "2026-02-10")).toEqual([
      ["2026-01-01", "2026-02-04"],
      ["2026-02-05", "2026-02-10"],
    ]);
  });

  it("downloads the same period twice without duplicates", async () => {
    const { p } = portok();
    const port = nav([kivonat("A-1"), kivonat("A-2")]);
    expect(await letolt(port, p)).toMatchObject({ ok: true, uj: 2 });
    expect(await letolt(port, p)).toMatchObject({ ok: true, uj: 0 });
    expect(await BejovoSzamla.countDocuments()).toBe(2);
    expect((await bejovoApi.listSzamlak({ page: 1, pageSize: 10 })).total).toBe(2);
  });

  it("never returns the NAV secrets and keeps them on a blank update", async () => {
    const alap = {
      adoszam: "12345678-2-42",
      kornyezet: "teszt" as const,
      kapcsolatEmail: "it@example.com",
    };
    expect(await bejovoApi.mentKapcsolat(alap)).toMatchObject({ ok: false });
    expect(
      await bejovoApi.mentKapcsolat({
        ...alap,
        login: "u",
        jelszo: "p4ss",
        alairokulcs: "kulcs",
      }),
    ).toEqual({ ok: true });
    const elso = (await NavKapcsolat.findOne().lean())!.hitelesitoTitkositott;
    expect(elso).not.toContain("p4ss");
    expect(await bejovoApi.mentKapcsolat(alap)).toEqual({ ok: true });
    expect(Object.keys((await bejovoApi.getKapcsolat())!)).not.toContain("jelszo");
  });

  it("books a line once and only reopens a cost-only mark", async () => {
    const { p, keszlet } = portok();
    await letolt(nav([kivonat("A-1")]), p);
    const [id] = await idk();
    const d = { cel: "keszlet", termekId: "t1", raktarhelyKod: "R1" };
    expect(await bejovoApi.konyvel(id!, 0, d, actor, p)).toEqual({ ok: true });
    expect(await bejovoApi.konyvel(id!, 0, d, actor, p)).toMatchObject({ ok: false });
    expect([...keszlet.values()]).toEqual([
      expect.objectContaining({ mennyiseg: 2, egysegarHuf: 10000 }),
    ]);
    expect(await bejovoApi.visszanyit(id!, 0)).toMatchObject({ ok: false });
    expect((await BejovoSzamla.findById(id).lean())!.nyitott).toBe(0);
  });

  it("reopens the line when the stock refuses it", async () => {
    const { p } = portok({ keszletHiba: true });
    await letolt(nav([kivonat("A-1")]), p);
    const [id] = await idk();
    const r = await bejovoApi.konyvel(
      id!,
      0,
      { cel: "keszlet", termekId: "t1" },
      actor,
      p,
    );
    expect(r).toEqual({ ok: false, message: "Ismeretlen raktárhely." });
    expect((await sor(id!)).allapot).toBe("nyitott");
  });

  it("hands the line's cost and the invoice to every asset it creates", async () => {
    const { p, koltsegek } = portok();
    await letolt(nav([kivonat("A-1")]), p);
    const [id] = await idk();
    expect(await bejovoApi.konyvel(id!, 0, { cel: "eszkoz" }, actor, p)).toEqual({
      ok: true,
    });
    expect(koltsegek).toHaveLength(2);
    expect(koltsegek[0]).toMatchObject({
      netto: 10000,
      afaKulcs: 27,
      penznem: "HUF",
      bejovoSzamlaId: id,
      szamlaszam: "A-1",
      szallito: "Kamera Kft.",
    });
    // The finances see the booked net of the invoice.
    await BejovoSzamla.updateOne(
      { _id: id },
      { $set: { brutto: 25400, afa: 5400, netto: 20000 } },
    );
    const { szamlak } = await bizonylatCashflowApi.listBejovo();
    expect(szamlak.find((x) => x.id === id)?.eszkozNetto).toBe(20000);
  });

  it("reads the cost of an asset booked before costs were stored from its source key", async () => {
    const { p } = portok();
    await letolt(nav([kivonat("A-1")]), p);
    const [id] = await idk();
    await bejovoApi.konyvel(id!, 0, { cel: "eszkoz" }, actor, p);
    expect(await bejovoApi.eszkozBeszerzesForrasbol(`nav:${id}:0:1`)).toMatchObject({
      netto: 10000,
      bejovoSzamlaId: id,
    });
    expect(await bejovoApi.eszkozBeszerzesForrasbol("kezi")).toBeNull();
  });

  it("replays a broken asset booking with the stored intent, without doubling", async () => {
    const hibas = portok({ eszkozDob: 2 });
    await letolt(nav([kivonat("A-1")]), hibas.p);
    const [id] = await idk();
    await expect(
      bejovoApi.konyvel(id!, 0, { cel: "eszkoz" }, actor, hibas.p),
    ).rejects.toThrow("hálózat");
    expect((await sor(id!)).allapot).toBe("folyamatban");
    expect(
      await bejovoApi.konyvel(id!, 0, { cel: "koltseg" }, actor, hibas.p),
    ).toMatchObject({ ok: false });
    await BejovoSzamla.updateOne(
      { _id: id },
      { $set: { "sorok.0.foglalva": new Date(Date.now() - 600_000) } },
    );
    expect(await bejovoApi.konyvel(id!, 0, { cel: "koltseg" }, actor, hibas.p)).toEqual({
      ok: true,
    });
    expect((await sor(id!)).allapot).toBe("eszkoz");
    expect(hibas.eszkozok.size).toBe(2);
  });

  it("books automatically only confirmed rules, for permitted targets and matching units", async () => {
    const { p, keszlet } = portok();
    await letolt(nav([kivonat("A-1")]), p);
    const [elso] = await idk();
    await bejovoApi.konyvel(elso!, 0, { cel: "keszlet", termekId: "t1" }, actor, p);

    // Remembered but not confirmed: suggestion only.
    await letolt(nav([kivonat("A-2")]), p);
    let ids = await idk();
    expect(await sor(ids[1]!)).toMatchObject({
      allapot: "nyitott",
      javaslat: { cel: "keszlet", termekId: "t1", automatikus: false },
    });

    await bejovoApi.konyvel(
      ids[1]!,
      0,
      { cel: "keszlet", termekId: "t1", automatikus: true },
      actor,
      p,
    );
    const r = await letolt(
      nav([
        kivonat("A-3"),
        kivonat("A-4", { egyseg: "karton" }),
        kivonat("A-5"),
        kivonat("S-5", { muvelet: "STORNO", eredeti: "A-5", sor: -2 }),
      ]),
      p,
    );
    expect(r).toMatchObject({ uj: 4, automatikus: 1 });
    ids = await idk();
    expect((await sor(ids[2]!)).konyveles?.automatikus).toBe(true);
    for (const id of ids.slice(3)) expect((await sor(id)).allapot).toBe("nyitott");
    expect(keszlet.size).toBe(3);

    // Without the stock permission nothing is booked.
    expect(await letolt(nav([kivonat("A-6")]), p, ["koltseg"])).toMatchObject({
      automatikus: 0,
    });

    expect(await bejovoApi.automatikaKi(elso!, 0)).toEqual({ ok: true });
    expect(await letolt(nav([kivonat("A-7")]), p)).toMatchObject({ automatikus: 0 });
  });
});

describe("scheduled NAV download", () => {
  const kapcsolat = (napiLetoltes: boolean) =>
    bejovoApi.mentKapcsolat({
      adoszam: "12345678",
      kornyezet: "teszt",
      kapcsolatEmail: "it@example.com",
      login: "u",
      jelszo: "p",
      alairokulcs: "k",
      napiLetoltes,
    });

  it("runs only when switched on, once a day, and never books automatically", async () => {
    const port = nav([kivonat("N-1")]);
    expect(await bejovoApi.napiLetoltes(new Date(), port)).toEqual({ fut: false });
    await kapcsolat(true);
    const most = new Date();
    expect(await bejovoApi.napiLetoltes(most, port)).toEqual({ fut: true, uj: 1 });
    // Still waiting for a person: a later manual download may book it by the rules.
    expect(await BejovoSzamla.findOne({ szamlaszam: "N-1" }).lean()).toMatchObject({
      autoFeldolgozva: false,
    });
    expect(
      await bejovoApi.napiLetoltes(new Date(most.getTime() + 3_600_000), port),
    ).toEqual({ fut: false });
    expect((await bejovoApi.getKapcsolat())!.utolsoAutomatikus).toMatchObject({ uj: 1 });
    expect(await bejovoApi.getAllapot()).toMatchObject({
      szamlak: 1,
      konyvelendo: 1,
      fizetetlen: 1,
    });
  });

  it("tests the connection with a read-only call", async () => {
    expect(await bejovoApi.kapcsolatTeszt(nav([]))).toEqual({ ok: true, db: 0 });
    const hibas: NavPort = {
      kivonat: async () => {
        throw new Error("hálózat");
      },
      adat: async () => {
        throw new Error("hálózat");
      },
    };
    expect(await bejovoApi.kapcsolatTeszt(hibas)).toEqual({
      ok: false,
      message: "A NAV nem érhető el.",
    });
  });

  it("links advance invoices to a final invoice and refuses the wrong pairs", async () => {
    const { p } = portok();
    await letolt(
      nav([
        kivonat("E-1"),
        kivonat("V-1"),
        kivonat("X-1", { szallitoAdoszam: "11111111" }),
      ]),
      p,
    );
    const [e, v, x] = await idk();
    expect((await bejovoApi.elolegKapcsol(v!, e!, true)).ok).toBe(false); // not marked yet
    expect(await bejovoApi.elolegJelol(e!, true)).toEqual({ ok: true });
    await bejovoApi.elolegJelol(x!, true);
    expect((await bejovoApi.elolegKapcsol(v!, x!, true)).ok).toBe(false); // other supplier
    expect(await bejovoApi.elolegKapcsol(v!, e!, true)).toEqual({ ok: true });
    const vegso = await bejovoApi.getSzamla(v!);
    expect(vegso?.elolegek.map((r) => r.id)).toEqual([e]);
    expect((await bejovoApi.getSzamla(e!))?.vegszamla?.id).toBe(v);
    expect((await bejovoApi.getSzamla(e!))?.eloleg).toBe(true);
    // The finances see both flags.
    await BejovoSzamla.updateMany({}, { $set: { brutto: 100, afa: 20, netto: 80 } });
    const { szamlak } = await bizonylatCashflowApi.listBejovo();
    expect(szamlak.find((r) => r.id === e)?.eloleg).toBe(true);
    expect(szamlak.find((r) => r.id === v)?.elolegIdk).toEqual([e]);
    // An advance with a final invoice cannot lose its mark; unlinking frees it.
    await bejovoApi.elolegJelol(e!, false);
    expect((await bejovoApi.getSzamla(v!))?.elolegek).toHaveLength(0);
    await bejovoApi.elolegJelol(e!, true);
    await bejovoApi.elolegKapcsol(v!, e!, true);
    expect(await bejovoApi.elolegKapcsol(v!, e!, false)).toEqual({ ok: true });
    expect((await bejovoApi.getSzamla(v!))?.levonhatoElolegek.map((r) => r.id)).toEqual([
      e,
    ]);
  });

  it("links a final invoice to an advance downloaded after it; the advance is cost only", async () => {
    const { p, keszlet } = portok();
    const alap = nav([kivonat("V-2"), kivonat("E-2")]);
    const port: NavPort = {
      kivonat: alap.kivonat,
      async adat(k) {
        const a = await alap.adat(k);
        const sorA = a.sorok[0]!;
        return k.szamlaszam === "E-2"
          ? { ...a, elolegSzamla: true, sorok: [{ ...sorA, elolegSor: true }] }
          : {
              ...a,
              elolegHivatkozasok: ["E-2"],
              sorok: [sorA, { ...sorA, sorszam: 2, netto: -8000, elolegSor: true }],
            };
      },
    };
    await letolt(port, p);
    const [v, e] = await idk();
    expect((await bejovoApi.getSzamla(v!))?.elolegek.map((r) => r.id)).toEqual([e]);
    const r = await bejovoApi.konyvel(
      e!,
      0,
      { cel: "keszlet", termekId: new mongoose.Types.ObjectId().toString() },
      actor,
      p,
    );
    expect(r).toMatchObject({ ok: false });
    expect(keszlet.size).toBe(0);
    await BejovoSzamla.updateMany({}, { $set: { brutto: 100, afa: 20, netto: 80 } });
    const { szamlak } = await bizonylatCashflowApi.listBejovo();
    expect(szamlak.find((x) => x.id === v)?.levontNetto).toBe(8000);
  });
});
