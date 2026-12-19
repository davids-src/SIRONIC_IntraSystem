import Link from "next/link";
import { hasPermission, requirePermission } from "@erp/auth";
import { partnerApi } from "@erp/partner";
import { projektApi, projektKapcsolatApi } from "@erp/projekt";
import { PROJEKT_PERMISSIONS as P } from "@erp/projekt/client";
import { ertekesitesApi, ertekesitesCashflowApi } from "@erp/ertekesites";
import { ERTEKESITES_PERMISSIONS as E } from "@erp/ertekesites/client";
import { Button } from "@erp/ui";
import { ajanlatbolProjekt } from "@/lib/projekt-ajanlatbol";
import { NativeSelect } from "@/app/(dashboard)/partner/_components/form-ui";
import { FormPage } from "../_components/layout";
import { ProjektForm } from "../_components/projekt-form";

export default async function UjProjektPage({
  searchParams,
}: {
  searchParams: Promise<{ ajanlat?: string }>;
}) {
  const user = await requirePermission(P.projektWrite);
  const { ajanlat: ajanlatId } = await searchParams;
  const ajanlatOlvas = await hasPermission(E.ajanlatRead);
  const [partnerek, felhasznalok, ajanlatok, projektek] = await Promise.all([
    partnerApi.listPartnerOptions(),
    projektApi.listFelhasznalok(),
    ajanlatOlvas ? ertekesitesCashflowApi.listFigyeles() : [],
    ajanlatOlvas ? projektKapcsolatApi.list() : [],
  ]);
  const elfogadott = ajanlatok
    .filter((a) => a.allapot === "elfogadva")
    .sort((a, b) => b.allapotValtozas.localeCompare(a.allapotValtozas));
  const a =
    ajanlatId && ajanlatOlvas
      ? await ertekesitesApi.getAjanlat(
          { userId: user.id, permissions: user.permissions },
          ajanlatId,
        )
      : null;
  const forras = a && a.allapot === "elfogadva" ? a : null;
  const adat = forras ? ajanlatbolProjekt(forras) : undefined;
  const felelosId = forras
    ? ajanlatok.find((x) => x.id === forras.id)?.felelosId
    : undefined;
  const meglevo = forras ? projektek.filter((p) => p.ajanlatId === forras.id) : [];

  return (
    <FormPage
      title="Új projekt"
      subtitle="A *-gal jelölt mezők kötelezők. Fázisokat és ellenőrzőlistát a projekt adatlapján vehetsz fel."
      backHref="/projekt"
      backLabel="Vissza a projektekhez"
    >
      {ajanlatOlvas && (
        <form
          method="get"
          className="bg-card mb-4 flex flex-col gap-2 rounded-xl border p-4"
        >
          <label htmlFor="ajanlat" className="text-sm font-medium">
            Adatok átvétele elfogadott ajánlatból
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-64 flex-1">
              <NativeSelect
                id="ajanlat"
                name="ajanlat"
                defaultValue={forras?.id ?? ""}
                placeholder="Ajánlat nélkül"
                options={elfogadott.map((x) => ({
                  value: x.id,
                  label: `${x.azonosito} · ${x.cim} · ${x.partnerNev}`,
                }))}
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Átvétel
            </Button>
          </div>
          {ajanlatId && !forras && (
            <p className="text-danger text-sm">
              Az ajánlat nem található, vagy nincs elfogadva.
            </p>
          )}
          {meglevo.length > 0 && (
            <p className="text-warning text-sm">
              Ebből az ajánlatból már van projekt:{" "}
              {meglevo.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ", "}
                  <Link className="underline" href={`/projekt/${p.id}`}>
                    {p.azonosito} · {p.nev}
                  </Link>
                </span>
              ))}
              . Ha mégis újat veszel fel, az is ehhez az ajánlathoz kapcsolódik.
            </p>
          )}
        </form>
      )}
      <ProjektForm
        key={forras?.id ?? "ures"}
        partnerek={partnerek}
        felhasznalok={felhasznalok}
        alap={
          adat && {
            nev: adat.nev,
            partnerId: adat.partnerId,
            leiras: adat.leiras,
            kategoria: adat.kategoria,
            tervezettOrak: adat.tervezettOrak,
            felelosId,
          }
        }
        ajanlat={
          forras && adat
            ? { id: forras.id, azonosito: forras.azonosito, anyagok: adat.anyagok }
            : undefined
        }
      />
    </FormPage>
  );
}
