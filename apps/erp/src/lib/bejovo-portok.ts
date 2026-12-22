/**
 * Binds the booking ports of the incoming (NAV) invoices to stock, assets and the price list —
 * `@erp/bizonylat` imports none of them.
 */
import { arlistaApi } from "@erp/arlista";
import {
  BIZONYLAT_PERMISSIONS as B,
  type KonyvelesPortok,
  type SorCel,
} from "@erp/bizonylat/client";
import { eszkozApi } from "@erp/eszkoz";
import {
  BESZERZES_AFA_KULCSOK,
  BESZERZES_ALAP_AFA,
  BESZERZES_PENZNEMEK,
  ESZKOZ_PERMISSIONS as E,
} from "@erp/eszkoz/client";
import { KESZLET_PERMISSIONS as K, keszletApi } from "@erp/keszlet";

async function termek(userId: string, id: string) {
  const t = await arlistaApi.getTermek({ userId, permissions: [] }, id);
  return t && t.tipus === "termek" && !t.archivalt
    ? { nev: t.nev, kod: t.kod, egyseg: t.egyseg }
    : null;
}

export function konyvelesPortok(userId: string): KonyvelesPortok {
  return {
    termek: (id) => termek(userId, id),
    async keszlet(be) {
      const t = await termek(be.actorId, be.termekId);
      if (!t) return { ok: false, message: "Az árlista terméke nem található." };
      const r = await keszletApi.bevetelez(
        [
          {
            arlistaTermekId: be.termekId,
            mennyiseg: be.mennyiseg,
            raktarhelyKod: be.raktarhelyKod,
            termek: t,
            beszerzesiAr: be.egysegarHuf,
            jegyzet: be.jegyzet,
          },
        ],
        { referenceType: "szamla", referenceId: be.referencia },
        be.actorId,
      );
      return r.ok ? { ok: true, cimke: `${t.nev} (${t.kod})` } : r;
    },
    async eszkoz(be) {
      const r = await eszkozApi.createEszkoz(
        {
          megnevezes: be.megnevezes,
          marka: be.marka,
          tipusszam: undefined,
          gyariSzam: undefined,
          jegyzet: be.jegyzet,
          fizikaiAllapot: "uj",
          beszerzes: be.beszerzes
            ? {
                nap: be.beszerzes.nap,
                netto: be.beszerzes.netto,
                afaKulcs: (BESZERZES_AFA_KULCSOK as readonly number[]).includes(
                  be.beszerzes.afaKulcs,
                )
                  ? be.beszerzes.afaKulcs
                  : BESZERZES_ALAP_AFA,
                penznem: (BESZERZES_PENZNEMEK as readonly string[]).includes(
                  be.beszerzes.penznem,
                )
                  ? (be.beszerzes.penznem as (typeof BESZERZES_PENZNEMEK)[number])
                  : "HUF",
                fizetve: be.beszerzes.fizetve,
                bejovoSzamlaId: be.beszerzes.bejovoSzamlaId,
                szamlaszam: be.beszerzes.szamlaszam,
                szallito: be.beszerzes.szallito,
              }
            : undefined,
        },
        be.actorId,
        be.forrasKulcs,
      );
      return r.ok ? { ok: true, id: r.id! } : r;
    },
  };
}

/** Booking targets the user may use: each needs the permission of the module it writes to. */
export function szabadCelok(permissions: readonly string[]): SorCel[] {
  if (!permissions.includes(B.bejovoWrite)) return [];
  return [
    ...(permissions.includes(K.bevetelWrite) ? (["keszlet"] as const) : []),
    ...(permissions.includes(E.write) ? (["eszkoz"] as const) : []),
    "koltseg",
  ];
}
