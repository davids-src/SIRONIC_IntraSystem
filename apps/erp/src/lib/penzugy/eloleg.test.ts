import { describe, expect, it } from "vitest";
import type { CashflowBejovo } from "@erp/bizonylat";
import { cashflowSzamitas } from "./cashflow";
import { eredmenyTetelek } from "./eredmeny";
import { elolegLevonas, nyitottElolegek } from "./eloleg";

const most = new Date("2027-03-20T10:00:00Z");
const szamla = (o: Partial<CashflowBejovo>): CashflowBejovo => ({
  id: "v1",
  szamlaszam: "V-1",
  szallitoNev: "Nagyker",
  penznem: "HUF",
  brutto: 1_270_000,
  afa: 270_000,
  netto: 1_000_000,
  kiallitas: "2027-03-10",
  keszlet: false,
  afaNemLevonhato: false,
  forditottAdozas: false,
  eszkozNetto: 0,
  ...o,
});
const eloleg = szamla({
  id: "e1",
  szamlaszam: "E-1",
  brutto: 508_000,
  afa: 108_000,
  netto: 400_000,
  kiallitas: "2027-02-01",
  eloleg: true,
});
const vegso = szamla({ elolegIdk: ["e1"] });

const cf = (bejovo: CashflowBejovo[]) =>
  cashflowSzamitas({
    ajanlatok: [],
    projektek: [],
    szamlak: [],
    utemezesek: [],
    most,
    bejovo,
  }).mozgasok.filter((m) => m.fajta === "bejovo");
const koltseg = (bejovo: CashflowBejovo[]) =>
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
  }).koltseg;

describe("előleg", () => {
  it("cash flow: two payments, the final only for the remainder", () => {
    const m = cf([eloleg, vegso]);
    expect(m.map((x) => [x.megnevezes, x.osszeg])).toEqual([
      ["E-1 · előleg", 508_000],
      ["V-1 · végszámla (előleg levonva)", 762_000],
    ]);
    expect(m.reduce((o, x) => o + x.osszeg, 0)).toBe(1_270_000);
  });
  it("profit: the cost counts once, from the final invoice at full price", () => {
    const k = koltseg([eloleg, vegso]);
    expect(k).toHaveLength(1);
    expect(k[0]!.osszeg).toBe(1_000_000);
  });
  it("final without advance is unchanged", () => {
    const v = szamla({});
    expect(elolegLevonas([v])[0]).toBe(v);
    expect(cf([v])[0]!.osszeg).toBe(1_270_000);
    expect(koltseg([v])[0]!.osszeg).toBe(1_000_000);
  });
  it("unlinked advance: a payment, no cost, listed as open", () => {
    expect(cf([eloleg])[0]!.osszeg).toBe(508_000);
    expect(koltseg([eloleg])).toHaveLength(0);
    expect(nyitottElolegek([eloleg])).toHaveLength(1);
    expect(nyitottElolegek([eloleg, vegso])).toHaveLength(0);
  });
  it("cancelled advance (not in the list): the final pays in full again", () => {
    expect(cf([vegso])[0]!.osszeg).toBe(1_270_000);
  });
  it("reduces the VAT already deducted with the advance", () => {
    expect(elolegLevonas([eloleg, vegso])[1]!.afa).toBe(162_000);
  });
  it("never goes below zero and ignores another currency", () => {
    const nagy = szamla({ brutto: 100, afa: 20, elolegIdk: ["e1"] });
    expect(elolegLevonas([eloleg, nagy])[1]!.brutto).toBe(0);
    expect(elolegLevonas([{ ...eloleg, penznem: "EUR" }, vegso])[1]!.brutto).toBe(
      1_270_000,
    );
  });

  describe("végszámla with a negative advance line (total = remainder)", () => {
    const maradek = szamla({
      brutto: 762_000,
      afa: 162_000,
      netto: 600_000,
      levontNetto: 400_000,
      elolegIdk: ["e1"],
    });

    it("cash flow takes the total as it is", () => {
      expect(cf([eloleg, maradek]).map((x) => x.osszeg)).toEqual([508_000, 762_000]);
    });
    it("profit adds the advance back: the full price, once", () => {
      expect(koltseg([eloleg, maradek]).map((k) => k.osszeg)).toEqual([1_000_000]);
    });
    it("tools count as Eszközbeszerzés at full price, the advance payment too", () => {
      const v = { ...maradek, eszkozNetto: 1_000_000 };
      expect(koltseg([eloleg, v]).map((k) => [k.csoport, k.osszeg])).toEqual([
        ["eszkoz", 1_000_000],
      ]);
      expect(cf([eloleg, v]).map((x) => [x.kategoria, x.osszeg])).toEqual([
        ["eszkoz", 508_000],
        ["eszkoz", 762_000],
      ]);
    });
    it("labels both payments", () => {
      expect(cf([eloleg, maradek]).map((x) => x.megnevezes)).toEqual([
        "E-1 · előleg",
        "V-1 · végszámla (előleg levonva)",
      ]);
    });
  });
});
