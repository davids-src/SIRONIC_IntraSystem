/**
 * Pure: what tools cost, for the cash flow and the profit report. An invoice line booked as an
 * asset is part of its invoice (split off here); a hand-added asset with a price is its own
 * expense, unless it is linked to a live invoice — then only the invoice counts.
 */
import type { CashflowBejovo } from "@erp/bizonylat";
import type { EszkozBeszerzesSor } from "@erp/eszkoz";

const kerek = (n: number) => Math.round(n * 100) / 100;

export const eszkozBrutto = (b: { netto: number; afaKulcs: number }) =>
  kerek(b.netto * (1 + b.afaKulcs / 100));

/** Hand-added assets that are expenses themselves (no link to a live invoice). */
export function onalloEszkozok(
  eszkozok: EszkozBeszerzesSor[],
  bejovo: CashflowBejovo[],
): EszkozBeszerzesSor[] {
  const elo = new Set(bejovo.map((s) => s.id));
  return eszkozok.filter(
    (e) =>
      !e.navKonyvelt &&
      !(e.beszerzes.bejovoSzamlaId && elo.has(e.beszerzes.bejovoSzamlaId)),
  );
}

/** Hand-added assets linked to an invoice that no longer counts (cancelled or gone). */
export function arvaEszkozok(
  eszkozok: EszkozBeszerzesSor[],
  bejovo: CashflowBejovo[],
): EszkozBeszerzesSor[] {
  const elo = new Set(bejovo.map((s) => s.id));
  return eszkozok.filter(
    (e) =>
      !e.navKonyvelt &&
      e.beszerzes.bejovoSzamlaId &&
      !elo.has(e.beszerzes.bejovoSzamlaId),
  );
}

/**
 * Net of an invoice that is asset purchase: the lines booked as assets plus the hand-added
 * assets linked to it, never more than the invoice net.
 */
export function eszkozNetto(s: CashflowBejovo, eszkozok: EszkozBeszerzesSor[]): number {
  // With advances settled the split is relative to the full price.
  const teljes = s.teljesNetto ?? s.netto;
  if (!(teljes > 0)) return 0;
  const idk = new Set([s.id, ...(s.elolegIdk ?? [])]);
  const kapcsolt = eszkozok
    .filter(
      (e) =>
        !e.navKonyvelt &&
        idk.has(e.beszerzes.bejovoSzamlaId ?? "") &&
        e.beszerzes.penznem === s.penznem,
    )
    .reduce((o, e) => o + e.beszerzes.netto, 0);
  return Math.min(teljes, kerek(s.eszkozNetto + kapcsolt));
}

/**
 * Splits an invoice amount between the asset part and the rest in proportion to the net;
 * the two parts add up to `osszeg` exactly.
 */
export function eszkozResz(osszeg: number, netto: number, eszkoz: number) {
  if (!(eszkoz > 0) || !(netto > 0)) return { eszkoz: 0, egyeb: osszeg };
  if (eszkoz >= netto) return { eszkoz: osszeg, egyeb: 0 };
  const e = kerek((osszeg * eszkoz) / netto);
  return { eszkoz: e, egyeb: kerek(osszeg - e) };
}
