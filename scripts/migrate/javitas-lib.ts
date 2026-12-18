/**
 * Pure planner of the post-migration repair (see `javitas.ts`). A change is planned only while the
 * ERP field still holds exactly what the migration wrote, so later edits are never overwritten.
 */
import { termekKategoriaNev, type LegacyItemCategory } from "./arlista";
import { igazolasKontakt } from "./bizonylat";
import { projektKategoriaNev } from "./projekt";

type Row = Record<string, unknown>;

export type Javitas = {
  kollekcio: string;
  id: string;
  /** Human readable key of the document, for the report. */
  cimke: string;
  regi: Record<string, string>;
  uj: Record<string, string>;
};

export type JavitasForras = {
  itemCategories: LegacyItemCategory[];
  priceListItems: Row[];
  projects: Row[];
  offers: Row[];
  worklogs: Row[];
  certificates: Row[];
  /** ERP side */
  tetelek: Row[];
  projektek: Row[];
  igazolasok: Row[];
  partnerek: Row[];
};

/** Name of the placeholder partner the migration attached orphan documents to. */
export const ISMERETLEN_PARTNER_NEV = "Ismeretlen partner (migráció)";

export function tervezJavitas(f: JavitasForras) {
  const javitasok: Javitas[] = [];
  const figyelmeztetesek: string[] = [];
  const add = (
    kollekcio: string,
    d: Row,
    cimke: unknown,
    regi: Record<string, string>,
    uj: Record<string, string>,
  ) => javitasok.push({ kollekcio, id: String(d._id), cimke: String(cimke), regi, uj });

  for (const l of f.priceListItems) {
    const d = f.tetelek.find((t) => t.kod === l.item_number);
    const regi = String(l.category);
    if (!d || d.kategoria !== regi) continue;
    const uj = termekKategoriaNev(regi, f.itemCategories);
    if (!uj) figyelmeztetesek.push(`${l.item_number}: ismeretlen kategória: ${regi}`);
    else add("arlista_tetelek", d, d.kod, { kategoria: regi }, { kategoria: uj });
  }

  for (const p of f.projects) {
    const d = f.projektek.find((x) => x.azonosito === p.project_number);
    const regi = String(p.category ?? "");
    const uj = projektKategoriaNev(regi);
    if (d && uj && uj !== regi && d.kategoria === regi)
      add("projekt_projektek", d, d.azonosito, { kategoria: regi }, { kategoria: uj });
  }

  for (const c of f.certificates) {
    const d = f.igazolasok.find((x) => x.regiId === String(c._id));
    if (!d || d.partnerNev !== ISMERETLEN_PARTNER_NEV) continue;
    const kontakt = igazolasKontakt(c, f);
    const partner = f.partnerek.find(
      (p) => p.regiForras === "contact" && p.regiId === kontakt,
    );
    if (!partner) {
      figyelmeztetesek.push(`${c.certificate_number}: a partner nem vezethető le`);
      continue;
    }
    add(
      "bizonylat_teljesitesigazolasok",
      d,
      d.azonosito,
      { partnerId: String(d.partnerId), partnerNev: ISMERETLEN_PARTNER_NEV },
      { partnerId: String(partner._id), partnerNev: String(partner.nev) },
    );
  }

  return { javitasok, figyelmeztetesek };
}
