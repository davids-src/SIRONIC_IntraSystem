/**
 * Pure: project expenses that look like the same money as a supplier invoice (same amount,
 * close days), so the user can link them and they count once.
 */
import type { CashflowBejovo } from "@erp/bizonylat";
import type { EszkozBeszerzesSor } from "@erp/eszkoz";
import type { ProjektKoltsegSor } from "@erp/projekt";
import type { KoltsegKapcsolat } from "@erp/penzugy/client";
import { koltsegBrutto } from "./cashflow";
import { eszkozBrutto } from "./eszkoz-koltseg";

/** Days allowed between the expense and the invoice. */
export const DUPLIKATUM_NAP = 15;

export type Duplikatum = {
  koltseg: ProjektKoltsegSor;
  szamla: CashflowBejovo;
  /** Days between them. */
  elteres: number;
};

const kozel = (a: number, b: number) =>
  Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.01);
const napok = (a: string, b: string) =>
  Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000));

export function lehetsegesDuplikatumok(
  koltsegek: ProjektKoltsegSor[],
  bejovo: CashflowBejovo[],
  kapcsolatok: KoltsegKapcsolat[],
): Duplikatum[] {
  const kapcsoltKoltseg = new Set(kapcsolatok.map((k) => k.projektKoltsegId));
  const kapcsoltSzamla = new Set(kapcsolatok.map((k) => k.bejovoSzamlaId));
  const ki: Duplikatum[] = [];
  for (const k of koltsegek) {
    if (kapcsoltKoltseg.has(k.id)) continue;
    const brutto = koltsegBrutto(k);
    const jelolt = bejovo
      .filter(
        (s) =>
          !kapcsoltSzamla.has(s.id) &&
          s.penznem === k.penznem &&
          (kozel(s.brutto, brutto) || kozel(s.netto, k.osszeg)),
      )
      .map((s) => ({
        koltseg: k,
        szamla: s,
        elteres: napok(s.teljesites ?? s.kiallitas, k.nap),
      }))
      .filter((d) => d.elteres <= DUPLIKATUM_NAP)
      .sort((a, b) => a.elteres - b.elteres)[0];
    if (jelolt) ki.push(jelolt);
  }
  return ki.sort((a, b) => a.elteres - b.elteres);
}

export type EszkozDuplikatum = {
  eszkoz: EszkozBeszerzesSor;
  szamla: CashflowBejovo;
  elteres: number;
};

/**
 * Hand-added assets with a price that look like a supplier invoice (same amount, close days)
 * and are not linked yet: linking them makes the invoice the only cost.
 */
export function lehetsegesEszkozDuplikatumok(
  eszkozok: EszkozBeszerzesSor[],
  bejovo: CashflowBejovo[],
): EszkozDuplikatum[] {
  const ki: EszkozDuplikatum[] = [];
  for (const e of eszkozok) {
    if (e.navKonyvelt || e.beszerzes.bejovoSzamlaId) continue;
    const brutto = eszkozBrutto(e.beszerzes);
    const nap = e.beszerzes.nap ?? e.beszerzes.fizetve ?? e.felveve;
    const jelolt = bejovo
      .filter(
        (s) =>
          s.penznem === e.beszerzes.penznem &&
          (kozel(s.brutto, brutto) || kozel(s.netto, e.beszerzes.netto)),
      )
      .map((s) => ({
        eszkoz: e,
        szamla: s,
        elteres: napok(s.teljesites ?? s.kiallitas, nap),
      }))
      .filter((d) => d.elteres <= DUPLIKATUM_NAP)
      .sort((a, b) => a.elteres - b.elteres)[0];
    if (jelolt) ki.push(jelolt);
  }
  return ki.sort((a, b) => a.elteres - b.elteres);
}
