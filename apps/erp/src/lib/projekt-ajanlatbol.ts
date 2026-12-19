/**
 * Pure: the starting data of a project made from an accepted offer — name, partner,
 * description, business unit, planned hours from the labour lines, materials from the
 * price-list product lines.
 */
import type { AjanlatDetail } from "@erp/ertekesites";

export type AjanlatbolAnyag = {
  arlistaTetelId: string;
  nev: string;
  egyseg: string;
  szukseges: number;
};

export type AjanlatbolProjekt = {
  nev: string;
  partnerId: string;
  partnerNev: string;
  leiras: string;
  kategoria?: string;
  /** Sum of the labour lines given in hours; `undefined` when there are none. */
  tervezettOrak?: number;
  anyagok: AjanlatbolAnyag[];
};

/** Units counted as hours on a labour line. */
const ORA = /^(óra|ora|h|hour|órá?k?)$/i;

export function ajanlatbolProjekt(
  a: Pick<
    AjanlatDetail,
    | "azonosito"
    | "cim"
    | "partnerId"
    | "partnerNev"
    | "megjegyzes"
    | "uzletiEgyseg"
    | "sorok"
  >,
): AjanlatbolProjekt {
  const elo = a.sorok.filter((s) => !s.opcionalis);
  const munka = elo.filter((s) => s.sorTipus === "munkadij" && ORA.test(s.egyseg.trim()));
  const anyagok = new Map<string, AjanlatbolAnyag>();
  for (const s of elo) {
    // A bundle parent bills the bundle; its children are the real materials.
    if (s.sorTipus !== "termek" || !s.arlistaTetelId || s.csomagSzulo) continue;
    const m = anyagok.get(s.arlistaTetelId);
    if (m) m.szukseges += s.mennyiseg;
    else
      anyagok.set(s.arlistaTetelId, {
        arlistaTetelId: s.arlistaTetelId,
        nev: s.leiras,
        egyseg: s.egyseg,
        szukseges: s.mennyiseg,
      });
  }
  return {
    nev: a.cim,
    partnerId: a.partnerId,
    partnerNev: a.partnerNev,
    leiras: [`Ajánlat: ${a.azonosito} — ${a.cim}`, a.megjegyzes]
      .filter(Boolean)
      .join("\n\n"),
    kategoria: a.uzletiEgyseg || undefined,
    tervezettOrak: munka.length
      ? Math.round(munka.reduce((o, s) => o + s.mennyiseg, 0) * 10) / 10
      : undefined,
    anyagok: [...anyagok.values()].filter((m) => m.szukseges > 0),
  };
}
