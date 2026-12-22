import Link from "next/link";
import {
  AlarmClockIcon,
  CalendarClockIcon,
  ClipboardListIcon,
  FlameIcon,
  TicketIcon,
} from "lucide-react";
import { requireAuth } from "@erp/auth";
import { Badge, Button, Container } from "@erp/ui";
import { HIBAJEGY_NYITOTT_ALLAPOTOK, szervizApi } from "@erp/szerviz";
import { SZERVIZ_PERMISSIONS as P } from "@erp/szerviz/client";
import { AlertList, type DetailAlert } from "@/components/alert-list";
import { KpiTile } from "@/components/kpi-tile";
import { Panel } from "@/components/panel";
import { StackBar } from "@/components/stack-bar";
import { szuroUrl } from "@/lib/szuro-url";
import { sortByTone, worstTone } from "@/lib/tone";
import { PageHeader } from "@/app/(dashboard)/partner/_components/form-ui";

export const dynamic = "force-dynamic";

/** Module overview: KPI tiles (each gated like the list behind it) and the due maintenance plans. */
export default async function SzervizAttekintesPage() {
  const user = await requireAuth();
  const p = user.permissions;
  const [hibajegyOlvas, munkalapOlvas, karbOlvas] = [
    p.includes(P.hibajegyRead),
    p.includes(P.munkalapRead),
    p.includes(P.karbantartasRead),
  ];
  const a = await szervizApi.getAttekintes();
  const esedekes = [...a.esedekes.keso, ...a.esedekes.hamarosan];

  const nyitott = [...HIBAJEGY_NYITOTT_ALLAPOTOK];
  const jegyUrl = (szurok: Record<string, string | string[]> = {}) =>
    szuroUrl("/szerviz/hibajegyek", { allapot: nyitott, ...szurok });
  const hibasUrl = szuroUrl("/szerviz/munkalapok", { keszletHiba: "igen" });
  const karbUrl = szuroUrl("/szerviz/karbantartas", {
    allapot: ["lejart", "hamarosan"],
  });
  const lejartUrl = szuroUrl("/szerviz/karbantartas", { allapot: "lejart" });

  const alerts: DetailAlert[] = [];
  if (hibajegyOlvas && a.hibajegy.kritikus > 0)
    alerts.push({
      tone: "danger",
      title: `${a.hibajegy.kritikus} kritikus hibajegy van nyitva`,
      href: jegyUrl({ prioritas: "kritikus" }),
      hrefLabel: "Lista",
    });
  if (karbOlvas && a.esedekes.keso.length > 0)
    alerts.push({
      tone: "danger",
      title: `${a.esedekes.keso.length} karbantartás lejárt`,
      href: lejartUrl,
      hrefLabel: "Lista",
    });
  if (munkalapOlvas && a.munkalap.keszletHibas > 0)
    alerts.push({
      tone: "danger",
      title: `${a.munkalap.keszletHibas} lezárt munkalapnál nem sikerült a készletkiadás`,
      href: hibasUrl,
      hrefLabel: "Lista",
    });

  const csempek = sortByTone([
    ...(hibajegyOlvas
      ? [
          {
            label: "Nyitott hibajegy",
            value: a.hibajegy.nyitott,
            hint: `${a.hibajegy.uj} új`,
            tone: a.hibajegy.uj > 0 ? ("warning" as const) : ("info" as const),
            icon: <TicketIcon className="size-5" />,
            href: jegyUrl(),
          },
          {
            label: "Kritikus",
            value: a.hibajegy.kritikus,
            hint: "nyitott hibajegyek",
            tone: a.hibajegy.kritikus > 0 ? ("danger" as const) : ("success" as const),
            icon: <FlameIcon className="size-5" />,
            href: jegyUrl({ prioritas: "kritikus" }),
          },
        ]
      : []),
    ...(munkalapOlvas
      ? [
          {
            label: "Munkalap piszkozat",
            value: a.munkalap.piszkozat,
            hint: `${a.munkalap.lezartHonap} lezárt ebben a hónapban`,
            tone: "info" as const,
            icon: <ClipboardListIcon className="size-5" />,
            href: szuroUrl("/szerviz/munkalapok", { allapot: "piszkozat" }),
          },
        ]
      : []),
    ...(karbOlvas
      ? [
          {
            label: "Esedékes karbantartás",
            value: esedekes.length,
            hint: `${a.esedekes.keso.length} lejárt`,
            tone:
              a.esedekes.keso.length > 0
                ? ("danger" as const)
                : esedekes.length > 0
                  ? ("warning" as const)
                  : ("success" as const),
            icon: <AlarmClockIcon className="size-5" />,
            href: karbUrl,
          },
        ]
      : []),
  ]);
  const esedekesTone = worstTone(
    esedekes.map((e) => ({ tone: e.allapot === "lejart" ? "danger" : "warning" })),
  );

  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <PageHeader
        title="Szerviz"
        subtitle="Hibajegyek, munkalapok és karbantartási tervek."
        actions={
          p.includes(P.hibajegyWrite) && (
            <Button asChild>
              <Link href="/szerviz/hibajegyek/new">Új hibajegy</Link>
            </Button>
          )
        }
      />
      <AlertList alerts={alerts} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {csempek.map((t) => (
          <KpiTile key={t.label} {...t} />
        ))}
      </div>
      {hibajegyOlvas && (
        <Panel title="Nyitott hibajegyek állapot szerint" href={jegyUrl()}>
          <StackBar
            emptyText="Nincs nyitott hibajegy."
            segments={[
              {
                label: "Új",
                value: a.hibajegy.uj,
                tone: "warning",
                href: jegyUrl({ allapot: "uj" }),
              },
              {
                label: "Folyamatban",
                value: a.hibajegy.nyitott - a.hibajegy.uj - a.hibajegy.varakozik,
                tone: "info",
                href: jegyUrl({ allapot: "folyamatban" }),
              },
              {
                label: "Várakozik",
                value: a.hibajegy.varakozik,
                tone: "neutral",
                href: jegyUrl({ allapot: "varakozik" }),
              },
            ]}
          />
        </Panel>
      )}
      {karbOlvas && (
        <Panel
          title="Esedékes karbantartások"
          description="Lejárt és hamarosan esedékes tervek."
          href={karbUrl}
          tone={esedekesTone}
        >
          {esedekes.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nincs esedékes karbantartás.</p>
          ) : (
            <ul className="divide-y text-sm">
              {esedekes.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <Link
                    href={`/szerviz/karbantartas/${e.id}`}
                    className="font-medium hover:underline"
                  >
                    <CalendarClockIcon className="mr-1 inline size-4" />
                    {e.cim}
                    {e.partnerNev ? ` — ${e.partnerNev}` : ""}
                  </Link>
                  <span className="flex items-center gap-2">
                    {e.kovetkezoEsedekes}
                    <Badge variant={e.allapot === "lejart" ? "danger" : "warning"}>
                      {e.allapot === "lejart"
                        ? `${Math.abs(e.napokHatra)} napja lejárt`
                        : `${e.napokHatra} nap múlva`}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </Container>
  );
}
