/** Pure recurrence maths. Days are `YYYY-MM-DD` strings; no time zones involved. */
import type { Gyakorisag, Irany, Kategoria } from "./constants";

export type Kivetel = {
  /** The nominal day of the occurrence (before the weekend shift) — its identity. */
  nap: string;
  kihagyva?: boolean;
  osszeg?: number;
  ujNap?: string;
  fizetve?: string;
};

export type Szabaly = {
  id: string;
  irany: Irany;
  megnevezes: string;
  kategoria: Kategoria;
  osszeg: number;
  penznem: string;
  kezdet: string;
  vege?: string;
  gyakorisag: Gyakorisag;
  /** Every N weeks / months. */
  minden: number;
  /** Monthly only; a day past the end of a month means its last day. */
  napAHonapban?: number;
  projektId?: string;
  kivetelek: Kivetel[];
};

export type Elofordulas = {
  /** Identity of the occurrence. */
  eredetiNap: string;
  /** When the money is expected to move (weekends go to Monday). */
  nap: string;
  osszeg: number;
  fizetve?: string;
};

const napbol = (nap: string) => new Date(`${nap}T12:00:00Z`);
const szoveg = (d: Date) => d.toISOString().slice(0, 10);

export function napHozzaad(nap: string, n: number): string {
  const d = napbol(nap);
  d.setUTCDate(d.getUTCDate() + n);
  return szoveg(d);
}

export function munkanap(nap: string): string {
  const d = napbol(nap).getUTCDay();
  return d === 6 ? napHozzaad(nap, 2) : d === 0 ? napHozzaad(nap, 1) : nap;
}

/** Day `n` of the month `honap` months after January of `ev`, clamped to the month end. */
function havinap(ev: number, honap: number, n: number): string {
  const utolso = new Date(Date.UTC(ev, honap + 1, 0, 12)).getUTCDate();
  return szoveg(new Date(Date.UTC(ev, honap, Math.min(n, utolso), 12)));
}

/** Nominal days of the rule, from its start up to `ig`. */
function nevlegesNapok(s: Szabaly, ig: string): string[] {
  const veg = s.vege && s.vege < ig ? s.vege : ig;
  const lepes = Math.max(1, Math.floor(s.minden));
  const ki: string[] = [];
  if (s.gyakorisag === "heti") {
    for (let n = s.kezdet; n <= veg; n = napHozzaad(n, 7 * lepes)) ki.push(n);
    return ki;
  }
  const kezd = napbol(s.kezdet);
  const nap = s.napAHonapban ?? kezd.getUTCDate();
  // The first occurrence is the first matching day on or after the start.
  let honap = kezd.getUTCMonth();
  if (havinap(kezd.getUTCFullYear(), honap, nap) < s.kezdet) honap++;
  for (let i = 0; ; i += lepes) {
    const n = havinap(kezd.getUTCFullYear(), honap + i, nap);
    if (n > veg) return ki;
    ki.push(n);
  }
}

/** Occurrences whose expected day is not after `ig`, exceptions applied. */
export function elofordulasok(s: Szabaly, ig: string): Elofordulas[] {
  const kivetelek = new Map(s.kivetelek.map((k) => [k.nap, k]));
  // A moved occurrence may come from a nominal day beyond `ig`.
  const meddig = s.kivetelek.reduce(
    (m, k) => (k.ujNap && k.ujNap <= ig && k.nap > m ? k.nap : m),
    ig,
  );
  return nevlegesNapok(s, meddig).flatMap((eredetiNap) => {
    const k = kivetelek.get(eredetiNap);
    if (k?.kihagyva) return [];
    const nap = k?.ujNap ?? munkanap(eredetiNap);
    if (nap > ig) return [];
    return [{ eredetiNap, nap, osszeg: k?.osszeg ?? s.osszeg, fizetve: k?.fizetve }];
  });
}
