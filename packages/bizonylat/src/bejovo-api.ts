/**
 * Incoming invoices from NAV Online Számla: download (idempotent) and per-line booking.
 *
 * Production Mongo has no transactions, so a line is claimed with one conditional update before
 * anything is booked. Both booking ports are idempotent (stock movement key, asset source key),
 * therefore a booking broken mid-way is replayed with the very same intent and never doubles.
 *
 * No permission checks here (Server Actions do that); the actor is always a parameter.
 */
import { Types } from "mongoose";
import { connectDB } from "@erp/db-core";
import { decryptSecret, encryptSecret } from "@erp/lib/utils";
import { buildDataTableMongoQuery, type DataTableQuery } from "@erp/ui";
import {
  BEJOVO_LIST_COLUMNS,
  ESZKOZ_DARAB_MAX,
  MEGSZAKADT_MS,
  type BejovoListItem,
  type BejovoSzamlaDetail,
  type ElolegSor,
  type EszkozBeszerzesAdat,
  type Konyveles,
  type KonyvelesPortok,
  type LetoltesEredmeny,
  type NavAllapot,
  type NavKapcsolatDto,
  type SorCel,
} from "./bejovo-shared";
import {
  konyvelesSchema,
  letoltesSchema,
  navKapcsolatSchema,
  type NavKapcsolatInput,
} from "./bejovo-validation";
import { BejovoSzabaly, NavKapcsolat } from "./models/BejovoBeallitas";
import { BejovoSzamla, type BejovoSor, type IBejovoSzamla } from "./models/BejovoSzamla";
import type { NavSzamlaAdat } from "./nav/adat";
import { NavClient, NavHiba, type NavKivonat, type NavPort } from "./nav/client";

export type BejovoResult = { ok: true } | { ok: false; message: string };
type BejovoHiba = { ok: false; message: string };
const hiba = (message: string): BejovoHiba => ({ ok: false as const, message });

/** Ports of a download that never books (the scheduled job). */
const NINCS_PORT: KonyvelesPortok = {
  keszlet: async () => hiba("Nincs könyvelés."),
  eszkoz: async () => hiba("Nincs könyvelés."),
  termek: async () => null,
};

/** New invoices fetched per run — each one is a separate, rate-limited NAV request. */
const FUTAS_MAX = 50;
const NAP = 86_400_000;
const napSzoveg = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const normal = (s: string) => s.toLocaleLowerCase("hu").replace(/\s+/g, " ").trim();
export const szabalyKulcs = (
  adoszam: string,
  sor: { cikkszam?: string; megnevezes: string },
) =>
  `${adoszam}|${sor.cikkszam ? normal(sor.cikkszam) : `nev:${normal(sor.megnevezes)}`}`;

const szamlaKulcs = (k: NavKivonat) =>
  `${k.szallitoAdoszam}|${k.szamlaszam}|${k.batchIndex ?? ""}`;

/** Splits the range into the at most 35-day windows NAV accepts (inclusive days). */
export function idoszakok(datumTol: string, datumIg: string): Array<[string, string]> {
  const vege = Date.parse(datumIg);
  const ki: Array<[string, string]> = [];
  for (let t = Date.parse(datumTol); t <= vege; t += 35 * NAP)
    ki.push([napSzoveg(t), napSzoveg(Math.min(t + 34 * NAP, vege))]);
  return ki;
}

const egyezoEgyseg = (a?: string, b?: string) => normal(a ?? "") === normal(b ?? "");

type Dontes = Konyveles & { automatikus?: boolean };

/** Claims the line, books it through the port and records the outcome. */
async function vegrehajt(
  szamla: IBejovoSzamla,
  index: number,
  uj: Dontes,
  actorId: string,
  portok: KonyvelesPortok,
  gepi: boolean,
): Promise<BejovoResult> {
  const sor = szamla.sorok.find((s) => s.index === index);
  if (!sor) return hiba("A tétel nem található.");

  let dontes = uj;
  const most = new Date();
  let feltetel: Record<string, unknown> = { index, allapot: "nyitott" };
  if (sor.allapot === "folyamatban") {
    if (!sor.foglalva || most.getTime() - sor.foglalva.getTime() < MEGSZAKADT_MS)
      return hiba("A tétel könyvelése folyamatban van — próbáld újra pár perc múlva.");
    feltetel = { index, allapot: "folyamatban", foglalva: sor.foglalva };
    dontes = sor.szandek!;
  }
  // The goods arrive on the final invoice: booking the advance too would record them twice.
  if (dontes.cel !== "koltseg" && (szamla.eloleg || sor.eloleg))
    return hiba(
      "Előleg tétel csak költségként jelölhető — az árut a végszámlán vedd be.",
    );
  if (dontes.cel !== "koltseg" && !(sor.mennyiseg > 0))
    return hiba("Nulla vagy negatív mennyiség nem vehető be — jelöld költségként.");
  if (
    dontes.cel === "eszkoz" &&
    !(Number.isInteger(sor.mennyiseg) && sor.mennyiseg <= ESZKOZ_DARAB_MAX)
  )
    return hiba(
      `Eszköznek csak egész darabszám vehető fel, legfeljebb ${ESZKOZ_DARAB_MAX}.`,
    );

  const foglal = await BejovoSzamla.updateOne(
    { _id: szamla._id, sorok: { $elemMatch: feltetel } },
    {
      $set: {
        "sorok.$.allapot": "folyamatban",
        "sorok.$.foglalva": most,
        "sorok.$.szandek": dontes,
      },
    },
  ).exec();
  if (foglal.matchedCount === 0)
    return hiba("A tételt időközben már feldolgozták — frissítsd az oldalt.");

  const referencia = `nav:${String(szamla._id)}:${index}`;
  const jegyzet = `NAV számla ${szamla.szamlaszam}, ${szamla.szallitoNev}`;
  let cimke: string | undefined;
  const eszkozIdk: string[] = [];
  let hibaUzenet: string | undefined;
  if (dontes.cel === "keszlet") {
    const r = await portok.keszlet({
      termekId: dontes.termekId!,
      mennyiseg: sor.mennyiseg,
      raktarhelyKod: dontes.raktarhelyKod ?? "",
      egysegarHuf:
        sor.nettoHuf === undefined
          ? undefined
          : Math.round((sor.nettoHuf / sor.mennyiseg) * 100) / 100,
      jegyzet,
      referencia,
      actorId,
    });
    if (r.ok) cimke = r.cimke;
    else hibaUzenet = r.message;
  } else if (dontes.cel === "eszkoz") {
    for (let i = 0; i < sor.mennyiseg; i++) {
      const r = await portok.eszkoz({
        megnevezes: sor.megnevezes.slice(0, 200),
        marka: dontes.marka,
        jegyzet,
        forrasKulcs: `${referencia}:${i}`,
        actorId,
        beszerzes: eszkozBeszerzes(szamla, sor),
      });
      if (!r.ok) {
        hibaUzenet = r.message;
        break;
      }
      eszkozIdk.push(r.id);
    }
  }

  // A clean refusal before anything was created reopens the line. Partly created assets stay
  // claimed, so the replay finishes the same booking.
  if (hibaUzenet && eszkozIdk.length === 0) {
    await BejovoSzamla.updateOne(
      { _id: szamla._id, "sorok.index": index },
      {
        $set: { "sorok.$.allapot": "nyitott" },
        $unset: { "sorok.$.szandek": "", "sorok.$.foglalva": "" },
      },
    ).exec();
    return hiba(hibaUzenet);
  }
  if (hibaUzenet) return hiba(hibaUzenet);

  const automatikus = Boolean(dontes.automatikus);
  await BejovoSzamla.updateOne(
    { _id: szamla._id, sorok: { $elemMatch: { index, allapot: "folyamatban" } } },
    {
      $set: {
        "sorok.$.allapot": dontes.cel,
        "sorok.$.konyveles": {
          cel: dontes.cel,
          termekId: dontes.termekId,
          raktarhelyKod: dontes.raktarhelyKod,
          marka: dontes.marka,
          cimke,
          eszkozIdk,
          automatikus: gepi,
          by: new Types.ObjectId(actorId),
          at: new Date(),
        },
      },
      $unset: { "sorok.$.szandek": "", "sorok.$.foglalva": "" },
      $inc: { nyitott: -1 },
    },
  ).exec();

  if (!gepi) {
    await BejovoSzabaly.updateOne(
      { kulcs: szabalyKulcs(szamla.szallitoAdoszam, sor) },
      {
        $set: {
          cel: dontes.cel,
          termekId: dontes.termekId ?? "",
          raktarhelyKod: dontes.raktarhelyKod ?? "",
          marka: dontes.marka ?? "",
          egyseg: sor.egyseg ?? "",
          automatikus,
        },
      },
      { upsert: true },
    ).exec();
  }
  return { ok: true };
}

/**
 * Links final invoices to the advance invoices their lines name (same supplier), whichever
 * was downloaded first. An advance already deducted somewhere stays where it is.
 */
async function elolegAutoKapcsol(szallitoAdoszam: string) {
  const vegsok = await BejovoSzamla.find({
    szallitoAdoszam,
    elolegHivatkozasok: { $exists: true },
    eloleg: { $ne: true },
    muvelet: { $ne: "STORNO" },
  })
    .select("elolegHivatkozasok")
    .lean<IBejovoSzamla[]>();
  for (const v of vegsok) {
    const elolegek = await BejovoSzamla.find({
      szallitoAdoszam,
      eloleg: true,
      muvelet: { $ne: "STORNO" },
      szamlaszam: { $in: v.elolegHivatkozasok },
    })
      .select("_id")
      .lean();
    for (const e of elolegek) {
      const id = String(e._id);
      if (await BejovoSzamla.exists({ elolegSzamlaIdk: id })) continue;
      await BejovoSzamla.updateOne(
        { _id: v._id },
        { $addToSet: { elolegSzamlaIdk: id } },
      );
    }
  }
}

/** The money side of a downloaded invoice. */
function penzAdat(adat: NavSzamlaAdat, kiallitas: string) {
  const azonnali = adat.fizetesiMod === "CASH" || adat.fizetesiMod === "CARD";
  return {
    brutto: adat.brutto,
    afa: adat.afa,
    fizetesiHatarido: adat.fizetesiHatarido,
    fizetesiMod: adat.fizetesiMod,
    ...(azonnali ? { fizetve: kiallitas } : {}),
  };
}

/** Books the lines that have a confirmed automatic rule, on invoices not yet processed. */
async function automatikusKonyveles(
  actorId: string,
  portok: KonyvelesPortok,
  szabad: readonly SorCel[],
): Promise<number> {
  const szamlak = await BejovoSzamla.find({ autoFeldolgozva: false })
    .sort({ kiallitas: 1 })
    .exec();
  let db = 0;
  for (const sz of szamlak) {
    // Modifications, cancellations and cancelled originals are always decided by a person.
    const erintett =
      sz.muvelet !== "CREATE" ||
      (await BejovoSzamla.exists({
        szallitoAdoszam: sz.szallitoAdoszam,
        eredetiSzamlaszam: sz.szamlaszam,
      })) !== null;
    if (!erintett) {
      for (const sor of sz.sorok) {
        if (sor.allapot !== "nyitott" || !(sor.mennyiseg > 0)) continue;
        const sz2 = await BejovoSzabaly.findOne({
          kulcs: szabalyKulcs(sz.szallitoAdoszam, sor),
          automatikus: true,
        }).lean();
        if (!sz2 || !szabad.includes(sz2.cel)) continue;
        // Another unit means another quantity ("box" instead of "piece").
        if (!egyezoEgyseg(sz2.egyseg, sor.egyseg)) continue;
        try {
          const r = await vegrehajt(
            sz,
            sor.index,
            {
              cel: sz2.cel,
              termekId: sz2.termekId || undefined,
              raktarhelyKod: sz2.raktarhelyKod,
              marka: sz2.marka || undefined,
              automatikus: true,
            },
            actorId,
            portok,
            true,
          );
          if (r.ok) db++;
        } catch (e) {
          console.error("[bejovo] automatikus könyvelés", e);
        }
      }
    }
    await BejovoSzamla.updateOne({ _id: sz._id }, { $set: { autoFeldolgozva: true } });
  }
  return db;
}

async function navKliens(): Promise<NavPort | null> {
  const k = await NavKapcsolat.findOne({ kulcs: "alap" }).lean();
  if (!k) return null;
  const titok = JSON.parse(decryptSecret(k.hitelesitoTitkositott)) as {
    login: string;
    jelszo: string;
    alairokulcs: string;
  };
  return new NavClient({
    ...titok,
    adoszam: k.adoszam,
    kornyezet: k.kornyezet,
    kapcsolatEmail: k.kapcsolatEmail,
  });
}

/** Net per piece, VAT rate and days of one invoice line, for the asset it becomes. */
export function eszkozBeszerzes(
  szamla: Pick<
    IBejovoSzamla,
    | "_id"
    | "szamlaszam"
    | "szallitoNev"
    | "penznem"
    | "kiallitas"
    | "teljesites"
    | "fizetve"
  >,
  sor: Pick<BejovoSor, "netto" | "mennyiseg" | "afaKulcs">,
): EszkozBeszerzesAdat | undefined {
  if (sor.netto === undefined || sor.netto === null || !(sor.mennyiseg > 0))
    return undefined;
  return {
    nap: szamla.teljesites || szamla.kiallitas,
    netto: Math.round((sor.netto / sor.mennyiseg) * 100) / 100,
    afaKulcs: sor.afaKulcs ?? 27,
    penznem: szamla.penznem || "HUF",
    ...(szamla.fizetve ? { fizetve: szamla.fizetve } : {}),
    bejovoSzamlaId: String(szamla._id),
    szamlaszam: szamla.szamlaszam,
    szallito: szamla.szallitoNev,
  };
}

export const bejovoApi = {
  /**
   * The cost of an asset booked before costs were stored, read from its `forrasKulcs`
   * (`nav:<invoice id>:<line>:<n>`). Null when it is not a NAV booking or the line is gone.
   */
  async eszkozBeszerzesForrasbol(
    forrasKulcs: string,
  ): Promise<EszkozBeszerzesAdat | null> {
    const m = /^nav:([a-f0-9]{24}):(\d+):\d+$/.exec(forrasKulcs);
    if (!m) return null;
    await connectDB();
    const d = await BejovoSzamla.findById(m[1]).lean<IBejovoSzamla>();
    const sor = d?.sorok.find((s) => s.index === Number(m[2]));
    return d && sor ? (eszkozBeszerzes(d, sor) ?? null) : null;
  },

  /** Never returns the login, password or signing key. */
  async getKapcsolat(): Promise<NavKapcsolatDto | null> {
    await connectDB();
    const k = await NavKapcsolat.findOne({ kulcs: "alap" }).lean();
    return k
      ? {
          adoszam: k.adoszam,
          kornyezet: k.kornyezet,
          kapcsolatEmail: k.kapcsolatEmail,
          utolsoLetoltes: k.utolsoLetoltes?.toISOString(),
          napiLetoltes: Boolean(k.napiLetoltes),
          utolsoAutomatikus: k.utolsoAutomatikus?.at
            ? {
                at: k.utolsoAutomatikus.at.toISOString(),
                uj: k.utolsoAutomatikus.uj ?? 0,
                hiba: k.utolsoAutomatikus.hiba || undefined,
              }
            : undefined,
        }
      : null;
  },

  /** Setup state and open work of the NAV link (finance overview). */
  async getAllapot(): Promise<NavAllapot> {
    const kapcsolat = await this.getKapcsolat();
    const [szamlak, konyvelendo, hianyos, fizetetlen, legujabb] = await Promise.all([
      BejovoSzamla.countDocuments(),
      BejovoSzamla.countDocuments({ nyitott: { $gt: 0 } }),
      BejovoSzamla.countDocuments({ brutto: null }),
      BejovoSzamla.countDocuments({ fizetve: null, muvelet: { $ne: "STORNO" } }),
      BejovoSzamla.findOne().sort({ kiallitas: -1 }).select("kiallitas").lean(),
    ]);
    return {
      kapcsolat,
      szamlak,
      konyvelendo,
      hianyos,
      fizetetlen,
      legujabb: legujabb?.kiallitas,
    };
  },

  /** Read-only call (today's invoice digest) to check the credentials. */
  async kapcsolatTeszt(nav?: NavPort): Promise<{ ok: true; db: number } | BejovoHiba> {
    await connectDB();
    try {
      const kliens = nav ?? (await navKliens());
      if (!kliens) return hiba("Előbb add meg a NAV technikai felhasználó adatait.");
      const ma = napSzoveg(Date.now());
      const lap = await kliens.kivonat(ma, ma, 1);
      return { ok: true, db: lap.tetelek.length };
    } catch (e) {
      console.error("[bejovo] kapcsolat teszt", e);
      return hiba(e instanceof NavHiba ? e.safeMessage : "A NAV nem érhető el.");
    }
  },

  async mentKapcsolat(input: NavKapcsolatInput): Promise<BejovoResult> {
    const p = navKapcsolatSchema.safeParse(input);
    if (!p.success) return hiba(p.error.issues[0]!.message);
    await connectDB();
    const regi = await NavKapcsolat.findOne({ kulcs: "alap" }).lean();
    try {
      const elozo = regi
        ? (JSON.parse(decryptSecret(regi.hitelesitoTitkositott)) as Record<
            string,
            string
          >)
        : {};
      const titok = {
        login: p.data.login || elozo.login,
        jelszo: p.data.jelszo || elozo.jelszo,
        alairokulcs: p.data.alairokulcs || elozo.alairokulcs,
      };
      if (!titok.login || !titok.jelszo || !titok.alairokulcs)
        return hiba("A felhasználónév, a jelszó és az aláírókulcs is kötelező.");
      await NavKapcsolat.updateOne(
        { kulcs: "alap" },
        {
          $set: {
            adoszam: p.data.adoszam,
            kornyezet: p.data.kornyezet,
            kapcsolatEmail: p.data.kapcsolatEmail,
            napiLetoltes: p.data.napiLetoltes,
            hitelesitoTitkositott: encryptSecret(JSON.stringify(titok)),
          },
        },
        { upsert: true },
      );
    } catch (e) {
      console.error("[bejovo] NAV kapcsolat mentése", e);
      return hiba("A titkosítás nem lehetséges: ellenőrizd a SECRETS_ENCRYPTION_KEY-t.");
    }
    return { ok: true };
  },

  /**
   * Downloads the incoming invoices issued in the range. `portok` + `szabad` drive the automatic
   * booking, which runs only after a complete download reaching today — otherwise a
   * cancellation might still be missing.
   */
  async letolt(
    input: { datumTol: string; datumIg: string },
    actorId: string,
    portok: KonyvelesPortok,
    szabad: readonly SorCel[],
    nav?: NavPort,
    /**
     * `automatikus: false` skips the automatic booking (the scheduled job: it has no user
     * whose rights could book, and running it would mark the invoices processed for good).
     */
    opciok: { automatikus?: boolean } = {},
  ): Promise<({ ok: true } & LetoltesEredmeny) | { ok: false; message: string }> {
    const p = letoltesSchema.safeParse(input);
    if (!p.success) return hiba(p.error.issues[0]!.message);
    await connectDB();
    const eredmeny: LetoltesEredmeny = { uj: 0, automatikus: 0, hibas: 0, maradt: false };
    try {
      const kliens = nav ?? (await navKliens());
      if (!kliens) return hiba("Előbb add meg a NAV technikai felhasználó adatait.");
      let hivas = 0;
      futas: for (const [tol, ig] of idoszakok(p.data.datumTol, p.data.datumIg)) {
        for (let oldal = 1, oldalak = 1; oldal <= oldalak; oldal++) {
          const lap = await kliens.kivonat(tol, ig, oldal);
          oldalak = lap.oldalak;
          const megvan = new Set(
            (
              await BejovoSzamla.find({ kulcs: { $in: lap.tetelek.map(szamlaKulcs) } })
                .select("kulcs")
                .lean()
            ).map((s) => s.kulcs),
          );
          for (const k of lap.tetelek) {
            const kulcs = szamlaKulcs(k);
            if (megvan.has(kulcs)) continue;
            if (hivas >= FUTAS_MAX) {
              eredmeny.maradt = true;
              break futas;
            }
            hivas++;
            try {
              const adat = await kliens.adat(k);
              await BejovoSzamla.create({
                ...k,
                kulcs,
                penznem: adat.penznem,
                ...penzAdat(adat, k.kiallitas),
                teljesites: adat.teljesites,
                eredetiSzamlaszam: adat.eredetiSzamlaszam,
                sorok: adat.sorok.map(
                  ({ sorszam: _s, elolegSor, elolegSzamlaszam: _z, ...s }, index) => ({
                    ...s,
                    ...(elolegSor ? { eloleg: true } : {}),
                    index,
                  }),
                ),
                nyitott: adat.sorok.length,
                ...(adat.elolegSzamla ? { eloleg: true } : {}),
                ...(adat.elolegHivatkozasok?.length
                  ? { elolegHivatkozasok: adat.elolegHivatkozasok }
                  : {}),
              });
              if (adat.elolegSzamla || adat.elolegHivatkozasok?.length)
                await elolegAutoKapcsol(k.szallitoAdoszam);
              eredmeny.uj++;
            } catch (e) {
              if ((e as { code?: number }).code === 11000) continue;
              console.error("[bejovo] számla letöltése", k.szamlaszam, e);
              eredmeny.hibas++;
              eredmeny.elsoHiba ??=
                e instanceof NavHiba
                  ? e.safeMessage
                  : `${k.szamlaszam}: nem olvasható számlaadat.`;
            }
          }
        }
      }
    } catch (e) {
      console.error("[bejovo] letöltés", e);
      return hiba(e instanceof NavHiba ? e.safeMessage : "A letöltés nem sikerült.");
    }
    if (
      opciok.automatikus !== false &&
      !eredmeny.maradt &&
      !eredmeny.hibas &&
      p.data.datumIg >= napSzoveg(Date.now())
    ) {
      eredmeny.automatikus = await automatikusKonyveles(actorId, portok, szabad);
    }
    await NavKapcsolat.updateOne(
      { kulcs: "alap" },
      { $set: { utolsoLetoltes: new Date() } },
    );
    return { ok: true, ...eredmeny };
  },

  /**
   * The scheduled daily download: from 10 days before the last download (30 days the first
   * time) up to today, never booking anything automatically. Does nothing unless switched on,
   * and at most once in 20 hours.
   */
  async napiLetoltes(
    most = new Date(),
    nav?: NavPort,
  ): Promise<{ fut: false } | { fut: true; uj: number; hiba?: string }> {
    await connectDB();
    const k = await NavKapcsolat.findOne({ kulcs: "alap" }).lean();
    if (!k?.napiLetoltes) return { fut: false };
    // The job runs hourly; download once a day.
    if (
      k.utolsoAutomatikus?.at &&
      most.getTime() - k.utolsoAutomatikus.at.getTime() < 20 * 3_600_000
    )
      return { fut: false };
    const ma = napSzoveg(most.getTime());
    const alap = k.utolsoLetoltes
      ? k.utolsoLetoltes.getTime() - 10 * NAP
      : most.getTime() - 30 * NAP;
    const tol = napSzoveg(Math.max(alap, most.getTime() - 360 * NAP));
    const r = await this.letolt({ datumTol: tol, datumIg: ma }, "", NINCS_PORT, [], nav, {
      automatikus: false,
    });
    const hiba = !r.ok
      ? r.message
      : r.hibas
        ? `${r.hibas} számla nem olvasható (${r.elsoHiba ?? ""})`
        : undefined;
    const uj = r.ok ? r.uj : 0;
    await NavKapcsolat.updateOne(
      { kulcs: "alap" },
      { $set: { utolsoAutomatikus: { at: most, uj, ...(hiba ? { hiba } : {}) } } },
    );
    return { fut: true, uj, hiba };
  },

  /** Stores the totals of invoices downloaded before they were kept (the sync skips them). */
  async kiegeszit(
    nav?: NavPort,
  ): Promise<
    | { ok: true; kesz: number; hibas: number; maradt: number }
    | { ok: false; message: string }
  > {
    await connectDB();
    const hianyos = { brutto: null };
    let kesz = 0;
    let hibas = 0;
    try {
      const kliens = nav ?? (await navKliens());
      if (!kliens) return hiba("Előbb add meg a NAV technikai felhasználó adatait.");
      const sorok = await BejovoSzamla.find(hianyos)
        .sort({ kiallitas: -1 })
        .limit(FUTAS_MAX)
        .lean<IBejovoSzamla[]>();
      for (const sz of sorok) {
        try {
          const adat = await kliens.adat({
            szamlaszam: sz.szamlaszam,
            batchIndex: sz.batchIndex,
            szallitoAdoszam: sz.szallitoAdoszam,
            szallitoNev: sz.szallitoNev,
            muvelet: sz.muvelet,
            kiallitas: sz.kiallitas,
            penznem: sz.penznem,
            nettoHuf: sz.nettoHuf,
            netto: sz.netto,
          });
          if (adat.brutto === undefined) {
            hibas++;
            continue;
          }
          await BejovoSzamla.updateOne(
            { _id: sz._id },
            { $set: penzAdat(adat, sz.kiallitas) },
          );
          kesz++;
        } catch (e) {
          console.error("[bejovo] összegek pótlása", sz.szamlaszam, e);
          hibas++;
        }
      }
    } catch (e) {
      console.error("[bejovo] összegek pótlása", e);
      return hiba(e instanceof NavHiba ? e.safeMessage : "A pótlás nem sikerült.");
    }
    return {
      ok: true,
      kesz,
      hibas,
      maradt: await BejovoSzamla.countDocuments(hianyos),
    };
  },

  /** Marks a supplier invoice paid on a day; `null` takes it back. */
  async fizetve(id: string, nap: string | null): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(id) || (nap && !/^\d{4}-\d{2}-\d{2}$/.test(nap)))
      return hiba("A számla nem található.");
    await connectDB();
    const r = await BejovoSzamla.updateOne(
      { _id: id },
      nap ? { $set: { fizetve: nap } } : { $unset: { fizetve: 1 } },
    );
    return r.matchedCount ? { ok: true } : hiba("A számla nem található.");
  },

  /**
   * Marks every unpaid invoice due before the day as paid on its due date — for the history
   * that was settled before payments were tracked here.
   */
  /** Marks an invoice as an advance (előleg) invoice, or takes the mark back. */
  async elolegJelol(id: string, eloleg: boolean): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(id)) return hiba("A számla nem található.");
    await connectDB();
    const szamla = await BejovoSzamla.findById(id)
      .select("elolegSzamlaIdk sorok")
      .lean<IBejovoSzamla>();
    if (!szamla) return hiba("A számla nem található.");
    if (eloleg && szamla.elolegSzamlaIdk?.length)
      return hiba("Előleget levonó végszámla nem lehet előleg számla.");
    if (
      eloleg &&
      szamla.sorok.some((s) => ["folyamatban", "keszlet", "eszkoz"].includes(s.allapot))
    )
      return hiba(
        "A számla tétele már készletbe vagy eszközbe került, nem lehet előleg.",
      );
    await BejovoSzamla.updateOne(
      { _id: id },
      eloleg ? { $set: { eloleg: true } } : { $unset: { eloleg: 1 } },
    );
    if (!eloleg)
      await BejovoSzamla.updateMany(
        { elolegSzamlaIdk: id },
        { $pull: { elolegSzamlaIdk: id } },
      );
    return { ok: true };
  },

  /** Deducts an advance invoice from a final one (or takes it back with `ki`). */
  async elolegKapcsol(
    vegsoId: string,
    elolegId: string,
    be: boolean,
  ): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(vegsoId) || !Types.ObjectId.isValid(elolegId))
      return hiba("A számla nem található.");
    await connectDB();
    const [vegso, eloleg] = await Promise.all([
      BejovoSzamla.findById(vegsoId).select("szallitoAdoszam eloleg penznem").lean(),
      BejovoSzamla.findById(elolegId).select("szallitoAdoszam eloleg penznem").lean(),
    ]);
    if (!vegso || !eloleg) return hiba("A számla nem található.");
    if (!be) {
      await BejovoSzamla.updateOne(
        { _id: vegsoId },
        { $pull: { elolegSzamlaIdk: elolegId } },
      );
      return { ok: true };
    }
    if (vegso.eloleg) return hiba("Egy előleg számlából nem vonható le előleg.");
    if (!eloleg.eloleg) return hiba("A levonandó számla nincs előlegnek jelölve.");
    if (
      vegso.szallitoAdoszam !== eloleg.szallitoAdoszam ||
      vegso.penznem !== eloleg.penznem
    )
      return hiba("Az előleg és a végszámla szállítója és pénzneme egyezzen.");
    // One advance is deducted from one final invoice only.
    await BejovoSzamla.updateMany(
      { elolegSzamlaIdk: elolegId },
      { $pull: { elolegSzamlaIdk: elolegId } },
    );
    await BejovoSzamla.updateOne(
      { _id: vegsoId },
      { $addToSet: { elolegSzamlaIdk: elolegId } },
    );
    return { ok: true };
  },

  /** Finance settings of one invoice: the project it is a cost of and its VAT treatment. */
  async penzugyiAdatok(
    id: string,
    adat: { projektId?: string; afaNemLevonhato: boolean; forditottAdozas: boolean },
  ): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(id)) return hiba("A számla nem található.");
    await connectDB();
    const r = await BejovoSzamla.updateOne(
      { _id: id },
      {
        $set: {
          afaNemLevonhato: adat.afaNemLevonhato,
          forditottAdozas: adat.forditottAdozas,
          ...(adat.projektId ? { projektId: adat.projektId } : {}),
        },
        ...(adat.projektId ? {} : { $unset: { projektId: 1 } }),
      },
    );
    return r.matchedCount ? { ok: true } : hiba("A számla nem található.");
  },

  async fizetveElotte(
    nap: string,
  ): Promise<{ ok: true; db: number } | { ok: false; message: string }> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nap)) return hiba("Add meg a dátumot.");
    await connectDB();
    const sorok = await BejovoSzamla.find({ fizetve: null, brutto: { $ne: null } })
      .select("kiallitas fizetesiHatarido")
      .lean<IBejovoSzamla[]>();
    let db = 0;
    for (const s of sorok) {
      const esedekes = s.fizetesiHatarido ?? s.kiallitas;
      if (esedekes >= nap) continue;
      await BejovoSzamla.updateOne({ _id: s._id }, { $set: { fizetve: esedekes } });
      db++;
    }
    return { ok: true, db };
  },

  async listSzamlak(
    query: DataTableQuery,
  ): Promise<{ data: BejovoListItem[]; total: number }> {
    await connectDB();
    const { filter, sort, skip, limit } = buildDataTableMongoQuery(
      query,
      BEJOVO_LIST_COLUMNS,
    );
    const [rows, total] = await Promise.all([
      BejovoSzamla.find(filter)
        .select("-sorok")
        .sort(query.sort ? sort : { kiallitas: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BejovoSzamla.countDocuments(filter),
    ]);
    return {
      data: rows.map((r) => ({
        _id: String(r._id),
        szamlaszam: r.szamlaszam,
        szallitoNev: r.szallitoNev,
        kiallitas: r.kiallitas,
        muvelet: r.muvelet,
        nettoHuf: r.nettoHuf,
        nyitott: r.nyitott,
      })),
      total,
    };
  },

  async getSzamla(
    id: string,
    termek?: KonyvelesPortok["termek"],
  ): Promise<BejovoSzamlaDetail | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    await connectDB();
    const d = await BejovoSzamla.findById(id).lean<IBejovoSzamla>();
    if (!d) return null;
    const szabalyok = new Map(
      (
        await BejovoSzabaly.find({
          kulcs: { $in: d.sorok.map((s) => szabalyKulcs(d.szallitoAdoszam, s)) },
        }).lean()
      ).map((s) => [s.kulcs, s]),
    );
    const modositok = await BejovoSzamla.find({
      szallitoAdoszam: d.szallitoAdoszam,
      eredetiSzamlaszam: d.szamlaszam,
    })
      .select("szamlaszam muvelet")
      .lean();
    const regi = (s: BejovoSor) =>
      s.allapot === "folyamatban" &&
      s.foglalva &&
      Date.now() - s.foglalva.getTime() >= MEGSZAKADT_MS;
    const sorok = await Promise.all(
      d.sorok.map(async (s) => {
        const sz = szabalyok.get(szabalyKulcs(d.szallitoAdoszam, s));
        const javaslat =
          sz && (s.allapot === "nyitott" || regi(s))
            ? {
                cel: sz.cel,
                termekId: sz.termekId || undefined,
                termekNev: sz.termekId ? (await termek?.(sz.termekId))?.nev : undefined,
                raktarhelyKod: sz.raktarhelyKod,
                marka: sz.marka || undefined,
                automatikus: sz.automatikus,
              }
            : undefined;
        return {
          index: s.index,
          megnevezes: s.megnevezes,
          cikkszam: s.cikkszam,
          mennyiseg: s.mennyiseg,
          egyseg: s.egyseg,
          netto: s.netto,
          nettoHuf: s.nettoHuf,
          afaKulcs: s.afaKulcs,
          allapot: s.allapot,
          konyveles: s.konyveles && {
            cel: s.konyveles.cel,
            cimke: s.konyveles.cimke,
            raktarhelyKod: s.konyveles.raktarhelyKod,
            eszkozIdk: s.konyveles.eszkozIdk ?? [],
            automatikus: s.konyveles.automatikus,
            at: new Date(s.konyveles.at).toISOString(),
          },
          javaslat,
          automatika: Boolean(sz?.automatikus),
        };
      }),
    );
    const elolegSor = (r: IBejovoSzamla): ElolegSor => ({
      id: String(r._id),
      szamlaszam: r.szamlaszam,
      brutto: r.brutto ?? undefined,
      afa: r.afa ?? undefined,
      kiallitas: r.kiallitas,
      penznem: r.penznem,
    });
    const projekcio = "szamlaszam brutto afa kiallitas penznem";
    const [elolegek, vegszamla, levonhato] = await Promise.all([
      d.elolegSzamlaIdk?.length
        ? BejovoSzamla.find({ _id: { $in: d.elolegSzamlaIdk } })
            .select(projekcio)
            .lean<IBejovoSzamla[]>()
        : [],
      d.eloleg
        ? BejovoSzamla.findOne({ elolegSzamlaIdk: String(d._id) })
            .select(projekcio)
            .lean<IBejovoSzamla>()
        : null,
      !d.eloleg && d.muvelet !== "STORNO"
        ? BejovoSzamla.find({
            szallitoAdoszam: d.szallitoAdoszam,
            penznem: d.penznem,
            eloleg: true,
            muvelet: { $ne: "STORNO" },
          })
            .select(projekcio)
            .lean<IBejovoSzamla[]>()
        : [],
    ]);
    const lefoglalt = levonhato.length
      ? new Set(
          (
            await BejovoSzamla.find({
              elolegSzamlaIdk: { $in: levonhato.map((l) => String(l._id)) },
            })
              .select("elolegSzamlaIdk")
              .lean<IBejovoSzamla[]>()
          ).flatMap((v) => v.elolegSzamlaIdk ?? []),
        )
      : new Set<string>();
    return {
      eloleg: Boolean(d.eloleg),
      elolegek: elolegek.map(elolegSor),
      vegszamla: vegszamla ? elolegSor(vegszamla) : undefined,
      levonhatoElolegek: levonhato
        .filter((l) => !lefoglalt.has(String(l._id)))
        .map(elolegSor),
      id: String(d._id),
      szamlaszam: d.szamlaszam,
      szallitoNev: d.szallitoNev,
      szallitoAdoszam: d.szallitoAdoszam,
      muvelet: d.muvelet,
      eredetiSzamlaszam: d.eredetiSzamlaszam,
      modositok: modositok.map((m) => ({
        id: String(m._id),
        szamlaszam: m.szamlaszam,
        muvelet: m.muvelet,
      })),
      kiallitas: d.kiallitas,
      teljesites: d.teljesites,
      brutto: d.brutto ?? undefined,
      fizetesiHatarido: d.fizetesiHatarido ?? undefined,
      fizetve: d.fizetve ?? undefined,
      penznem: d.penznem,
      netto: d.netto,
      nettoHuf: d.nettoHuf,
      afa: d.afa ?? undefined,
      projektId: d.projektId || undefined,
      afaNemLevonhato: Boolean(d.afaNemLevonhato),
      forditottAdozas: Boolean(d.forditottAdozas),
      sorok,
    };
  },

  /** Books one line the way the user chose and remembers the choice. */
  async konyvel(
    szamlaId: string,
    index: number,
    input: unknown,
    actorId: string,
    portok: KonyvelesPortok,
  ): Promise<BejovoResult> {
    const p = konyvelesSchema.safeParse(input);
    if (!p.success) return hiba(p.error.issues[0]!.message);
    if (!Types.ObjectId.isValid(szamlaId)) return hiba("A számla nem található.");
    await connectDB();
    const szamla = await BejovoSzamla.findById(szamlaId).exec();
    if (!szamla) return hiba("A számla nem található.");
    return vegrehajt(szamla, index, p.data, actorId, portok, false);
  },

  /** Stops the automatic booking of this supplier's item; the suggestion stays. */
  async automatikaKi(szamlaId: string, index: number): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(szamlaId)) return hiba("A számla nem található.");
    await connectDB();
    const sz = await BejovoSzamla.findById(szamlaId).lean<IBejovoSzamla>();
    const sor = sz?.sorok.find((s) => s.index === index);
    if (!sz || !sor) return hiba("A tétel nem található.");
    await BejovoSzabaly.updateOne(
      { kulcs: szabalyKulcs(sz.szallitoAdoszam, sor) },
      { $set: { automatikus: false } },
    );
    return { ok: true };
  },

  /** Only a cost-only mark can be taken back: it created nothing. */
  async visszanyit(szamlaId: string, index: number): Promise<BejovoResult> {
    if (!Types.ObjectId.isValid(szamlaId)) return hiba("A számla nem található.");
    await connectDB();
    const r = await BejovoSzamla.updateOne(
      { _id: szamlaId, sorok: { $elemMatch: { index, allapot: "koltseg" } } },
      {
        $set: { "sorok.$.allapot": "nyitott" },
        $unset: { "sorok.$.konyveles": "" },
        $inc: { nyitott: 1 },
      },
    );
    return r.matchedCount ? { ok: true } : hiba("Ez a tétel nem nyitható vissza.");
  },
};
