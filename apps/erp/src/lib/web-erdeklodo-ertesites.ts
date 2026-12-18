/**
 * "New lead from a website" notification. A fresh web lead has no felelős yet, so everyone who may
 * work leads (`partner:erdeklodo:write`) is told. Best-effort: the lead is already stored.
 */
import { partnerApi } from "@erp/partner";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { felhasznalokJoggal } from "./esemeny-figyelok";
import { kuldErtesitesek } from "./feladat-kapcsolat";

export async function ertesitWebesErdeklodo(erdeklodoId: string): Promise<void> {
  try {
    const e = await partnerApi.getErdeklodo(erdeklodoId);
    if (!e) return;
    const cimzettek = await felhasznalokJoggal(PARTNER_PERMISSIONS.erdeklodoWrite);
    await kuldErtesitesek([
      {
        userIds: cimzettek.map((u) => u.id),
        title: `Új webes érdeklődő: ${e.cegNev}`.slice(0, 120),
        body: [e.azonosito, e.uzletiEgyseg, e.forras].filter(Boolean).join(" · "),
        url: `/partner/erdeklodok/${e.id}`,
      },
    ]);
  } catch (error) {
    console.error("[web-leads] notification failed", error);
  }
}
