import Link from "next/link";
import { notFound } from "next/navigation";
import { PencilIcon } from "lucide-react";
import { hasPermission, requirePermission } from "@erp/auth";
import { Badge, Button, Container } from "@erp/ui";
import { partnerApi } from "@erp/partner";
import { infraApi } from "@erp/infra";
import { ertekesitesApi } from "@erp/ertekesites";
import { AJANLAT_ALLAPOT_LABELS, ERTEKESITES_PERMISSIONS } from "@erp/ertekesites/client";
import {
  ALVALLALKOZOI_JELENLET_LABELS,
  ALVALLALKOZOI_MUNKATERULET_LABELS,
  ALVALLALKOZOI_SZAMLAZASI_CIKLUS_LABELS,
  ARAZASI_SZERZODES_TIPUS_LABELS,
  ERDEKLODO_TEVEKENYSEG_LABELS,
  PARTNER_PERMISSIONS,
  PARTNER_SZEREP_LABELS,
  PARTNER_TIPUS_LABELS,
  PORTAL_MENUK,
  PORTAL_MENU_LABELS,
  SZERZODES_TIPUS_LABELS,
  kikapcsoltMenuk,
  UGYFEL_KATEGORIA_LABELS,
} from "@erp/partner/client";
import { archivePartnerAction, restorePartnerAction } from "../actions";
import { ArchiveControls } from "../_components/archive-controls";
import { RegiTelepitesLista } from "../../infra/_components/regi-lista";
import { Facts, PageHeader, Section, formatCim } from "../_components/form-ui";
import { PortalSzekcio } from "../_components/portal-szekcio";

const datum = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("hu-HU") : undefined;

export default async function PartnerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission(PARTNER_PERMISSIONS.partnerRead);
  const p = await partnerApi.getPartner(id);
  if (!p) notFound();
  const [canWrite, canDelete, infraOlvas, canReadLeads, canReadOffers] =
    await Promise.all([
      hasPermission(PARTNER_PERMISSIONS.partnerWrite),
      hasPermission(PARTNER_PERMISSIONS.partnerDelete),
      hasPermission("infra:stack:read"),
      hasPermission(PARTNER_PERMISSIONS.erdeklodoRead),
      hasPermission(ERTEKESITES_PERMISSIONS.ajanlatRead),
    ]);
  const [erdeklodok, ajanlatok] = await Promise.all([
    canReadLeads ? partnerApi.listPartnerErdeklodoi(p.id) : [],
    canReadOffers ? ertekesitesApi.listPartnerAjanlatok(p.id) : [],
  ]);
  const regiTelepitesek = infraOlvas
    ? await infraApi.listRegiTelepitesek({ partnerId: id })
    : [];

  const tiltott = kikapcsoltMenuk(p.portalJogosultsagok?.menuk);
  const menuNevek = (kulcsok: readonly (typeof PORTAL_MENUK)[number][]) =>
    kulcsok.map((k) => PORTAL_MENU_LABELS[k]).join(", ");

  return (
    <Container className="flex max-w-5xl flex-col gap-4 md:gap-5">
      <PageHeader
        title={p.nev}
        subtitle={`${p.azonosito} · ${PARTNER_TIPUS_LABELS[p.tipus]}`}
        chips={
          <>
            {p.partnerSzerep && (
              <Badge variant="secondary">{PARTNER_SZEREP_LABELS[p.partnerSzerep]}</Badge>
            )}
            {p.archivalt && <Badge variant="outline">Archivált</Badge>}
            {p.cimkek.map((c) => (
              <Badge key={c} variant="outline">
                {c}
              </Badge>
            ))}
          </>
        }
        actions={
          canWrite && !p.archivalt ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/partner/${p.id}/edit`}>
                <PencilIcon className="mr-1 size-4" />
                Szerkesztés
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Alapadatok">
          <Facts
            items={[
              { label: "Adószám", value: p.adoszam },
              { label: "Cégjegyzékszám", value: p.cegjegyzekszam },
              { label: "Bankszámlaszám", value: p.bankszamlaszam },
              { label: "Telefon", value: p.telefon },
              { label: "E-mail", value: p.email },
              { label: "Székhely", value: formatCim(p.szekhely) },
              { label: "Számlázási cím", value: formatCim(p.szamlazasiCim) },
            ]}
          />
          {p.megjegyzes && <p className="text-sm whitespace-pre-line">{p.megjegyzes}</p>}
        </Section>

        {regiTelepitesek.length > 0 && (
          <Section
            title="Korábbi telepítések"
            description="A régi Telepítések modulból átvett előzmények."
          >
            <RegiTelepitesLista rows={regiTelepitesek} />
          </Section>
        )}

        <Section title="Kapcsolattartók">
          {p.kapcsolattartok.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Nincs rögzített kapcsolattartó.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {p.kapcsolattartok.map((k) => (
                <li key={k.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                  <div className="font-medium">
                    {k.nev}
                    {k.beosztas && (
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        · {k.beosztas}
                      </span>
                    )}
                    {k.elsodleges && (
                      <Badge variant="secondary" className="ml-2">
                        Elsődleges
                      </Badge>
                    )}
                  </div>
                  <div className="text-muted-foreground flex flex-wrap gap-x-4">
                    {k.telefon && <a href={`tel:${k.telefon}`}>{k.telefon}</a>}
                    {k.email && <a href={`mailto:${k.email}`}>{k.email}</a>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Árazási profil"
          description="Az árlista modul ezt használja az árszorzó kiválasztásához."
        >
          <Facts
            items={[
              {
                label: "Partner szerepe",
                value: p.partnerSzerep && PARTNER_SZEREP_LABELS[p.partnerSzerep],
              },
              {
                label: "Ügyfélkategória",
                value: p.ugyfelKategoria && UGYFEL_KATEGORIA_LABELS[p.ugyfelKategoria],
              },
              {
                label: "Szerződéstípus",
                value:
                  p.arazasiSzerzodesTipus &&
                  ARAZASI_SZERZODES_TIPUS_LABELS[p.arazasiSzerzodesTipus],
              },
              { label: "Szerződés kezdete", value: datum(p.szerzodesKezdete) },
              { label: "Szerződés vége", value: datum(p.szerzodesVege) },
              {
                label: "Megújítási emlékeztető",
                value: `${p.megujitasEmlekeztetoNap} nappal előtte`,
              },
            ]}
          />
        </Section>

        <Section title="Szolgáltatások és szerződés">
          <Facts
            items={[
              {
                label: "Aktív szolgáltatások",
                value: p.aktivSzolgaltatasok?.join(", "),
              },
              {
                label: "Szerződés típusa",
                value: p.szerzodesTipus && SZERZODES_TIPUS_LABELS[p.szerzodesTipus],
              },
            ]}
          />
        </Section>

        <Section title="Portál jogosultságok">
          <Facts
            items={[
              {
                label: "Portál hozzáférés",
                value: p.portalJogosultsagok?.hozzaferes ? "Igen" : "Nem",
              },
              {
                label: "Látható menük",
                value: menuNevek(PORTAL_MENUK.filter((k) => !tiltott.includes(k))) || "—",
              },
              { label: "Kikapcsolt menük", value: menuNevek(tiltott) },
            ]}
          />
        </Section>

        {(p.alvallalkozoMunkateruletek.length > 0 ||
          p.alvallalkozoJelenletTipus ||
          p.alvallalkozoSzamlazasiCiklus) && (
          <Section title="Alvállalkozói adatok">
            <Facts
              items={[
                {
                  label: "Munkaterületek",
                  value: p.alvallalkozoMunkateruletek
                    .map((m) => ALVALLALKOZOI_MUNKATERULET_LABELS[m])
                    .join(", "),
                },
                {
                  label: "Jelenlét",
                  value:
                    p.alvallalkozoJelenletTipus &&
                    ALVALLALKOZOI_JELENLET_LABELS[p.alvallalkozoJelenletTipus],
                },
                {
                  label: "Számlázási ciklus",
                  value:
                    p.alvallalkozoSzamlazasiCiklus &&
                    ALVALLALKOZOI_SZAMLAZASI_CIKLUS_LABELS[
                      p.alvallalkozoSzamlazasiCiklus
                    ],
                },
              ]}
            />
          </Section>
        )}
      </div>

      <PortalSzekcio
        partnerId={p.id}
        partnerNev={p.nev}
        email={p.email}
        archivalt={p.archivalt}
      />

      {canReadOffers && (
        <Section title="Ajánlatok">
          {ajanlatok.length === 0 ? (
            <p className="text-muted-foreground text-sm">Még nincs ajánlat.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {ajanlatok.map((a) => (
                <li key={a.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                  <Link href={`/ertekesites/ajanlatok/${a.id}`} className="underline">
                    {a.azonosito} · {a.cim}
                  </Link>
                  <div className="text-muted-foreground text-xs">
                    {AJANLAT_ALLAPOT_LABELS[a.allapot]} ·{" "}
                    {a.bruttoOsszeg.toLocaleString("hu-HU")} {a.penznem}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {erdeklodok.length > 0 && (
        <Section title="Érdeklődői előzmények">
          {erdeklodok.map((e) => (
            <div key={e.id} className="flex flex-col gap-2 text-sm">
              <Link href={`/partner/erdeklodok/${e.id}`} className="underline">
                {e.azonosito} · {e.cegNev}
              </Link>
              <Facts
                items={[
                  { label: "Kapcsolattartó", value: e.kapcsolattartoNev },
                  { label: "Weboldal", value: e.weboldal },
                  { label: "Forrás", value: e.forras },
                  { label: "Iparág", value: e.iparag },
                  { label: "Üzletág", value: e.uzletiEgyseg },
                ]}
              />
              {e.megjegyzes && <p className="whitespace-pre-line">{e.megjegyzes}</p>}
              <ul className="flex flex-col gap-2">
                {e.tevekenysegek.map((t) => (
                  <li key={t.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                    <div className="text-muted-foreground text-xs">
                      {new Date(t.idopont).toLocaleString("hu-HU")} · {t.felhasznaloNev} ·{" "}
                      {ERDEKLODO_TEVEKENYSEG_LABELS[t.tipus]}
                    </div>
                    <div className="whitespace-pre-line">{t.szoveg}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {canDelete && (
        <Section
          title="Archiválás"
          description="A partner nem törölhető, csak archiválható; az archivált partner visszaállítható."
        >
          <ArchiveControls
            subject="partner"
            archived={p.archivalt}
            archiveReason={p.archivalasOka}
            archiveAction={archivePartnerAction.bind(null, p.id)}
            restoreAction={restorePartnerAction.bind(null, p.id)}
          />
        </Section>
      )}
    </Container>
  );
}
