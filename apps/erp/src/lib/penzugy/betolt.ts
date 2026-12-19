/** Composition root of the cash flow view: the only place that joins the modules. */
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import { projektKapcsolatApi } from "@erp/projekt";
import { bizonylatCashflowApi } from "@erp/bizonylat";
import { penzugyApi } from "@erp/penzugy";
import type { Beallitas } from "@erp/penzugy/client";
import { cashflowSzamitas, type Cashflow } from "./cashflow";
import { figyelmeztetesek, type Figyelmeztetes } from "./figyelmeztetesek";

export type BetoltottCashflow = Cashflow & {
  figyelmeztetesek: Figyelmeztetes[];
  biztonsagiMinimum: number;
  /** Supplier invoices left out because their total was never downloaded. */
  hianyosBejovo: number;
  afaIdoszak: Beallitas["afaIdoszak"];
};

export async function betoltCashflow(most = new Date()): Promise<BetoltottCashflow> {
  const [
    ajanlatok,
    utemezesek,
    projektek,
    koltsegek,
    szamlak,
    bejovo,
    egyenlegek,
    keziTetelek,
    szabalyok,
    koltsegKapcsolatok,
    beallitas,
  ] = await Promise.all([
    ertekesitesCashflowApi.listAjanlatok(),
    ertekesitesCashflowApi.listUtemezesek(),
    projektKapcsolatApi.list(),
    projektKapcsolatApi.listKoltsegek(),
    bizonylatCashflowApi.listSzamlak(),
    bizonylatCashflowApi.listBejovo(),
    penzugyApi.listEgyenlegek(),
    penzugyApi.listTetelek(),
    penzugyApi.listSzabalyok(),
    penzugyApi.listKoltsegKapcsolatok(),
    penzugyApi.getBeallitas(),
  ]);
  const c = cashflowSzamitas({
    ajanlatok,
    utemezesek,
    projektek,
    koltsegek,
    szamlak,
    bejovo: bejovo.szamlak,
    egyenlegek,
    keziTetelek,
    szabalyok,
    koltsegKapcsolatok,
    beallitas,
    most,
  });
  return {
    ...c,
    figyelmeztetesek: figyelmeztetesek(
      c,
      beallitas.biztonsagiMinimum,
      beallitas.figyeles.egyenlegFrissesseg,
    ),
    biztonsagiMinimum: beallitas.biztonsagiMinimum,
    hianyosBejovo: bejovo.hianyos,
    afaIdoszak: beallitas.afaIdoszak,
  };
}
