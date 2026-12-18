/** The offer ↔ project link (`Projekt.ajanlatId`, an opaque id). */
import { connectDB } from "@erp/db-core";
import { Projekt } from "./models/Projekt";

export type ProjektKapcsolat = {
  id: string;
  azonosito: string;
  nev: string;
  partnerId?: string;
  partnerNev?: string;
  ajanlatId?: string;
};

export const projektKapcsolatApi = {
  async list(): Promise<ProjektKapcsolat[]> {
    await connectDB();
    const rows = await Projekt.find({ archivalt: { $ne: true } })
      .select("azonosito nev partnerId partnerNev ajanlatId")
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
