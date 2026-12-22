import { AJANLAT_ALLAPOT_LABELS } from "@erp/ertekesites/client";
import { KATEGORIA_LABELS, PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import {
  TETEL_FAJTA_LABELS,
  type AjanlatSor,
  type CashflowTetel,
  type HetOsszeg,
} from "@/lib/penzugy/cashflow";
import { exportJogosultsag, xlsxFajl, xlsxValasz } from "@/lib/xlsx-export";

export async function GET() {
  const jog = await exportJogosultsag(P.read);
  if ("valasz" in jog) return jog.valasz;
  const c = await betoltCashflow();
  type Sor = HetOsszeg & { penznem: string; kezdet: string; vege: string };
  const sorok = (mit: "hetek" | "honapok"): Sor[] =>
    c.penznemek.flatMap((p) =>
      p[mit].map((h, i) => ({ ...h, penznem: p.penznem, ...c[mit][i]! })),
    );
  const szam = (fejlec: string, ertek: (s: Sor) => number) => ({
    fejlec,
    ertek,
    formatum: "#,##0",
  });
  const oszlopok = [
    { fejlec: "Kezdete", ertek: (s: Sor) => s.kezdet },
    { fejlec: "Vége", ertek: (s: Sor) => s.vege },
    { fejlec: "Pénznem", ertek: (s: Sor) => s.penznem },
    szam("Nyitó egyenleg", (s) => s.nyito),
    szam("Bevétel", (s) => s.varhato),
    szam("Kiadás", (s) => s.kiadas),
    szam("Záró egyenleg", (s) => s.zaro),
    ...Object.entries(KATEGORIA_LABELS).map(([k, cimke]) =>
      szam(cimke, (s) => s.kategoriak[k as keyof typeof KATEGORIA_LABELS] ?? 0),
    ),
    szam("Fedezet", (s) => s.varhatoFedezet),
    szam("Ebből becslés (nincs ütemterv)", (s) => s.becsult),
    szam("Lejárt bevétel", (s) => s.lejart),
    szam("Lejárt kiadás", (s) => s.lejartKiadas),
    szam("Függő (br.)", (s) => s.fuggo),
    szam("Záró a függőkkel", (s) => s.zaroFuggovel),
  ];
  const fajl = await xlsxFajl([
    { nev: "Heti összesítő", oszlopok, sorok: sorok("hetek") },
    { nev: "Havi összesítő", oszlopok, sorok: sorok("honapok") },
    {
      nev: "Tételek",
      oszlopok: [
        { fejlec: "Nap", ertek: (t: CashflowTetel) => t.nap },
        { fejlec: "Tétel", ertek: (t: CashflowTetel) => t.megnevezes, szelesseg: 40 },
        { fejlec: "Partner", ertek: (t: CashflowTetel) => t.partnerNev, szelesseg: 30 },
        { fejlec: "Forrás", ertek: (t: CashflowTetel) => TETEL_FAJTA_LABELS[t.fajta] },
        { fejlec: "Pénznem", ertek: (t: CashflowTetel) => t.penznem },
        {
          fejlec: "Kategória",
          ertek: (t: CashflowTetel) => KATEGORIA_LABELS[t.kategoria],
        },
        {
          fejlec: "Összeg (kiadás: mínusz)",
          ertek: (t: CashflowTetel) => (t.irany === "kiadas" ? -t.osszeg : t.osszeg),
          formatum: "#,##0",
        },
        { fejlec: "Fizetve", ertek: (t: CashflowTetel) => (t.fizetve ? "igen" : "") },
        { fejlec: "Fedezet", ertek: (t: CashflowTetel) => t.fedezet, formatum: "#,##0" },
        { fejlec: "Lejárt", ertek: (t: CashflowTetel) => (t.lejart ? "igen" : "") },
        {
          fejlec: "Feltételezett",
          ertek: (t: CashflowTetel) => (t.feltetelezett ? "igen" : ""),
        },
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
