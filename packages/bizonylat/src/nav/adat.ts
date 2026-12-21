/** NAV `InvoiceData` XML → the lines the ERP can book. */
import { elso, ertek, mind, olvasXml, szam, type XmlElem } from "./xml";

export type NavSor = {
  sorszam: number;
  megnevezes: string;
  /** The supplier's own item number — never a VTSZ / TESZOR classification code. */
  cikkszam?: string;
  mennyiseg: number;
  egyseg?: string;
  /** Net amounts; `nettoHuf` is what stock values are kept in. */
  netto?: number;
  nettoHuf?: number;
  /** 0.27 = 27 %. */
  afaKulcs?: number;
  /** NAV `advanceData`: the line is an advance payment. */
  elolegSor?: boolean;
  /** NAV `advancePaymentData`: the advance invoice this line settles. */
  elolegSzamlaszam?: string;
};

export type NavSzamlaAdat = {
  penznem: string;
  teljesites?: string;
  eredetiSzamlaszam?: string;
  brutto?: number;
  afa?: number;
  fizetesiHatarido?: string;
  /** NAV codes: TRANSFER, CASH, CARD, VOUCHER, OTHER. */
  fizetesiMod?: string;
  sorok: NavSor[];
  /** Every line is an advance payment: an advance (előleg) invoice. */
  elolegSzamla: boolean;
  /** Numbers of the advance invoices the lines settle (final invoice). */
  elolegHivatkozasok: string[];
};

const kerekit = (n: number) => Math.round(n * 100) / 100;

const EGYSEGEK: Record<string, string> = {
  PIECE: "db",
  KILOGRAM: "kg",
  TON: "t",
  KWH: "kWh",
  DAY: "nap",
  HOUR: "óra",
  MINUTE: "perc",
  MONTH: "hónap",
  LITER: "l",
  KILOMETER: "km",
  CUBIC_METER: "m3",
  METER: "m",
  LINEAR_METER: "fm",
  CARTON: "karton",
  PACK: "csomag",
};

function cikkszam(line: XmlElem): string | undefined {
  const sajat = mind(line, "productCodes", "productCode").find(
    (c) => ertek(c, "productCodeCategory") === "OWN",
  );
  return ertek(sajat, "productCodeOwnValue") ?? ertek(sajat, "productCodeValue");
}

function sor(line: XmlElem, i: number): NavSor {
  const normal = elso(line, "lineAmountsNormal");
  const egyszeru = elso(line, "lineAmountsSimplified");
  let netto = szam(normal, "lineNetAmountData", "lineNetAmount");
  let nettoHuf = szam(normal, "lineNetAmountData", "lineNetAmountHUF");
  let afaKulcs = szam(normal, "lineVatRate", "vatPercentage");
  if (egyszeru) {
    // Simplified invoices carry gross amounts and the VAT content of the gross.
    const tartalom = szam(egyszeru, "lineVatRate", "vatContent") ?? 0;
    const brutto = szam(egyszeru, "lineGrossAmountSimplified");
    const bruttoHuf = szam(egyszeru, "lineGrossAmountSimplifiedHUF");
    netto = brutto === undefined ? undefined : kerekit(brutto * (1 - tartalom));
    nettoHuf = bruttoHuf === undefined ? undefined : kerekit(bruttoHuf * (1 - tartalom));
    afaKulcs = tartalom ? kerekit(tartalom / (1 - tartalom)) : 0;
  }
  const egysegKod = ertek(line, "unitOfMeasure");
  return {
    sorszam: szam(line, "lineNumber") ?? i + 1,
    megnevezes: ertek(line, "lineDescription") ?? "(megnevezés nélkül)",
    cikkszam: cikkszam(line),
    mennyiseg: szam(line, "quantity") ?? 1,
    egyseg:
      egysegKod === "OWN" || !egysegKod
        ? ertek(line, "unitOfMeasureOwn")
        : (EGYSEGEK[egysegKod] ?? egysegKod),
    netto,
    nettoHuf,
    afaKulcs,
    elolegSor: ertek(line, "advanceData", "advanceIndicator") === "true" || undefined,
    elolegSzamlaszam: ertek(
      line,
      "advanceData",
      "advancePaymentData",
      "advanceOriginalInvoice",
    ),
  };
}

function elolegAdat(sorok: NavSor[]) {
  return {
    elolegSzamla: sorok.length > 0 && sorok.every((s) => s.elolegSor),
    elolegHivatkozasok: [
      ...new Set(sorok.flatMap((s) => (s.elolegSzamlaszam ? [s.elolegSzamlaszam] : []))),
    ],
  };
}

export function olvasSzamlaAdat(xml: string, batchIndex?: number): NavSzamlaAdat {
  const gyoker = olvasXml(xml);
  if (gyoker.nev !== "InvoiceData") throw new Error("Nem számlaadat XML");
  const batch = mind(gyoker, "invoiceMain", "batchInvoice");
  const invoice = batch.length
    ? elso(
        batch.find((b) => szam(b, "batchIndex") === batchIndex),
        "invoice",
      )
    : elso(gyoker, "invoiceMain", "invoice");
  if (!invoice) throw new Error("A számla nem található az adatcsomagban");
  const reszlet = elso(invoice, "invoiceHead", "invoiceDetail");
  const osszegek = elso(invoice, "invoiceSummary");
  const normal = elso(osszegek, "summaryNormal");
  const netto = szam(normal, "invoiceNetAmount");
  let afa = szam(normal, "invoiceVatAmount");
  let brutto = szam(osszegek, "summaryGrossData", "invoiceGrossAmount");
  // Simplified invoices only give gross amounts per VAT content.
  const egyszeru = mind(osszegek, "summarySimplified");
  if (brutto === undefined && egyszeru.length) {
    brutto = kerekit(
      egyszeru.reduce((o, s) => o + (szam(s, "vatContentGrossAmount") ?? 0), 0),
    );
    afa = kerekit(
      egyszeru.reduce(
        (o, s) =>
          o +
          (szam(s, "vatContentGrossAmount") ?? 0) *
            (szam(s, "vatRate", "vatContent") ?? 0),
        0,
      ),
    );
  }
  const sorok = mind(invoice, "invoiceLines", "line").map(sor);
  if (brutto === undefined && netto !== undefined) brutto = kerekit(netto + (afa ?? 0));
  return {
    brutto,
    afa,
    fizetesiHatarido: ertek(reszlet, "paymentDate"),
    fizetesiMod: ertek(reszlet, "paymentMethod"),
    penznem: ertek(reszlet, "currencyCode") ?? "HUF",
    teljesites: ertek(reszlet, "invoiceDeliveryDate"),
    eredetiSzamlaszam: ertek(invoice, "invoiceReference", "originalInvoiceNumber"),
    ...elolegAdat(sorok),
    sorok,
  };
}
