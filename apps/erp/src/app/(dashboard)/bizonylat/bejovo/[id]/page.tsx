import Link from "next/link";
import { notFound } from "next/navigation";
import { hasPermission, requirePermission } from "@erp/auth";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P, NAV_MUVELET_LABELS } from "@erp/bizonylat/client";
import { eszkozApi } from "@erp/eszkoz";
import { keszletApi } from "@erp/keszlet";
import { projektKapcsolatApi } from "@erp/projekt";
import { Checkbox, Label } from "@erp/ui";
import { Field, NativeSelect } from "@/app/(dashboard)/partner/_components/form-ui";
import { ActionForm } from "@/app/(dashboard)/penzugy/_components/urlapok";
import { penzugyiAdatokAction } from "../actions";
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
            celok={celok}
            helyek={helyek.map((h) => ({ kod: h.kod, nev: h.nev }))}
          />
        ))}
      </div>
    </FormPage>
  );
}
