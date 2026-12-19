import { PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import { betoltEredmeny } from "@/lib/penzugy/betolt";
import {
  EREDMENY_IDOSZAKOK,
  KOLTSEG_CSOPORTOK,
  eredmenyIdoszakok,
  eredmenySorok,
  projektEredmenyek,
  type EredmenyIdoszak,
  type EredmenySor,
  type KoltsegCsoport,
  type ProjektEredmeny,
} from "@/lib/penzugy/eredmeny";
import { exportJogosultsag, xlsxFajl, xlsxValasz } from "@/lib/xlsx-export";

export async function GET(req: Request) {
  const jog = await exportJogosultsag(P.read);
  if ("valasz" in jog) return jog.valasz;
  const q = new URL(req.url).searchParams;
  const { cashflow, adat } = await betoltEredmeny();
  const fajta = (EREDMENY_IDOSZAKOK as readonly string[]).includes(q.get("idoszak") ?? "")
    ? (q.get("idoszak") as EredmenyIdoszak)
    : "honap";
  const iden = Number(cashflow.ma.slice(0, 4));
  const ev =
    Number(q.get("ev")) >= 2000 && Number(q.get("ev")) <= iden
      ? Number(q.get("ev"))
      : iden;
  const sorok = eredmenySorok(adat, eredmenyIdoszakok(fajta, ev));
  const szam = <T>(fejlec: string, ertek: (s: T) => number | undefined | null) => ({
    fejlec,
    ertek: (s: T) => ertek(s) ?? null,
    formatum: "#,##0",
  });
  const csoportok = Object.entries(KOLTSEG_CSOPORTOK) as Array<[KoltsegCsoport, string]>;
  const fajl = await xlsxFajl([
    {
      nev: "Eredmény",
      oszlopok: [
        { fejlec: "Kezdete", ertek: (s: EredmenySor) => s.kezdet },
        { fejlec: "Vége", ertek: (s: EredmenySor) => s.vege },
        szam<EredmenySor>("Árbevétel (nettó)", (s) => s.arbevetel),
        ...csoportok.map(([k, c]) =>
          szam<EredmenySor>(`Közvetlen: ${c}`, (s) => s.kozvetlen[k]),
        ),
        szam<EredmenySor>("Közvetlen költség", (s) => s.kozvetlenOsszes),
        szam<EredmenySor>("Fedezet", (s) => s.fedezet),
        {
          fejlec: "Fedezet %",
          ertek: (s: EredmenySor) => s.fedezetSzazalek,
          formatum: "0.0%",
        },
        ...csoportok.map(([k, c]) => szam<EredmenySor>(`Rezsi: ${c}`, (s) => s.rezsi[k])),
        szam<EredmenySor>("Rezsi", (s) => s.rezsiOsszes),
        szam<EredmenySor>("Egyéb bevétel", (s) => s.egyebBevetel),
        szam<EredmenySor>("Üzemi eredmény", (s) => s.uzemiEredmeny),
        szam<EredmenySor>("Munkadíj bevétel (ajánlatok)", (s) => s.munkadij),
        szam<EredmenySor>("Bér és járulék", (s) => s.berKoltseg),
      ],
      sorok,
    },
    {
      nev: "Projektek",
      oszlopok: [
        { fejlec: "Projekt", ertek: (p: ProjektEredmeny) => p.azonosito },
        { fejlec: "Név", ertek: (p: ProjektEredmeny) => p.nev, szelesseg: 40 },
        {
          fejlec: "Partner",
          ertek: (p: ProjektEredmeny) => p.partnerNev ?? "",
          szelesseg: 30,
        },
        szam<ProjektEredmeny>("Árbevétel", (p) => p.arbevetel),
        ...csoportok.map(([k, c]) => szam<ProjektEredmeny>(c, (p) => p.koltseg[k])),
        szam<ProjektEredmeny>("Költség", (p) => p.koltsegOsszes),
        szam<ProjektEredmeny>("Eredmény", (p) => p.eredmeny),
        { fejlec: "Margin", ertek: (p: ProjektEredmeny) => p.margin, formatum: "0.0%" },
        szam<ProjektEredmeny>("Terv: bevétel", (p) => p.tervBevetel),
        szam<ProjektEredmeny>("Terv: költség", (p) => p.tervKoltseg),
      ],
      sorok: projektEredmenyek(adat),
    },
  ]);
  return xlsxValasz(`eredmeny-${fajta}-${ev}`, fajl);
}
