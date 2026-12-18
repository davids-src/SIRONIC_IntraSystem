import Link from "next/link";
import { DownloadIcon } from "lucide-react";
import { requirePermission } from "@erp/auth";
import { Badge, Button, Container } from "@erp/ui";
import {
  AJANLAT_ALLAPOT_LABELS,
  AJANLAT_ALLAPOT_TONES,
  ERTEKESITES_PERMISSIONS as P,
} from "@erp/ertekesites/client";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import {
  TETEL_FAJTA_LABELS,
  type CashflowTetel,
  type HetOsszeg,
} from "@/lib/penzugy/cashflow";

const FT = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });
const nap = (n: string) => n.slice(5).replace("-", ".") + ".";
const datum = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("hu-HU", { timeZone: "Europe/Budapest" }) : "";

const SOROK: Array<{ kulcs: keyof HetOsszeg; cimke: string; erosen?: boolean }> = [
  { kulcs: "varhato", cimke: "Várható bevétel (bruttó)", erosen: true },
  { kulcs: "varhatoFedezet", cimke: "ebből fedezet (nettó)" },
  { kulcs: "fedezetNelkul", cimke: "ebből ismeretlen fedezetű" },
  { kulcs: "lejart", cimke: "ebből lejárt" },
  { kulcs: "fuggo", cimke: "Függő ajánlatok (nincs benne fent)" },
  { kulcs: "fuggoFedezet", cimke: "függő fedezet" },
];

export default async function CashflowPage({
  searchParams,
}: {
  searchParams: Promise<{ het?: string }>;
}) {
  await requirePermission(P.cashflowRead);
  const { het } = await searchParams;
  const c = await betoltCashflow();
  const valasztott = het !== undefined && c.hetek[Number(het)] ? Number(het) : undefined;
  const tetelek =
    valasztott === undefined ? c.tetelek : c.tetelek.filter((t) => t.het === valasztott);

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Cash flow — 13 hét"
        subtitle={`${c.hetek[0]!.kezdet} – ${c.hetek[c.hetek.length - 1]!.vege} · várható bevételek és fedezet`}
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="/penzugy/cashflow/export">
              <DownloadIcon className="mr-1 size-4" />
              Excel
            </a>
          </Button>
        }
      />

      {c.penznemek.length === 0 && (
        <p className="text-muted-foreground text-sm">
          A következő 13 hétre nincs ütemezett bevétel.
        </p>
      )}

      {c.penznemek.map((p) => (
        <Section
          key={p.penznem}
          title={`Heti összesítő (${p.penznem})`}
          description="Egy hétre kattintva lent csak az adott hét tételei látszanak. Az első hét a lejárt tételeket is tartalmazza."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-muted-foreground text-xs">
                <tr>
                  <th className="bg-card sticky left-0 p-1 text-left">Hét</th>
                  {c.hetek.map((h, i) => (
                    <th key={h.kezdet} className="p-1 text-right whitespace-nowrap">
                      <Link className="underline" href={`?het=${i}`}>
                        {nap(h.kezdet)}
                      </Link>
                    </th>
                  ))}
                  <th className="p-1 text-right">Összesen</th>
                </tr>
              </thead>
              <tbody>
                {SOROK.map((s) => (
                  <tr key={s.kulcs} className="border-t">
                    <th
                      className={`bg-card sticky left-0 p-1 text-left whitespace-nowrap ${s.erosen ? "font-semibold" : "text-muted-foreground font-normal"}`}
                    >
                      {s.cimke}
                    </th>
                    {p.hetek.map((h, i) => (
                      <td
                        key={i}
                        className={`p-1 text-right whitespace-nowrap ${s.erosen ? "font-semibold" : ""} ${s.kulcs === "lejart" && h.lejart ? "text-destructive" : ""}`}
                      >
                        {h[s.kulcs] ? FT.format(h[s.kulcs]) : "–"}
                      </td>
                    ))}
                    <td className="p-1 text-right font-semibold whitespace-nowrap">
                      {FT.format(p.hetek.reduce((o, h) => o + h[s.kulcs], 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ))}

      <Section
        title={
          valasztott === undefined
            ? "Tételek"
            : `Tételek — ${c.hetek[valasztott]!.kezdet} hete`
        }
      >
        {valasztott !== undefined && (
          <Link className="text-sm underline" href="/penzugy/cashflow">
            Mind a 13 hét
          </Link>
        )}
        <Tetelek tetelek={tetelek} />
      </Section>

      {c.utemezetlen.length > 0 && (
        <Section
          title="Ütemezendő összegek"
          description="Nincs a heti összegekben: hiányzik vagy nem fedi le az ütemterv. Nyisd meg az ajánlatot, és add meg a várható fizetést."
        >
          <ul className="flex flex-col gap-1 text-sm">
            {c.utemezetlen.map((u, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 border-t pt-1">
                <Link className="underline" href={u.href}>
                  {u.megnevezes} — {u.partnerNev}
                </Link>
                <span>
                  {FT.format(u.osszeg)} {u.penznem}
                  {u.fuggoben ? " (függő)" : ""}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section
        title="Kiadott ajánlatok"
        description="Elküldött, elfogadott és elutasított ajánlatok: fedezet, projekt, számlázott és befolyt összeg."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="p-1">Ajánlat</th>
                <th className="p-1">Kiadva</th>
                <th className="p-1">Állapot</th>
                <th className="p-1 text-right">Nettó</th>
                <th className="p-1 text-right">Fedezet</th>
                <th className="p-1">Projekt</th>
                <th className="p-1 text-right">Számlázva (br.)</th>
                <th className="p-1 text-right">Befolyt (br.)</th>
              </tr>
            </thead>
            <tbody>
              {c.ajanlatok.map((a) => (
                <tr key={a.id} className="border-t align-top">
                  <td className="p-1">
                    <Link className="underline" href={`/ertekesites/ajanlatok/${a.id}`}>
                      {a.azonosito} · {a.cim}
                    </Link>
                    <div className="text-muted-foreground text-xs">{a.partnerNev}</div>
                  </td>
                  <td className="p-1">{datum(a.elkuldve ?? a.letrehozva)}</td>
                  <td className="p-1">
                    <Badge variant={AJANLAT_ALLAPOT_TONES[a.allapot]}>
                      {AJANLAT_ALLAPOT_LABELS[a.allapot]}
                    </Badge>
                  </td>
                  <td className="p-1 text-right whitespace-nowrap">
                    {FT.format(a.netto)} {a.penznem}
                  </td>
                  <td className="p-1 text-right whitespace-nowrap">
                    {a.fedezet === null ? "nincs adat" : FT.format(a.fedezet)}
                  </td>
                  <td className="p-1">
                    {a.projektek.map((p) => (
                      <Link
                        key={p.id}
                        className="block underline"
                        href={`/projekt/${p.id}`}
                      >
                        {p.azonosito}
                      </Link>
                    ))}
                  </td>
                  <td className="p-1 text-right">{FT.format(a.szamlazva)}</td>
                  <td className="p-1 text-right">{FT.format(a.befolyt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </Container>
  );
}

function Tetelek({ tetelek }: { tetelek: CashflowTetel[] }) {
  if (tetelek.length === 0)
    return <p className="text-muted-foreground text-sm">Nincs tétel.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-sm">
        <thead className="text-muted-foreground text-left text-xs">
          <tr>
            <th className="p-1">Várható nap</th>
            <th className="p-1">Tétel</th>
            <th className="p-1">Forrás</th>
            <th className="p-1 text-right">Bruttó</th>
            <th className="p-1 text-right">Fedezet</th>
          </tr>
        </thead>
        <tbody>
          {tetelek.map((t, i) => (
            <tr key={i} className="border-t">
              <td className="p-1 whitespace-nowrap">{t.nap}</td>
              <td className="p-1">
                <Link className="underline" href={t.href}>
                  {t.megnevezes}
                </Link>
                <span className="text-muted-foreground ml-2 text-xs">{t.partnerNev}</span>
              </td>
              <td className="p-1">
                <span className="flex flex-wrap gap-1">
                  <Badge variant={t.fajta === "beerkezett" ? "success" : "info"}>
                    {TETEL_FAJTA_LABELS[t.fajta]}
                  </Badge>
                  {t.lejart && <Badge variant="danger">Lejárt</Badge>}
                  {t.fuggoben && <Badge variant="warning">Függő</Badge>}
                </span>
              </td>
              <td className="p-1 text-right whitespace-nowrap">
                {FT.format(t.osszeg)} {t.penznem}
              </td>
              <td className="p-1 text-right whitespace-nowrap">
                {t.fedezet === null ? "–" : FT.format(t.fedezet)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
