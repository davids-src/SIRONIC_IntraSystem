/**
 * Read side of the cash flow view plus the payment plans. No permission checks here (the app
 * does that); the returned margin is internal data.
 */
import { connectDB } from "@erp/db-core";
import { Ajanlat, type IAjanlat } from "./models/Ajanlat";
import { FizetesiUtemezes, type IFizetesiUtemezes } from "./models/FizetesiUtemezes";
import { KifizetesJeloles, type IKifizetes } from "./models/Kifizetes";
import { kifizetesSchema, type Kifizetes } from "./kifizetes";
import { ajanlatOsszesites } from "./szamitas";
import type { AjanlatAllapot } from "./constants";
import { utemezesSchema, type UtemezesForras, type UtemezesTetel } from "./utemezes";

export type CashflowAjanlat = {
  id: string;
  azonosito: string;
  cim: string;
  partnerNev: string;
  allapot: AjanlatAllapot;
  penznem: string;
  letrehozva: string;
  elkuldve?: string;
  elfogadva?: string;
  /** Planned follow-up day of an unanswered offer. */
  utankovetes?: string;
  /** Net after the global discount; optional lines are left out. */
  netto: number;
  brutto: number;
  /** Net margin; `null` when no line carries cost data. */
  fedezet: number | null;
  /** Net of the labour lines, after the global discount. */
  munkadij: number;
  /** ISO: day of the decision (accepted or rejected). */
  dontes?: string;
};

/** Every live offer as input of the health check. */
export type FigyeltAjanlat = {
  id: string;
  azonosito: string;
  cim: string;
  partnerNev: string;
  allapot: AjanlatAllapot;
  /** ISO: when it got into its current status. */
  allapotValtozas: string;
  letrehozva: string;
  elkuldve?: string;
  utankovetes?: string;
  felelosId?: string;
};

export type Utemezes = {
  forras: UtemezesForras;
  forrasId: string;
  tetelek: UtemezesTetel[];
};

export type KifizetesSor = Kifizetes & {
  forras: UtemezesForras;
  forrasId: string;
};

const toKifizetes = (
  d: Pick<IKifizetes, "forras" | "forrasId" | "nap" | "osszeg">,
): KifizetesSor => ({
  forras: d.forras,
  forrasId: d.forrasId,
  nap: d.nap.toISOString().slice(0, 10),
  osszeg: d.osszeg ?? undefined,
});

const toUtemezes = (
  d: Pick<IFizetesiUtemezes, "forras" | "forrasId" | "tetelek">,
): Utemezes => ({
  forras: d.forras,
  forrasId: d.forrasId,
  tetelek: d.tetelek.map((t) => ({
    tipus: t.tipus ?? "datum",
    esedekes: t.esedekes?.toISOString().slice(0, 10),
    napok: t.napok ?? undefined,
    fazisId: t.fazisId ?? undefined,
    osszeg: t.osszeg,
    megjegyzes: t.megjegyzes,
  })),
});

export const ertekesitesCashflowApi = {
  /** Every offer that was given out: sent, won or lost. */
  async listAjanlatok(): Promise<CashflowAjanlat[]> {
    await connectDB();
    const rows = await Ajanlat.find({
      archivalt: { $ne: true },
      "status.key": { $in: ["elkuldve", "elfogadva", "elutasitva"] },
    })
      .sort({ createdAt: -1 })
      .lean<IAjanlat[]>()
      .exec();
    return rows.map((d) => {
      const o = ajanlatOsszesites(d.sorok, d.osszegek.globalisKedvezmenySzazalek);
      return {
        id: String(d._id),
        azonosito: d.azonosito,
        cim: d.cim,
        partnerNev: d.partnerNev,
        allapot: d.status.key as AjanlatAllapot,
        penznem: d.penznem,
        letrehozva: d.createdAt.toISOString(),
        elkuldve: d.kuldveAt?.toISOString(),
        elfogadva:
          d.status.key === "elfogadva" ? d.status.changedAt?.toISOString() : undefined,
        utankovetes: d.utankovetes?.toISOString(),
        netto: o.kedvezmenyesNetto,
        brutto: o.bruttoOsszeg,
        fedezet: o.vanKoltsegAdat && d.sorok.length > 0 ? o.fedezet : null,
        munkadij:
          Math.round(
            o.munkadijBevetel *
              (1 - (d.osszegek.globalisKedvezmenySzazalek ?? 0) / 100) *
              100,
          ) / 100,
        dontes:
          d.status.key === "elfogadva" || d.status.key === "elutasitva"
            ? d.status.changedAt?.toISOString()
            : undefined,
      };
    });
  },

  async listFigyeles(): Promise<FigyeltAjanlat[]> {
    await connectDB();
    const rows = await Ajanlat.find({ archivalt: { $ne: true } })
      .select("azonosito cim partnerNev status kuldveAt utankovetes assignee createdAt")
      .lean<IAjanlat[]>()
      .exec();
    return rows.map((d) => ({
      id: String(d._id),
      azonosito: d.azonosito,
      cim: d.cim,
      partnerNev: d.partnerNev,
      allapot: d.status.key as AjanlatAllapot,
      allapotValtozas: (d.status.changedAt ?? d.createdAt).toISOString(),
      letrehozva: d.createdAt.toISOString(),
      elkuldve: d.kuldveAt?.toISOString(),
      utankovetes: d.utankovetes?.toISOString(),
      felelosId: d.assignee?.userId ? String(d.assignee.userId) : undefined,
    }));
  },

  async listUtemezesek(): Promise<Utemezes[]> {
    await connectDB();
    const rows = await FizetesiUtemezes.find().lean<IFizetesiUtemezes[]>().exec();
    return rows.map(toUtemezes);
  },

  async getUtemezes(forras: UtemezesForras, forrasId: string): Promise<UtemezesTetel[]> {
    await connectDB();
    const d = await FizetesiUtemezes.findOne({ forras, forrasId })
      .lean<IFizetesiUtemezes>()
      .exec();
    return d ? toUtemezes(d).tetelek : [];
  },

  async listKifizetesek(): Promise<KifizetesSor[]> {
    await connectDB();
    const rows = await KifizetesJeloles.find().lean<IKifizetes[]>().exec();
    return rows.map(toKifizetes);
  },

  async getKifizetes(
    forras: UtemezesForras,
    forrasId: string,
  ): Promise<Kifizetes | null> {
    await connectDB();
    const d = await KifizetesJeloles.findOne({ forras, forrasId })
      .lean<IKifizetes>()
      .exec();
    return d ? toKifizetes(d) : null;
  },

  /** Marks a source as paid on a past day; `null` removes the mark. */
  async mentKifizetes(
    forras: UtemezesForras,
    forrasId: string,
    adat: unknown,
    userId: string,
    ma: string,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    if (adat === null) {
      await connectDB();
      await KifizetesJeloles.deleteOne({ forras, forrasId }).exec();
      return { ok: true };
    }
    const parsed = kifizetesSchema.safeParse(adat);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Hibás adat" };
    const { nap, osszeg } = parsed.data;
    if (nap > ma) return { ok: false, message: "A fizetés napja nem lehet a jövőben." };
    if (forras === "projekt" && osszeg === undefined)
      return { ok: false, message: "Add meg a kapott bruttó összeget." };
    await connectDB();
    const alap = { nap: new Date(nap), modositotta: userId };
    await KifizetesJeloles.updateOne(
      { forras, forrasId },
      // An offer has its own total.
      forras === "projekt"
        ? { $set: { ...alap, osszeg } }
        : { $set: alap, $unset: { osszeg: 1 } },
      { upsert: true },
    ).exec();
    return { ok: true };
  },

  /** Replaces the plan of a source; an empty list removes it. */
  async mentUtemezes(
    forras: UtemezesForras,
    forrasId: string,
    tetelek: unknown,
    userId: string,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    const parsed = utemezesSchema.safeParse(tetelek);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Hibás adat" };
    await connectDB();
    if (parsed.data.length === 0) {
      await FizetesiUtemezes.deleteOne({ forras, forrasId }).exec();
      return { ok: true };
    }
    // Fixed days first in date order; event-based instalments keep the order given.
    const rendezett = [...parsed.data].sort((a, b) =>
      (a.esedekes ?? "9").localeCompare(b.esedekes ?? "9"),
    );
    await FizetesiUtemezes.updateOne(
      { forras, forrasId },
      {
        $set: {
          tetelek: rendezett.map((t) => ({
            ...t,
            esedekes: t.tipus === "datum" ? new Date(t.esedekes!) : undefined,
          })),
          modositotta: userId,
        },
      },
      { upsert: true },
    ).exec();
    return { ok: true };
  },
};
