import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@erp/ui";
import { PageHeader } from "@/components/page";
import { lathato } from "@/lib/nezo";
import { getPortalNezo } from "@/lib/portal-nezo";
import { portalMuszerfal } from "@/lib/portal-api";

export const metadata = { title: "Műszerfal" };

export default async function MuszerfalPage() {
  const nezo = await getPortalNezo();
  const d = await portalMuszerfal(nezo);
  const csempek = (
    [
      ["menu_tickets", "/hibajegyek", "Nyitott hibajegyek", d.nyitottHibajegy],
      [
        "menu_completion_certificates",
        "/teljesitesigazolasok",
        "Aláírásra váró igazolások",
        d.fuggoIgazolas,
      ],
      ["menu_worklogs", "/munkalapok", "Lezárt munkalapok", d.munkalapDb],
      ["menu_projects", "/projektek", "Folyamatban lévő projektek", d.nyitottProjekt],
      ["menu_deployments", "/oldalak", "Weboldalak", d.oldalDb],
      ["menu_invoices", "/szamlak", "Lejárt számlák", d.lejartSzamla],
    ] as const
  )
    .filter(([menu]) => lathato(nezo, menu))
    .map(([, href, cim, ertek]) => ({ href, cim, ertek }));
  return (
    <>
      <PageHeader title="Műszerfal" description={`${nezo.partnerNev} — áttekintés`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {csempek.map((c) => (
          <Link key={c.href} href={c.href}>
            <Card className="hover:bg-muted/40 transition-colors">
              <CardHeader>
                <CardTitle className="text-muted-foreground text-sm font-medium">
                  {c.cim}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{c.ertek}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
