import { Button } from "@erp/ui";
import type { PortalMenu } from "@erp/partner/client";
import { PORTAL_PERMISSIONS } from "@erp/portal-auth/constants";
import { TopNav, type NavItem } from "@/components/top-nav";
import { logoutAction } from "@/lib/actions";
import { can, lathato } from "@/lib/nezo";
import { getPortalNezo } from "@/lib/portal-nezo";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const nezo = await getPortalNezo();
  const menu = (m: PortalMenu, href: string, label: string): NavItem[] =>
    lathato(nezo, m) ? [{ href, label }] : [];
  const items: NavItem[] = [
    { href: "/", label: "Műszerfal" },
    ...menu("menu_tickets", "/hibajegyek", "Hibajegyek"),
    ...menu("menu_worklogs", "/munkalapok", "Munkalapok"),
    ...menu(
      "menu_completion_certificates",
      "/teljesitesigazolasok",
      "Teljesítésigazolások",
    ),
    ...menu("menu_projects", "/projektek", "Projektek"),
    ...menu("menu_deployments", "/oldalak", "Weboldalak"),
    ...menu("menu_invoices", "/szamlak", "Számlák"),
    { href: "/jotallasok", label: "Jótállások" },
    // `usersManage` is dropped from the viewer when the Csapat menu is switched off.
    ...(can(nezo, PORTAL_PERMISSIONS.usersManage)
      ? [{ href: "/csapat", label: "Csapat" }]
      : []),
  ];
  return (
    <>
      <header className="bg-card border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sm font-bold tracking-widest">SIRONIC</span>
            <TopNav items={items} />
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">
              {nezo.nev} · {nezo.partnerNev}
            </span>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                Kilépés
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
