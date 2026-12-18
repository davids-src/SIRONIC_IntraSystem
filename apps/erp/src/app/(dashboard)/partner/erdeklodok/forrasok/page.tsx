import { hasPermission, requirePermission } from "@erp/auth";
import { Container } from "@erp/ui";
import { partnerApi } from "@erp/partner";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import { ERTEKESITES_PERMISSIONS as E } from "@erp/ertekesites/client";
import { forrasKpi } from "@/lib/penzugy/forras-kpi";
import { PageHeader, Section } from "../../_components/form-ui";

const FT = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });

export default async function ForrasokPage() {
  await requirePermission(PARTNER_PERMISSIONS.erdeklodoRead);
  // Revenue and margin are offer data.
  const penz = await hasPermission(E.ajanlatWrite);
  const [erdeklodok, ajanlatok] = await Promise.all([
    partnerApi.listForrasAdatok(),
    ertekesitesCashflowApi.listAjanlatok(),
  ]);
  const sorok = forrasKpi(erdeklodok, ajanlatok);

  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <PageHeader
        title="Érdeklődő források"
        subtitle="Honnan jönnek az érdeklődők, és melyik forrásból lesz pénz."
      />
      <Section title="Források">
        {sorok.length === 0 && (
          <p className="text-muted-foreground text-sm">Még nincs érdeklődő.</p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="text-muted-foreground text-right text-xs">
              <tr>
                <th className="p-1 text-left">Forrás</th>
                <th className="p-1">Érdeklődő</th>
                <th className="p-1">Ajánlatot kapott</th>
                <th className="p-1">Megnyert</th>
                <th className="p-1">Elveszett</th>
                <th className="p-1">Nyerési arány</th>
                {penz && <th className="p-1">Nettó bevétel (Ft)</th>}
                {penz && <th className="p-1">Fedezet (Ft)</th>}
                <th className="p-1">Döntésig (nap)</th>
              </tr>
            </thead>
            <tbody className="text-right">
              {sorok.map((s) => (
                <tr key={s.forras} className="border-t">
                  <td className="p-1 text-left">{s.forras}</td>
                  <td className="p-1">{s.erdeklodok}</td>
                  <td className="p-1">{s.ajanlatos}</td>
                  <td className="p-1">{s.megnyert}</td>
                  <td className="p-1">{s.elveszett}</td>
                  <td className="p-1">
                    {s.nyeresiArany === null
                      ? "–"
                      : `${Math.round(s.nyeresiArany * 100)}%`}
                  </td>
                  {penz && <td className="p-1">{FT.format(s.bevetel)}</td>}
                  {penz && <td className="p-1">{FT.format(s.fedezet)}</td>}
                  <td className="p-1">{s.dontesNap ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </Container>
  );
}
