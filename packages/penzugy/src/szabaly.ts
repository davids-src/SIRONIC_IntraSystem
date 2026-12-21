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
  /** Tax number of the billing supplier: its invoices stand in for the occurrences. */
  szamlazoAdoszam?: string;
  /** Part of the invoice line title; empty = every line of that supplier. */
  tetelCim?: string;
  /** VAT rate inside the gross amount, to net it for the profit report; none = no VAT. */
  afaKulcs?: number;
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

/** Easter Sunday of a year (anonymous Gregorian algorithm). */
function husvet(ev: number): string {
  const a = ev % 19;
  const b = Math.floor(ev / 100);
  const c = ev % 100;
  const h =
    (19 * a +
      b -
      Math.floor(b / 4) -
      Math.floor((b - Math.floor((8 * b + 13) / 25)) / 3) +
      15) %
    30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const honap = Math.floor((h + l - 7 * m + 114) / 31);
  const nap = ((h + l - 7 * m + 114) % 31) + 1;
  return szoveg(new Date(Date.UTC(ev, honap - 1, nap, 12)));
}

const FIX_UNNEPEK = [
  "01-01",
  "03-15",
  "05-01",
  "08-20",
  "10-23",
  "11-01",
  "12-24",
  "12-25",
  "12-26",
];

/**
 * Hungarian public holidays (Mt. 102. §): the fixed days plus Good Friday, Easter Monday and
 * Whit Monday. Swapped working Saturdays (government decree, year by year) are not known here.
 */
export function unnepnap(nap: string): boolean {
  if (FIX_UNNEPEK.includes(nap.slice(5))) return true;
  const h = husvet(Number(nap.slice(0, 4)));
  return [napHozzaad(h, -2), napHozzaad(h, 1), napHozzaad(h, 50)].includes(nap);
}

/** The day itself if it is a working day, else the next working day. */
export function munkanap(nap: string): string {
  let n = nap;
  for (;;) {
    const d = napbol(n).getUTCDay();
    if (d !== 0 && d !== 6 && !unnepnap(n)) return n;
    n = napHozzaad(n, 1);
  }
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
