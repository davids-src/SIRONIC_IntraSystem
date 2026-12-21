/**
 * Pure: advance (előleg) invoices. The advance is a payment on account, never a cost by
 * itself; the cost is booked with the final invoice, at full price.
 *
 * A final invoice comes in two forms:
 *  - the usual one has a negative advance line, so its NAV total is already the remainder:
 *    the cash flow takes it as it is, and the profit adds the advances back;
 *  - its total is still the full price: the cash flow pays only total − advances.
 */
import type { CashflowBejovo } from "@erp/bizonylat";

const kerek = (n: number) => Math.round(n * 100) / 100;

/**
 * Final invoices with the linked, live advances of the same currency settled: `brutto`, `afa`
 * and `netto` become what is still to be paid, `teljesNetto` the full price.
 */
export function elolegLevonas(bejovo: CashflowBejovo[]): CashflowBejovo[] {
  const ids = new Map(bejovo.map((s) => [s.id, s]));
  return bejovo.map((s) => {
    if (s.eloleg || !s.elolegIdk?.length) return s;
    const elolegek = s.elolegIdk
      .map((id) => ids.get(id))
      .filter((e): e is CashflowBejovo => Boolean(e?.eloleg) && e!.penznem === s.penznem);
    if (!elolegek.length) return s;
    const osszeg = (f: (e: CashflowBejovo) => number) =>
      elolegek.reduce((o, e) => o + f(e), 0);
    const netto = osszeg((e) => e.netto);
    // The share of the advances the invoice's own negative lines have not deducted yet.
    const hatra = netto > 0 ? Math.max(0, netto - (s.levontNetto ?? 0)) / netto : 0;
    const maradek = (ertek: number, levonando: number) =>
      kerek(Math.max(0, ertek - levonando * hatra));
    const fizetendoNetto = maradek(s.netto, netto);
    return {
      ...s,
      brutto: maradek(
        s.brutto,
        osszeg((e) => e.brutto),
      ),
      afa: maradek(
        s.afa,
        osszeg((e) => e.afa),
      ),
      netto: fizetendoNetto,
      teljesNetto: kerek(fizetendoNetto + netto),
    };
  });
}

/** Advance invoices no final invoice deducts: the cost is not booked yet. */
export function nyitottElolegek(bejovo: CashflowBejovo[]): CashflowBejovo[] {
  const levonva = new Set(
    bejovo.filter((s) => !s.eloleg).flatMap((s) => s.elolegIdk ?? []),
  );
  return bejovo.filter((s) => s.eloleg && !levonva.has(s.id));
}
