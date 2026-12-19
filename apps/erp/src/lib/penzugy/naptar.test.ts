import { describe, expect, it } from "vitest";
import {
  ALAP_BEALLITAS,
  type Egyenleg,
  type KeziTetel,
  type Szabaly,
} from "@erp/penzugy/client";
import { cashflowSzamitas } from "./cashflow";
import { naptarHonap } from "./naptar";

const most = new Date("2027-01-06T10:00:00Z"); // Wednesday
const egyenleg: Egyenleg = {
  id: "e",
  nap: "2027-01-04",
  penznem: "HUF",
  osszeg: 1_000_000,
  elorejelzes: [],
};
const tetel = (o: Partial<KeziTetel>): KeziTetel => ({
  id: "t",
  irany: "kiadas",
  megnevezes: "Anyag",
  kategoria: "anyag",
  osszeg: 300_000,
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
  kezdet: "2027-01-01",
  gyakorisag: "havi",
  minden: 1,
  napAHonapban: 10,
  kivetelek: [],
};

const c = cashflowSzamitas({
  ajanlatok: [
    {
      id: "a1",
      azonosito: "AJ-1",
      cim: "Kamera",
      partnerNev: "Acme",
      allapot: "elfogadva",
      penznem: "HUF",
      letrehozva: "2027-01-02T10:00:00Z",
      elfogadva: "2027-01-05T10:00:00Z",
      netto: 1_000_000,
      brutto: 1_270_000,
      fedezet: null,
      munkadij: 0,
    },
    {
      id: "a2",
      azonosito: "AJ-2",
      cim: "Riasztó",
      partnerNev: "Béta",
      allapot: "elkuldve",
      penznem: "HUF",
      letrehozva: "2026-12-20T10:00:00Z",
      elkuldve: "2026-12-20T10:00:00Z",
      netto: 100_000,
      brutto: 127_000,
      fedezet: null,
      munkadij: 0,
    },
  ],
  projektek: [],
  szamlak: [],
  utemezesek: [
    {
      forras: "ajanlat",
      forrasId: "a1",
      tetelek: [
        { tipus: "datum", esedekes: "2027-01-15", osszeg: 381_000 },
        { tipus: "datum", esedekes: "2027-02-15", osszeg: 508_000 },
        { tipus: "datum", esedekes: "2027-03-15", osszeg: 381_000 },
      ],
    },
  ],
  egyenlegek: [egyenleg],
  keziTetelek: [
    tetel({}),
    tetel({
      id: "p",
      megnevezes: "Bérleti díj",
      osszeg: 50_000,
      esedekes: "2027-01-05",
      fizetve: "2027-01-05",
      kategoria: "fix",
    }),
  ],
  szabalyok: [ber],
  beallitas: { ...ALAP_BEALLITAS, afaIdoszak: "nincs" },
  most,
});

describe("cash flow calendar", () => {
  const n = naptarHonap(c, "2027-01", "HUF", 100_000);
  const nap = (d: string) => n.napok.find((x) => x.nap === d)!;

  it("aligns the month to Monday and pads the grid", () => {
    // 1 January 2027 is a Friday.
    expect(n.racs.slice(0, 4)).toEqual([null, null, null, null]);
    expect(n.racs[4]!.nap).toBe("2027-01-01");
    expect(n.racs.length % 7).toBe(0);
  });

  it("gives the closing balance the hand sum gives", () => {
    // 1 000 000 − 50 000 rent (paid 5th) − 800 000 salary (11th, the 10th is Sunday)
    // − 300 000 material (12th) + 381 000 instalment (15th).
    expect(nap("2027-01-05")).toMatchObject({ ki: 50_000, zaro: 950_000 });
    expect(nap("2027-01-11")).toMatchObject({ ki: 800_000, zaro: 150_000 });
    expect(nap("2027-01-12")).toMatchObject({ zaro: -150_000, tone: "danger" });
    expect(nap("2027-01-15")).toMatchObject({
      be: 381_000,
      zaro: 231_000,
      tone: undefined,
    });
  });

  it("keeps an unanswered offer out of the balance and shows it apart", () => {
    // Sent 20 Dec, no plan: estimated 30 days later, on 19 January.
    expect(nap("2027-01-19")).toMatchObject({ fuggo: 127_000, be: 0, zaro: 231_000 });
  });

  it("marks low balances amber and stops at the horizon", () => {
    const magas = naptarHonap(c, "2027-01", "HUF", 300_000);
    expect(magas.napok.find((d) => d.nap === "2027-01-15")).toMatchObject({
      zaro: 231_000,
      tone: "warning",
    });
    expect(
      naptarHonap(c, "2027-02", "HUF").napok.find((d) => d.nap === "2027-02-10"),
    ).toMatchObject({ zaro: -569_000, tone: "danger" });
    const utolso = naptarHonap(c, c.honapok.at(-1)!.kezdet.slice(0, 7), "HUF");
    expect(utolso.kovetkezo).toBeUndefined();
    expect(naptarHonap(c, "2026-01", "HUF").elozo).toBeUndefined();
  });

  it("shows only recorded payments on past days", () => {
    const dec = naptarHonap(c, "2026-12", "HUF");
    expect(
      dec.napok.every((d) => d.mult && d.zaro === null && d.tetelek.length === 0),
    ).toBe(true);
  });
});
