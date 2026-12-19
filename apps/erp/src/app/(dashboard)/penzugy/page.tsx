import Link from "next/link";
import { Button, Container } from "@erp/ui";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { hasPermission } from "@erp/auth";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as B } from "@erp/bizonylat/client";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import { afaIdoszakNev } from "@/lib/penzugy/cashflow";
import { Csempek, Figyelmeztetesek, rovidNap } from "./_components/reszek";
import { EgyenlegDiagram, ForgalomDiagram } from "./_components/diagramok";
import { NavPanel } from "./_components/nav-panel";

export default async function PenzugyAttekintesPage() {
  const [c, nav, beallithat, lathatja] = await Promise.all([
    betoltCashflow(),
    bejovoApi.getAllapot(),
    hasPermission(B.bejovoBeallitas),
    hasPermission(B.bejovoRead),
  ]);

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Pénzügyi áttekintés"
        subtitle={`Számítás napja: ${c.ma}${c.indulas > c.ma ? ` · a terv ${c.indulas}-tól indul` : ""}`}
        actions={
          <>
            <Button asChild size="sm" variant="outline">
              <Link href="/penzugy/egyenleg">Egyenleg rögzítése</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/penzugy/naptar">Naptár</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/penzugy/eredmeny">Eredmény</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/penzugy/cashflow">Cash flow táblázat</Link>
            </Button>
          </>
        }
      />

      {c.penznemek.length === 0 && (
        <p className="text-muted-foreground text-sm">
          Még nincs adat. Kezdd a banki egyenleg rögzítésével, majd vidd fel a kiadásokat.
        </p>
      )}

      {c.penznemek.map((p) => {
        const adat = p.hetek.map((h, i) => ({
          cimke: rovidNap(c.hetek[i]!.kezdet),
          zaro: h.zaro,
          zaroFuggovel: h.zaroFuggovel,
          be: h.varhato,
          ki: h.kiadas,
        }));
        return (
          <div key={p.penznem} className="flex flex-col gap-4">
            <Csempek
              elemek={[
                {
                  cimke: `Egyenleg ma (${p.penznem})`,
                  ertek: penz(p.maiEgyenleg, p.penznem),
                  megjegyzes: p.alap
                    ? `rögzítve: ${p.alap.nap}`
                    : "nincs rögzített egyenleg",
                  tone: p.maiEgyenleg < 0 ? "danger" : undefined,
                },
                {
                  cimke: "Legalacsonyabb pont (12 hónap)",
                  ertek: penz(p.legalacsonyabb.egyenleg, p.penznem),
                  megjegyzes: p.legalacsonyabb.nap,
                  tone:
                    p.legalacsonyabb.egyenleg < c.biztonsagiMinimum
                      ? "danger"
                      : undefined,
                },
                {
                  cimke: "Befolyik 30 napon belül",
                  ertek: penz(p.kovetkezo30.be, p.penznem),
                },
                {
                  cimke: "Fizetendő 30 napon belül",
                  ertek: penz(p.kovetkezo30.ki, p.penznem),
                },
              ]}
            />
            <Section title={`Várható egyenleg, 13 hét (${p.penznem})`}>
              <EgyenlegDiagram
                adat={adat}
                minimum={p.penznem === "HUF" ? c.biztonsagiMinimum : 0}
              />
            </Section>
            <Section title={`Heti bevétel és kiadás (${p.penznem})`}>
              <ForgalomDiagram adat={adat} />
            </Section>
          </div>
        );
      })}

      <Figyelmeztetesek lista={c.figyelmeztetesek} />

      <NavPanel a={nav} beallithat={beallithat} lathatja={lathatja} />

      {c.afa.length > 0 && (
        <Section
          title="Becsült ÁFA-pozíció"
          description="Kimenő számlák ÁFA-ja (teljesítés napja szerint) mínusz a levonható bejövő ÁFA, a negatív egyenleg a következő időszakra átvíve. Becslés, bevallásra nem használható: a pontos összeget a könyvelő adja."
        >
          <ul className="flex flex-col gap-1 text-sm">
            {c.afa.slice(-4).map((a) => (
              <li
                key={a.idoszak}
                className="flex flex-wrap justify-between gap-2 border-t pt-1"
              >
                <span>
                  {afaIdoszakNev(a.idoszak, c.afaIdoszak)} — fizetési határidő{" "}
                  {a.esedekes}
                  <span className="text-muted-foreground block text-xs">
                    fizetendő ÁFA {penz(a.fizetendoAfa)} · levonható {penz(a.levonhato)}
                    {a.atvitel > 0 ? ` · átvitt követelés ${penz(a.atvitel)}` : ""}
                  </span>
                </span>
                <span>{penz(a.fizetendo)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Container>
  );
}
