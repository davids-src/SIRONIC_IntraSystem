/** Composition root of the health check: loads only the modules the viewer may read. */
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import { projektKapcsolatApi } from "@erp/projekt";
import { bizonylatCashflowApi } from "@erp/bizonylat";
import { partnerApi } from "@erp/partner";
import { penzugyApi } from "@erp/penzugy";
import { PENZUGY_PERMISSIONS } from "@erp/penzugy/client";
import { betoltCashflow } from "../penzugy/betolt";
import { egeszsegkep, type EgeszsegModul, type Egeszsegkep } from "./szabalyok";

/** Read permission of each block. */
export const EGESZSEG_JOGOK: Record<EgeszsegModul, string> = {
  cashflow: PENZUGY_PERMISSIONS.read,
  ajanlat: "ertekesites:ajanlat:read",
  erdeklodo: "partner:erdeklodo:read",
  projekt: "projekt:projekt:read",
};

export type BetoltottEgeszsegkep = Egeszsegkep & { latott: EgeszsegModul[] };

/** `jogok` undefined: everything (the scheduled job). */
export async function betoltEgeszsegkep(
  jogok?: string[],
  most = new Date(),
): Promise<BetoltottEgeszsegkep> {
  const lat = (m: EgeszsegModul) => !jogok || jogok.includes(EGESZSEG_JOGOK[m]);
  const latott = (["cashflow", "ajanlat", "erdeklodo", "projekt"] as const).filter(lat);
  const kell = latott.length > 0;
  const [beallitas, cashflow, ajanlatok, erdeklodok, projektek, utemezesek, szamlak] =
    await Promise.all([
      penzugyApi.getBeallitas(),
      lat("cashflow") ? betoltCashflow(most) : undefined,
      lat("ajanlat") || lat("erdeklodo") ? ertekesitesCashflowApi.listFigyeles() : [],
      lat("erdeklodo") ? partnerApi.listFigyeles() : undefined,
      lat("projekt") || lat("ajanlat") ? projektKapcsolatApi.list() : [],
      kell ? ertekesitesCashflowApi.listUtemezesek() : [],
      lat("projekt") || lat("ajanlat") ? bizonylatCashflowApi.listSzamlak() : [],
    ]);
  const kep = egeszsegkep({
    most,
    hataridok: beallitas.figyeles,
    cashflow,
    // Offers feed the lead rule too; their own rows only for offer readers.
    ajanlatok,
    erdeklodok,
    projektek,
    utemezesek,
    szamlak,
  });
  return {
    ...kep,
    tetelek: kep.tetelek.filter((t) => lat(t.modul)),
    latott,
  };
}
