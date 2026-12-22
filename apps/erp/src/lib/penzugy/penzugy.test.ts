import { describe, expect, it } from "vitest";
import {
  ALAP_BEALLITAS,
  type Egyenleg,
  type KeziTetel,
  type Szabaly,
} from "@erp/penzugy/client";
import { cashflowSzamitas, projektPenzek, type CashflowBemenet } from "./cashflow";
import { figyelmeztetesek } from "./figyelmeztetesek";
import { forrasKpi } from "./forras-kpi";

const most = new Date("2027-01-06T10:00:00Z"); // Wednesday; week 0 starts 2027-01-04
const run = (o: Partial<CashflowBemenet>) =>
  cashflowSzamitas({
    ajanlatok: [],
    projektek: [],
    szamlak: [],
    utemezesek: [],
    most,
    ...o,
  });

const egyenleg = (nap: string, osszeg: number): Egyenleg => ({
  id: nap,
  nap,
  penznem: "HUF",
  osszeg,
  elorejelzes: [],
});
const tetel = (o: Partial<KeziTetel>): KeziTetel => ({
  id: "t1",
  irany: "kiadas",
  megnevezes: "Anyagelőleg",
  kategoria: "anyag",
  osszeg: 100,
  penznem: "HUF",
  esedekes: "2027-01-12",
  ...o,
});
const ber: Szabaly = {
  id: "b",
  irany: "kiadas",
  megnevezes: "Bér",
  kategoria: "ber",
  osszeg: 800_000,
  penznem: "HUF",
  kezdet: "2026-11-01",
  gyakorisag: "havi",
  minden: 1,
  napAHonapban: 10,
  kivetelek: [],
};
const ajanlat = {
  id: "a1",
  azonosito: "AJ-1",
  cim: "Kamera",
  partnerNev: "Acme",
  allapot: "elfogadva" as const,
  penznem: "HUF",
  letrehozva: "2027-01-02T10:00:00Z",
  elfogadva: "2027-01-05T10:00:00Z",
  netto: 2_000_000,
  brutto: 2_540_000,
  fedezet: 800_000,
  munkadij: 0,
};

/** Balance 1 000 000, offer paid 30–40–30, salary on the 10th, a material advance. */
const pelda: Partial<CashflowBemenet> = {
  egyenlegek: [egyenleg("2027-01-01", 1_000_000)],
  ajanlatok: [ajanlat],
  projektek: [
    {
      id: "p1",
      azonosito: "PRJ-1",
      nev: "Kamera",
      ajanlatId: "a1",
      hatarido: "2027-03-01",
      fazisok: [{ id: "f1", nev: "Kábelezés", hatarido: "2027-02-01" }],
    },
  ],
  utemezesek: [
    {
      forras: "ajanlat",
      forrasId: "a1",
      tetelek: [
        { tipus: "eloleg", napok: 8, osszeg: 762_000 },
        { tipus: "fazis", fazisId: "f1", napok: 7, osszeg: 1_016_000 },
        { tipus: "teljesites", napok: 30, osszeg: 762_000 },
      ],
    },
  ],
  szabalyok: [ber],
  keziTetelek: [tetel({ osszeg: 1_500_000, projektId: "p1" })],
};

describe("balance forecast", () => {
  it("chains opening and closing balances and dates the instalments by their events", () => {
    const c = run(pelda);
    const terv = c.tetelek.filter((t) => t.fajta === "terv");
    expect(terv.map((t) => [t.nap, t.kategoria, t.osszeg])).toEqual([
      ["2027-01-13", "eloleg", 762_000],
      ["2027-02-08", "reszfizetes", 1_016_000],
      ["2027-03-31", "teljesites", 762_000],
    ]);
    const hetek = c.penznemek[0]!.hetek;
    expect(hetek[0]).toMatchObject({ nyito: 1_000_000, kiadas: 0, zaro: 1_000_000 });
    // 10 January is a Sunday: the salary goes out on Monday the 11th.
    expect(hetek[1]).toMatchObject({
      nyito: 1_000_000,
      varhato: 762_000,
      kiadas: 2_300_000,
      zaro: -538_000,
    });
    // The salary of November and December is already inside the balance.
    expect(c.tetelek.filter((t) => t.fajta === "ismetlodo")[0]!.nap).toBe("2027-01-11");
  });

  it("warns about the shortfall with its causes, and about nothing else twice", () => {
    const lista = figyelmeztetesek(run(pelda), 0);
    const hiany = lista.filter((f) => f.kulcs.startsWith("hiany:"));
    expect(hiany).toHaveLength(1);
    expect(hiany[0]).toMatchObject({ tone: "danger", kulcs: "hiany:HUF:2027-01-11" });
    expect(hiany[0]!.szoveg).toContain("Anyagelőleg");
    expect(new Set(lista.map((f) => f.kulcs)).size).toBe(lista.length);
  });

  it("warns below the safety minimum even without a shortfall", () => {
    const c = run({
      egyenlegek: [egyenleg("2027-01-05", 500)],
      keziTetelek: [tetel({ osszeg: 200 })],
    });
    expect(figyelmeztetesek(c, 400).map((f) => f.kulcs.split(":")[0])).toEqual([
      "minimum",
    ]);
  });

  it("counts only money moving after the latest balance entry", () => {
    const c = run({
      egyenlegek: [egyenleg("2027-01-01", 100), egyenleg("2027-01-05", 1000)],
      keziTetelek: [
        tetel({ id: "a", esedekes: "2027-01-04", fizetve: "2027-01-04" }),
        tetel({ id: "b", esedekes: "2027-01-06", fizetve: "2027-01-06", osszeg: 30 }),
        tetel({ id: "c", esedekes: "2027-01-05", osszeg: 7 }),
      ],
    });
    const p = c.penznemek[0]!;
    expect(p.maiEgyenleg).toBe(970);
    expect(p.hetek[0]).toMatchObject({ nyito: 1000, kiadas: 37, zaro: 963 });
    // Unpaid and past: still to be paid, shown as overdue.
    expect(c.tetelek.find((t) => t.osszeg === 7)).toMatchObject({
      lejart: true,
      hatas: "2027-01-06",
      het: 0,
    });
  });

  it("starts from a future 1 January balance", () => {
    const c = run({
      most: new Date("2026-12-19T10:00:00Z"),
      egyenlegek: [egyenleg("2027-01-01", 5000)],
      szabalyok: [ber],
    });
    expect(c.indulas).toBe("2027-01-01");
    expect(c.hetek[0]!.kezdet).toBe("2026-12-28");
    expect(c.tetelek[0]!.nap).toBe("2027-01-11");
    expect(c.penznemek[0]!.maiEgyenleg).toBe(5000);
  });

  it("keeps the months consistent with the weeks", () => {
    const p = run(pelda).penznemek[0]!;
    expect(p.honapok).toHaveLength(12);
    expect(p.honapok[0]!.nyito).toBe(1_000_000);
    expect(p.honapok[11]!.zaro).toBe(p.napok.at(-1)!.egyenleg);
  });

  it("does not count a slipped phase as expected money", () => {
    const c = run({
      ...pelda,
      most: new Date("2027-02-10T10:00:00Z"),
      egyenlegek: [egyenleg("2027-02-09", 0)],
    });
    expect(c.tetelek.some((t) => t.kategoria === "reszfizetes")).toBe(false);
    expect(c.utemezetlen).toMatchObject([{ osszeg: 1_016_000 }]);
  });
});

describe("double counting", () => {
  const bejovo = {
    id: "n1",
    szamlaszam: "B-1",
    szallitoNev: "Nagyker",
    penznem: "HUF",
    brutto: 127,
    afa: 27,
    netto: 100,
    kiallitas: "2027-01-05",
    hatarido: "2027-01-20",
    keszlet: true,
    afaNemLevonhato: false,
    eszkozNetto: 0,
    forditottAdozas: false,
  };
  const koltseg = {
    id: "k1",
    projektId: "p1",
    tipus: "anyag" as const,
    leiras: "Kábel",
    osszeg: 100,
    penznem: "HUF",
    nap: "2027-01-05",
  };

  it("replaces a linked item and project expense with the supplier invoice", () => {
    const c = run({
      beallitas: { ...ALAP_BEALLITAS, afaIdoszak: "nincs" },
      bejovo: [bejovo],
      keziTetelek: [tetel({ bejovoSzamlaId: "n1" })],
      koltsegek: [koltseg],
      koltsegKapcsolatok: [{ projektKoltsegId: "k1", bejovoSzamlaId: "n1" }],
    });
    expect(c.tetelek.map((t) => [t.fajta, t.osszeg, t.projektId])).toEqual([
      ["bejovo", 127, "p1"],
    ]);
  });

  it("estimates VAT from the invoices and lets a typed-in payment replace it", () => {
    const szamlak = [
      {
        id: "s1",
        azonosito: "SZ-1",
        partnerNev: "Acme",
        penznem: "HUF",
        osszeg: 1270,
        netto: 1000,
        piszkozat: false,
        kiallitva: "2027-01-05T10:00:00Z",
        esedekes: "2027-01-20T00:00:00Z",
      },
    ];
    const c = run({ szamlak, bejovo: [bejovo] });
    expect(c.afa).toEqual([
      {
        idoszak: "2027-01-01",
        fizetendoAfa: 270,
        levonhato: 27,
        fizetendo: 243,
        atvitel: 0,
        esedekes: "2027-02-22",
      },
    ]);
    expect(c.tetelek.filter((t) => t.fajta === "afa")).toHaveLength(1);
    const kezivel = run({
      szamlak,
      keziTetelek: [tetel({ kategoria: "afa", esedekes: "2027-02-20" })],
    });
    expect(kezivel.tetelek.filter((t) => t.fajta === "afa")).toHaveLength(0);
  });

  it("shows the most money a project ties up", () => {
    const [p] = projektPenzek(run(pelda).mozgasok, "2027-01-06");
    expect(p).toMatchObject({
      projektId: "p1",
      tervezettKiadas: 1_500_000,
      tervezettBevetel: 2_540_000,
      maxLekotes: 1_500_000,
      maxLekotesNap: "2027-01-12",
    });
  });
});

describe("lead source KPI", () => {
  it("counts offers, wins, revenue and time to decision per source", () => {
    const lead = (forras: string, allapot: string, ajanlatIds: string[] = []) => ({
      forras,
      allapot,
      ajanlatIds,
      letrehozva: "2027-01-01T10:00:00Z",
      dontes: "2027-01-11T10:00:00Z",
    });
    expect(
      forrasKpi(
        [
          lead("Google", "targyalas", ["a1"]),
          lead("Google", "elveszett"),
          lead("", "cel"),
        ],
        [ajanlat],
      ),
    ).toMatchObject([
      {
        forras: "Google",
        erdeklodok: 2,
        ajanlatos: 1,
        megnyert: 1,
        elveszett: 1,
        nyeresiArany: 0.5,
        bevetel: 2_000_000,
        fedezet: 800_000,
        dontesNap: 7,
      },
      { forras: "Nincs megadva", nyeresiArany: null, dontesNap: null },
    ]);
  });
});
