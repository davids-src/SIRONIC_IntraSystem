/**
 * Pure month calendar of a calculated cash flow: money in and out per day and the balance
 * that should be on the account at the end of the day. Future days use the forecast (an
 * overdue unpaid item counts on the start day), past days the recorded payments only.
 */
import { napHozzaad } from "@erp/penzugy/client";
import type { Cashflow, Mozgas } from "./cashflow";

export type NaptarNap = {
  nap: string;
  /** Before the forecast starts: only recorded payments. */
  mult: boolean;
  be: number;
  ki: number;
  /** Unanswered offers expected that day — never in the balance. */
  fuggo: number;
  /** Expected (or calculated) closing balance; `null` when unknown. */
  zaro: number | null;
  tone?: "danger" | "warning";
  tetelek: Array<Mozgas & { hatas: string }>;
};

export type NaptarHonap = {
  honap: string;
  penznem: string;
  /** The month's days, Monday-aligned: `null` pads the first and last week. */
  racs: Array<NaptarNap | null>;
  napok: NaptarNap[];
  elozo?: string;
  kovetkezo?: string;
};

const kerek = (n: number) => Math.round(n * 100) / 100;
const elojeles = (m: Pick<Mozgas, "irany" | "osszeg">) =>
  m.irany === "bevetel" ? m.osszeg : -m.osszeg;

export const honapEltol = (honap: string, n: number) => {
  const d = new Date(
    Date.UTC(Number(honap.slice(0, 4)), Number(honap.slice(5, 7)) - 1 + n, 1),
  );
  return d.toISOString().slice(0, 7);
};

/** Months the calendar may show: a year back, up to the forecast horizon. */
export function naptarHatarok(c: Pick<Cashflow, "indulas" | "honapok">) {
  return {
    elso: honapEltol(c.indulas.slice(0, 7), -12),
    utolso: c.honapok.at(-1)!.kezdet.slice(0, 7),
  };
}

export function naptarHonap(
  c: Pick<
    Cashflow,
    "indulas" | "hetek" | "honapok" | "penznemek" | "tetelek" | "mozgasok"
  >,
  honap: string,
  penznem: string,
  biztonsagiMinimum = 0,
): NaptarHonap {
  const p = c.penznemek.find((x) => x.penznem === penznem);
  const elso = c.hetek[0]!.kezdet;
  const nyito = p?.hetek[0]?.nyito ?? 0;
  const tetelek = c.tetelek.filter((t) => t.penznem === penznem);
  const fizetett = c.mozgasok.filter((m) => m.penznem === penznem && m.fizetve);
  const alap = p?.alap;
  const min = penznem === "HUF" ? biztonsagiMinimum : 0;

  const kezdet = `${honap}-01`;
  const vege = napHozzaad(`${honapEltol(honap, 1)}-01`, -1);
  const napok: NaptarNap[] = [];
  for (let nap = kezdet; nap <= vege; nap = napHozzaad(nap, 1)) {
    const mult = nap < elso;
    const sajat = mult
      ? fizetett.filter((m) => m.nap === nap).map((m) => ({ ...m, hatas: m.nap }))
      : tetelek.filter((t) => t.hatas === nap);
    const benne = sajat.filter((t) => !t.fuggoben);
    let zaro: number | null;
    if (!mult) {
      zaro = kerek(
        tetelek
          .filter((t) => !t.fuggoben && t.hatas <= nap)
          .reduce((o, t) => o + elojeles(t), nyito),
      );
    } else if (alap && nap >= alap.nap) {
      zaro = kerek(
        fizetett
          .filter((m) => m.nap > alap.nap && m.nap <= nap)
          .reduce((o, m) => o + elojeles(m), alap.osszeg),
      );
    } else zaro = null;
    napok.push({
      nap,
      mult,
      be: kerek(
        benne.filter((t) => t.irany === "bevetel").reduce((o, t) => o + t.osszeg, 0),
      ),
      ki: kerek(
        benne.filter((t) => t.irany === "kiadas").reduce((o, t) => o + t.osszeg, 0),
      ),
      fuggo: kerek(sajat.filter((t) => t.fuggoben).reduce((o, t) => o + t.osszeg, 0)),
      zaro,
      tone:
        zaro === null
          ? undefined
          : zaro < 0
            ? "danger"
            : zaro < min
              ? "warning"
              : undefined,
      tetelek: sajat,
    });
  }
  const het = (new Date(`${kezdet}T12:00:00Z`).getUTCDay() + 6) % 7;
  const racs: Array<NaptarNap | null> = [...Array<null>(het).fill(null), ...napok];
  while (racs.length % 7) racs.push(null);
  const h = naptarHatarok(c);
  return {
    honap,
    penznem,
    racs,
    napok,
    elozo: honap > h.elso ? honapEltol(honap, -1) : undefined,
    kovetkezo: honap < h.utolso ? honapEltol(honap, 1) : undefined,
  };
}
