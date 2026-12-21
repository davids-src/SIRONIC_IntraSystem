import Link from "next/link";
import { notFound } from "next/navigation";
import { hasPermission, requirePermission } from "@erp/auth";
import { bejovoApi, bizonylatCashflowApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P, NAV_MUVELET_LABELS } from "@erp/bizonylat/client";
import { eszkozApi } from "@erp/eszkoz";
import { keszletApi } from "@erp/keszlet";
import { penzugyApi } from "@erp/penzugy";
import { PENZUGY_PERMISSIONS as F } from "@erp/penzugy/client";
import { projektKapcsolatApi } from "@erp/projekt";
import { Checkbox, Label } from "@erp/ui";
import { Field, NativeSelect } from "@/app/(dashboard)/partner/_components/form-ui";
import { ActionForm } from "@/app/(dashboard)/penzugy/_components/urlapok";
import { ActionButton } from "@/app/(dashboard)/penzugy/_components/urlapok";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import { ismetlodoIllesztes } from "@/lib/penzugy/illesztes";
import { Badge } from "@erp/ui";
import { elolegJelolAction, elolegKapcsolAction, penzugyiAdatokAction } from "../actions";
import { konyvelesPortok, szabadCelok } from "@/lib/bejovo-portok";
import { FormPage } from "../../../eszkoz/_components/form/form-layout";
import { TetelKartya } from "../_components/tetel-kartya";

export const dynamic = "force-dynamic";

export default async function BejovoSzamlaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission(P.bejovoRead);
  const { id } = await params;
  const sz = await bejovoApi.getSzamla(id, konyvelesPortok(user.id).termek);
  if (!sz) notFound();
  const celok = szabadCelok(user.permissions);
  const [helyek, irhat] = await Promise.all([
    celok.includes("keszlet") ? keszletApi.listRaktarhelyek() : [],
    hasPermission(P.bejovoWrite),
  ]);
  const kapcsoltEszkozok = user.permissions.includes("eszkoz:eszkoz:read")
    ? await eszkozApi.listSzamlaEszkozei(sz.id)
    : [];
  const projektek = irhat || sz.projektId ? await projektKapcsolatApi.list() : [];
  const projekt = projektek.find((p) => p.id === sz.projektId);
  // Recurring items: which of them this invoice stands in for.
  const rendszeres =
    user.permissions.includes(F.read) && !sz.eloleg && sz.muvelet === "CREATE"
      ? await Promise.all([
          penzugyApi.listSzabalyok(),
          bizonylatCashflowApi.listBejovo(),
        ]).then(
          ([szabalyok, b]) =>
            ismetlodoIllesztes(szabalyok, b.szamlak).szamlankent.get(sz.id) ?? [],
        )
      : null;

  return (
    <FormPage
      title={`${NAV_MUVELET_LABELS[sz.muvelet]} ${sz.szamlaszam}`}
      subtitle={`${sz.szallitoNev} (${sz.szallitoAdoszam}) · kelt ${sz.kiallitas}${sz.teljesites ? ` · teljesítés ${sz.teljesites}` : ""}`}
      backHref="/bizonylat/bejovo"
      backLabel="Vissza a bejövő számlákhoz"
      width="max-w-4xl"
    >
      <div className="flex flex-col gap-4">
        {sz.eredetiSzamlaszam && (
          <p className="text-destructive text-sm">
            Ez a(z) {sz.eredetiSzamlaszam} számla módosítása vagy sztornója — könyvelés
            előtt nézd meg, mi került már készletbe.
          </p>
        )}
        {sz.modositok.map((m) => (
          <p key={m.id} className="text-destructive text-sm">
            Ehhez a számlához módosítás vagy sztornó érkezett:{" "}
            <Link href={`/bizonylat/bejovo/${m.id}`} className="underline">
              {m.szamlaszam}
            </Link>
          </p>
        ))}
        <section className="bg-card flex flex-col gap-3 rounded-xl border p-4 text-sm">
          <h2 className="font-semibold">Pénzügy és ÁFA</h2>
          {irhat ? (
            <ActionForm action={penzugyiAdatokAction.bind(null, sz.id)} gomb="Mentés">
              <Field label="Projekt, amelynek a költsége" htmlFor="projektId">
                <NativeSelect
                  id="projektId"
                  name="projektId"
                  defaultValue={sz.projektId ?? ""}
                  placeholder="Nem projekthez tartozik"
                  options={projektek.map((p) => ({
                    value: p.id,
                    label: `${p.azonosito} · ${p.nev}`,
                  }))}
                />
              </Field>
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox name="afaNemLevonhato" defaultChecked={sz.afaNemLevonhato} />
                Az ÁFA-ja nem vonható le (pl. személyautó üzemanyaga, reprezentáció)
              </Label>
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox name="forditottAdozas" defaultChecked={sz.forditottAdozas} />
                Fordított adózású (az ÁFÁ-t mi számítjuk fel, pl. építési-szerelési munka)
              </Label>
            </ActionForm>
          ) : (
            <p>
              {projekt ? `Projekt: ${projekt.azonosito} · ${projekt.nev}. ` : ""}
              {sz.afaNemLevonhato ? "Az ÁFA-ja nem vonható le. " : ""}
              {sz.forditottAdozas ? "Fordított adózású." : ""}
            </p>
          )}
          <p className="text-muted-foreground text-xs">
            A projekthez rendelt számla a projekt költségei között és a cash flow
            projektnézetében jelenik meg. Az ÁFA-jelölések csak a pénzügyi ÁFA-becslést
            módosítják.
          </p>
        </section>
        {(sz.eloleg || sz.elolegek.length > 0 || irhat) && (
          <section className="bg-card flex flex-col gap-2 rounded-xl border p-4 text-sm">
            <h2 className="flex items-center gap-2 font-semibold">
              Előleg {sz.eloleg && <Badge variant="info">Előleg számla</Badge>}
            </h2>
            {sz.eloleg ? (
              <p>
                Kifizetett előleg: a pénzmozgás a cash flow-ban megvan, de költségként nem
                számít — a költség a végszámlán jelenik meg teljes áron.{" "}
                {sz.vegszamla ? (
                  <>
                    Levonva ebből a végszámlából:{" "}
                    <Link
                      className="underline"
                      href={`/bizonylat/bejovo/${sz.vegszamla.id}`}
                    >
                      {sz.vegszamla.szamlaszam}
                    </Link>
                    .
                  </>
                ) : (
                  "Még nincs végszámlához kapcsolva (a végszámlán kapcsold hozzá)."
                )}
              </p>
            ) : (
              sz.elolegek.length === 0 && (
                <p className="text-muted-foreground">
                  Nincs levont előleg. Ha a szállító előleget számlázott, jelöld meg az
                  előleg számlát, majd kapcsold ide.
                </p>
              )
            )}
            {sz.elolegek.map((e) => (
              <div
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"
              >
                <span>
                  Levont előleg:{" "}
                  <Link className="underline" href={`/bizonylat/bejovo/${e.id}`}>
                    {e.szamlaszam}
                  </Link>{" "}
                  ({e.kiallitas}
                  {e.brutto !== undefined && `, ${penz(e.brutto, e.penznem)}`}) — a
                  fizetendő összeg ennyivel kevesebb.
                </span>
                {irhat && (
                  <ActionButton
                    variant="ghost"
                    action={elolegKapcsolAction.bind(null, sz.id, e.id, false)}
                  >
                    Levonás visszavonása
                  </ActionButton>
                )}
              </div>
            ))}
            {irhat &&
              !sz.eloleg &&
              sz.levonhatoElolegek.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"
                >
                  <span>
                    Kapcsolatlan előleg ettől a szállítótól:{" "}
                    <Link className="underline" href={`/bizonylat/bejovo/${e.id}`}>
                      {e.szamlaszam}
                    </Link>
                    {e.brutto !== undefined && ` (${penz(e.brutto, e.penznem)})`}
                  </span>
                  <ActionButton
                    action={elolegKapcsolAction.bind(null, sz.id, e.id, true)}
                  >
                    Levonás ebből a számlából
                  </ActionButton>
                </div>
              ))}
            {irhat && sz.elolegek.length === 0 && (
              <div>
                <ActionButton
                  variant="ghost"
                  action={elolegJelolAction.bind(null, sz.id, !sz.eloleg)}
                >
                  {sz.eloleg ? "Mégsem előleg számla" : "Előleg számla ez"}
                </ActionButton>
              </div>
            )}
          </section>
        )}
        {rendszeres && (rendszeres.length > 0 || user.permissions.includes(F.write)) && (
          <section className="bg-card flex flex-col gap-2 rounded-xl border p-4 text-sm">
            <h2 className="flex items-center gap-2 font-semibold">
              Rendszeres tétel{" "}
              {rendszeres.length > 0 && <Badge variant="success">Összekapcsolva</Badge>}
            </h2>
            {rendszeres.map((p) => (
              <p key={p.szabaly.id}>
                <Link
                  className="underline"
                  href={`/penzugy/tetelek?szabaly=${p.szabaly.id}`}
                >
                  {p.szabaly.megnevezes}
                </Link>{" "}
                — a {p.eredetiNap} napi tervet ez a számla váltja ki (
                {penz(p.brutto, sz.penznem)}, terv {penz(p.terv, sz.penznem)}).
              </p>
            ))}
            {rendszeres.length === 0 &&
              sz.sorok.slice(0, 10).map((s, i) => (
                <p key={s.index}>
                  {s.megnevezes} —{" "}
                  <Link
                    className="underline"
                    href={`/penzugy/tetelek?szamla=${sz.id}&sor=${i}`}
                  >
                    Felvétel ismétlődő tételnek
                  </Link>
                </p>
              ))}
          </section>
        )}
        {kapcsoltEszkozok.length > 0 && (
          <p className="text-sm">
            Hozzákapcsolt eszközök (az áruk a számlán szerepel, nem számít kétszer):{" "}
            {kapcsoltEszkozok.map((e, i) => (
              <span key={e.id}>
                {i > 0 && ", "}
                <Link href={`/eszkoz/${e.id}`} className="underline">
                  {e.megnevezes}
                </Link>
              </span>
            ))}
          </p>
        )}
        {sz.sorok.length === 0 && (
          <p className="text-muted-foreground text-sm">A számlán nincs tételsor.</p>
        )}
        {sz.sorok.map((s) => (
          <TetelKartya
            key={`${s.index}-${s.allapot}`}
            szamlaId={sz.id}
            sor={s}
            penznem={sz.penznem}
            // Advance lines are never goods: only the cost mark is offered.
            celok={sz.eloleg ? celok.filter((c) => c === "koltseg") : celok}
            helyek={helyek.map((h) => ({ kod: h.kod, nev: h.nev }))}
          />
        ))}
      </div>
    </FormPage>
  );
}
