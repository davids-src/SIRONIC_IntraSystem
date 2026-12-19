import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Badge, Button, Container, cn } from "@erp/ui";
import { KATEGORIA_LABELS } from "@erp/penzugy/client";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import { TETEL_FAJTA_LABELS } from "@/lib/penzugy/cashflow";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import { naptarHatarok, naptarHonap, type NaptarNap } from "@/lib/penzugy/naptar";

const HET_NAPJAI = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const ROVID = new Intl.NumberFormat("hu-HU", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const honapNev = (honap: string) =>
  new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${honap}-15T12:00:00Z`));

const TONUS = {
  danger: "bg-danger-soft",
  warning: "bg-warning-soft",
} as const;

export default async function NaptarPage({
  searchParams,
}: {
  searchParams: Promise<{ honap?: string; nap?: string; penznem?: string }>;
}) {
  const q = await searchParams;
  const c = await betoltCashflow();
  const penznemek = c.penznemek.map((p) => p.penznem);
  const penznem = q.penznem && penznemek.includes(q.penznem) ? q.penznem : "HUF";
  const h = naptarHatarok(c);
  const kivant = /^\d{4}-\d{2}$/.test(q.honap ?? "") ? q.honap! : c.indulas.slice(0, 7);
  const honap = kivant < h.elso ? h.elso : kivant > h.utolso ? h.utolso : kivant;
  const n = naptarHonap(c, honap, penznem, c.biztonsagiMinimum);
  const valasztott =
    n.napok.find((d) => d.nap === q.nap) ?? n.napok.find((d) => d.nap === c.ma);
  const url = (o: { honap?: string; nap?: string; penznem?: string }) => {
    const p = new URLSearchParams({
      honap: o.honap ?? honap,
      ...(o.nap ? { nap: o.nap } : {}),
      ...((o.penznem ?? penznem) !== "HUF" ? { penznem: o.penznem ?? penznem } : {}),
    });
    return `/penzugy/naptar?${p}`;
  };

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Cash flow naptár"
        subtitle={`Minden várható bevétel és kiadás naponta, a nap végén várható egyenleggel. Számítás napja: ${c.ma}.`}
        actions={
          <>
            {penznemek.length > 1 &&
              penznemek.map((p) => (
                <Button
                  key={p}
                  asChild
                  size="sm"
                  variant={p === penznem ? "default" : "outline"}
                >
                  <Link href={url({ penznem: p })}>{p}</Link>
                </Button>
              ))}
            <Button asChild size="sm" variant="outline">
              <Link href="/penzugy/cashflow">Táblázat</Link>
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-2">
        {n.elozo ? (
          <Button asChild size="sm" variant="outline">
            <Link href={url({ honap: n.elozo })} aria-label="Előző hónap">
              <ChevronLeftIcon className="size-4" />
            </Link>
          </Button>
        ) : (
          <span />
        )}
        <h2 className="text-lg font-semibold capitalize">
          {honapNev(honap)} ({penznem})
        </h2>
        {n.kovetkezo ? (
          <Button asChild size="sm" variant="outline">
            <Link href={url({ honap: n.kovetkezo })} aria-label="Következő hónap">
              <ChevronRightIcon className="size-4" />
            </Link>
          </Button>
        ) : (
          <span />
        )}
      </div>

      {/* Desktop: month grid */}
      <div className="hidden md:block">
        <div className="text-muted-foreground grid grid-cols-7 gap-1 pb-1 text-center text-xs">
          {HET_NAPJAI.map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {n.racs.map((d, i) =>
            d ? (
              <Link
                key={d.nap}
                href={url({ nap: d.nap })}
                className={cn(
                  "flex min-h-24 flex-col gap-0.5 rounded-md border p-1.5 text-xs transition-colors hover:border-primary",
                  d.tone && TONUS[d.tone],
                  d.mult && "opacity-70",
                  d.nap === valasztott?.nap && "ring-primary ring-2",
                  d.nap === c.ma && "border-primary",
                )}
              >
                <span className="font-medium">{Number(d.nap.slice(8))}</span>
                {d.be > 0 && (
                  <span className="text-success tabular-nums">+{ROVID.format(d.be)}</span>
                )}
                {d.ki > 0 && (
                  <span className="text-danger tabular-nums">−{ROVID.format(d.ki)}</span>
                )}
                {d.fuggo > 0 && (
                  <span className="text-muted-foreground tabular-nums">
                    függő +{ROVID.format(d.fuggo)}
                  </span>
                )}
                {d.zaro !== null && (
                  <span
                    className={cn(
                      "mt-auto font-semibold tabular-nums",
                      d.tone === "danger" && "text-danger",
                      d.tone === "warning" && "text-warning",
                    )}
                    title="A nap végén várható egyenleg"
                  >
                    {ROVID.format(d.zaro)}
                  </span>
                )}
              </Link>
            ) : (
              <div key={`ures-${i}`} />
            ),
          )}
        </div>
        <p className="text-muted-foreground pt-2 text-xs">
          Napi cella: bevétel, kiadás, függő (elküldött, meg nem válaszolt) ajánlat, és
          alul a nap végén várható egyenleg. Piros: negatív egyenleg; sárga: a biztonsági
          minimum alatt. A halvány (múltbeli) napokon csak a rögzített kifizetések
          látszanak. A lejárt, ki nem fizetett tétel a mai napon szerepel.
        </p>
      </div>

      {/* Phone: day list */}
      <ul className="flex flex-col divide-y rounded-md border md:hidden">
        {n.napok
          .filter((d) => d.tetelek.length > 0 || d.nap === c.ma)
          .map((d) => (
            <li key={d.nap} className={cn("p-2", d.tone && TONUS[d.tone])}>
              <Link
                href={url({ nap: d.nap })}
                className="flex justify-between gap-2 text-sm"
              >
                <span className="font-medium">{d.nap}</span>
                <span className="tabular-nums">
                  {d.be > 0 && (
                    <span className="text-success">+{ROVID.format(d.be)} </span>
                  )}
                  {d.ki > 0 && (
                    <span className="text-danger">−{ROVID.format(d.ki)} </span>
                  )}
                  {d.zaro !== null && <strong>= {ROVID.format(d.zaro)}</strong>}
                </span>
              </Link>
            </li>
          ))}
      </ul>

      {valasztott && <NapReszlet nap={valasztott} penznem={penznem} />}
    </Container>
  );
}

function NapReszlet({ nap, penznem }: { nap: NaptarNap; penznem: string }) {
  return (
    <Section
      title={`${nap.nap} tételei`}
      description={
        nap.zaro === null
          ? "Erre a napra nincs számítható egyenleg (a legkorábbi rögzített egyenleg előtti nap)."
          : `${nap.mult ? "A rögzített kifizetésekből számított" : "A nap végén várható"} egyenleg: ${penz(nap.zaro, penznem)}.`
      }
    >
      {nap.tetelek.length === 0 ? (
        <p className="text-muted-foreground text-sm">Erre a napra nincs tétel.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {nap.tetelek.map((t, i) => (
            <li
              key={`${t.href}-${i}`}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
            >
              <span className="min-w-0">
                <Link className="underline" href={t.href}>
                  {t.megnevezes}
                </Link>
                {t.partnerNev && (
                  <span className="text-muted-foreground ml-2 text-xs">
                    {t.partnerNev}
                  </span>
                )}
                <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                  <Badge variant="neutral">{KATEGORIA_LABELS[t.kategoria]}</Badge>
                  <Badge variant={t.fizetve ? "success" : "info"}>
                    {t.fizetve && t.fajta !== "beerkezett" ? "Fizetve · " : ""}
                    {TETEL_FAJTA_LABELS[t.fajta]}
                  </Badge>
                  {t.lejart && <Badge variant="danger">Lejárt ({t.nap})</Badge>}
                  {t.fuggoben && (
                    <Badge variant="warning">Függő — nincs az egyenlegben</Badge>
                  )}
                  {t.feltetelezett && <Badge variant="warning">Feltételezett</Badge>}
                </span>
              </span>
              <span
                className={cn(
                  "whitespace-nowrap tabular-nums",
                  t.irany === "kiadas" && "text-danger",
                )}
              >
                {t.irany === "kiadas" ? "−" : "+"}
                {penz(t.osszeg, t.penznem)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
