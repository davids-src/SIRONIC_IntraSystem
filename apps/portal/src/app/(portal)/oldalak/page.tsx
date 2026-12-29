import { PageHeader, Tabla } from "@/components/page";
import { requirePortalMenu } from "@/lib/portal-nezo";
import {
  portalHozzaferesek,
  portalOldalak,
  portalSajatAdminCimek,
} from "@/lib/portal-api";
import { OldalHozzaferesPanel } from "@/components/oldal-hozzaferes";

export const metadata = { title: "Weboldalak" };

export default async function OldalakPage() {
  const nezo = await requirePortalMenu("menu_deployments");
  const [oldalak, adminCimek, hozzaferes] = await Promise.all([
    portalOldalak(nezo),
    portalSajatAdminCimek(nezo),
    portalHozzaferesek(nezo),
  ]);
  return (
    <>
      <PageHeader
        title="Weboldalak"
        description="Az Ön weboldalai és webes szolgáltatásai."
      />
      <Tabla
        sorok={oldalak}
        kulcs={(o) => o.id}
        ures="Még nincs megjelenítendő weboldal. Ha többet vár, jelezze az ügyfélszolgálatnak."
        oszlopok={[
          { fejlec: "Megnevezés", cella: (o) => o.nev },
          {
            fejlec: "Cím",
            cella: (o) => (
              <a href={o.url} target="_blank" rel="noreferrer" className="underline">
                {o.hostnev}
              </a>
            ),
          },
          {
            fejlec: "További címek",
            cella: (o) => o.hostnevek.slice(1).join(", ") || "—",
          },
          {
            fejlec: "Adminfelület",
            cella: (o) => {
              const cim = adminCimek.get(o.id);
              return cim ? (
                <a href={cim} target="_blank" rel="noreferrer" className="underline">
                  Admin megnyitása
                </a>
              ) : (
                "—"
              );
            },
          },
        ]}
      />
      {hozzaferes?.oldalak.map((o) => (
        <OldalHozzaferesPanel key={o.oldalId} oldal={o} tagok={hozzaferes.tagok} />
      ))}
    </>
  );
}
