import Link from "next/link";
import { notFound } from "next/navigation";
import { hasPermission, requirePermission } from "@erp/auth";
import { partnerApi } from "@erp/partner";
import { Badge } from "@erp/ui";
import { envSzovegge, infraApi } from "@erp/infra";
import {
  REGI_ALLAPOT_LABELS,
  REGI_ALLAPOT_TONES,
  REGI_ESEMENY_LABELS,
  REGI_LEPES_ALLAPOT_LABELS,
  REGI_LEPES_LABELS,
} from "@erp/infra/client";
import {
  DetailHeader,
  EmptyNote,
  Facts,
  Section,
} from "../../../eszkoz/_components/detail/detail-layout";
import { datum } from "../../_components/megjelenites";

export default async function RegiTelepitesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("infra:stack:read");
  const [titkok, oldalOlvas, partnerOlvas, partnerek] = await Promise.all([
    hasPermission("infra:stack:write"),
    hasPermission("infra:oldal:read"),
    hasPermission("partner:partner:read"),
    partnerApi.listPartnerOptions(),
  ]);
  const partnerNevek = new Map(partnerek.map((p) => [p.id, p.nev]));
  const t = await infraApi.getRegiTelepites(id, { partnerNevek });
  if (!t) notFound();
  const fajl = titkok ? await infraApi.getRegiTelepitesTitkok(id) : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:gap-5 md:p-6">
      <DetailHeader
        title={t.domain ?? t.nev}
        subtitle={`${t.azonosito} · korábbi telepítés`}
        backHref="/infra/elozmenyek"
        backLabel="Vissza a korábbi telepítésekhez"
        chips={
          <>
            <Badge variant={REGI_ALLAPOT_TONES[t.allapot]}>
              {REGI_ALLAPOT_LABELS[t.allapot]}
            </Badge>
            {t.partnerNev && <Badge variant="info">{t.partnerNev}</Badge>}
          </>
        }
      />

      <Section id="kapcsolatok" title="Ma élő kapcsolatok">
        <ul className="flex flex-col gap-1 text-sm">
          <li>
            Stack:{" "}
            {t.stackId ? (
              <Link href={`/infra/stackek/${t.stackId}`} className="underline">
                {t.stackNev}
              </Link>
            ) : (
              "nincs megfelelő élő stack"
            )}
          </li>
          <li>
            Oldal:{" "}
            {t.oldalId && oldalOlvas ? (
              <Link href={`/infra/oldalak/${t.oldalId}`} className="underline">
                {t.oldalHost}
              </Link>
            ) : (
              (t.oldalHost ?? "nincs megfelelő élő oldal")
            )}
          </li>
          <li>
            Partner:{" "}
            {t.partnerId && partnerOlvas ? (
              <Link href={`/partner/${t.partnerId}`} className="underline">
                {t.partnerNev ?? "megnyitás"}
              </Link>
            ) : (
              (t.partnerNev ?? "nincs")
            )}
          </li>
        </ul>
      </Section>

      <Section id="adatok" title="Akkori beállítások">
        <Facts
          columns={2}
          items={[
            { label: "Név", value: t.nev },
            { label: "Rögzítve", value: datum(t.letrehozva) },
            { label: "Stack neve", value: t.regiStackNev },
            { label: "Sablon", value: t.sablonNev },
            { label: "DNS", value: t.dns },
            { label: "Proxy cél", value: t.proxy },
            { label: "Image", value: t.image },
          ]}
        />
        {t.megjegyzes && (
          <p className="mt-3 text-sm whitespace-pre-line">{t.megjegyzes}</p>
        )}
      </Section>

      {(t.envNevek.length > 0 || t.vanCompose) && (
        <Section
          id="konfig"
          title="Compose és környezeti változók"
          description="Titkos értékeket tartalmazhat, ezért az értékek csak „Stackek szerkesztése” joggal láthatók."
        >
          {fajl ? (
            <div className="flex flex-col gap-2 text-sm">
              {fajl.env.length > 0 && (
                <details>
                  <summary className="cursor-pointer">
                    Környezeti változók ({fajl.env.length})
                  </summary>
                  <pre className="bg-muted mt-1 max-h-96 overflow-auto rounded-md p-3 text-xs">
                    {envSzovegge(fajl.env)}
                  </pre>
                </details>
              )}
              {fajl.compose && (
                <details>
                  <summary className="cursor-pointer">Compose fájl</summary>
                  <pre className="bg-muted mt-1 max-h-96 overflow-auto rounded-md p-3 text-xs">
                    {fajl.compose}
                  </pre>
                </details>
              )}
            </div>
          ) : (
            <EmptyNote>
              {t.envNevek.length > 0
                ? `Változók: ${t.envNevek.join(", ")}. Az értékekhez nincs jogosultságod.`
                : "A compose fájlhoz nincs jogosultságod."}
            </EmptyNote>
          )}
        </Section>
      )}

      <Section id="lepesek" title="Telepítési lépések" mode="log">
        {t.lepesek.length === 0 ? (
          <EmptyNote>Nincs rögzített lépés.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {t.lepesek.map((l) => (
              <li key={l.kulcs} className="flex flex-wrap items-center gap-2">
                <span>{REGI_LEPES_LABELS[l.kulcs] ?? l.kulcs}</span>
                <span className="text-muted-foreground text-xs">
                  {REGI_LEPES_ALLAPOT_LABELS[l.allapot] ?? l.allapot}
                  {l.uzenet ? ` · ${l.uzenet}` : ""}
                </span>
                <span className="text-muted-foreground ml-auto text-xs">
                  {datum(l.befejezve)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="esemenyek" title="Események" mode="log">
        {t.esemenyek.length === 0 ? (
          <EmptyNote>Nincs rögzített esemény.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {t.esemenyek.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2">
                <span>{REGI_ESEMENY_LABELS[e.fajta] ?? e.fajta}</span>
                <span className="text-muted-foreground text-xs">
                  {[e.lepes && (REGI_LEPES_LABELS[e.lepes] ?? e.lepes), e.uzenet]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="text-muted-foreground ml-auto text-xs">
                  {datum(e.idopont)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
