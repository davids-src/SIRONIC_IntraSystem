/**
 * Pure: ties incoming invoices to recurring items by billing partner (tax number) and line
 * title. A matched occurrence is no longer forecast — the invoice counts in its place; an
 * unmatched one stays as planned.
 */
import type { CashflowBejovo } from "@erp/bizonylat";
import { elofordulasok, napHozzaad, type Szabaly } from "@erp/penzugy/client";

/** An invoice is expected within this many days after the occurrence. */
export const SZAMLA_TURELEM_NAP = 10;
/** Older gaps are not warned about: earlier invoices may never have been downloaded. */
const HIANY_VISSZA_NAP = 45;

export type Par = {
  szabaly: Szabaly;
  /** Identity of the occurrence the invoice replaces. */
  eredetiNap: string;
  szamla: CashflowBejovo;
  /** The matched part of the invoice (the whole when every line matched). */
  brutto: number;
  netto: number;
  teljes: boolean;
  /** Paid day recorded on the occurrence by hand. */
  fizetve?: string;
  /** Planned amount of the occurrence. */
  terv: number;
};

export type Illesztes = {
  parok: Par[];
  /** By invoice id. */
  szamlankent: Map<string, Par[]>;
  /** Whether an invoice stands in for this occurrence. */
  kivaltva(szabalyId: string, eredetiNap: string): boolean;
};

const kerek = (n: number) => Math.round(n * 100) / 100;
export const egyszerusit = (s: string) =>
  s.toLocaleLowerCase("hu").replace(/\s+/g, " ").trim();
const napok = (a: string, b: string) =>
  Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000));
/** Half of the period: further away belongs to another occurrence. */
const ablak = (s: Szabaly) =>
  s.gyakorisag === "heti" ? Math.floor((7 * s.minden) / 2) : 15 * s.minden + 1;

const figyelt = (s: Szabaly) => s.irany === "kiadas" && Boolean(s.szamlazoAdoszam);

export function ismetlodoIllesztes(
  szabalyok: Szabaly[],
  bejovo: CashflowBejovo[],
): Illesztes {
  // The most specific title claims a line first.
  const sorrend = szabalyok
    .filter(figyelt)
    .sort((a, b) => (b.tetelCim?.length ?? 0) - (a.tetelCim?.length ?? 0));
  const betelt = new Set<string>();
  const parok: Par[] = [];
  const datum = (s: CashflowBejovo) => s.teljesites ?? s.kiallitas;

  for (const szamla of [...bejovo].sort((a, b) => datum(a).localeCompare(datum(b)))) {
    if (szamla.eloleg) continue;
    const sorok = szamla.sorok ?? [];
    const szabad = new Set(sorok.map((_, i) => i));
    let egeszben = false;
    for (const szabaly of sorrend) {
      if (egeszben) break;
      if (
        szabaly.szamlazoAdoszam !== szamla.szallitoAdoszam ||
        szabaly.penznem !== szamla.penznem
      )
        continue;
      const cim = egyszerusit(szabaly.tetelCim ?? "");
      const talalt = [...szabad].filter(
        (i) => !cim || egyszerusit(sorok[i]!.megnevezes).includes(cim),
      );
      // Without lines only an item without a title can match, and takes the whole.
      if (!talalt.length && (cim || sorok.length)) continue;

      const nap = datum(szamla);
      const jeloltek = elofordulasok(szabaly, napHozzaad(nap, ablak(szabaly) + 7))
        .filter((e) => napok(e.eredetiNap, nap) <= ablak(szabaly))
        .sort((a, b) => napok(a.eredetiNap, nap) - napok(b.eredetiNap, nap));
      // Prefer an occurrence without an invoice; a second invoice of a period adds to it.
      const e =
        jeloltek.find((x) => !betelt.has(`${szabaly.id}:${x.eredetiNap}`)) ?? jeloltek[0];
      if (!e) continue;

      const teljes = talalt.length === sorok.length;
      const netto = teljes
        ? szamla.netto
        : kerek(talalt.reduce((o, i) => o + (sorok[i]!.netto ?? 0), 0));
      const brutto = teljes
        ? szamla.brutto
        : kerek(
            talalt.reduce(
              (o, i) => o + (sorok[i]!.netto ?? 0) * (1 + (sorok[i]!.afaKulcs ?? 0)),
              0,
            ),
          );
      for (const i of talalt) szabad.delete(i);
      egeszben = teljes;
      betelt.add(`${szabaly.id}:${e.eredetiNap}`);
      parok.push({
        szabaly,
        eredetiNap: e.eredetiNap,
        szamla,
        brutto,
        netto,
        teljes,
        fizetve: e.fizetve,
        terv: e.osszeg,
      });
    }
  }

  const szamlankent = new Map<string, Par[]>();
  for (const p of parok)
    szamlankent.set(p.szamla.id, [...(szamlankent.get(p.szamla.id) ?? []), p]);
  return {
    parok,
    szamlankent,
    kivaltva: (id, nap) => betelt.has(`${id}:${nap}`),
  };
}

/** The part of `maradek` a matched share takes: never more than what is left. */
export function parResz(maradek: number, resz: number, teljes: boolean): number {
  if (teljes || Math.abs(resz) >= Math.abs(maradek)) return maradek;
  return kerek(resz);
}

/** Recent occurrences of watched items whose invoice has not arrived. */
export function hianyzoSzamlak(szabalyok: Szabaly[], illesztes: Illesztes, ma: string) {
  const tol = napHozzaad(ma, -HIANY_VISSZA_NAP);
  const ig = napHozzaad(ma, -SZAMLA_TURELEM_NAP);
  return szabalyok.filter(figyelt).flatMap((szabaly) =>
    elofordulasok(szabaly, ig)
      .filter((e) => e.nap >= tol && !illesztes.kivaltva(szabaly.id, e.eredetiNap))
      .map((e) => ({ szabaly, ...e })),
  );
}

const HONAP =
  /(janu[aá]r|febru[aá]r|m[aá]rcius|[aá]prilis|m[aá]jus|j[uú]nius|j[uú]lius|augusztus|szeptember|okt[oó]ber|november|december)/i;

/** The stable part of a line title: without the period that changes every time. */
export function cimToredek(megnevezes: string): string {
  const vege = [/\b(19|20)\d{2}\b/, HONAP, /\b\d{1,2}[./]\d{1,2}\b/]
    .map((r) => megnevezes.search(r))
    .filter((i) => i > 2);
  const t = vege.length ? megnevezes.slice(0, Math.min(...vege)) : megnevezes;
  return t.replace(/[\s\-–(:,/]+$/, "").trim() || megnevezes.trim();
}
