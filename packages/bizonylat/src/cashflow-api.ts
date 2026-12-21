/** Invoices as cash flow input, with the offer / project of their completion certificate. */
import { connectDB } from "@erp/db-core";
import { BejovoSzamla } from "./models/BejovoSzamla";
import { Szamla } from "./models/Szamla";
import { Teljesitesigazolas } from "./models/Teljesitesigazolas";

export type CashflowSzamla = {
  id: string;
  azonosito: string;
  partnerNev: string;
  penznem: string;
  /** Gross. */
  osszeg: number;
  /** Net total and issue day, for the VAT estimate. */
  netto?: number;
  kiallitva?: string;
  /** Performance day (`YYYY-MM-DD`): stored, else the certificate signature, else issue. */
  teljesites?: string;
  piszkozat: boolean;
  esedekes?: string;
  kifizetve?: string;
  ajanlatId?: string;
  projektId?: string;
};

/** A supplier invoice as money going out. */
export type CashflowBejovo = {
  id: string;
  szamlaszam: string;
  szallitoNev: string;
  szallitoAdoszam?: string;
  /** For matching recurring items by line title. */
  sorok?: Array<{ megnevezes: string; netto?: number; afaKulcs?: number }>;
  penznem: string;
  /** Gross; negative for a crediting modification. */
  brutto: number;
  afa: number;
  /** Net in the invoice currency. */
  netto: number;
  kiallitas: string;
  /** Performance day; the VAT period of the deduction. */
  teljesites?: string;
  projektId?: string;
  afaNemLevonhato: boolean;
  forditottAdozas: boolean;
  hatarido?: string;
  fizetve?: string;
  /** At least one line went to stock. */
  keszlet: boolean;
  /** Net of the lines booked as assets, in the invoice currency (0 = none). */
  eszkozNetto: number;
  /** An advance (előleg) invoice: paid on account, the final invoice is the cost. */
  eloleg?: boolean;
  /** Advance invoices (ids) deducted from this final invoice's total. */
  elolegIdk?: string[];
  /** Net the invoice's negative lines already deduct (advance lines, if NAV flags them). */
  levontNetto?: number;
  /** Set when advances are settled: the full price the net was reduced from. */
  teljesNetto?: number;
};

/** A negative advance line; without NAV flags every negative line counts as one. */
function levont(sorok: Array<{ netto?: number; eloleg?: boolean }>) {
  const negativ = sorok.filter((s) => (s.netto ?? 0) < 0);
  const jelolt = negativ.filter((s) => s.eloleg);
  const netto = (jelolt.length ? jelolt : negativ).reduce((o, s) => o - s.netto!, 0);
  return netto > 0 ? { levontNetto: Math.round(netto * 100) / 100 } : {};
}

export const bizonylatCashflowApi = {
  /**
   * Supplier invoices with a known total. A cancellation and the invoice it cancels both drop
   * out; invoices downloaded before totals were stored are only counted.
   */
  async listBejovo(): Promise<{ szamlak: CashflowBejovo[]; hianyos: number }> {
    await connectDB();
    const rows = await BejovoSzamla.find().lean().exec();
    const sztornozott = new Set(
      rows.flatMap((r) =>
        r.muvelet === "STORNO" && r.eredetiSzamlaszam
          ? [`${r.szallitoAdoszam}|${r.eredetiSzamlaszam}`]
          : [],
      ),
    );
    const elok = rows.filter(
      (r) =>
        r.muvelet !== "STORNO" &&
        !sztornozott.has(`${r.szallitoAdoszam}|${r.szamlaszam}`) &&
        !sztornozott.has(`${r.szallitoAdoszam}|${r.eredetiSzamlaszam}`),
    );
    return {
      hianyos: elok.filter((r) => r.brutto === undefined || r.brutto === null).length,
      szamlak: elok.flatMap((r) =>
        r.brutto === undefined || r.brutto === null
          ? []
          : [
              {
                id: String(r._id),
                szamlaszam: r.szamlaszam,
                szallitoNev: r.szallitoNev,
                szallitoAdoszam: r.szallitoAdoszam,
                sorok: r.sorok.map((s) => ({
                  megnevezes: s.megnevezes,
                  netto: s.netto ?? undefined,
                  afaKulcs: s.afaKulcs ?? undefined,
                })),
                penznem: r.penznem,
                brutto: r.brutto,
                afa: r.afa ?? 0,
                netto: r.netto ?? r.brutto - (r.afa ?? 0),
                kiallitas: r.kiallitas,
                teljesites: r.teljesites || undefined,
                projektId: r.projektId || undefined,
                afaNemLevonhato: Boolean(r.afaNemLevonhato),
                forditottAdozas: Boolean(r.forditottAdozas),
                hatarido: r.fizetesiHatarido ?? undefined,
                fizetve: r.fizetve ?? undefined,
                ...levont(r.sorok),
                keszlet: r.sorok.some((s) => s.allapot === "keszlet"),
                ...(r.eloleg ? { eloleg: true } : {}),
                ...(r.elolegSzamlaIdk?.length ? { elolegIdk: r.elolegSzamlaIdk } : {}),
                eszkozNetto:
                  Math.round(
                    r.sorok.reduce(
                      (o, s) => o + (s.allapot === "eszkoz" ? (s.netto ?? 0) : 0),
                      0,
                    ) * 100,
                  ) / 100,
              },
            ],
      ),
    };
  },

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
          .select("ajanlatId projektId alairas.alairtAt")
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
        netto: r.sorok?.length
          ? Math.round(r.sorok.reduce((o, s) => o + s.mennyiseg * s.nettoEgysegar, 0))
          : undefined,
        kiallitva: r.kiallitva?.toISOString(),
        teljesites: (r.teljesites ?? ig?.alairas?.alairtAt ?? r.kiallitva)?.toISOString(),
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
