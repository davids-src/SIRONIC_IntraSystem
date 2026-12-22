import Link from "next/link";
import { CheckCircle2Icon, PackageIcon, SearchXIcon, WrenchIcon } from "lucide-react";
import { hasPermission, requirePermission } from "@erp/auth";
import { Button, Container, parseDataTableQuery } from "@erp/ui";
import { ESZKOZ_ALLAPOTOK, eszkozApi } from "@erp/eszkoz";
import { KpiTile, toneFor } from "@/components/kpi-tile";
import { szuroUrl } from "@/lib/szuro-url";
import { sortByTone } from "@/lib/tone";
import { EszkozokTable } from "./_components/eszkozok-table";

export default async function EszkozokPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("eszkoz:eszkoz:read");
  const canManage = await hasPermission("eszkoz:eszkoz:write");
  // The purchase price is money data: eszkoz write or the finance view only.
  const arLathato = canManage || (await hasPermission("penzugy:cashflow:read"));
  const parsed = parseDataTableQuery(await searchParams);
  const query = arLathato
    ? parsed
    : {
        ...parsed,
        sort: parsed.sort?.includes("beszerzesNetto") ? undefined : parsed.sort,
      };
  const [{ data: sorok, total }, osszegzes] = await Promise.all([
    eszkozApi.listEszkozok(query),
    eszkozApi.getOsszegzes(),
  ]);
  const data = arLathato
    ? sorok
    : sorok.map(({ beszerzesNetto: _n, beszerzesPenznem: _p, ...sor }) => sor);

  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Eszközök</h1>
          <p className="text-muted-foreground text-sm">
            Szerszámok és eszközök nyilvántartása: ki, mikor, milyen állapotban vitte el.
          </p>
        </div>
        {canManage && (
          <Button asChild>
            <Link href="/eszkoz/new">Új eszköz felvétele</Link>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {sortByTone([
          {
            label: "Összes eszköz",
            value: osszegzes.osszes,
            hint: "kivonás nélkül",
            tone: "neutral" as const,
            href: szuroUrl("/eszkoz", {
              allapot: ESZKOZ_ALLAPOTOK.filter((a) => a !== "kivonva"),
            }),
            icon: <PackageIcon className="size-5" />,
          },
          {
            label: "Kiadva",
            value: osszegzes.kiadva,
            tone: "info" as const,
            href: szuroUrl("/eszkoz", { allapot: "kiadva" }),
            icon: <CheckCircle2Icon className="size-5" />,
          },
          {
            label: "Szervizben",
            value: osszegzes.szervizben,
            tone: toneFor(osszegzes.szervizben, "warning"),
            href: szuroUrl("/eszkoz", { allapot: "szervizben" }),
            icon: <WrenchIcon className="size-5" />,
          },
          {
            label: "Elveszett",
            value: osszegzes.elveszett,
            tone: toneFor(osszegzes.elveszett),
            href: szuroUrl("/eszkoz", { allapot: "elveszett" }),
            icon: <SearchXIcon className="size-5" />,
          },
        ]).map((t) => (
          <KpiTile key={t.label} {...t} />
        ))}
      </div>

      <EszkozokTable data={data} query={query} total={total} arLathato={arLathato} />
    </Container>
  );
}
