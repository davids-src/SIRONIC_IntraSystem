/**
 * Composition of the asset's purchase data: the stored cost, or — for an asset booked from a
 * NAV invoice line before costs were stored — the cost read from that line. Nothing is written.
 */
import { bejovoApi, bizonylatCashflowApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as B } from "@erp/bizonylat/client";
import type { EszkozBeszerzes, EszkozDetail } from "@erp/eszkoz";
import { hasPermission } from "@erp/auth";
import { penz } from "@/lib/penzugy/figyelmeztetesek";

export async function beszerzesFeloldva(
  eszkoz: Pick<EszkozDetail, "beszerzes" | "forrasKulcs">,
): Promise<EszkozBeszerzes | undefined> {
  if (eszkoz.beszerzes) return eszkoz.beszerzes;
  if (!eszkoz.forrasKulcs) return undefined;
  const r = await bejovoApi.eszkozBeszerzesForrasbol(eszkoz.forrasKulcs);
  return r ?? undefined;
}

/** Incoming invoices for the picker; null without the right to read them. */
export async function szamlaOpciok(): Promise<Array<{ value: string; label: string }> | null> {
  if (!(await hasPermission(B.bejovoRead))) return null;
  const { szamlak } = await bizonylatCashflowApi.listBejovo();
  return szamlak
    .sort((a, b) => b.kiallitas.localeCompare(a.kiallitas))
    .map((s) => ({
      value: s.id,
      label: `${s.szallitoNev} · ${s.szamlaszam} · ${s.kiallitas} · ${penz(s.brutto, s.penznem)}`,
    }));
}
