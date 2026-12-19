/** The offer ↔ project link (`Projekt.ajanlatId`, an opaque id). */
import { connectDB } from "@erp/db-core";
import { Projekt } from "./models/Projekt";
import { ProjektKoltseg } from "./models/ProjektKoltseg";
import type { KoltsegTipus } from "./constants";

export type ProjektKapcsolat = {
  id: string;
  azonosito: string;
  nev: string;
  partnerId?: string;
  partnerNev?: string;
  ajanlatId?: string;
  /** `YYYY-MM-DD`: deadline, or the day it was closed. */
  hatarido?: string;
  lezarva?: string;
  fazisok?: Array<{ id: string; nev: string; hatarido?: string; befejezve?: string }>;
};

/** A recorded project expense (net amount). */
export type ProjektKoltsegSor = {
  id: string;
  projektId: string;
  tipus: KoltsegTipus;
  leiras: string;
  /** Net. */
  osszeg: number;
  /** Missing on older records (27 % assumed, paid on `nap`). */
  afaKulcs?: number;
  penznem: string;
  nap: string;
  fizetve?: string;
};

const nap = (d?: Date) => d?.toISOString().slice(0, 10);

export const projektKapcsolatApi = {
  async list(): Promise<ProjektKapcsolat[]> {
    await connectDB();
    const rows = await Projekt.find({ archivalt: { $ne: true } })
      .select(
        "azonosito nev partnerId partnerNev ajanlatId hatarido lezarasIdopont fazisok",
      )
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return rows.map((r) => ({
      id: String(r._id),
      azonosito: r.azonosito,
      nev: r.nev,
      partnerId: r.partnerId,
      partnerNev: r.partnerNev,
      ajanlatId: r.ajanlatId || undefined,
      hatarido: nap(r.hatarido),
      lezarva: nap(r.lezarasIdopont),
      fazisok: (r.fazisok ?? []).map((f) => ({
        id: String(f._id),
        nev: f.nev,
        hatarido: nap(f.hatarido),
        befejezve: nap(f.befejezve),
      })),
    }));
  },

  async listKoltsegek(): Promise<ProjektKoltsegSor[]> {
    await connectDB();
    const rows = await ProjektKoltseg.find({ archivalt: { $ne: true } })
      .sort({ datum: -1 })
      .lean()
      .exec();
    return rows.map((r) => ({
      id: String(r._id),
      projektId: r.projektId,
      tipus: r.tipus,
      leiras: r.leiras || r.tipus,
      osszeg: r.osszeg,
      afaKulcs: r.afaKulcs ?? undefined,
      penznem: r.penznem,
      nap: r.datum.toISOString().slice(0, 10),
      fizetve: nap(r.fizetve),
    }));
  },

  /** `null` removes the link. A project already tied to another offer is left alone. */
  async setAjanlat(projektId: string, ajanlatId: string | null, regi?: string) {
    await connectDB();
    const res = await Projekt.updateOne(
      {
        _id: projektId,
        archivalt: { $ne: true },
        ajanlatId: ajanlatId ? { $in: [null, "", ajanlatId] } : regi,
      },
      ajanlatId ? { $set: { ajanlatId } } : { $unset: { ajanlatId: 1 } },
    ).exec();
    return res.matchedCount > 0;
  },
};
