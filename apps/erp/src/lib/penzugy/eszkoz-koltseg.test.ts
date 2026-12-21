import { describe, expect, it } from "vitest";
import type { CashflowBejovo } from "@erp/bizonylat";
import type { EszkozBeszerzesSor } from "@erp/eszkoz";
import { cashflowSzamitas } from "./cashflow";
import { eredmenyTetelek, type EredmenyBemenet } from "./eredmeny";
import { lehetsegesEszkozDuplikatumok } from "./duplikatum";
import {
  arvaEszkozok,
  eszkozNetto,
  eszkozResz,
  onalloEszkozok,
} from "./eszkoz-koltseg";

const most = new Date("2027-03-20T10:00:00Z");
const szamla = (o: Partial<CashflowBejovo> = {}): CashflowBejovo => ({
  id: "n1",
  szamlaszam: "B-1",
  szallitoNev: "Nagyker",
  penznem: "HUF",
  brutto: 254_000,
  afa: 54_000,
  netto: 200_000,
  kiallitas: "2027-02-02",
  keszlet: false,
  afaNemLevonhato: false,
  forditottAdozas: false,
  eszkozNetto: 0,
  ...o,
});
const eszkoz = (o: Partial<EszkozBeszerzesSor> = {}, b = {}): EszkozBeszerzesSor => ({
  id: "e1",
  megnevezes: "Fúrógép",
  navKonyvelt: false,
  felveve: "2027-02-03",
  beszerzes: { netto: 100_000, afaKulcs: 27, penznem: "HUF", ...b },
  ...o,
});
const cf = (bejovo: CashflowBejovo[], eszkozok: EszkozBeszerzesSor[]) =>
  cashflowSzamitas({
    ajanlatok: [],
    projektek: [],
    szamlak: [],
    utemezesek: [],
    most,
    bejovo,
    eszkozok,
  });
const eredmeny = (bejovo: CashflowBejovo[], eszkozok: EszkozBeszerzesSor[]) =>
  eredmenyTetelek({
    most,
    szamlak: [],
    bejovo,
    koltsegek: [],
    koltsegKapcsolatok: [],
    keziTetelek: [],
    szabalyok: [],
    ajanlatok: [],
    projektek: [],
    eszkozok,
  } satisfies EredmenyBemenet).koltseg;

describe("eszkozResz", () => {
  it("splits proportionally and adds up exactly", () => {
    const r = eszkozResz(100, 3, 1);
    expect(r.eszkoz).toBe(33.33);
    expect(r.egyeb).toBe(66.67);
    expect(r.eszkoz + r.egyeb).toBeCloseTo(100, 10);
  });
  it("gives everything to the asset when it is the whole net", () => {
    expect(eszkozResz(254, 200, 200)).toEqual({ eszkoz: 254, egyeb: 0 });
  });
  it("leaves a credit note or no asset alone", () => {
    expect(eszkozResz(-50, -40, 10)).toEqual({ eszkoz: 0, egyeb: -50 });
    expect(eszkozResz(50, 40, 0)).toEqual({ eszkoz: 0, egyeb: 50 });
  });
});

describe("eszkozNetto", () => {
  it("adds booked lines and linked hand-added assets, capped at the net", () => {
    const s = szamla({ eszkozNetto: 150_000 });
    expect(eszkozNetto(s, [eszkoz({}, { bejovoSzamlaId: "n1" })])).toBe(200_000);
    expect(eszkozNetto(szamla(), [eszkoz({}, { bejovoSzamlaId: "n1" })])).toBe(100_000);
  });
  it("ignores assets booked from the invoice itself (already in the lines)", () => {
    const booked = eszkoz({ navKonyvelt: true }, { bejovoSzamlaId: "n1" });
    expect(eszkozNetto(szamla({ eszkozNetto: 100_000 }), [booked])).toBe(100_000);
  });
});

describe("linked and unlinked hand-added assets", () => {
  it("counts an unlinked asset as its own expense in the cash flow, gross", () => {
    const c = cf([], [eszkoz({}, { nap: "2027-02-03" })]);
    const m = c.mozgasok.filter((x) => x.fajta === "eszkoz");
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({
      kategoria: "eszkoz",
      osszeg: 127_000,
      nap: "2027-02-03",
      href: "/eszkoz/e1",
    });
  });
  it("uses the paid day when there is one", () => {
    const c = cf([], [eszkoz({}, { nap: "2027-02-03", fizetve: "2027-02-10" })]);
    expect(c.mozgasok.find((x) => x.fajta === "eszkoz")).toMatchObject({
      nap: "2027-02-10",
      fizetve: true,
    });
  });
  it("counts a linked asset only through its invoice", () => {
    const s = szamla();
    const e = eszkoz({}, { bejovoSzamlaId: "n1" });
    const c = cf([s], [e]);
    expect(c.mozgasok.filter((x) => x.fajta === "eszkoz")).toHaveLength(0);
    const bej = c.mozgasok.filter((x) => x.fajta === "bejovo");
    expect(bej.map((x) => [x.kategoria, x.osszeg])).toEqual([
      ["eszkoz", 127_000],
      ["szallito", 127_000],
    ]);
    expect(bej.reduce((o, x) => o + x.osszeg, 0)).toBe(254_000);
    expect(eredmeny([s], [e]).reduce((o, x) => o + x.osszeg, 0)).toBe(200_000);
  });
  it("brings the price back as an expense when the invoice is gone, with a warning list", () => {
    const e = eszkoz({}, { bejovoSzamlaId: "storno" });
    expect(onalloEszkozok([e], [szamla()])).toHaveLength(1);
    expect(arvaEszkozok([e], [szamla()])).toHaveLength(1);
    expect(arvaEszkozok([e], [szamla({ id: "storno" })])).toHaveLength(0);
  });
});

describe("mixed invoice", () => {
  it("splits cash flow and profit and the parts add up to the invoice", () => {
    const s = szamla({ eszkozNetto: 50_000 });
    const m = cf([s], []).mozgasok.filter((x) => x.fajta === "bejovo");
    expect(m.find((x) => x.kategoria === "eszkoz")?.osszeg).toBe(63_500);
    expect(m.reduce((o, x) => o + x.osszeg, 0)).toBe(254_000);
    const k = eredmeny([s], []);
    expect(k.find((x) => x.csoport === "eszkoz")?.osszeg).toBe(50_000);
    expect(k.reduce((o, x) => o + x.osszeg, 0)).toBe(200_000);
  });
  it("is one movement and one cost item without assets", () => {
    expect(cf([szamla()], []).mozgasok.filter((x) => x.fajta === "bejovo")).toHaveLength(1);
    expect(eredmeny([szamla()], [])).toHaveLength(1);
  });
});

describe("hand-added asset in the profit report", () => {
  it("counts the net price on the purchase day", () => {
    const k = eredmeny([], [eszkoz({}, { nap: "2027-02-03" })]);
    expect(k).toEqual([{ nap: "2027-02-03", osszeg: 100_000, csoport: "eszkoz" }]);
  });
});

describe("asset vs. invoice duplicates", () => {
  it("finds an unlinked asset with the amount of an invoice", () => {
    const d = lehetsegesEszkozDuplikatumok(
      [eszkoz({}, { nap: "2027-02-05", netto: 200_000 })],
      [szamla()],
    );
    expect(d).toHaveLength(1);
    expect(d[0]!.elteres).toBe(3);
  });
  it("skips linked, booked, far or different-amount assets", () => {
    const s = [szamla()];
    expect(
      lehetsegesEszkozDuplikatumok([eszkoz({}, { netto: 200_000, bejovoSzamlaId: "n1" })], s),
    ).toHaveLength(0);
    expect(
      lehetsegesEszkozDuplikatumok([eszkoz({ navKonyvelt: true }, { netto: 200_000 })], s),
    ).toHaveLength(0);
    expect(
      lehetsegesEszkozDuplikatumok([eszkoz({}, { netto: 200_000, nap: "2027-05-01" })], s),
    ).toHaveLength(0);
    expect(lehetsegesEszkozDuplikatumok([eszkoz({}, { netto: 90_000 })], s)).toHaveLength(0);
  });
});
