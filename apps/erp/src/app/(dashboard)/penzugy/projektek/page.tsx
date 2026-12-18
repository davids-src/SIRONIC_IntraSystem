import Link from "next/link";
import { Container } from "@erp/ui";
import { projektKapcsolatApi } from "@erp/projekt";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import { projektPenzek } from "@/lib/penzugy/cashflow";
import { penz } from "@/lib/penzugy/figyelmeztetesek";

export default async function ProjektPenzugyPage() {
  const [c, projektek] = await Promise.all([
    betoltCashflow(),
    projektKapcsolatApi.list(),
  ]);
  const nevek = new Map(projektek.map((p) => [p.id, p]));
  const sorok = projektPenzek(c.mozgasok, c.ma)
    .filter((s) => nevek.has(s.projektId))
    .sort((a, b) => b.maxLekotes - a.maxLekotes);

  return (
    <Container className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Projektek pénzügye"
        subtitle="Mennyit előlegeztünk meg, mennyi folyt be, és legfeljebb mennyi saját tőke áll egy projektben."
      />
      <Section title="Projektek (Ft)">
        {sorok.length === 0 && (
          <p className="text-muted-foreground text-sm">
            Még egyik projekthez sem tartozik pénzmozgás.
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="p-1">Projekt</th>
                <th className="p-1 text-right">Eddig kiadva</th>
                <th className="p-1 text-right">Eddig befolyt</th>
                <th className="p-1 text-right">Még kiadás</th>
                <th className="p-1 text-right">Még bevétel</th>
                <th className="p-1 text-right">Legnagyobb lekötött tőke</th>
              </tr>
            </thead>
            <tbody>
              {sorok.map((s) => {
                const p = nevek.get(s.projektId)!;
                return (
                  <tr key={s.projektId} className="border-t">
                    <td className="p-1">
                      <Link className="underline" href={`/projekt/${p.id}`}>
                        {p.azonosito} · {p.nev}
                      </Link>
                    </td>
                    <td className="p-1 text-right">{penz(s.kiadva)}</td>
                    <td className="p-1 text-right">{penz(s.befolyt)}</td>
                    <td className="p-1 text-right">{penz(s.tervezettKiadas)}</td>
                    <td className="p-1 text-right">{penz(s.tervezettBevetel)}</td>
                    <td className="p-1 text-right whitespace-nowrap">
                      {penz(s.maxLekotes)}
                      {s.maxLekotesNap && (
                        <span className="text-muted-foreground ml-1 text-xs">
                          ({s.maxLekotesNap})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </Container>
  );
}
