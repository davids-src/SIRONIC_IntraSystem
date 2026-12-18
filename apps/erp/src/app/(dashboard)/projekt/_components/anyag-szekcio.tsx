import { ERTEKESITES_PERMISSIONS } from "@erp/ertekesites/client";
import { keszletApi } from "@erp/keszlet";
import { partnerApi } from "@erp/partner";
import { betoltArlistaValasztok } from "@/lib/ertekesites-loaders";
import { anyagOsszesites, javasoltBeszallitok } from "@/lib/projekt-anyagok";
import { AnyagPanel } from "./anyag-panel";
import { Section } from "./layout";

/** Material list of the project: loads only what the viewer's permissions allow. */
export async function AnyagSzekcio({
  projektId,
  user,
  szerkeszthet,
  archivalt,
}: {
  projektId: string;
  user: { id: string; permissions: string[] };
  szerkeszthet: boolean;
  archivalt: boolean;
}) {
  const van = (k: string) => user.permissions.includes(k);
  const nezo = { userId: user.id, permissions: user.permissions };
  const foglalhat = !archivalt && van("keszlet:foglalas:write");
  const rendelhet = !archivalt && van(ERTEKESITES_PERMISSIONS.megrendeloWrite);
  const { anyagok, rendelesek } = await anyagOsszesites(projektId);

  const szabad: Record<string, number> = {};
  if (foglalhat || van("keszlet:keszlet:read")) {
    const ids = anyagok.flatMap((a) => a.arlistaTetelId ?? []);
    for (const id of ids) szabad[id] = 0;
    for (const s of await keszletApi.termekSorok(ids))
      szabad[s.arlistaTermekId] =
        (szabad[s.arlistaTermekId] ?? 0) + s.keszlet - s.foglalt;
  }
  const [termekek, partnerek] = await Promise.all([
    szerkeszthet
      ? betoltArlistaValasztok(nezo, {
          termek: van("arlista:termek:read"),
          szolgaltatas: false,
        })
      : [],
    rendelhet ? partnerApi.listPartnerOptions() : [],
  ]);
  const javaslat = rendelhet ? await javasoltBeszallitok(anyagok, partnerek, nezo) : {};

  return (
    <Section
      title="Anyagigény"
      mode={szerkeszthet || foglalhat ? "editable" : "readonly"}
    >
      <AnyagPanel
        projektId={projektId}
        anyagok={anyagok}
        szabad={szabad}
        termekek={termekek}
        partnerek={partnerek}
        javaslat={javaslat}
        rendelesek={van(ERTEKESITES_PERMISSIONS.megrendeloRead) ? rendelesek : []}
        szerkeszthet={szerkeszthet}
        foglalhat={foglalhat}
        rendelhet={rendelhet}
      />
    </Section>
  );
}
