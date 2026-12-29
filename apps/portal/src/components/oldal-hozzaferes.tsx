import type { PortalOldalHozzaferes } from "@erp/infra";
import { OLDAL_SZEREPEK, OLDAL_SZEREP_LABELS } from "@erp/infra/client";
import { PORTAL_ROLE_ADMIN } from "@erp/portal-auth/constants";
import type { PortalColleague } from "@erp/portal-auth";
import { Label, SearchSelect } from "@erp/ui";
import { ActionButton, ActionForm } from "@/components/action-form";
import { Allapot, Tabla } from "@/components/page";
import {
  grantSiteAccessAction,
  retrySiteSyncAction,
  revokeSiteAccessAction,
} from "@/lib/actions";

const MEZO = "border-input h-9 rounded-md border bg-transparent px-3 text-sm";

/** Who may open one site's admin: administrators always, others by grant. */
export function OldalHozzaferesPanel({
  oldal,
  tagok,
}: {
  oldal: PortalOldalHozzaferes;
  tagok: PortalColleague[];
}) {
  const adott = new Map(oldal.hozzaferesek.map((h) => [h.portalUserId, h.szerep]));
  const aktiv = tagok.filter((t) => t.isActive);
  const admin = (t: PortalColleague) => t.rolak.includes(PORTAL_ROLE_ADMIN);
  const jogosultak = aktiv.filter((t) => admin(t) || adott.has(t.id));
  const tobbiek = aktiv.filter((t) => !admin(t));
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-medium">Admin hozzáférés: {oldal.nev}</h2>
        {oldal.fuggoben && (
          <>
            <Allapot label="Még nem került fel az oldalra" tone="warning" />
            <ActionButton
              action={retrySiteSyncAction}
              fields={{}}
              label="Újraküldés"
              variant="ghost"
            />
          </>
        )}
      </div>
      {oldal.hiba && <p className="text-destructive mb-2 text-sm">{oldal.hiba}</p>}
      <Tabla
        sorok={jogosultak}
        kulcs={(t) => t.id}
        ures="Még senkinek nincs hozzáférése."
        oszlopok={[
          { fejlec: "Név", cella: (t) => t.name },
          { fejlec: "E-mail", cella: (t) => t.email },
          {
            fejlec: "Jogosultság",
            cella: (t) =>
              admin(t)
                ? "Adminisztrátor (automatikus)"
                : OLDAL_SZEREP_LABELS[adott.get(t.id)!],
          },
          {
            fejlec: "Művelet",
            cella: (t) =>
              admin(t) ? (
                "—"
              ) : (
                <ActionButton
                  action={revokeSiteAccessAction}
                  fields={{ oldalId: oldal.oldalId, userId: t.id }}
                  label="Visszavonás"
                  variant="destructive"
                />
              ),
          },
        ]}
      />
      {tobbiek.length > 0 && (
        <div className="mt-3 max-w-md">
          <ActionForm action={grantSiteAccessAction} submitLabel="Hozzáférés megadása">
            <input type="hidden" name="oldalId" value={oldal.oldalId} />
            <div className="flex flex-col gap-1">
              <Label htmlFor={`user-${oldal.oldalId}`}>Munkatárs</Label>
              <SearchSelect
                id={`user-${oldal.oldalId}`}
                name="userId"
                defaultValue={tobbiek[0]!.id}
                className={MEZO}
              >
                {tobbiek.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.email})
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`szerep-${oldal.oldalId}`}>Jogosultság</Label>
              <SearchSelect
                id={`szerep-${oldal.oldalId}`}
                name="szerep"
                defaultValue="editor"
                className={MEZO}
              >
                {OLDAL_SZEREPEK.map((s) => (
                  <option key={s} value={s}>
                    {OLDAL_SZEREP_LABELS[s]}
                  </option>
                ))}
              </SearchSelect>
            </div>
          </ActionForm>
        </div>
      )}
    </section>
  );
}
