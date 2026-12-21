import { Button, Card, CardContent, CardHeader, CardTitle } from "@erp/ui";
import { PageHeader } from "@/components/page";
import { lathato, type PortalNezo } from "@/lib/nezo";
import { getPortalNezoOsszes } from "@/lib/portal-nezo";
import { portalMuszerfal } from "@/lib/portal-api";
import { switchPartnerAction } from "@/lib/actions";

export const metadata = { title: "Partnereim" };
export const dynamic = "force-dynamic";

/** Everything assigned to the signed-in e-mail, across all the partners it belongs to. */
export default async function PartnereimPage() {
  const { aktiv, partnerek } = await getPortalNezoOsszes();
  const sorok = await Promise.all(
    partnerek.map(async (nezo) => ({ nezo, d: await portalMuszerfal(nezo) })),
  );
  return (
    <>
      <PageHeader
        title="Partnereim"
        description="Az e-mail címedhez tartozó összes partner áttekintése"
      />
      <div className="grid gap-4 md:grid-cols-2">
        {sorok.map(({ nezo, d }) => (
          <Card key={nezo.partnerId} data-testid="partner-kartya">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span>{nezo.partnerNev}</span>
                {nezo.partnerId === aktiv.partnerId ? (
                  <span className="text-muted-foreground text-xs font-normal">aktív</span>
                ) : null}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                {csempek(nezo, d).map((c) => (
                  <form key={c.href} action={switchPartnerAction}>
                    <input type="hidden" name="partnerId" value={nezo.partnerId} />
                    <input type="hidden" name="next" value={c.href} />
                    <button
                      type="submit"
                      className="hover:bg-muted/40 w-full rounded-md border p-3 text-left transition-colors"
                    >
                      <span className="text-muted-foreground block text-xs">{c.cim}</span>
                      <span className="text-2xl font-semibold">{c.ertek}</span>
                    </button>
                  </form>
                ))}
              </div>
              <form action={switchPartnerAction}>
                <input type="hidden" name="partnerId" value={nezo.partnerId} />
                <Button type="submit" variant="outline" size="sm">
                  Megnyitás
                </Button>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

function csempek(
  nezo: PortalNezo,
  d: Awaited<ReturnType<typeof portalMuszerfal>>,
): Array<{ href: string; cim: string; ertek: number }> {
  return (
    [
      ["menu_projects", "/projektek", "Folyamatban lévő projektek", d.nyitottProjekt],
      [
        "menu_completion_certificates",
        "/teljesitesigazolasok",
        "Aláírásra váró igazolások",
        d.fuggoIgazolas,
      ],
      ["menu_invoices", "/szamlak", "Lejárt számlák", d.lejartSzamla],
      ["menu_tickets", "/hibajegyek", "Nyitott hibajegyek", d.nyitottHibajegy],
    ] as const
  )
    .filter(([menu]) => lathato(nezo, menu))
    .map(([, href, cim, ertek]) => ({ href, cim, ertek }));
}
