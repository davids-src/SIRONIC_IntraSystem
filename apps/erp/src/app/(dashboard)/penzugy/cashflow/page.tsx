import Link from "next/link";
import { DownloadIcon } from "lucide-react";
import { Badge, Button, Container } from "@erp/ui";
import { AJANLAT_ALLAPOT_LABELS, AJANLAT_ALLAPOT_TONES } from "@erp/ertekesites/client";
import {
  BEVETEL_KATEGORIAK,
  KIADAS_KATEGORIAK,
  type Kategoria,
} from "@erp/penzugy/client";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import type { HetOsszeg } from "@/lib/penzugy/cashflow";
import { Tetelek, rovidNap } from "../_components/reszek";

const FT = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });
const datum = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("hu-HU", { timeZone: "Europe/Budapest" }) : "";

type Sor = {
  cimke: string;
  ertek: (h: HetOsszeg) => number;
  erosen?: boolean;
  /** Balances are not summed over the columns. */
  egyenleg?: boolean;
  /** Left out when empty in every column. */
  rejtheto?: boolean;
};

const kategoriaSor = ([k, cimke]: [string, string]): Sor => ({
  cimke,
  ertek: (h) => h.kategoriak[k as Kategoria] ?? 0,
  rejtheto: true,
});

const SOROK: Sor[] = [
  { cimke: "Nyitó egyenleg", ertek: (h) => h.nyito, erosen: true, egyenleg: true },
  { cimke: "Bevételek", ertek: (h) => h.varhato, erosen: true },
  ...Object.entries(BEVETEL_KATEGORIAK).map(kategoriaSor),
  { cimke: "Kiadások", ertek: (h) => h.kiadas, erosen: true },
  ...Object.entries(KIADAS_KATEGORIAK).map(kategoriaSor),
  { cimke: "Nettó pénzmozgás", ertek: (h) => h.netto, erosen: true },
  { cimke: "Záró egyenleg", ertek: (h) => h.zaro, erosen: true, egyenleg: true },
  { cimke: "Bevétel fedezete (nettó)", ertek: (h) => h.varhatoFedezet },
  { cimke: "Ismeretlen fedezetű bevétel", ertek: (h) => h.fedezetNelkul, rejtheto: true },
  { cimke: "Ebből becslés (nincs ütemterv)", ertek: (h) => h.becsult, rejtheto: true },
  { cimke: "Lejárt bevétel", ertek: (h) => h.lejart, rejtheto: true },
  { cimke: "Lejárt kiadás", ertek: (h) => h.lejartKiadas, rejtheto: true },
  { cimke: "Függő ajánlatok (nincs benne fent)", ertek: (h) => h.fuggo, rejtheto: true },
  { cimke: "Záró egyenleg a függőkkel", ertek: (h) => h.zaroFuggovel, egyenleg: true },
];

export default async function CashflowPage({
  searchParams,
}: {
  searchParams: Promise<{ nezet?: string; i?: string }>;
}) {
  const { nezet, i } = await searchParams;
  const havi = nezet === "havi";
  const c = await betoltCashflow();
  const oszlopok = havi ? c.honapok : c.hetek;
  const valasztott = i !== undefined && oszlopok[Number(i)] ? Number(i) : undefined;
  const oszlopNev = (kezdet: string) => (havi ? kezdet.slice(0, 7) : rovidNap(kezdet));
  const utolso = oszlopok[oszlopok.length - 1]!.vege;
  const tetelek = c.tetelek.filter((t) => {
    if (valasztott === undefined) return t.hatas <= utolso;
    const o = oszlopok[valasztott]!;
    return t.hatas <= o.vege && (valasztott === 0 || t.hatas >= o.kezdet);
  });
  const alapUrl = havi ? "?nezet=havi" : "?";

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title={havi ? "Cash flow — 12 hónap" : "Cash flow — 13 hét"}
        subtitle={`${oszlopok[0]!.kezdet} – ${utolso}`}
        actions={
          <>
            <Button asChild size="sm" variant="outline">
              <Link href={havi ? "/penzugy/cashflow" : "?nezet=havi"}>
                {havi ? "Heti nézet" : "Havi nézet"}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="/penzugy/cashflow/export">
                <DownloadIcon className="mr-1 size-4" />
                Excel
              </a>
            </Button>
          </>
        }
      />

      {c.penznemek.length === 0 && (
        <p className="text-muted-foreground text-sm">Még nincs ütemezett pénzmozgás.</p>
      )}

      {c.penznemek.map((p) => {
        const ertekek = havi ? p.honapok : p.hetek;
        return (
          <Section
            key={p.penznem}
            title={`Összesítő (${p.penznem})`}
            description="Egy oszlopfejre kattintva lent csak annak a tételei látszanak. Az első oszlop a lejárt tételeket is tartalmazza."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground text-xs">
                  <tr>
                    <th className="bg-card sticky left-0 p-1 text-left">
                      {havi ? "Hónap" : "Hét"}
                    </th>
                    {oszlopok.map((o, n) => (
                      <th key={o.kezdet} className="p-1 text-right whitespace-nowrap">
                        <Link
                          className="underline"
                          href={`${alapUrl}${havi ? "&" : ""}i=${n}`}
                        >
                          {oszlopNev(o.kezdet)}
                        </Link>
                      </th>
                    ))}
                    <th className="p-1 text-right">Összesen</th>
                  </tr>
                </thead>
                <tbody>
                  {SOROK.filter(
                    (s) => !s.rejtheto || ertekek.some((h) => s.ertek(h) !== 0),
                  ).map((s) => (
                    <tr key={s.cimke} className="border-t">
                      <th
                        className={`bg-card sticky left-0 p-1 text-left whitespace-nowrap ${s.erosen ? "font-semibold" : "text-muted-foreground pl-4 font-normal"}`}
                      >
                        {s.cimke}
                      </th>
                      {ertekek.map((h, n) => (
                        <td
                          key={n}
                          className={`p-1 text-right whitespace-nowrap ${s.erosen ? "font-semibold" : ""} ${s.egyenleg && s.ertek(h) < 0 ? "text-destructive" : ""}`}
                        >
                          {s.ertek(h) || s.egyenleg ? FT.format(s.ertek(h)) : "–"}
                        </td>
                      ))}
                      <td className="p-1 text-right font-semibold whitespace-nowrap">
                        {s.egyenleg
                          ? ""
                          : FT.format(ertekek.reduce((o, h) => o + s.ertek(h), 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        );
      })}

      <Section
        title={
          valasztott === undefined
            ? "Tételek"
            : `Tételek — ${oszlopNev(oszlopok[valasztott]!.kezdet)}`
        }
      >
        {valasztott !== undefined && (
          <Link className="text-sm underline" href={alapUrl}>
            Mind
          </Link>
        )}
        <Tetelek tetelek={tetelek} />
      </Section>

      {c.utemezetlen.length > 0 && (
        <Section
          title="Ütemezendő összegek"
          description="Nincs benne az összegekben: hiányzik vagy nem fedi le az ütemterv, vagy a fázis / határidő elcsúszott. Nyisd meg, és pontosítsd."
        >
          <ul className="flex flex-col gap-1 text-sm">
            {c.utemezetlen.map((u, n) => (
              <li key={n} className="flex flex-wrap justify-between gap-2 border-t pt-1">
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
