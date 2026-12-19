/**
 * Sends the new red health check rows once each (scheduled job): to the record's assignee,
 * else to the finance recipients. Cash flow rows are left to the finance warnings.
 */
import { penzugyApi } from "@erp/penzugy";
import { PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import type { EgeszsegTetel } from "./szabalyok";

export type EgeszsegErtesitoFuggosegek = {
  tetelek(): Promise<EgeszsegTetel[]>;
  /** Users who may see the finances. */
  penzugyesek(): Promise<string[]>;
  kuld(
    userIds: string[],
    uzenet: { title: string; body: string; url: string },
  ): Promise<void>;
};

async function alap(): Promise<EgeszsegErtesitoFuggosegek> {
  const [{ betoltEgeszsegkep }, { felhasznalokJoggal }, { jelzesKuld }] =
    await Promise.all([
      import("./betolt"),
      import("../esemeny-figyelok"),
      import("../jelzes"),
    ]);
  return {
    tetelek: async () => (await betoltEgeszsegkep()).tetelek,
    penzugyesek: async () => (await felhasznalokJoggal(P.read)).map((u) => u.id),
    kuld: async (userIds, uzenet) => {
      await jelzesKuld(userIds, uzenet);
    },
  };
}

export async function ertesitEgeszseg(
  fuggosegek?: EgeszsegErtesitoFuggosegek,
): Promise<{ uj: number; cimzett: number }> {
  const d = fuggosegek ?? (await alap());
  const [lista, penzugyesek, beallitas] = await Promise.all([
    d.tetelek(),
    d.penzugyesek(),
    penzugyApi.getBeallitas(),
  ]);
  const pirosak = lista.filter((t) => t.tone === "danger" && t.modul !== "cashflow");
  const valasztott = penzugyesek.filter((id) => beallitas.cimzettIds.includes(id));
  const tartalek = beallitas.cimzettIds.length ? valasztott : penzugyesek;
  // A row nobody could get stays unmarked, so it goes out once there is a recipient.
  const kuldheto = pirosak.filter((t) => t.felelosId || tartalek.length);

  const uj = new Set(
    await penzugyApi.ujJelzesek(
      kuldheto.map((t) => t.kulcs),
      "eg:",
    ),
  );
  const cimzettenkent = new Map<string, EgeszsegTetel[]>();
  for (const t of kuldheto) {
    if (!uj.has(t.kulcs)) continue;
    for (const id of t.felelosId ? [t.felelosId] : tartalek)
      cimzettenkent.set(id, [...(cimzettenkent.get(id) ?? []), t]);
  }
  for (const [id, sajat] of cimzettenkent) {
    const egy = sajat.length === 1;
    await d.kuld([id], {
      title: (egy ? sajat[0]!.cim : `${sajat.length} új figyelmeztetés`).slice(0, 120),
      body: egy
        ? sajat[0]!.szoveg
        : sajat
            .slice(0, 5)
            .map((t) => t.cim)
            .join(" · "),
      url: egy ? sajat[0]!.href : "/",
    });
  }
  return { uj: uj.size, cimzett: cimzettenkent.size };
}
