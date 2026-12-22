import { describe, expect, it } from "vitest";
import type { CashflowAjanlat } from "@erp/ertekesites";
import type { CashflowBejovo, CashflowSzamla } from "@erp/bizonylat";
import type { KeziTetel, Szabaly } from "@erp/penzugy/client";
import {
  eredmenyIdoszakok,
  eredmenySorok,
  kpik,
  projektEredmenyek,
  type EredmenyBemenet,
} from "./eredmeny";

const most = new Date("2027-03-20T10:00:00Z");
const ajanlat = (o: Partial<CashflowAjanlat>): CashflowAjanlat => ({
  id: "a1",
  azonosito: "AJ-1",
  cim: "Kamera",
  partnerNev: "Acme",
  allapot: "elfogadva",
  penznem: "HUF",
  letrehozva: "2027-01-02T10:00:00Z",
  elkuldve: "2027-01-03T10:00:00Z",
  elfogadva: "2027-01-13T10:00:00Z",
  dontes: "2027-01-13T10:00:00Z",
  netto: 1_000_000,
  brutto: 1_270_000,
  fedezet: 400_000,
  munkadij: 300_000,
  ...o,
});
const szamla = (o: Partial<CashflowSzamla>): CashflowSzamla => ({
  id: "s1",
  azonosito: "SZ-1",
  partnerNev: "Acme",
  penznem: "HUF",
  osszeg: 635_000,
  netto: 500_000,
  piszkozat: false,
  kiallitva: "2027-02-05T10:00:00Z",
  esedekes: "2027-02-13T10:00:00Z",
  ajanlatId: "a1",
  ...o,
});
const bejovo = (o: Partial<CashflowBejovo>): CashflowBejovo => ({
  id: "n1",
  szamlaszam: "B-1",
  szallitoNev: "Nagyker",
  penznem: "HUF",
  brutto: 254_000,
  afa: 54_000,
  netto: 200_000,
  kiallitas: "2027-02-02",
  keszlet: true,
  afaNemLevonhato: false,
  eszkozNetto: 0,
  forditottAdozas: false,
  ...o,
});
const tetel = (o: Partial<KeziTetel>): KeziTetel => ({
  id: "t",
  irany: "kiadas",
  megnevezes: "Bérleti díj",
  kategoria: "fix",
  osszeg: 127_000,
  afaKulcs: 27,
  penznem: "HUF",
  esedekes: "2027-02-10",
  ...o,
});
const ber: Szabaly = {
  id: "b",
  irany: "kiadas",
  megnevezes: "Bér",
  kategoria: "ber",
  osszeg: 400_000,
  penznem: "HUF",
  kezdet: "2027-01-10",
  gyakorisag: "havi",
  minden: 1,
  napAHonapban: 10,
  kivetelek: [],
};

const adat: EredmenyBemenet = {
  most,
  ajanlatok: [ajanlat({})],
  projektek: [{ id: "p1", azonosito: "PRJ-1", nev: "Kamera", ajanlatId: "a1" }],
  szamlak: [szamla({}), szamla({ id: "s2", piszkozat: true })],
  // The material bought for the project, recorded both as a project cost and in NAV.
  bejovo: [bejovo({})],
  koltsegek: [
    {
      id: "k1",
      projektId: "p1",
      tipus: "anyag",
      leiras: "Kábel",
      osszeg: 200_000,
      afaKulcs: 27,
      penznem: "HUF",
      nap: "2027-02-02",
    },
    {
      id: "k2",
      projektId: "p1",
      tipus: "uzemanyag",
      leiras: "Tankolás",
      osszeg: 20_000,
      afaKulcs: 27,
      penznem: "HUF",
      nap: "2027-02-03",
    },
  ],
  koltsegKapcsolatok: [{ projektKoltsegId: "k1", bejovoSzamlaId: "n1" }],
  keziTetelek: [
    tetel({}),
    tetel({
      id: "v",
      kategoria: "afa",
      megnevezes: "ÁFA",
      osszeg: 50_000,
      afaKulcs: undefined,
    }),
    tetel({ id: "h", kategoria: "hitel", irany: "bevetel", osszeg: 1_000_000 }),
    tetel({ id: "j", esedekes: "2027-04-10" }),
  ],
  szabalyok: [ber],
};

describe("profit report", () => {
  const [jan, feb, mar] = eredmenySorok(adat, eredmenyIdoszakok("honap", 2027));

  it("sums revenue, direct cost, margin, overhead and operating profit", () => {
    expect(feb).toMatchObject({
      arbevetel: 500_000,
      kozvetlen: { anyag: 200_000, utazas: 20_000 },
      kozvetlenOsszes: 220_000,
      fedezet: 280_000,
      rezsi: { fix: 100_000, ber: 400_000 },
      rezsiOsszes: 500_000,
      uzemiEredmeny: -220_000,
      berKoltseg: 400_000,
    });
    expect(feb!.fedezetSzazalek).toBeCloseTo(0.56);
  });

  it("counts a linked project cost once and leaves VAT, loans and the future out", () => {
    // Only the NAV invoice (200 000) is in the material cost, not the linked expense too.
    expect(feb!.kozvetlen.anyag).toBe(200_000);
    expect(mar).toMatchObject({ arbevetel: 0, egyebBevetel: 0, rezsiOsszes: 400_000 });
    expect(eredmenySorok(adat, eredmenyIdoszakok("honap", 2027))[3]!.rezsiOsszes).toBe(0);
  });

  it("puts the labour fee of an accepted offer in its month", () => {
    expect(jan).toMatchObject({ munkadij: 300_000, berKoltseg: 400_000 });
  });

  it("adds non-deductible VAT to the cost", () => {
    const [, f] = eredmenySorok(
      { ...adat, bejovo: [bejovo({ afaNemLevonhato: true })] },
      eredmenyIdoszakok("honap", 2027),
    );
    expect(f!.kozvetlen.anyag).toBe(254_000);
  });

  it("gives quarters and years", () => {
    expect(eredmenyIdoszakok("negyedev", 2027)[0]).toEqual({
      kezdet: "2027-01-01",
      vege: "2027-03-31",
    });
    expect(eredmenyIdoszakok("ev", 2027).map((i) => i.kezdet)).toEqual([
      "2025-01-01",
      "2026-01-01",
      "2027-01-01",
    ]);
  });
});

describe("work settled without an invoice", () => {
  const mozgas = {
    nap: "2027-02-10",
    penznem: "HUF",
    osszeg: 635_000,
    netto: 500_000,
    irany: "bevetel" as const,
    kategoria: "vevo" as const,
    fajta: "beerkezett" as const,
    fizetve: true,
    lejart: false,
    fuggoben: false,
    fedezet: null,
    partnerNev: "Acme",
    megnevezes: "AJ-1",
    href: "/ertekesites/ajanlatok/a1",
    projektId: "p1",
    ajanlatId: "a1",
  };

  it("is revenue on the day of payment, and leaves the backlog", () => {
    const b = { ...adat, mozgasok: [mozgas] };
    const [, feb] = eredmenySorok(b, eredmenyIdoszakok("honap", 2027));
    expect(feb!.arbevetel).toBe(1_000_000);
    expect(projektEredmenyek(b)[0]!.arbevetel).toBe(1_000_000);
    expect(kpik({ ...b, maiEgyenleg: null }).backlog).toBe(0);
  });
});

describe("per project", () => {
  it("shows revenue, cost by type, profit and the offer's plan", () => {
    expect(projektEredmenyek(adat)).toEqual([
      {
        projektId: "p1",
        azonosito: "PRJ-1",
        nev: "Kamera",
        partnerNev: undefined,
        arbevetel: 500_000,
        koltseg: { anyag: 200_000, utazas: 20_000 },
        koltsegOsszes: 220_000,
        eredmeny: 280_000,
        margin: 0.56,
        tervBevetel: 1_000_000,
        tervKoltseg: 600_000,
      },
    ]);
  });
});

describe("KPIs", () => {
  it("computes sales and money indicators", () => {
    const k = kpik({
      ...adat,
      ajanlatok: [
        ajanlat({}),
        ajanlat({ id: "a2", allapot: "elkuldve", netto: 200_000, dontes: undefined }),
        ajanlat({
          id: "a3",
          allapot: "elutasitva",
          elkuldve: "2027-02-01T10:00:00Z",
          dontes: "2027-02-21T10:00:00Z",
        }),
      ],
      mozgasok: [
        {
          nap: "2027-03-01",
          penznem: "HUF",
          osszeg: 900_000,
          irany: "kiadas",
          kategoria: "ber",
          fajta: "ismetlodo",
          fizetve: true,
          lejart: false,
          fuggoben: false,
          fedezet: null,
          partnerNev: "",
          megnevezes: "Bér",
          href: "",
        },
      ],
      maiEgyenleg: 1_500_000,
    });
    expect(k).toMatchObject({
      arbevetel12: 500_000,
      pipeline: { db: 1, netto: 200_000 },
      backlog: 500_000,
      nyeresiArany: 0.5,
      dontesNap: 15,
      kintlevoseg: { osszeg: 635_000, lejart: 635_000 },
      tartozas: { osszeg: 254_000, lejart: 254_000 },
      dso: 90,
      dpo: 90,
      haviKiadas: 300_000,
      runway: 5,
    });
  });
});
