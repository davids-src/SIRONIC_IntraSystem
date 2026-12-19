import Link from "next/link";
import { Badge, cn } from "@erp/ui";
import type { BetoltottEgeszsegkep } from "@/lib/egeszsegkep/betolt";
import type { EgeszsegModul, EgeszsegTetel } from "@/lib/egeszsegkep/szabalyok";
import { penz } from "@/lib/penzugy/figyelmeztetesek";

const BLOKKOK: Record<
  Exclude<EgeszsegModul, "cashflow">,
  { cim: string; lista: string; listaCimke: string }
> = {
  ajanlat: {
    cim: "Ajánlatok",
    lista: "/ertekesites/ajanlatok?f.allapot=elkuldve",
    listaCimke: "Válaszra váró ajánlatok",
  },
  erdeklodo: {
    cim: "Érdeklődők",
    lista: "/partner/erdeklodok?f.allapot=cel",
    listaCimke: "Célpont érdeklődők",
  },
  projekt: {
    cim: "Projektek",
    lista: "/projekt?f.allapot=nyitott",
    listaCimke: "Nyitott projektek",
  },
};

const HONAP_TONUS = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
} as const;

const honapNev = (kezdet: string) =>
  new Intl.DateTimeFormat("hu-HU", { month: "short", timeZone: "UTC" }).format(
    new Date(`${kezdet}T12:00:00Z`),
  );

const MUTAT = 5;

function Sorok({ tetelek, mind }: { tetelek: EgeszsegTetel[]; mind?: boolean }) {
  if (tetelek.length === 0)
    return <p className="text-success text-sm">Rendben, nincs teendő.</p>;
  return (
    <ul className="flex flex-col divide-y text-sm">
      {(mind ? tetelek : tetelek.slice(0, MUTAT)).map((t) => (
        <li key={t.kulcs} className="flex items-start gap-2 py-1.5">
          <Badge variant={t.tone}>{t.tone === "danger" ? "Sürgős" : "Figyelem"}</Badge>
          <div className="min-w-0">
            <Link href={t.href} className="block truncate font-medium hover:underline">
              {t.cim}
            </Link>
            <p className="text-muted-foreground truncate text-xs">{t.szoveg}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Health check of the dashboard: cash flow months and the stale records per module. */
export function Egeszsegkep({ kep }: { kep: BetoltottEgeszsegkep }) {
  const blokkok = (["ajanlat", "erdeklodo", "projekt"] as const).filter((m) =>
    kep.latott.includes(m),
  );
  return (
    <div className="flex flex-col gap-5">
      {kep.latott.includes("cashflow") &&
        kep.cashflow.map((c) => (
          <div key={c.penznem} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">Cash flow, 12 hónap ({c.penznem})</h3>
              <Link
                href="/penzugy/cashflow"
                className="text-muted-foreground text-xs underline underline-offset-2"
              >
                Cash flow táblázat
              </Link>
            </div>
            <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
              {c.honapok.map((h) => (
                <li
                  key={h.kezdet}
                  data-export-label={`${h.kezdet.slice(0, 7)} legalacsonyabb egyenleg`}
                  data-export-value={String(h.legalacsonyabb)}
                  title={`Nettó ${penz(h.netto, c.penznem)} · legalacsonyabb ${penz(h.legalacsonyabb, c.penznem)} · záró ${penz(h.zaro, c.penznem)}`}
                  className={cn(
                    "flex flex-col items-center rounded-md px-1 py-1.5 text-center",
                    HONAP_TONUS[h.tone],
                  )}
                >
                  <span className="text-[11px] font-medium">{honapNev(h.kezdet)}</span>
                  <span className="text-xs font-semibold tabular-nums">
                    {h.netto >= 0 ? "+" : "−"}
                    {Math.abs(Math.round(h.netto / 1000)).toLocaleString("hu-HU")}e
                  </span>
                </li>
              ))}
            </ol>
            <ul className="flex flex-col gap-1 text-sm">
              <li>
                {c.elsoHiany ? (
                  <Link
                    className="text-danger underline"
                    href={`/penzugy/naptar?honap=${c.elsoHiany.nap.slice(0, 7)}&nap=${c.elsoHiany.nap}${c.penznem === "HUF" ? "" : `&penznem=${c.penznem}`}`}
                  >
                    Első várható fedezethiány: {c.elsoHiany.nap} (
                    {penz(c.elsoHiany.egyenleg, c.penznem)})
                  </Link>
                ) : (
                  <span className="text-success">
                    A következő 12 hónapban nem várható negatív egyenleg.
                  </span>
                )}
              </li>
              {c.egyenlegElavult && (
                <li>
                  <Link href="/penzugy/egyenleg" className="text-warning underline">
                    {c.egyenlegNap
                      ? `A banki egyenleg ${c.egyenlegNap} óta nincs frissítve — az előrejelzés pontatlan lehet.`
                      : "Nincs rögzített banki egyenleg — az előrejelzés nulláról indul."}
                  </Link>
                </li>
              )}
            </ul>
            <p className="text-muted-foreground text-xs">
              Zöld: pozitív hónap; sárga: a hónap negatív vagy a biztonsági minimum alá
              megy; piros: negatív egyenleg várható. Az érték a hónap nettó pénzmozgása
              ezer forintban.
            </p>
          </div>
        ))}
      {blokkok.map((m) => {
        const sajat = kep.tetelek.filter((t) => t.modul === m);
        const b = BLOKKOK[m];
        return (
          <div key={m} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {b.cim}
                {sajat.length > 0 && (
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    · {sajat.length} tétel
                  </span>
                )}
              </h3>
              <Link
                href={b.lista}
                className="text-muted-foreground text-xs underline underline-offset-2"
              >
                {b.listaCimke}
              </Link>
            </div>
            <Sorok tetelek={sajat} />
            {sajat.length > MUTAT && (
              <details className="text-sm">
                <summary className="text-muted-foreground cursor-pointer text-xs">
                  További {sajat.length - MUTAT}
                </summary>
                <Sorok tetelek={sajat.slice(MUTAT)} mind />
              </details>
            )}
          </div>
        );
      })}
    </div>
  );
}
