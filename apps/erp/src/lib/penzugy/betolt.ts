/** Composition root of the cash flow view: the only place that joins the modules. */
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import { projektKapcsolatApi } from "@erp/projekt";
import { bizonylatCashflowApi } from "@erp/bizonylat";
import { eszkozApi } from "@erp/eszkoz";
import { penzugyApi } from "@erp/penzugy";
import type { Beallitas } from "@erp/penzugy/client";
import { cashflowSzamitas, type Cashflow } from "./cashflow";
import { figyelmeztetesek, penz, type Figyelmeztetes } from "./figyelmeztetesek";
import type { EredmenyBemenet } from "./eredmeny";
import { nyitottElolegek } from "./eloleg";
import { arvaEszkozok } from "./eszkoz-koltseg";
import { hianyzoSzamlak, ismetlodoIllesztes } from "./illesztes";

export type BetoltottCashflow = Cashflow & {
  figyelmeztetesek: Figyelmeztetes[];
  biztonsagiMinimum: number;
  /** Supplier invoices left out because their total was never downloaded. */
  hianyosBejovo: number;
  afaIdoszak: Beallitas["afaIdoszak"];
};

async function bemenet() {
  const [
    ajanlatok,
    utemezesek,
    kifizetesek,
    projektek,
    koltsegek,
    szamlak,
    bejovo,
    egyenlegek,
    keziTetelek,
    szabalyok,
    koltsegKapcsolatok,
    beallitas,
    eszkozok,
  ] = await Promise.all([
    ertekesitesCashflowApi.listAjanlatok(),
    ertekesitesCashflowApi.listUtemezesek(),
    ertekesitesCashflowApi.listKifizetesek(),
    projektKapcsolatApi.list(),
    projektKapcsolatApi.listKoltsegek(),
    bizonylatCashflowApi.listSzamlak(),
    bizonylatCashflowApi.listBejovo(),
    penzugyApi.listEgyenlegek(),
    penzugyApi.listTetelek(),
    penzugyApi.listSzabalyok(),
    penzugyApi.listKoltsegKapcsolatok(),
    penzugyApi.getBeallitas(),
    eszkozApi.listBeszerzesek(),
  ]);
  return {
    ajanlatok,
    utemezesek,
    kifizetesek,
    projektek,
    koltsegek,
    szamlak,
    bejovo,
    egyenlegek,
    keziTetelek,
    szabalyok,
    koltsegKapcsolatok,
    beallitas,
    eszkozok,
  };
}

function cashflowBol(
  b: Awaited<ReturnType<typeof bemenet>>,
  most: Date,
): BetoltottCashflow {
  const c = cashflowSzamitas({ ...b, bejovo: b.bejovo.szamlak, most });
  // A tool linked to a cancelled invoice counts on its own again: say so.
  const arvak = arvaEszkozok(b.eszkozok, b.bejovo.szamlak);
  return {
    ...c,
    figyelmeztetesek: [
      ...figyelmeztetesek(
        c,
        b.beallitas.biztonsagiMinimum,
        b.beallitas.figyeles.egyenlegFrissesseg,
      ),
      ...nyitottElolegek(b.bejovo.szamlak).map((e): Figyelmeztetes => ({
        kulcs: `eloleg:nyitott:${e.id}`,
        tone: "warning",
        cim: "Előleg számla végszámla nélkül",
        szoveg: `${e.szallitoNev} ${e.szamlaszam} (${penz(e.brutto, e.penznem)}): kifizetett előleg, a költség a végszámlával kerül az eredménybe. Kapcsold a végszámlához, ha megérkezett.`,
        href: `/bizonylat/bejovo/${e.id}`,
      })),
      ...hianyzoSzamlak(
        b.szabalyok,
        ismetlodoIllesztes(b.szabalyok, b.bejovo.szamlak),
        c.ma,
      ).map((h): Figyelmeztetes => ({
        kulcs: `ismetlodo:hianyzik:${h.szabaly.id}:${h.eredetiNap}`,
        tone: "warning",
        cim: `Nem érkezett meg a számla: ${h.szabaly.megnevezes}`,
        szoveg: `A ${h.nap} napra várt ${penz(h.osszeg, h.szabaly.penznem)} összegű tételhez még nincs bejövő számla. Töltsd le a NAV-számlákat, vagy ellenőrizd a partnert és a tételcímet.`,
        href: `/penzugy/tetelek?szabaly=${h.szabaly.id}`,
      })),
      ...arvak.map((e): Figyelmeztetes => ({
        kulcs: `eszkoz:arva:${e.id}`,
        tone: "warning",
        cim: "Az eszköz számlája már nem érvényes",
        szoveg: `${e.megnevezes}: a hozzákapcsolt szállítói számla sztornózva lett vagy nem található, ezért az eszköz ára újra önálló kiadásként számít. Ellenőrizd, vagy szüntesd meg a kapcsolatot.`,
        href: `/eszkoz/${e.id}`,
      })),
    ],
    biztonsagiMinimum: b.beallitas.biztonsagiMinimum,
    hianyosBejovo: b.bejovo.hianyos,
    afaIdoszak: b.beallitas.afaIdoszak,
  };
}

export async function betoltCashflow(most = new Date()): Promise<BetoltottCashflow> {
  return cashflowBol(await bemenet(), most);
}

/** Inputs of the profit report, with the cash flow for the money KPIs. */
export async function betoltEredmeny(most = new Date()) {
  const b = await bemenet();
  const cashflow = cashflowBol(b, most);
  const huf = cashflow.penznemek.find((p) => p.penznem === "HUF");
  return {
    cashflow,
    adat: {
      most,
      szamlak: b.szamlak,
      bejovo: b.bejovo.szamlak,
      koltsegek: b.koltsegek,
      koltsegKapcsolatok: b.koltsegKapcsolatok,
      keziTetelek: b.keziTetelek,
      szabalyok: b.szabalyok,
      ajanlatok: b.ajanlatok,
      projektek: b.projektek,
      eszkozok: b.eszkozok,
      mozgasok: cashflow.mozgasok,
    } satisfies EredmenyBemenet,
    mozgasok: cashflow.mozgasok,
    maiEgyenleg: huf?.alap ? huf.maiEgyenleg : null,
  };
}
