import Link from "next/link";
import { notFound } from "next/navigation";
import { FileTextIcon, PencilIcon } from "lucide-react";
import { hasPermission, requirePermission } from "@erp/auth";
import { Badge, Button, Container } from "@erp/ui";
import { ertekesitesApi, ertekesitesCashflowApi } from "@erp/ertekesites";
import { projektApi, projektKapcsolatApi } from "@erp/projekt";
import { partnerApi } from "@erp/partner";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { PROJEKT_PERMISSIONS } from "@erp/projekt/client";
import { ProjektKapcsolo } from "@/components/penzugy/projekt-kapcsolo";
import { UtemezesForm } from "@/components/penzugy/utemezes-form";
import { KifizetesForm } from "@/components/penzugy/kifizetes-form";
import {
  AJANLAT_ALLAPOT_LABELS,
  AJANLAT_ATMENETEK,
  AJANLAT_DATUMOS_ALLAPOTOK,
  ELVESZTES_OK_LABELS,
  ERTEKESITES_PERMISSIONS as P,
  SOR_FORRAS_LABELS,
} from "@erp/ertekesites/client";
import {
  Facts,
  PageHeader,
  Section,
} from "@/app/(dashboard)/partner/_components/form-ui";
import { ArchiveControls } from "@/app/(dashboard)/partner/_components/archive-controls";
import {
  ajanlatAllapotAction,
  ajanlatVisszavonasAction,
  archivAjanlatAction,
  visszaallitAjanlatAction,
} from "../../actions";
import { AllapotPanel, type AllapotLehetoseg } from "../../_components/allapot-panel";
import { FelmeresSzekcio } from "../../_components/felmeres-szekcio";
import { UtankovetesForm } from "../../_components/utankovetes-form";
import { KapcsoltTetel } from "@/components/arlista/kapcsolt-tetel";
import { betoltKapcsoltTetelek } from "@/lib/tetel-kapcsolat";

const FT = new Intl.NumberFormat("hu-HU");
const datum = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("hu-HU") : undefined;
const datumIdo = (iso: string) => new Date(iso).toLocaleString("hu-HU");

export default async function AjanlatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requirePermission(P.ajanlatRead);
  const viewer = { userId: user.id, permissions: user.permissions };
  const a = await ertekesitesApi.getAjanlat(viewer, id);
  if (!a) notFound();
  const [canWrite, canKuld, canVisszavon, canDelete] = await Promise.all([
    hasPermission(P.ajanlatWrite),
    hasPermission(P.ajanlatKuld),
    hasPermission(P.ajanlatVisszavonas),
    hasPermission(P.ajanlatDelete),
  ]);
  const [utemterv, kifizetes, projektek, projektOlvas, projektIr] = await Promise.all([
    ertekesitesCashflowApi.getUtemezes("ajanlat", a.id),
    ertekesitesCashflowApi.getKifizetes("ajanlat", a.id),
    projektKapcsolatApi.list(),
    hasPermission(PROJEKT_PERMISSIONS.projektRead),
    hasPermission(PROJEKT_PERMISSIONS.projektWrite),
  ]);
  const [felmeresek, felhasznalok] = await Promise.all([
    ertekesitesApi.listAjanlatFelmeresek(a.id),
    canWrite ? projektApi.listFelhasznalok() : Promise.resolve([]),
  ]);
  const lead = user.permissions.includes(PARTNER_PERMISSIONS.erdeklodoRead)
    ? await partnerApi.getErdeklodoByAjanlat(a.id)
    : null;
  const kapcsoltak = await betoltKapcsoltTetelek(a.sorok, user.permissions);
  const szerkesztheto = canWrite && a.allapot === "piszkozat" && !a.archivalt;
  const levaltok =
    canWrite && !a.archivalt && AJANLAT_ATMENETEK[a.allapot].includes("levaltva")
      ? (await ertekesitesApi.listLevaltoJeloltek(a.id)).map((j) => ({
          value: j.id,
          label: `${j.azonosito} · ${j.cim}`,
        }))
      : [];
  const lehetosegek: AllapotLehetoseg[] = a.archivalt
    ? []
    : AJANLAT_ATMENETEK[a.allapot]
        .filter((n) => (n === "elkuldve" ? canKuld : canWrite))
        .map((n) => ({
          allapot: n,
          label: `${AJANLAT_ALLAPOT_LABELS[n]} állapotba`,
          datumCimke: AJANLAT_DATUMOS_ALLAPOTOK.includes(n)
            ? n === "elkuldve"
              ? "Kiküldés napja"
              : "Döntés napja"
            : undefined,
          levaltok: n === "levaltva" ? levaltok : undefined,
          mezo: n === "elutasitva" ? ("elvesztes" as const) : undefined,
          kiemelt: n === "elkuldve" || n === "elfogadva",
        }));
  const visszavonas: AllapotLehetoseg[] =
    canVisszavon && !a.archivalt && a.visszavonhatoIde
      ? [
          {
            allapot: a.visszavonhatoIde,
            label: `Visszavonás „${AJANLAT_ALLAPOT_LABELS[a.visszavonhatoIde]}” állapotra`,
            visszavonasInnen: a.allapot,
          },
        ]
      : [];

  return (
    <Container className="flex max-w-5xl flex-col gap-4 md:gap-5">
      <PageHeader
        title={a.cim}
        subtitle={`${a.azonosito} · ${a.partnerNev}`}
        chips={
          <>
            <Badge variant="secondary">{AJANLAT_ALLAPOT_LABELS[a.allapot]}</Badge>
            {a.archivalt && <Badge variant="outline">Archivált</Badge>}
            {lead && (
              <Link href={`/partner/erdeklodok/${lead.id}`} className="text-sm underline">
                Érdeklődő {lead.azonosito}
                {lead.forras ? ` (${lead.forras})` : ""}
              </Link>
            )}
          </>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`/ertekesites/ajanlatok/${a.id}/pdf`} target="_blank">
                <FileTextIcon className="mr-1 size-4" />
                PDF
              </a>
            </Button>
            {szerkesztheto && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/ertekesites/ajanlatok/${a.id}/edit`}>
                  <PencilIcon className="mr-1 size-4" />
                  Szerkesztés
                </Link>
              </Button>
            )}
          </>
        }
      />

      {canWrite && a.allapot === "kesz" && !a.archivalt && (
        <p className="text-muted-foreground text-sm">
          A „{AJANLAT_ALLAPOT_LABELS.kesz}” ajánlat nem szerkeszthető. A módosításhoz az
          „Állapot módosítása” résznél állítsd vissza „{AJANLAT_ALLAPOT_LABELS.piszkozat}”
          állapotba.
        </p>
      )}

      <Section title="Adatok">
        <Facts
          items={[
            { label: "Partner", value: a.partnerNev },
            { label: "Cím", value: a.partnerCim },
            { label: "Adószám", value: a.partnerAdoszam },
            { label: "Érvényes", value: datum(a.ervenyesseg) },
            { label: "Üzleti egység", value: a.uzletiEgyseg },
            { label: "Elküldve", value: datum(a.kuldveAt) },
            { label: "Döntés", value: datum(a.dontesAt) },
            { label: "Utánkövetés", value: datum(a.utankovetes) },
            {
              label: "Leváltó ajánlat",
              value: a.levaltoAjanlatId && (
                <Link
                  href={`/ertekesites/ajanlatok/${a.levaltoAjanlatId}`}
                  className="underline"
                >
                  {a.levaltoAzonosito}
                </Link>
              ),
            },
            {
              label: "Elvesztés oka",
              value: a.elvesztesOka && ELVESZTES_OK_LABELS[a.elvesztesOka],
            },
          ]}
        />
        {a.megjegyzes && <p className="text-sm whitespace-pre-line">{a.megjegyzes}</p>}
      </Section>

      <Section
        title="Tételek"
        description="A tételek ára a létrehozáskor befagyasztott érték."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="p-1">Megnevezés</th>
                <th className="p-1 text-right">Menny.</th>
                <th className="p-1 text-right">Nettó egységár</th>
                <th className="p-1 text-right">Kedv.</th>
                <th className="p-1 text-right">ÁFA</th>
              </tr>
            </thead>
            <tbody>
              {a.sorok.map((s, i) => (
                <tr key={i} className="border-t">
                  <td className="p-1">
                    {s.leiras}
                    {s.opcionalis && (
                      <Badge variant="outline" className="ml-2">
                        Opcionális
                      </Badge>
                    )}
                    <span className="text-muted-foreground ml-2 text-xs">
                      {SOR_FORRAS_LABELS[s.forras]}
                      {s.arSnapshot ? ` · ${s.arSnapshot.kod}` : ""}
                    </span>
                    <KapcsoltTetel tetel={kapcsoltak[s.arlistaTetelId ?? ""]} />
                  </td>
                  <td className="p-1 text-right">
                    {FT.format(s.mennyiseg)} {s.egyseg}
                  </td>
                  <td className="p-1 text-right">{FT.format(s.nettoEgysegar)}</td>
                  <td className="p-1 text-right">
                    {s.kedvezmenySzazalek ? `${s.kedvezmenySzazalek}%` : ""}
                  </td>
                  <td className="p-1 text-right">{s.afaKulcs}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Nettó összesen</dt>
          <dd className="text-right">
            {FT.format(a.osszegek.nettoOsszeg)} {a.penznem}
          </dd>
          {a.osszegek.globalisKedvezmenyOsszeg > 0 && (
            <>
              <dt className="text-muted-foreground">
                Kedvezmény ({a.osszegek.globalisKedvezmenySzazalek}%)
              </dt>
              <dd className="text-right">
                -{FT.format(a.osszegek.globalisKedvezmenyOsszeg)} {a.penznem}
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">ÁFA</dt>
          <dd className="text-right">
            {FT.format(a.osszegek.afaOsszeg)} {a.penznem}
          </dd>
          <dt className="font-semibold">Bruttó végösszeg</dt>
          <dd className="text-right font-semibold">
            {FT.format(a.osszegek.bruttoOsszeg)} {a.penznem}
          </dd>
          {a.osszegek.opcionalis && (
            <>
              <dt className="text-muted-foreground">Opcionális tételek (bruttó)</dt>
              <dd className="text-muted-foreground text-right">
                {FT.format(a.osszegek.opcionalis.brutto)} {a.penznem}
              </dd>
            </>
          )}
          {a.fedezet && (
            <>
              <dt className="text-muted-foreground">Fedezet (belső)</dt>
              <dd className="text-right">
                {FT.format(a.fedezet.fedezet)} {a.penznem} ({a.fedezet.fedezetSzazalek}%)
              </dd>
            </>
          )}
        </dl>
      </Section>

      {lehetosegek.length > 0 && (
        <Section title="Állapot módosítása">
          <AllapotPanel
            action={ajanlatAllapotAction.bind(null, a.id)}
            lehetosegek={lehetosegek}
          />
        </Section>
      )}

      {canWrite &&
        !a.archivalt &&
        a.allapot !== "elutasitva" &&
        a.allapot !== "levaltva" && (
          <Section
            title="Fizetési ütemterv"
            description="Mikor mennyi pénz érkezik — ebből épül a cash flow. A már kiszámlázott összeg a legkorábbi részletekből levonódik."
          >
            <UtemezesForm
              forras="ajanlat"
              forrasId={a.id}
              tetelek={utemterv}
              teljes={a.osszegek.bruttoOsszeg}
              penznem={a.penznem}
              fazisok={projektek
                .filter((p) => p.ajanlatId === a.id)
                .flatMap((p) =>
                  (p.fazisok ?? []).map((f) => ({
                    value: f.id,
                    label: `${p.azonosito} · ${f.nev}`,
                  })),
                )}
            />
          </Section>
        )}

      {canWrite && !a.archivalt && a.allapot === "elfogadva" && (
        <Section
          title="Kifizetés"
          description="Ha a pénz már megérkezett, add meg a napját: a ki nem számlázott összeg nem várható bevétel többé, hanem ezen a napon befolyt."
        >
          <KifizetesForm forras="ajanlat" forrasId={a.id} kifizetes={kifizetes} />
        </Section>
      )}

      {projektOlvas && !a.archivalt && (
        <Section title="Projekt">
          <ProjektKapcsolo
            ajanlatId={a.id}
            kapcsolt={projektek.filter((p) => p.ajanlatId === a.id)}
            szabad={projektek.filter((p) => !p.ajanlatId && p.partnerId === a.partnerId)}
            kezelheto={projektIr}
            letrehozhato={a.allapot === "elfogadva"}
          />
        </Section>
      )}

      {(felmeresek.length > 0 || (canWrite && !a.archivalt)) && (
        <Section
          title="Felmérés"
          description="Helyszíni felmérés ütemezése — megjelenik a Projekt › Heti terv naptárban."
        >
          <FelmeresSzekcio
            ajanlatId={a.id}
            felmeresek={felmeresek}
            felhasznalok={felhasznalok}
            alapHelyszin={a.partnerCim}
            kezelheto={canWrite && !a.archivalt}
          />
        </Section>
      )}

      {visszavonas.length > 0 && (
        <Section
          title="Téves állapot visszavonása"
          description="Egy lépést visszaléptet. Az indok bekerül az előzményekbe."
        >
          <AllapotPanel
            action={ajanlatVisszavonasAction.bind(null, a.id)}
            lehetosegek={visszavonas}
          />
        </Section>
      )}

      {canWrite && !a.archivalt && (
        <Section title="Utánkövetés">
          <UtankovetesForm
            ajanlatId={a.id}
            ertekek={{
              utankovetes: a.utankovetes,
              utankovetesMegjegyzes: a.utankovetesMegjegyzes,
              kovetkezoLepes: a.kovetkezoLepes,
              kovetkezoLepesIdopont: a.kovetkezoLepesIdopont,
            }}
          />
        </Section>
      )}

      <Section title="Állapot-előzmények">
        <ul className="flex flex-col gap-1 text-sm">
          {a.elozmenyek.map((e, i) => (
            <li key={i}>
              <span className="text-muted-foreground">{datumIdo(e.idopont)}</span> ·{" "}
              {e.visszavonas ? "Visszavonva erre: " : ""}
              {AJANLAT_ALLAPOT_LABELS[e.allapot]}
              {e.hatalyos ? ` (${datum(e.hatalyos)} napjával)` : ""}
              {e.megjegyzes ? ` — ${e.megjegyzes}` : ""}
            </li>
          ))}
        </ul>
      </Section>

      {(canWrite || canDelete) && (
        <Section
          title="Archiválás"
          description="Az ajánlat nem törölhető, csak archiválható (ok megadásával); az archivált ajánlat visszaállítható."
        >
          <ArchiveControls
            subject="ajánlat"
            archived={a.archivalt}
            archiveReason={a.archivalasOka}
            archiveAction={canWrite ? archivAjanlatAction.bind(null, a.id) : undefined}
            restoreAction={
              canDelete ? visszaallitAjanlatAction.bind(null, a.id) : undefined
            }
          />
        </Section>
      )}
    </Container>
  );
}
