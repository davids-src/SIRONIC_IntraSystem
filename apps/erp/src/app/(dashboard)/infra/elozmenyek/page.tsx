import { hasPermission, requirePermission } from "@erp/auth";
import { partnerApi } from "@erp/partner";
import { Container } from "@erp/ui";
import { infraApi } from "@erp/infra";
import { RegiTelepitesekTabla } from "../_components/tablak";
import { EmptyNote, Section } from "../../eszkoz/_components/detail/detail-layout";

export default async function ElozmenyekPage() {
  await requirePermission("infra:stack:read");
  const [sablonOlvas, titkok, partnerek] = await Promise.all([
    hasPermission("infra:sablon:read"),
    hasPermission("infra:stack:write"),
    partnerApi.listPartnerOptions(),
  ]);
  const partnerNevek = new Map(partnerek.map((p) => [p.id, p.nev]));
  const [telepitesek, sablonok] = await Promise.all([
    infraApi.listRegiTelepitesek({ partnerNevek }),
    sablonOlvas ? infraApi.listRegiSablonok({ titkok }) : Promise.resolve([]),
  ]);

  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <div>
        <h1 className="text-2xl font-bold">Korábbi telepítések</h1>
        <p className="text-muted-foreground text-sm">
          A régi Telepítések modulból átvett, csak olvasható előzmények, az élő stackekhez
          és oldalakhoz kapcsolva.
        </p>
      </div>
      <RegiTelepitesekTabla
        rows={telepitesek.map((t) => ({
          id: t.id,
          azonosito: t.azonosito,
          domain: t.domain ?? t.nev,
          allapot: t.allapot,
          stack: t.stackNev ?? "",
          oldal: t.oldalHost ?? "",
          partner: t.partnerNev ?? "",
          letrehozva: t.letrehozva?.slice(0, 10) ?? "",
        }))}
      />
      {sablonok.length > 0 && (
        <Section
          id="sablonok"
          title="Korábbi stack sablonok"
          description="A régi modul sablonjai. Új stack nem hozható létre belőlük."
        >
          <ul className="flex flex-col gap-3 text-sm">
            {sablonok.map((s) => (
              <li key={s.id} className="flex flex-col gap-1">
                <span className="font-medium">{s.nev}</span>
                {s.leiras && <span className="text-muted-foreground">{s.leiras}</span>}
                <span className="text-muted-foreground text-xs">
                  Hálózatok: {s.halozatok.join(", ") || "nincs"} · Változók:{" "}
                  {s.valtozok.map((v) => v.kulcs).join(", ") || "nincs"}
                </span>
                {s.compose ? (
                  <details>
                    <summary className="cursor-pointer">Compose fájl</summary>
                    <pre className="bg-muted mt-1 max-h-96 overflow-auto rounded-md p-3 text-xs">
                      {s.compose}
                    </pre>
                  </details>
                ) : (
                  !titkok && (
                    <EmptyNote>
                      A compose fájl „Stackek szerkesztése” joggal látható.
                    </EmptyNote>
                  )
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Container>
  );
}
