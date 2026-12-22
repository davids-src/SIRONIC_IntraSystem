import Link from "next/link";
import { Badge, type BadgeTone } from "@erp/ui";
import { KATEGORIA_LABELS } from "@erp/penzugy/client";
import { TETEL_FAJTA_LABELS, type CashflowTetel } from "@/lib/penzugy/cashflow";
import { penz, type Figyelmeztetes } from "@/lib/penzugy/figyelmeztetesek";
import { Section } from "@/app/(dashboard)/partner/_components/form-ui";

export const rovidNap = (n: string) => n.slice(5).replace("-", ".") + ".";

export function Figyelmeztetesek({ lista }: { lista: Figyelmeztetes[] }) {
  return (
    <Section
      title={`Figyelmeztetések (${lista.length})`}
      description="Fedezethiány, lejárt tételek, hiányzó adatok."
    >
      {lista.length === 0 && (
        <p className="text-muted-foreground text-sm">Nincs teendő.</p>
      )}
      <ul className="flex flex-col gap-2 text-sm">
        {lista.map((f) => (
          <li key={f.kulcs} className="flex flex-wrap items-start gap-2 border-t pt-2">
            <Badge variant={f.tone}>{f.tone === "danger" ? "Sürgős" : "Figyelem"}</Badge>
            <div className="min-w-0 flex-1">
              <Link className="font-medium underline" href={f.href}>
                {f.cim}
              </Link>
              <p className="text-muted-foreground">{f.szoveg}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function Csempek({
  elemek,
}: {
  elemek: Array<{ cimke: string; ertek: string; megjegyzes?: string; tone?: BadgeTone }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {elemek.map((e) => (
        <div key={e.cimke} className="bg-card rounded-xl border p-4 shadow-sm">
          <p className="text-muted-foreground text-xs">{e.cimke}</p>
          <p
            className={`text-xl font-bold ${e.tone === "danger" ? "text-destructive" : ""}`}
          >
            {e.ertek}
          </p>
          {e.megjegyzes && (
            <p className="text-muted-foreground text-xs">{e.megjegyzes}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function Tetelek({ tetelek }: { tetelek: CashflowTetel[] }) {
  if (tetelek.length === 0)
    return <p className="text-muted-foreground text-sm">Nincs tétel.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[52rem] text-sm">
        <thead className="text-muted-foreground text-left text-xs">
          <tr>
            <th className="p-1">Nap</th>
            <th className="p-1">Tétel</th>
            <th className="p-1">Kategória</th>
            <th className="p-1">Forrás</th>
            <th className="p-1 text-right">Összeg</th>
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
              <td className="p-1">{KATEGORIA_LABELS[t.kategoria]}</td>
              <td className="p-1">
                <span className="flex flex-wrap gap-1">
                  <Badge
                    variant={
                      t.fizetve
                        ? "success"
                        : t.fajta === "becsult" || t.fajta === "afa"
                          ? "warning"
                          : "info"
                    }
                  >
                    {t.fizetve && t.fajta !== "beerkezett" ? "Fizetve · " : ""}
                    {TETEL_FAJTA_LABELS[t.fajta]}
                  </Badge>
                  {t.feltetelezett && <Badge variant="warning">Feltételezett</Badge>}
                  {t.lejart && <Badge variant="danger">Lejárt</Badge>}
                  {t.fuggoben && <Badge variant="warning">Függő</Badge>}
                </span>
              </td>
              <td
                className={`p-1 text-right whitespace-nowrap ${t.irany === "kiadas" ? "text-destructive" : ""}`}
              >
                {t.irany === "kiadas" ? "−" : "+"}
                {penz(t.osszeg, t.penznem)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
