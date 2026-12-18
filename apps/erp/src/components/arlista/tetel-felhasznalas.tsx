import Link from "next/link";
import { bizonylatApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS, IGAZOLAS_ALLAPOT_LABELS } from "@erp/bizonylat/client";
import { ertekesitesApi } from "@erp/ertekesites";
import {
  AJANLAT_ALLAPOT_LABELS,
  ERTEKESITES_PERMISSIONS,
  MEGRENDELO_ALLAPOT_LABELS,
} from "@erp/ertekesites/client";

type Sor = {
  id: string;
  azonosito: string;
  partnerNev: string;
  allapot: string;
  createdAt: string;
};

/** Where an árlista item was used: documents with a line linked to it, per read permission. */
export async function TetelFelhasznalas({
  tetelId,
  permissions,
}: {
  tetelId: string;
  permissions: readonly string[];
}) {
  const ajanlat = permissions.includes(ERTEKESITES_PERMISSIONS.ajanlatRead);
  const megrendelo = permissions.includes(ERTEKESITES_PERMISSIONS.megrendeloRead);
  const igazolas = permissions.includes(BIZONYLAT_PERMISSIONS.igazolasRead);
  if (!ajanlat && !megrendelo && !igazolas) return null;
  const [ertekesites, igazolasok] = await Promise.all([
    ajanlat || megrendelo ? ertekesitesApi.tetelFelhasznalas(tetelId) : undefined,
    igazolas ? bizonylatApi.tetelFelhasznalas(tetelId) : [],
  ]);

  const csoportok: Array<{
    cim: string;
    utvonal: string;
    cimkek: Record<string, string>;
    sorok: Sor[];
  }> = [
    {
      cim: "Ajánlatok",
      utvonal: "/ertekesites/ajanlatok",
      cimkek: AJANLAT_ALLAPOT_LABELS,
      sorok: ajanlat ? (ertekesites?.ajanlatok ?? []) : [],
    },
    {
      cim: "Megrendelőlapok",
      utvonal: "/ertekesites/megrendelok",
      cimkek: MEGRENDELO_ALLAPOT_LABELS,
      sorok: megrendelo ? (ertekesites?.megrendelok ?? []) : [],
    },
    {
      cim: "Teljesítésigazolások",
      utvonal: "/bizonylat/igazolasok",
      cimkek: IGAZOLAS_ALLAPOT_LABELS,
      sorok: igazolasok,
    },
  ].filter((c) => c.sorok.length > 0);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Felhasználás</h2>
      {csoportok.length === 0 && (
        <p className="text-muted-foreground text-sm">
          A tétel még egyetlen bizonylaton sem szerepel.
        </p>
      )}
      {csoportok.map((c) => (
        <div key={c.cim}>
          <h3 className="text-sm font-medium">{c.cim}</h3>
          <ul className="text-sm">
            {c.sorok.map((s) => (
              <li key={s.id}>
                <Link href={`${c.utvonal}/${s.id}`} className="underline">
                  {s.azonosito}
                </Link>
                <span className="text-muted-foreground">
                  {" "}
                  · {s.partnerNev} · {c.cimkek[s.allapot] ?? s.allapot} ·{" "}
                  {new Date(s.createdAt).toLocaleDateString("hu-HU")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
