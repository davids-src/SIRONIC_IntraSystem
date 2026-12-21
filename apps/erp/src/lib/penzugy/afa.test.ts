import { describe, expect, it } from "vitest";
import type { CashflowBejovo, CashflowSzamla } from "@erp/bizonylat";
import type { ProjektKoltsegSor } from "@erp/projekt";
import { ALAP_BEALLITAS } from "@erp/penzugy/client";
import { afaBecsles, cashflowSzamitas } from "./cashflow";
import { lehetsegesDuplikatumok } from "./duplikatum";

const szamla = (o: Partial<CashflowSzamla>): CashflowSzamla => ({
  id: "s1",
  azonosito: "SZ-1",
  partnerNev: "Acme",
  penznem: "HUF",
  osszeg: 1270,
  netto: 1000,
  piszkozat: false,
  kiallitva: "2027-02-02T10:00:00Z",
  ...o,
});
const bejovo = (o: Partial<CashflowBejovo>): CashflowBejovo => ({
  id: "n1",
  szamlaszam: "B-1",
  szallitoNev: "Nagyker",
  penznem: "HUF",
  brutto: 1270,
  afa: 270,
  netto: 1000,
  kiallitas: "2027-01-10",
  keszlet: false,
  afaNemLevonhato: false,
  eszkozNetto: 0,
  forditottAdozas: false,
  ...o,
});
const havi = { ...ALAP_BEALLITAS, afaIdoszak: "havi" as const };

describe("VAT estimate", () => {
  it("puts our invoice in the period of its performance day, not the issue day", () => {
    const [a] = afaBecsles([szamla({ teljesites: "2027-01-28T10:00:00Z" })], [], havi);
    expect(a).toMatchObject({ idoszak: "2027-01-01", fizetendo: 270 });
  });

  it("carries a credit to the next period instead of dropping it", () => {
    const r = afaBecsles(
      [szamla({ kiallitva: "2027-02-10T10:00:00Z" })],
      [bejovo({ afa: 400, kiallitas: "2027-01-10" })],
      havi,
    );
    expect(r.map((a) => [a.idoszak, a.fizetendo, a.atvitel])).toEqual([
      ["2027-01-01", 0, 400],
      ["2027-02-01", 0, 130],
    ]);
  });

  it("deducts nothing for a non-deductible invoice and nets out reverse charge", () => {
    const [nem] = afaBecsles([], [bejovo({ afaNemLevonhato: true })], havi);
    expect(nem).toMatchObject({ levonhato: 0, fizetendo: 0, atvitel: 0 });
    const [ford] = afaBecsles(
      [],
      [bejovo({ afa: 0, brutto: 1000, forditottAdozas: true })],
      havi,
    );
    expect(ford).toMatchObject({ fizetendoAfa: 270, levonhato: 270, fizetendo: 0 });
    const [mindketto] = afaBecsles(
      [],
      [bejovo({ afa: 0, forditottAdozas: true, afaNemLevonhato: true })],
      havi,
    );
    expect(mindketto).toMatchObject({ fizetendo: 270 });
  });

  it("uses the supplier invoice's performance day and the yearly due date", () => {
    const r = afaBecsles(
      [szamla({ kiallitva: "2027-03-01T10:00:00Z" })],
      [bejovo({ kiallitas: "2027-01-03", teljesites: "2026-12-20" })],
      { ...havi, afaIdoszak: "eves" },
    );
    expect(r.map((a) => [a.idoszak, a.fizetendo, a.atvitel, a.esedekes])).toEqual([
      ["2026-01-01", 0, 270, "2027-02-25"],
      ["2027-01-01", 0, 0, "2028-02-25"],
    ]);
  });
});

describe("project expenses", () => {
  const koltseg = (o: Partial<ProjektKoltsegSor>): ProjektKoltsegSor => ({
    id: "k1",
    projektId: "p1",
    tipus: "uzemanyag",
    leiras: "Tankolás",
    osszeg: 10_000,
    afaKulcs: 27,
    penznem: "HUF",
    nap: "2027-01-12",
    ...o,
  });
  const run = (koltsegek: ProjektKoltsegSor[], bejovoLista: CashflowBejovo[] = []) =>
    cashflowSzamitas({
      ajanlatok: [],
      projektek: [],
      szamlak: [],
      utemezesek: [],
      koltsegek,
      bejovo: bejovoLista,
      beallitas: { ...havi, afaIdoszak: "nincs" },
      most: new Date("2027-01-06T10:00:00Z"),
    });

  it("counts the gross by its rate and category, unpaid until marked", () => {
    const [m] = run([koltseg({})]).mozgasok;
    expect(m).toMatchObject({ osszeg: 12_700, kategoria: "utazas", fizetve: false });
    const [m5] = run([koltseg({ afaKulcs: 5, fizetve: "2027-01-02" })]).mozgasok;
    expect(m5).toMatchObject({ osszeg: 10_500, fizetve: true, nap: "2027-01-02" });
  });

  it("marks an older record as assumed: 27 % and paid on its day", () => {
    const [m] = run([
      koltseg({ afaKulcs: undefined, nap: "2027-01-02", tipus: "anyag" }),
    ]).mozgasok;
    expect(m).toMatchObject({
      osszeg: 12_700,
      kategoria: "anyag",
      fizetve: true,
      feltetelezett: true,
    });
  });

  it("puts a supplier invoice assigned to a project on that project", () => {
    const [m] = run([], [bejovo({ projektId: "p9" })]).mozgasok;
    expect(m).toMatchObject({ fajta: "bejovo", projektId: "p9" });
  });

  it("offers a matching invoice as a possible duplicate, once linked no more", () => {
    const k = koltseg({ tipus: "anyag", nap: "2027-01-12" });
    const s = bejovo({ brutto: 12_700, netto: 10_000, kiallitas: "2027-01-15" });
    const tavoli = bejovo({ id: "n2", brutto: 12_700, kiallitas: "2027-03-15" });
    expect(lehetsegesDuplikatumok([k], [tavoli, s], []).map((d) => d.szamla.id)).toEqual([
      "n1",
    ]);
    expect(
      lehetsegesDuplikatumok(
        [k],
        [s],
        [{ projektKoltsegId: "k1", bejovoSzamlaId: "n1" }],
      ),
    ).toEqual([]);
  });
});
