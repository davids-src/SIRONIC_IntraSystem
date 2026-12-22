import { describe, expect, it } from "vitest";
import type { CashflowBejovo } from "@erp/bizonylat";
import type { Szabaly } from "@erp/penzugy/client";
import { cashflowSzamitas } from "./cashflow";
import { eredmenyTetelek } from "./eredmeny";
import { cimToredek, hianyzoSzamlak, ismetlodoIllesztes } from "./illesztes";

const most = new Date("2027-03-25T10:00:00Z");
const szabaly: Szabaly = {
  id: "r1",
  irany: "kiadas",
  megnevezes: "Tárhely",
  kategoria: "fix",
  osszeg: 12_700,
  penznem: "HUF",
  kezdet: "2027-01-10",
  gyakorisag: "havi",
  minden: 1,
  szamlazoAdoszam: "111",
  tetelCim: "tárhely",
  kivetelek: [],
};
const szamla = (o: Partial<CashflowBejovo> = {}): CashflowBejovo => ({
  id: "s1",
  szamlaszam: "T-3",
  szallitoNev: "Host Kft.",
  szallitoAdoszam: "111",
  penznem: "HUF",
  brutto: 13_970,
  afa: 2_970,
  netto: 11_000,
  kiallitas: "2027-03-08",
  fizetve: "2027-03-08",
  sorok: [{ megnevezes: "Tárhely díj 2027. március", netto: 11_000, afaKulcs: 0.27 }],
  keszlet: false,
  afaNemLevonhato: false,
  forditottAdozas: false,
  eszkozNetto: 0,
  ...o,
});
const cf = (bejovo: CashflowBejovo[], r = szabaly) =>
  cashflowSzamitas({
    ajanlatok: [],
    projektek: [],
    szamlak: [],
    utemezesek: [],
    most,
    szabalyok: [r],
    bejovo,
  }).mozgasok.filter((m) => m.nap.startsWith("2027-03"));
const koltseg = (bejovo: CashflowBejovo[]) =>
  eredmenyTetelek({
    most,
    szamlak: [],
    bejovo,
    koltsegek: [],
    koltsegKapcsolatok: [],
    keziTetelek: [],
    szabalyok: [szabaly],
    ajanlatok: [],
    projektek: [],
  }).koltseg.filter((k) => k.nap.startsWith("2027-03"));

describe("ismétlődő tétel és számla", () => {
  it("the invoice replaces that month's forecast, with the item's category", () => {
    expect(cf([szamla()]).map((m) => [m.fajta, m.kategoria, m.osszeg])).toEqual([
      ["bejovo", "fix", 13_970],
    ]);
    expect(koltseg([szamla()]).map((k) => [k.csoport, k.osszeg])).toEqual([
      ["fix", 11_000],
    ]);
    const i = ismetlodoIllesztes([szabaly], [szamla()]);
    expect(i.parok[0]).toMatchObject({ eredetiNap: "2027-03-10", terv: 12_700 });
  });

  it("another supplier or title leaves the plan in place", () => {
    for (const o of [{ szallitoAdoszam: "222" }, { penznem: "EUR" }])
      expect(ismetlodoIllesztes([szabaly], [szamla(o)]).parok).toHaveLength(0);
    const mas = szamla({ sorok: [{ megnevezes: "Domain", netto: 11_000 }] });
    expect(cf([mas]).map((m) => m.fajta)).toEqual(["bejovo", "ismetlodo"]);
  });

  it("takes only the matching line of a mixed invoice", () => {
    const vegyes = szamla({
      brutto: 26_670,
      netto: 21_000,
      sorok: [
        { megnevezes: "Tárhely díj", netto: 11_000, afaKulcs: 0.27 },
        { megnevezes: "Egyszeri beállítás", netto: 10_000, afaKulcs: 0.27 },
      ],
    });
    expect(cf([vegyes]).map((m) => [m.kategoria, m.osszeg])).toEqual([
      ["fix", 13_970],
      ["szallito", 12_700],
    ]);
    expect(koltseg([vegyes]).map((k) => [k.csoport, k.osszeg])).toEqual([
      ["fix", 11_000],
      ["szallito", 10_000],
    ]);
  });

  it("warns about a recent occurrence without an invoice, not about old ones", () => {
    const hiany = (b: CashflowBejovo[]) =>
      hianyzoSzamlak([szabaly], ismetlodoIllesztes([szabaly], b), "2027-03-25").map(
        (h) => h.eredetiNap,
      );
    expect(hiany([])).toEqual(["2027-02-10", "2027-03-10"]);
    expect(hiany([szamla()])).toEqual(["2027-02-10"]);
    expect(
      hianyzoSzamlak(
        [{ ...szabaly, szamlazoAdoszam: undefined }],
        ismetlodoIllesztes([], []),
        "2027-03-25",
      ),
    ).toEqual([]);
  });

  it("keeps the stable part of a line title", () => {
    expect(cimToredek("Tárhely díj 2027. március")).toBe("Tárhely díj");
    expect(cimToredek("Előfizetés (január)")).toBe("Előfizetés");
    expect(cimToredek("IP kamera")).toBe("IP kamera");
  });
});
