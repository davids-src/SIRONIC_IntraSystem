import Link from "next/link";
import {
  BanknoteIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  ClockIcon,
  FolderKanbanIcon,
  HourglassIcon,
  ReceiptIcon,
  TrendingUpIcon,
  TrophyIcon,
  WalletIcon,
} from "lucide-react";
import { DownloadIcon } from "lucide-react";
import { Button, Container, cn } from "@erp/ui";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { KpiTile } from "@/components/kpi-tile";
import { betoltEredmeny } from "@/lib/penzugy/betolt";
import { projektPenzek } from "@/lib/penzugy/cashflow";
import { nyitottElolegek } from "@/lib/penzugy/eloleg";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import {
  EREDMENY_IDOSZAKOK,
  KOLTSEG_CSOPORTOK,
  eredmenyIdoszakok,
  eredmenySorok,
  kpik,
  projektEredmenyek,
  type EredmenyIdoszak,
  type EredmenySor,
  type KoltsegCsoport,
} from "@/lib/penzugy/eredmeny";
import { EredmenyDiagram } from "../_components/diagramok";

const FAJTA_CIMKE: Record<EredmenyIdoszak, string> = {
  honap: "Havi",
  negyedev: "Negyedéves",
  ev: "Éves",
};
const FT = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });
const szazalek = (n: number | null) =>
  n === null
    ? "—"
    : `${(n * 100).toLocaleString("hu-HU", { maximumFractionDigits: 1 })} %`;

function oszlopNev(fajta: EredmenyIdoszak, kezdet: string) {
  if (fajta === "ev") return kezdet.slice(0, 4);
  if (fajta === "negyedev") return `Q${Math.floor(Number(kezdet.slice(5, 7)) / 3) + 1}`;
  return kezdet.slice(5, 7);
}

type Sor = {
  cimke: string;
  ertek: (s: EredmenySor) => number | null;
  erosen?: boolean;
  szazalek?: boolean;
  behuzott?: boolean;
};

export default async function EredmenyPage({
  searchParams,
}: {
  searchParams: Promise<{ idoszak?: string; ev?: string }>;
}) {
  const q = await searchParams;
  const { cashflow, adat, mozgasok, maiEgyenleg } = await betoltEredmeny();
  const fajta = (EREDMENY_IDOSZAKOK as readonly string[]).includes(q.idoszak ?? "")
    ? (q.idoszak as EredmenyIdoszak)
    : "honap";
  const iden = Number(cashflow.ma.slice(0, 4));
  const ev = Number(q.ev) >= 2000 && Number(q.ev) <= iden ? Number(q.ev) : iden;
  const idoszakok = eredmenyIdoszakok(fajta, ev);
  const sorok = eredmenySorok(adat, idoszakok);
  const osszes = eredmenySorok(adat, [
    { kezdet: idoszakok[0]!.kezdet, vege: idoszakok.at(-1)!.vege },
  ])[0]!;
  const projektek = projektEredmenyek(adat);
  const nyitott = nyitottElolegek(adat.bejovo).filter((s) => s.penznem === "HUF");
  const k = kpik({ ...adat, mozgasok, maiEgyenleg });
  const lekotott = projektPenzek(mozgasok, cashflow.ma).reduce(
    (o, p) => o + Math.max(0, p.kiadva - p.befolyt),
    0,
  );
  const url = (o: { idoszak?: string; ev?: number }) =>
    `/penzugy/eredmeny?idoszak=${o.idoszak ?? fajta}&ev=${o.ev ?? ev}`;

  const hasznalt = (mit: "kozvetlen" | "rezsi") =>
    (Object.keys(KOLTSEG_CSOPORTOK) as KoltsegCsoport[]).filter((c) =>
      sorok.some((s) => s[mit][c]),
    );
  const SOROK: Sor[] = [
    {
      cimke: "Árbevétel (nettó kimenő számlák)",
      ertek: (s) => s.arbevetel,
      erosen: true,
    },
    {
      cimke: "Közvetlen (projekt) költség",
      ertek: (s) => -s.kozvetlenOsszes,
      erosen: true,
    },
    ...hasznalt("kozvetlen").map((c) => ({
      cimke: KOLTSEG_CSOPORTOK[c],
      ertek: (s: EredmenySor) => -(s.kozvetlen[c] ?? 0),
      behuzott: true,
    })),
    { cimke: "Fedezet (bruttó eredmény)", ertek: (s) => s.fedezet, erosen: true },
    { cimke: "Fedezet %", ertek: (s) => s.fedezetSzazalek, szazalek: true },
    {
      cimke: "Rezsi (nem projekthez kötött)",
      ertek: (s) => -s.rezsiOsszes,
      erosen: true,
    },
    ...hasznalt("rezsi").map((c) => ({
      cimke: KOLTSEG_CSOPORTOK[c],
      ertek: (s: EredmenySor) => -(s.rezsi[c] ?? 0),
      behuzott: true,
    })),
    { cimke: "Egyéb bevétel", ertek: (s) => s.egyebBevetel },
    { cimke: "Üzemi eredmény", ertek: (s) => s.uzemiEredmeny, erosen: true },
    { cimke: "Munkadíj bevétel (elfogadott ajánlatok)", ertek: (s) => s.munkadij },
    { cimke: "Bér és járulék", ertek: (s) => -s.berKoltseg },
  ];

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Eredménykimutatás és mutatók"
        subtitle={`Nettó, teljesítés szerinti vezetői kimutatás a mai napig (${cashflow.ma}), forintban. Nem könyvelés és nem bevallás.`}
        actions={
          <>
            {EREDMENY_IDOSZAKOK.map((f) => (
              <Button
                key={f}
                asChild
                size="sm"
                variant={f === fajta ? "default" : "outline"}
              >
                <Link href={url({ idoszak: f })}>{FAJTA_CIMKE[f]}</Link>
              </Button>
            ))}
            <Button asChild size="sm" variant="outline">
              <a href={`/penzugy/eredmeny/export?idoszak=${fajta}&ev=${ev}`}>
                <DownloadIcon className="mr-1 size-4" />
                Excel
              </a>
            </Button>
          </>
        }
      />

      <Section
        title="Mutatók"
        description="A mai állapot; a csempére kattintva a lista nyílik."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile
            label="Árbevétel, utolsó 12 hónap"
            value={penz(k.arbevetel12)}
            icon={<TrendingUpIcon className="size-4" />}
            href="/bizonylat/szamlak"
          />
          <KpiTile
            label="Ajánlati pipeline (elküldve)"
            value={penz(k.pipeline.netto)}
            hint={`${k.pipeline.db} válaszra váró ajánlat, nettó`}
            icon={<BriefcaseIcon className="size-4" />}
            tone="info"
            href="/ertekesites/ajanlatok?f.allapot=elkuldve"
          />
          <KpiTile
            label="Rendelésállomány (backlog)"
            value={penz(k.backlog)}
            hint="Elfogadott, még nem számlázott, nettó"
            icon={<FolderKanbanIcon className="size-4" />}
            tone="info"
            href="/ertekesites/ajanlatok?f.allapot=elfogadva"
          />
          <KpiTile
            label="Nyerési arány (12 hónap)"
            value={szazalek(k.nyeresiArany)}
            hint={
              k.dontesNap === null ? undefined : `átlag ${k.dontesNap} nap a döntésig`
            }
            icon={<TrophyIcon className="size-4" />}
            href="/partner/erdeklodok/forrasok"
          />
          <KpiTile
            label="Kintlévőség"
            value={penz(k.kintlevoseg.osszeg)}
            hint={`ebből lejárt ${penz(k.kintlevoseg.lejart)}`}
            icon={<ReceiptIcon className="size-4" />}
            tone={k.kintlevoseg.lejart > 0 ? "danger" : "success"}
            href="/bizonylat/szamlak?f.allapot=lejart"
          />
          <KpiTile
            label="Szállítói tartozás"
            value={penz(k.tartozas.osszeg)}
            hint={`ebből lejárt ${penz(k.tartozas.lejart)}`}
            icon={<WalletIcon className="size-4" />}
            tone={k.tartozas.lejart > 0 ? "warning" : "success"}
            href="/penzugy/tetelek"
          />
          <KpiTile
            label="Vevői fizetési idő (DSO)"
            value={k.dso === null ? "—" : `${k.dso} nap`}
            hint={`Szállítói fizetési idő (DPO): ${k.dpo === null ? "—" : `${k.dpo} nap`}`}
            icon={<ClockIcon className="size-4" />}
            tone={
              k.dso !== null && k.dpo !== null && k.dso > k.dpo ? "warning" : undefined
            }
          />
          <KpiTile
            label="Átlagos havi kiadás"
            value={penz(k.haviKiadas)}
            hint="Az utolsó 3 hónap kifizetett tételei"
            icon={<BanknoteIcon className="size-4" />}
            href="/penzugy/naptar"
          />
          <KpiTile
            label="Ennyi hónapra elég a pénz"
            value={k.runway === null ? "—" : `${k.runway} hónap`}
            hint="Mai egyenleg ÷ átlagos havi kiadás"
            icon={<HourglassIcon className="size-4" />}
            tone={
              k.runway === null
                ? undefined
                : k.runway < 2
                  ? "danger"
                  : k.runway < 4
                    ? "warning"
                    : "success"
            }
            href="/penzugy/egyenleg"
          />
          <KpiTile
            label="Projektekben lekötött pénz"
            value={penz(lekotott)}
            hint="Eddig kiadva − befolyt, projektenként"
            icon={<CalendarClockIcon className="size-4" />}
            href="/penzugy/projektek"
          />
        </div>
      </Section>

      <div className="flex items-center justify-between gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={url({ ev: ev - 1 })}>← {ev - 1}</Link>
        </Button>
        <h2 className="text-lg font-semibold">
          {fajta === "ev" ? `${ev - 2}–${ev}` : ev}
        </h2>
        {ev < iden ? (
          <Button asChild size="sm" variant="outline">
            <Link href={url({ ev: ev + 1 })}>{ev + 1} →</Link>
          </Button>
        ) : (
          <span />
        )}
      </div>

      <Section title="Eredmény időszakonként">
        {nyitott.length > 0 && (
          <p className="text-sm">
            Végszámlára váró előleg (még nem költség):{" "}
            {nyitott.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ", "}
                <Link className="underline" href={`/bizonylat/bejovo/${s.id}`}>
                  {s.szallitoNev} {s.szamlaszam}
                </Link>{" "}
                ({penz(s.brutto)})
              </span>
            ))}
          </p>
        )}
        <EredmenyDiagram
          adat={sorok.map((s) => ({
            cimke: oszlopNev(fajta, s.kezdet),
            arbevetel: s.arbevetel,
            kozvetlen: s.kozvetlenOsszes,
            rezsi: s.rezsiOsszes,
            uzemi: s.uzemiEredmeny,
          }))}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th className="bg-card sticky left-0 p-1 text-left">Tétel</th>
                {sorok.map((s) => (
                  <th key={s.kezdet} className="p-1 text-right">
                    {oszlopNev(fajta, s.kezdet)}
                  </th>
                ))}
                <th className="p-1 text-right">Összesen</th>
              </tr>
            </thead>
            <tbody>
              {SOROK.map((r) => (
                <tr key={r.cimke} className={cn("border-t", r.erosen && "font-semibold")}>
                  <td
                    className={cn(
                      "bg-card sticky left-0 p-1",
                      r.behuzott && "pl-4 font-normal",
                    )}
                  >
                    {r.cimke}
                  </td>
                  {[...sorok, osszes].map((s, i) => {
                    const v = r.ertek(s);
                    return (
                      <td
                        key={i}
                        className={cn(
                          "p-1 text-right whitespace-nowrap tabular-nums",
                          v !== null && v < 0 && "text-danger",
                        )}
                      >
                        {r.szazalek ? szazalek(v) : v ? FT.format(v) : "–"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted-foreground text-xs">
          Bevétel: a kimenő számlák nettója a teljesítés napján. Közvetlen költség: a
          projektre rögzített költségek, a projekthez rendelt NAV-számlák és a projekthez
          kötött egyedi vagy ismétlődő tételek. Rezsi: minden más kiadás (a NAV-számla
          nettója, a nem levonható ÁFÁ-val; az egyedi és ismétlődő tételek a megadott
          ÁFA-kulccsal nettósítva). Kimarad: az ÁFA-befizetés, a hitel és a törlesztés. A
          munkadíj az elfogadott ajánlatok munkadíj-soraiból számol, nem
          munkaidő-nyilvántartásból.
        </p>
      </Section>

      <Section
        title="Projektenkénti eredmény"
        description="A projekt eddigi bevétele és költsége, szemben az ajánlat szerinti tervvel."
      >
        {projektek.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Még nincs projekthez kötött bevétel vagy költség.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-sm">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="p-1">Projekt</th>
                  <th className="p-1 text-right">Árbevétel</th>
                  <th className="p-1 text-right">Anyag</th>
                  <th className="p-1 text-right">Utazás</th>
                  <th className="p-1 text-right">Egyéb</th>
                  <th className="p-1 text-right">Eredmény</th>
                  <th className="p-1 text-right">Margin</th>
                  <th className="p-1 text-right">Terv: bevétel</th>
                  <th className="p-1 text-right">Terv: költség</th>
                  <th className="p-1 text-right">Költség a terv %-ában</th>
                </tr>
              </thead>
              <tbody>
                {projektek.map((p) => {
                  const egyeb =
                    p.koltsegOsszes - (p.koltseg.anyag ?? 0) - (p.koltseg.utazas ?? 0);
                  const terv =
                    p.tervKoltseg && p.tervKoltseg > 0
                      ? p.koltsegOsszes / p.tervKoltseg
                      : null;
                  return (
                    <tr key={p.projektId} className="border-t">
                      <td className="p-1">
                        <Link className="underline" href={`/projekt/${p.projektId}`}>
                          {p.azonosito} · {p.nev}
                        </Link>
                        {p.partnerNev && (
                          <span className="text-muted-foreground ml-2 text-xs">
                            {p.partnerNev}
                          </span>
                        )}
                      </td>
                      <td className="p-1 text-right tabular-nums">
                        {FT.format(p.arbevetel)}
                      </td>
                      <td className="p-1 text-right tabular-nums">
                        {FT.format(p.koltseg.anyag ?? 0)}
                      </td>
                      <td className="p-1 text-right tabular-nums">
                        {FT.format(p.koltseg.utazas ?? 0)}
                      </td>
                      <td className="p-1 text-right tabular-nums">{FT.format(egyeb)}</td>
                      <td
                        className={cn(
                          "p-1 text-right font-semibold tabular-nums",
                          p.eredmeny < 0 && "text-danger",
                        )}
                      >
                        {FT.format(p.eredmeny)}
                      </td>
                      <td className="p-1 text-right">{szazalek(p.margin)}</td>
                      <td className="p-1 text-right tabular-nums">
                        {p.tervBevetel === undefined ? "—" : FT.format(p.tervBevetel)}
                      </td>
                      <td className="p-1 text-right tabular-nums">
                        {p.tervKoltseg === undefined ? "—" : FT.format(p.tervKoltseg)}
                      </td>
                      <td
                        className={cn(
                          "p-1 text-right",
                          terv !== null && terv > 1 && "text-danger font-semibold",
                        )}
                      >
                        {szazalek(terv)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-muted-foreground text-xs">
          A terv az ajánlat nettó értéke és tervezett költsége (nettó − fedezet), ha az
          ajánlat sorain van beszerzési ár. Munkaidő és projektenkénti bérköltség
          munkaidő-nyilvántartás nélkül nem számolható, ezért itt nem szerepel. Érdeklődő
          forrásonként:{" "}
          <Link className="underline" href="/partner/erdeklodok/forrasok">
            Érdeklődő források
          </Link>
          .
        </p>
      </Section>
    </Container>
  );
}
