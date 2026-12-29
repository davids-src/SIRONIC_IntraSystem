import Link from "next/link";
import { notFound } from "next/navigation";
import { hasPermission, requirePermission } from "@erp/auth";
import { partnerApi } from "@erp/partner";
import { Badge } from "@erp/ui";
import { ESEMENY_LABELS, OLDAL_SZEREP_LABELS, infraApi } from "@erp/infra";
import { listPortalUsers } from "@erp/portal-auth";
import { PartnerHozzaferesVisszavonGomb } from "../../_components/oldal-hozzaferesek";
import {
  DangerZone,
  DetailHeader,
  EmptyNote,
  Facts,
  Section,
} from "../../../eszkoz/_components/detail/detail-layout";
import { datum } from "../../_components/megjelenites";
import { RegiTelepitesLista } from "../../_components/regi-lista";
import {
  OldalEllenorzes,
  OldalSzerkeszto,
  OldalTorles,
  SslMegujitGomb,
} from "../../_components/oldal-muveletek";

export default async function OldalAdatlapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("infra:oldal:read");
  const [irhat, torolhet, stackOlvas, partnerek] = await Promise.all([
    hasPermission("infra:oldal:write"),
    hasPermission("infra:oldal:delete"),
    hasPermission("infra:stack:read"),
    partnerApi.listPartnerOptions(),
  ]);
  const nevek = new Map(partnerek.map((p) => [p.id, p.nev]));
  const o = await infraApi.getOldal(id, { partnerNevek: nevek });
  if (!o) notFound();
  const partnerId = o.partnerId;
  const [szinkron, jogok, portalos] = await Promise.all([
    infraApi.oldalSzinkronAllapot(id),
    partnerId ? infraApi.oldalHozzaferesek(id, partnerId) : [],
    partnerId ? listPortalUsers(partnerId) : [],
  ]);
  const emberek = new Map(portalos.map((u) => [u.id, u]));
  const [stackek, esemenyek, regiek] = await Promise.all([
    irhat ? infraApi.listStackSzolgaltatasok().catch(() => []) : Promise.resolve([]),
    infraApi.listEsemenyek({ celTipus: "oldal", celId: id, limit: 20 }),
    stackOlvas ? infraApi.listRegiTelepitesek({ oldalId: id }) : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:gap-5 md:p-6">
      <DetailHeader
        title={o.hostnevek[0] ?? o.nev}
        subtitle={
          o.hostnevek.length > 1
            ? `Aliasok: ${o.hostnevek.slice(1).join(", ")}`
            : undefined
        }
        backHref="/infra/oldalak"
        backLabel="Vissza az oldalakhoz"
        chips={
          <>
            {o.stackNev && <Badge variant="neutral">{o.stackNev}</Badge>}
            {o.partnerNev && <Badge variant="info">{o.partnerNev}</Badge>}
          </>
        }
        actions={
          <>
            <a
              href={`https://${o.hostnevek[0]}`}
              target="_blank"
              rel="noreferrer"
              className="border-input hover:bg-accent inline-flex h-9 items-center rounded-md border px-3 text-sm"
            >
              Megnyitás
            </a>
            {irhat && <SslMegujitGomb id={id} />}
          </>
        }
      />

      <Section
        id="allapot"
        title="Állapot"
        description="Élő ellenőrzés: DNS, proxy, SSL, konténer és a weboldal elérhetősége."
      >
        <OldalEllenorzes id={id} />
      </Section>

      <Section
        id="adatok"
        title="Beállítások"
        mode={irhat ? "editable" : "readonly"}
        description="Hova mutat az oldal, és melyik partnerhez tartozik."
      >
        {irhat ? (
          <OldalSzerkeszto
            id={id}
            kezdo={{
              nev: o.nev,
              hostnevek: o.hostnevek,
              stackId: o.stackId,
              szolgaltatas: o.szolgaltatas,
              port: o.port,
              sema: o.sema,
              websocket: o.websocket,
              sslKikenyszer: o.sslKikenyszer,
              partnerId: o.partnerId,
              megjegyzes: o.megjegyzes,
            }}
            stackek={stackek}
            partnerek={partnerek}
          />
        ) : (
          <Facts
            columns={2}
            items={[
              { label: "Cél", value: `${o.sema}://${o.szolgaltatas}:${o.port}` },
              { label: "Stack", value: o.stackNev },
              { label: "Partner", value: o.partnerNev },
            ]}
          />
        )}
      </Section>

      <Section
        id="szolgaltatok"
        title="Szolgáltatói adatok"
        description="Mit talált a szinkron a külső rendszerekben."
      >
        <Facts
          columns={2}
          items={[
            {
              label: "DNS",
              value: o.dns.cel
                ? `${o.dns.tipus} → ${o.dns.cel}${o.dns.proxied ? " (Cloudflare proxy)" : ""}`
                : undefined,
              missing: !o.dns.cel,
            },
            {
              label: "NPM proxy host",
              value: o.kulsoIdk.npmProxyHostId
                ? `#${o.kulsoIdk.npmProxyHostId}`
                : undefined,
              missing: !o.kulsoIdk.npmProxyHostId,
            },
            {
              label: "SSL tanúsítvány (NPM)",
              value: o.kulsoIdk.npmTanusitvanyId
                ? `#${o.kulsoIdk.npmTanusitvanyId}`
                : undefined,
              missing: !o.kulsoIdk.npmTanusitvanyId,
            },
            {
              label: "Séma / websocket / HTTPS kényszerítés",
              value: `${o.sema} / ${o.websocket ? "igen" : "nem"} / ${o.sslKikenyszer ? "igen" : "nem"}`,
            },
          ]}
        />
        {o.stackId && stackOlvas && (
          <p className="mt-3 text-sm">
            <Link href={`/infra/stackek/${o.stackId}`} className="underline">
              A(z) {o.stackNev} stack megnyitása
            </Link>
          </p>
        )}
      </Section>

      {partnerId && szinkron?.sso && (
        <Section
          id="partner-hozzaferes"
          title="Partner hozzáférések"
          mode={irhat ? "editable" : "readonly"}
          description="A partner portál adminisztrátorai mindig belépnek; itt azok látszanak, akiknek a partner külön adott hozzáférést."
        >
          <p className="text-muted-foreground mb-3 text-sm">
            Utolsó sikeres szinkron:{" "}
            {szinkron.sikeres ? datum(szinkron.sikeres) : "még nem volt"}
            {szinkron.hiba && (
              <span className="text-destructive"> ({szinkron.hiba})</span>
            )}
          </p>
          {jogok.length === 0 ? (
            <EmptyNote>A partner nem adott külön hozzáférést.</EmptyNote>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {jogok.map((j) => {
                const u = emberek.get(j.portalUserId);
                return (
                  <li key={j.portalUserId} className="flex flex-wrap items-center gap-2">
                    <span>{u ? `${u.name} (${u.email})` : "Már nem tag"}</span>
                    <Badge variant="neutral">{OLDAL_SZEREP_LABELS[j.szerep]}</Badge>
                    {u?.status === "letiltva" && (
                      <Badge variant="warning">letiltva</Badge>
                    )}
                    {irhat && (
                      <span className="ml-auto">
                        <PartnerHozzaferesVisszavonGomb
                          oldalId={id}
                          portalUserId={j.portalUserId}
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      <Section id="esemenyek" title="Előzmények" mode="log">
        {esemenyek.length === 0 ? (
          <EmptyNote>Még nem volt művelet.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {esemenyek.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2">
                <Badge variant={e.ok ? "success" : "danger"}>
                  {e.ok ? "ok" : "hiba"}
                </Badge>
                <span>{ESEMENY_LABELS[e.muvelet]}</span>
                {e.uzenet && (
                  <span className="text-muted-foreground text-xs">{e.uzenet}</span>
                )}
                <span className="text-muted-foreground ml-auto text-xs">
                  {datum(e.letrehozva)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {regiek.length > 0 && (
        <Section id="regi" title="Korábbi telepítések" mode="log">
          <RegiTelepitesLista rows={regiek} />
        </Section>
      )}

      {torolhet && (
        <DangerZone>
          <div className="w-full">
            <OldalTorles id={id} fohost={o.hostnevek[0] ?? ""} />
          </div>
        </DangerZone>
      )}
    </div>
  );
}
