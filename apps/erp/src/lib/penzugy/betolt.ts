/** Composition root of the cash flow view: the only place that joins the three modules. */
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import { projektKapcsolatApi } from "@erp/projekt";
import { bizonylatCashflowApi } from "@erp/bizonylat";
import { cashflowSzamitas, type Cashflow } from "./cashflow";

export async function betoltCashflow(most = new Date()): Promise<Cashflow> {
  const [ajanlatok, utemezesek, projektek, szamlak] = await Promise.all([
    ertekesitesCashflowApi.listAjanlatok(),
    ertekesitesCashflowApi.listUtemezesek(),
    projektKapcsolatApi.list(),
    bizonylatCashflowApi.listSzamlak(),
  ]);
  return cashflowSzamitas({ ajanlatok, utemezesek, projektek, szamlak, most });
}
