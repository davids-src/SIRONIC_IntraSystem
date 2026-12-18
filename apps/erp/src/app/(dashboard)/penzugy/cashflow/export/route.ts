import {
  ERTEKESITES_PERMISSIONS as P,
  AJANLAT_ALLAPOT_LABELS,
} from "@erp/ertekesites/client";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import {
  TETEL_FAJTA_LABELS,
  type AjanlatSor,
  type CashflowTetel,
  type HetOsszeg,
} from "@/lib/penzugy/cashflow";
import { exportJogosultsag, xlsxFajl, xlsxValasz } from "@/lib/xlsx-export";

export async function GET() {
  const jog = await exportJogosultsag(P.cashflowRead);
  if ("valasz" in jog) return jog.valasz;
  const c = await betoltCashflow();
  const hetek = c.penznemek.flatMap((p) =>
    p.hetek.map((h, i) => ({ ...h, penznem: p.penznem, ...c.hetek[i]! })),
  );
  type Het = HetOsszeg & { penznem: string; kezdet: string; vege: string };
  const szam = (fejlec: string, k: keyof HetOsszeg) => ({
    fejlec,
    ertek: (s: Het) => s[k],
    formatum: "#,##0",
  });
  const fajl = await xlsxFajl([
    {
      nev: "Heti összesítő",
      oszlopok: [
        { fejlec: "Hét kezdete", ertek: (s: Het) => s.kezdet },
        { fejlec: "Hét vége", ertek: (s: Het) => s.vege },
        { fejlec: "Pénznem", ertek: (s: Het) => s.penznem },
        szam("Várható bevétel (br.)", "varhato"),
        szam("Fedezet", "varhatoFedezet"),
        szam("Ismeretlen fedezetű", "fedezetNelkul"),
        szam("Lejárt", "lejart"),
        szam("Függő (br.)", "fuggo"),
        szam("Függő fedezet", "fuggoFedezet"),
      ],
      sorok: hetek,
    },
    {
      nev: "Tételek",
      oszlopok: [
        { fejlec: "Várható nap", ertek: (t: CashflowTetel) => t.nap },
        { fejlec: "Tétel", ertek: (t: CashflowTetel) => t.megnevezes, szelesseg: 40 },
        { fejlec: "Partner", ertek: (t: CashflowTetel) => t.partnerNev, szelesseg: 30 },
        { fejlec: "Forrás", ertek: (t: CashflowTetel) => TETEL_FAJTA_LABELS[t.fajta] },
        { fejlec: "Pénznem", ertek: (t: CashflowTetel) => t.penznem },
        { fejlec: "Bruttó", ertek: (t: CashflowTetel) => t.osszeg, formatum: "#,##0" },
        { fejlec: "Fedezet", ertek: (t: CashflowTetel) => t.fedezet, formatum: "#,##0" },
        { fejlec: "Lejárt", ertek: (t: CashflowTetel) => (t.lejart ? "igen" : "") },
        { fejlec: "Függő", ertek: (t: CashflowTetel) => (t.fuggoben ? "igen" : "") },
      ],
      sorok: c.tetelek,
    },
    {
      nev: "Ajánlatok",
      oszlopok: [
        { fejlec: "Azonosító", ertek: (a: AjanlatSor) => a.azonosito },
        { fejlec: "Cím", ertek: (a: AjanlatSor) => a.cim, szelesseg: 40 },
        { fejlec: "Partner", ertek: (a: AjanlatSor) => a.partnerNev, szelesseg: 30 },
        {
          fejlec: "Kiadva",
          ertek: (a: AjanlatSor) => new Date(a.elkuldve ?? a.letrehozva),
          formatum: "yyyy-mm-dd",
        },
        {
          fejlec: "Állapot",
          ertek: (a: AjanlatSor) => AJANLAT_ALLAPOT_LABELS[a.allapot],
        },
        { fejlec: "Pénznem", ertek: (a: AjanlatSor) => a.penznem },
        { fejlec: "Nettó", ertek: (a: AjanlatSor) => a.netto, formatum: "#,##0" },
        { fejlec: "Fedezet", ertek: (a: AjanlatSor) => a.fedezet, formatum: "#,##0" },
        {
          fejlec: "Projekt",
          ertek: (a: AjanlatSor) => a.projektek.map((p) => p.azonosito).join(", "),
        },
        { fejlec: "Számlázva (br.)", ertek: (a: AjanlatSor) => a.szamlazva },
        { fejlec: "Befolyt (br.)", ertek: (a: AjanlatSor) => a.befolyt },
      ],
      sorok: c.ajanlatok,
    },
  ]);
  return xlsxValasz("cashflow", fajl);
}
