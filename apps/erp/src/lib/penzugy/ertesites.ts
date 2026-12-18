/** Sends the new finance warnings, once each. Called by the scheduled job. */
import { penzugyApi } from "@erp/penzugy";
import { PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import type { Figyelmeztetes } from "./figyelmeztetesek";

export type PenzugyErtesitoFuggosegek = {
  figyelmeztetesek(): Promise<Figyelmeztetes[]>;
  /** Users who may see the finances. */
  jogosultak(): Promise<string[]>;
  kuld(
    userIds: string[],
    uzenet: { title: string; body: string; url: string },
  ): Promise<void>;
};

async function alap(): Promise<PenzugyErtesitoFuggosegek> {
  // Loaded on demand, so the tests do not pull in mail and push.
  const [{ betoltCashflow }, { felhasznalokJoggal }, { jelzesKuld }] = await Promise.all([
    import("./betolt"),
    import("../esemeny-figyelok"),
    import("../jelzes"),
  ]);
  return {
    figyelmeztetesek: async () => (await betoltCashflow()).figyelmeztetesek,
    jogosultak: async () => (await felhasznalokJoggal(P.read)).map((u) => u.id),
    kuld: async (userIds, uzenet) => {
      await jelzesKuld(userIds, uzenet);
    },
  };
}

export async function ertesitPenzugy(
  fuggosegek?: PenzugyErtesitoFuggosegek,
): Promise<{ uj: number; cimzett: number }> {
  const d = fuggosegek ?? (await alap());
  const [lista, jogosultak, beallitas] = await Promise.all([
    d.figyelmeztetesek(),
    d.jogosultak(),
    penzugyApi.getBeallitas(),
  ]);
  // Balances are confidential: a picked recipient without the permission gets nothing.
  const valasztott = jogosultak.filter((id) => beallitas.cimzettIds.includes(id));
  const cimzettek = beallitas.cimzettIds.length ? valasztott : jogosultak;
  // Without a recipient nothing is marked, so it goes out once there is one.
  if (cimzettek.length === 0) return { uj: 0, cimzett: 0 };

  const uj = new Set(await penzugyApi.ujJelzesek(lista.map((f) => f.kulcs)));
  const ujak = lista.filter((f) => uj.has(f.kulcs));
  if (ujak.length > 0) {
    const egy = ujak.length === 1;
    await d.kuld(cimzettek, {
      title: (egy ? ujak[0]!.cim : `${ujak.length} új pénzügyi figyelmeztetés`).slice(
        0,
        120,
      ),
      body: egy
        ? ujak[0]!.szoveg
        : ujak
            .slice(0, 5)
            .map((f) => f.cim)
            .join(" · "),
      url: egy ? ujak[0]!.href : "/penzugy",
    });
  }
  return { uj: ujak.length, cimzett: cimzettek.length };
}
