import { describe, expect, it } from "vitest";
import { cashflowSzamitas, hetfo, type CashflowBemenet } from "./cashflow";

const most = new Date("2027-01-06T10:00:00Z"); // Wednesday; week 0 starts 2027-01-04

const ajanlat = (o: Partial<CashflowBemenet["ajanlatok"][number]> = {}) => ({
  id: "a1",
  azonosito: "AJ-1",
  cim: "Kamera",
  partnerNev: "Acme",
  allapot: "elfogadva" as const,
  penznem: "HUF",
  letrehozva: "2026-12-01T10:00:00Z",
  elfogadva: "2027-01-04T10:00:00Z",
  netto: 1000,
  brutto: 1270,
  fedezet: 400,
  munkadij: 0,
  ...o,
});
const szamla = (o: Partial<CashflowBemenet["szamlak"][number]> = {}) => ({
  id: "s1",
  azonosito: "SZ-1",
  partnerNev: "Acme",
  penznem: "HUF",
  osszeg: 635,
  piszkozat: false,
  ...o,
});
const run = (o: Partial<CashflowBemenet>) =>
  cashflowSzamitas({
    ajanlatok: [],
    projektek: [],
    szamlak: [],
    utemezesek: [],
    most,
    ...o,
  });
const felekben = {
  forras: "ajanlat" as const,
  forrasId: "a1",
  tetelek: [
    { esedekes: "2027-01-11", osszeg: 635 },
    { esedekes: "2027-02-01", osszeg: 635 },
  ],
};

describe("cashflow", () => {
  it("starts on Monday and covers 13 weeks", () => {
    expect(hetfo("2027-01-10")).toBe("2027-01-04");
    const c = run({});
    expect(c.hetek).toHaveLength(13);
    expect(c.hetek[0]).toEqual({ kezdet: "2027-01-04", vege: "2027-01-10" });
    expect(c.hetek[12]!.vege).toBe("2027-04-04");
  });

  it("puts the instalments on their weeks with the proportional margin", () => {
    const c = run({ ajanlatok: [ajanlat()], utemezesek: [felekben] });
    expect(c.tetelek.map((t) => [t.het, t.osszeg, t.fedezet])).toEqual([
      [1, 635, 200],
      [4, 635, 200],
    ]);
    expect(c.penznemek[0]!.hetek[1]!.varhato).toBe(635);
  });

  it("does not count invoiced money twice", () => {
    const c = run({
      ajanlatok: [ajanlat()],
      utemezesek: [felekben],
      szamlak: [szamla({ ajanlatId: "a1", esedekes: "2027-01-14T00:00:00Z" })],
    });
    expect(c.tetelek.map((t) => [t.fajta, t.osszeg])).toEqual([
      ["szamla", 635],
      ["terv", 635],
    ]);
    expect(c.ajanlatok[0]).toMatchObject({ szamlazva: 635, befolyt: 0 });
  });

  it("takes money marked as paid out of the forecast, on the real day", () => {
    const c = run({
      ajanlatok: [ajanlat()],
      utemezesek: [felekben],
      szamlak: [szamla({ ajanlatId: "a1", kifizetve: "2027-01-05T10:00:00Z" })],
      kifizetesek: [{ forras: "ajanlat", forrasId: "a1", nap: "2026-12-10" }],
    });
    expect(c.utemezetlen).toEqual([]);
    expect(c.mozgasok.map((m) => [m.fajta, m.nap, m.osszeg, m.netto])).toEqual([
      ["beerkezett", "2026-12-10", 635, 500],
      ["beerkezett", "2027-01-05", 635, undefined],
    ]);
    expect(c.mozgasok[0]!.feltetelezett).toBeUndefined();
    expect(c.ajanlatok[0]).toMatchObject({ befolyt: 1270 });
  });

  it("marks a project without an offer as paid with the amount given", () => {
    const c = run({
      projektek: [{ id: "p2", azonosito: "PRJ-2", nev: "Q" }],
      kifizetesek: [
        { forras: "projekt", forrasId: "p2", nap: "2027-01-05", osszeg: 1270 },
      ],
    });
    expect(c.mozgasok).toMatchObject([{ osszeg: 1270, netto: 1000, projektId: "p2" }]);
  });

  it("keeps the estimated part of the expected money apart", () => {
    const c = run({ ajanlatok: [ajanlat()] });
    const het = c.penznemek[0]!.hetek.find((h) => h.varhato > 0)!;
    expect(het.becsult).toBe(1270);
  });

  it("counts closed work without a plan as paid on the day of closing", () => {
    const p = { id: "p1", azonosito: "PRJ-1", nev: "P", ajanlatId: "a1" };
    const egyenlegek = [
      { id: "e", nap: "2027-01-05", penznem: "HUF", osszeg: 5000, elorejelzes: [] },
    ];
    const zarva = (lezarva: string, o: Partial<CashflowBemenet> = {}) =>
      run({
        ajanlatok: [ajanlat()],
        projektek: [{ ...p, lezarva }],
        egyenlegek,
        ...o,
      });
    // Closed before the balance entry: already inside it.
    const regi = zarva("2026-09-26");
    expect(regi.tetelek).toEqual([]);
    expect(regi.penznemek[0]!.maiEgyenleg).toBe(5000);
    expect(regi.ajanlatok[0]!.befolyt).toBe(1270);
    // Closed after it: added to the balance, only for what was not invoiced.
    const uj = zarva("2027-01-06", { szamlak: [szamla({ ajanlatId: "a1" })] });
    expect(uj.mozgasok.filter((m) => m.fizetve).map((m) => [m.nap, m.osszeg])).toEqual([
      ["2027-01-06", 635],
    ]);
    // A payment plan still decides when the money comes.
    const tervvel = zarva("2027-01-06", { utemezesek: [felekben] });
    expect(tervvel.tetelek.map((t) => t.fajta)).toEqual(["terv", "terv"]);
  });

  it("finds the offer of an invoice through the project", () => {
    const c = run({
      ajanlatok: [ajanlat()],
      projektek: [{ id: "p1", azonosito: "PRJ-1", nev: "P", ajanlatId: "a1" }],
      szamlak: [
        szamla({ osszeg: 1270, projektId: "p1", kifizetve: "2027-01-05T00:00:00Z" }),
      ],
    });
    expect(c.tetelek.map((t) => t.fajta)).toEqual(["beerkezett"]);
    expect(c.ajanlatok[0]!.befolyt).toBe(1270);
  });

  it("keeps sent offers apart from the expected total", () => {
    const c = run({
      ajanlatok: [ajanlat({ allapot: "elkuldve", elkuldve: "2027-01-04T10:00:00Z" })],
    });
    const osszes = c.penznemek[0]!.hetek;
    expect(osszes.reduce((s, h) => s + h.varhato, 0)).toBe(0);
    expect(osszes.reduce((s, h) => s + h.fuggo, 0)).toBe(1270);
  });

  it("lists a past estimate as unscheduled and an overdue instalment in week 0", () => {
    const regi = ajanlat({ elfogadva: "2026-10-01T10:00:00Z" });
    expect(run({ ajanlatok: [regi] }).utemezetlen).toMatchObject([{ osszeg: 1270 }]);
    const c = run({
      ajanlatok: [regi],
      utemezesek: [{ ...felekben, tetelek: [{ esedekes: "2026-12-01", osszeg: 1000 }] }],
    });
    expect(c.tetelek).toMatchObject([{ het: 0, lejart: true, osszeg: 1000 }]);
    expect(c.utemezetlen).toMatchObject([{ osszeg: 270 }]);
  });

  it("never mixes currencies and leaves unknown margin empty", () => {
    const c = run({
      szamlak: [
        szamla({ esedekes: "2027-01-07T00:00:00Z" }),
        szamla({ id: "s2", penznem: "EUR", osszeg: 10, esedekes: "2027-01-07" }),
      ],
    });
    expect(c.penznemek.map((p) => p.penznem)).toEqual(["HUF", "EUR"]);
    expect(c.penznemek[0]!.hetek[0]).toMatchObject({
      varhato: 635,
      varhatoFedezet: 0,
      fedezetNelkul: 635,
    });
  });
});
