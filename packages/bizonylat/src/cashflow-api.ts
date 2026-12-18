/** Invoices as cash flow input, with the offer / project of their completion certificate. */
import { connectDB } from "@erp/db-core";
import { Szamla } from "./models/Szamla";
import { Teljesitesigazolas } from "./models/Teljesitesigazolas";

export type CashflowSzamla = {
  id: string;
  azonosito: string;
  partnerNev: string;
  penznem: string;
  /** Gross. */
  osszeg: number;
  piszkozat: boolean;
  esedekes?: string;
  kifizetve?: string;
  ajanlatId?: string;
  projektId?: string;
};

export const bizonylatCashflowApi = {
  /** Every live invoice; cancelled and archived ones never bring money. */
  async listSzamlak(): Promise<CashflowSzamla[]> {
    await connectDB();
    const rows = await Szamla.find({
      archivalt: { $ne: true },
      "status.key": { $ne: "sztorno" },
    })
      .lean()
      .exec();
    const igazolasIds = rows.flatMap((r) => (r.igazolasId ? [r.igazolasId] : []));
    const igazolasok = new Map(
      (
        await Teljesitesigazolas.find({ _id: { $in: igazolasIds } })
          .select("ajanlatId projektId")
          .lean()
          .exec()
      ).map((i) => [String(i._id), i]),
    );
    return rows.map((r) => {
      const ig = r.igazolasId ? igazolasok.get(r.igazolasId) : undefined;
      return {
        id: String(r._id),
        azonosito: r.szamlaszam || r.azonosito,
        partnerNev: r.partnerNev,
        penznem: r.penznem,
        osszeg: r.osszeg,
        piszkozat: r.status.key === "piszkozat",
        esedekes: r.esedekes?.toISOString(),
        // A paid invoice without a payment date (imported data) falls back to its due date.
        kifizetve:
          r.status.key === "kifizetve"
            ? (r.kifizetve ?? r.esedekes ?? r.createdAt).toISOString()
            : undefined,
        ajanlatId: ig?.ajanlatId || undefined,
        projektId: ig?.projektId || undefined,
      };
    });
  },
};
