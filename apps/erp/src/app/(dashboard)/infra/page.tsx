import Link from "next/link";
import { hasPermission, requirePermission } from "@erp/auth";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Container,
} from "@erp/ui";
import {
  INTEGRACIO_LABELS,
  ESEMENY_LABELS,
  infraApi,
  type IntegracioSzolgaltato,
} from "@erp/infra";
import { BoxIcon, GlobeIcon, LockIcon, ServerIcon } from "lucide-react";
import { AlertList, type DetailAlert } from "@/components/alert-list";
import { KpiTile } from "@/components/kpi-tile";
import { Panel } from "@/components/panel";
import { StackBar } from "@/components/stack-bar";
import { szuroUrl } from "@/lib/szuro-url";
import { sortByTone } from "@/lib/tone";
import { SzinkronGomb } from "./_components/muveletek";
import { KonteinerAllapotBadge, datum } from "./_components/megjelenites";

export default async function InfraAttekintesPage() {
  await requirePermission("infra:stack:read");
  const [muvelhet, oldalOlvas] = await Promise.all([
    hasPermission("infra:stack:muvelet"),
    hasPermission("infra:oldal:read"),
  ]);
  const [a, esemenyek] = await Promise.all([
    infraApi.attekintes(),
    infraApi.listEsemenyek({ limit: 8 }),
  ]);
  const lejart = a.tanusitvanyok.lejarKozel.filter((c) => c.napok < 0);
  const kozel = a.tanusitvanyok.lejarKozel.filter((c) => c.napok >= 0);
  const bajok = a.konteinerek.problemas.length + a.stackek.hibas + lejart.length;
  // The counts group several states, so the links filter for every state they counted.
  const stackUrl = (...allapot: string[]) => szuroUrl("/infra/stackek", { allapot });
  const hibasUrl = stackUrl("hibas", "elveszett");
  const reszben =
    a.stackek.osszes - a.stackek.fut - a.stackek.hibas - a.stackek.leallitva;

  const alerts: DetailAlert[] = [];
  if (a.stackek.hibas > 0)
    alerts.push({
      tone: "danger",
      title: `${a.stackek.hibas} stack hibás`,
      href: hibasUrl,
      hrefLabel: "Lista",
    });
  if (lejart.length > 0)
    alerts.push({
      tone: "danger",
      title: `${lejart.length} SSL tanúsítvány lejárt`,
      href: "#tanusitvanyok",
    });
  if (a.konteinerek.problemas.length > 0)
    alerts.push({
      tone: "warning",
      title: `${a.konteinerek.problemas.length} konténer figyelmet igényel`,
      href: "#konteinerek",
    });

  return (
    <Container className="flex max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Infrastruktúra</h1>
          <p className="text-muted-foreground text-sm">
            Stackek (Portainer), oldalak (domain → stack szolgáltatás, NPM + Cloudflare)
            és az SSL tanúsítványok egy helyen.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {muvelhet && <SzinkronGomb />}
          {oldalOlvas && (
            <Button asChild>
              <Link href="/infra/oldalak/new">Új oldal</Link>
            </Button>
          )}
        </div>
      </div>

      {a.hibak.length > 0 && (
        <div className="border-warning-border bg-warning-soft text-warning-soft-foreground rounded-md border p-3 text-sm">
          {a.hibak.map((h) => (
            <p key={h}>{h}</p>
          ))}
          <p className="mt-1 text-xs">
            Ellenőrizd az{" "}
            <Link href="/infra/integraciok" className="underline">
              Integrációkat
            </Link>
            .
          </p>
        </div>
      )}

      <AlertList alerts={alerts} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {sortByTone([
          {
            label: "Stackek",
            value: a.stackek.osszes,
            hint: `${a.stackek.fut} fut`,
            href: "/infra/stackek",
            tone: a.stackek.hibas ? ("danger" as const) : ("neutral" as const),
            icon: <ServerIcon className="size-5" />,
          },
          {
            label: "Konténerek (fut / összes)",
            value: `${a.konteinerek.fut}/${a.konteinerek.osszes}`,
            href: a.konteinerek.problemas.length ? "#konteinerek" : undefined,
            tone: a.konteinerek.problemas.length
              ? ("warning" as const)
              : ("neutral" as const),
            icon: <BoxIcon className="size-5" />,
          },
          {
            label: "Oldalak",
            value: a.oldalak.osszes,
            hint: a.oldalak.stacknelkul
              ? `${a.oldalak.stacknelkul} külső cél (nem stack)`
              : "mind stackhez kötve",
            href: "/infra/oldalak",
            tone: "neutral" as const,
            icon: <GlobeIcon className="size-5" />,
          },
          {
            label: "SSL tanúsítványok",
            value: a.tanusitvanyok.osszes,
            hint: lejart.length
              ? `${lejart.length} lejárt`
              : kozel.length
                ? `${kozel.length} hamarosan lejár`
                : "mind érvényes",
            href: a.tanusitvanyok.lejarKozel.length ? "#tanusitvanyok" : undefined,
            tone: lejart.length
              ? ("danger" as const)
              : kozel.length
                ? ("warning" as const)
                : ("neutral" as const),
            icon: <LockIcon className="size-5" />,
          },
        ]).map((t) => (
          <KpiTile key={t.label} {...t} />
        ))}
      </div>

      {bajok === 0 && a.hibak.length === 0 && (
        <p className="text-success text-sm">
          ✓ Minden stack és konténer rendben fut, nincs lejárt tanúsítvány.
        </p>
      )}

      {a.konteinerek.problemas.length > 0 && (
        <Panel id="konteinerek" title="Figyelmet igénylő konténerek" tone="warning">
          <div className="flex flex-col gap-2 text-sm">
            {a.konteinerek.problemas.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <KonteinerAllapotBadge allapot={c.allapot} />
                <span className="font-medium">{c.nev}</span>
                {c.stackId && (
                  <Link
                    href={`/infra/stackek/${c.stackId}`}
                    className="text-muted-foreground underline"
                  >
                    {c.stackNev}
                  </Link>
                )}
                <span className="text-muted-foreground text-xs">{c.statusz}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {a.tanusitvanyok.lejarKozel.length > 0 && (
        <Panel
          id="tanusitvanyok"
          title="SSL tanúsítványok — lejárt vagy hamarosan lejár"
          tone={lejart.length ? "danger" : "warning"}
        >
          <div className="flex flex-col gap-1.5 text-sm">
            {a.tanusitvanyok.lejarKozel.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <Badge variant={c.napok < 0 ? "danger" : "warning"}>
                  {c.napok < 0 ? `lejárt ${-c.napok} napja` : `${c.napok} nap`}
                </Badge>
                <span>{c.nevek.join(", ")}</span>
                <span className="text-muted-foreground text-xs">#{c.id}</span>
              </div>
            ))}
            <p className="text-muted-foreground mt-2 text-xs">
              Az érintett oldal adatlapján az „SSL megújítása most” gombbal újítható meg
              (Let&apos;s Encrypt, DNS-01).
            </p>
          </div>
        </Panel>
      )}

      {a.stackek.osszes > 0 && (
        <Panel title="Stackek állapot szerint" href="/infra/stackek">
          <StackBar
            emptyText="Nincs stack."
            segments={[
              { label: "Hibás", value: a.stackek.hibas, tone: "danger", href: hibasUrl },
              {
                label: "Leállítva",
                value: a.stackek.leallitva,
                tone: "warning",
                href: stackUrl("leallitva", "ures"),
              },
              {
                label: "Részben fut",
                value: reszben,
                tone: "info",
                href: stackUrl("reszben"),
              },
              {
                label: "Fut",
                value: a.stackek.fut,
                tone: "success",
                href: stackUrl("fut"),
              },
            ]}
          />
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Szolgáltatói kapcsolatok</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {a.integraciok.length === 0 && (
              <p className="text-muted-foreground">Még nincs integráció.</p>
            )}
            {a.integraciok.map((i) => (
              <div
                key={`${i.szolgaltato}-${i.cimke}`}
                className="flex flex-wrap items-center gap-2"
              >
                <Badge
                  variant={i.ok === undefined ? "neutral" : i.ok ? "success" : "danger"}
                >
                  {i.ok === undefined ? "nem tesztelt" : i.ok ? "működik" : "hiba"}
                </Badge>
                <span className="font-medium">
                  {INTEGRACIO_LABELS[i.szolgaltato as IntegracioSzolgaltato]}
                </span>
                <span className="text-muted-foreground">{i.cimke}</span>
              </div>
            ))}
            <Link
              href="/infra/integraciok"
              className="text-muted-foreground mt-1 text-xs underline"
            >
              Integrációk kezelése
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stackhez nem tartozó konténerek</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5 text-sm">
            {a.arva.length === 0 && <p className="text-muted-foreground">Nincs ilyen.</p>}
            {a.arva.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2">
                <KonteinerAllapotBadge allapot={c.allapot} />
                <span className="font-medium">{c.nev}</span>
                <span className="text-muted-foreground text-xs">
                  {c.image.slice(0, 40)}
                </span>
              </div>
            ))}
            {a.arva.length > 0 && (
              <p className="text-muted-foreground mt-1 text-xs">
                Ezek nem Portainer stackből indultak (pl. maga a Portainer, vagy már
                törölt stack maradványai).
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Legutóbbi műveletek</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5 text-sm">
          {esemenyek.length === 0 && (
            <p className="text-muted-foreground">Még nem volt művelet.</p>
          )}
          {esemenyek.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-2">
              <Badge variant={e.ok ? "success" : "danger"}>{e.ok ? "ok" : "hiba"}</Badge>
              <span>{ESEMENY_LABELS[e.muvelet]}</span>
              {e.celNev && <span className="font-medium">{e.celNev}</span>}
              {e.uzenet && (
                <span className="text-muted-foreground text-xs">{e.uzenet}</span>
              )}
              <span className="text-muted-foreground ml-auto text-xs">
                {datum(e.letrehozva)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </Container>
  );
}
