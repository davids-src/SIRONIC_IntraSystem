import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@erp/auth";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P, NAV_MUVELET_LABELS } from "@erp/bizonylat/client";
import { keszletApi } from "@erp/keszlet";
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
  const helyek = celok.includes("keszlet") ? await keszletApi.listRaktarhelyek() : [];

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
