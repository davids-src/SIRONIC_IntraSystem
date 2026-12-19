import { describe, expect, it } from "vitest";
import type { FigyeltAjanlat } from "@erp/ertekesites";
import type { ProjektKapcsolat } from "@erp/projekt";
import { ALAP_FIGYELES } from "@erp/penzugy/client";
import { egeszsegkep, type EgeszsegBemenet, type FigyeltErdeklodo } from "./szabalyok";

/** Noon in Budapest on 2027-01-20. */
const most = new Date("2027-01-20T11:00:00Z");
const napja = (n: number) => {
  const d = new Date("2027-01-20T10:00:00Z");
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString();
};
const run = (o: Partial<EgeszsegBemenet>) =>
  egeszsegkep({ most, hataridok: ALAP_FIGYELES, ...o });
const kulcsok = (o: Partial<EgeszsegBemenet>) =>
  run(o).tetelek.map((t) => `${t.szabaly}:${t.tone}`);

const ajanlat = (o: Partial<FigyeltAjanlat>): FigyeltAjanlat => ({
  id: "a1",
  azonosito: "AJ-1",
  cim: "Kamera",
  partnerNev: "Acme",
  allapot: "elkuldve",
  allapotValtozas: napja(0),
  letrehozva: napja(40),
  ...o,
});
const erdeklodo = (o: Partial<FigyeltErdeklodo>): FigyeltErdeklodo => ({
  id: "e1",
  azonosito: "ERD-1",
  cegNev: "Béta Kft.",
  allapot: "cel",
  allapotValtozas: napja(0),
  letrehozva: napja(0),
  ajanlatIds: [],
  ...o,
});
const projekt = (o: Partial<ProjektKapcsolat>): ProjektKapcsolat => ({
  id: "p1",
  azonosito: "PRJ-1",
  nev: "Kamera",
  allapot: "nyitott",
  allapotValtozas: napja(0),
  modositva: napja(0),
  letrehozva: napja(0),
  ...o,
});

describe("offers", () => {
  it("flags a sent offer after the threshold, not on it, and red at twice", () => {
    expect(kulcsok({ ajanlatok: [ajanlat({ elkuldve: napja(7) })] })).toEqual([]);
    expect(kulcsok({ ajanlatok: [ajanlat({ elkuldve: napja(8) })] })).toEqual([
      "ajanlatValasz:warning",
    ]);
    expect(kulcsok({ ajanlatok: [ajanlat({ elkuldve: napja(15) })] })).toEqual([
      "ajanlatValasz:danger",
    ]);
  });

  it("flags an overdue follow-up from the day after", () => {
    expect(kulcsok({ ajanlatok: [ajanlat({ utankovetes: napja(0) })] })).toEqual([]);
    expect(kulcsok({ ajanlatok: [ajanlat({ utankovetes: napja(1) })] })).toEqual([
      "ajanlatUtankovetes:warning",
    ]);
  });

  it("flags stale drafts, never rejected ones, and nothing when the rule is off", () => {
    const regi = { allapotValtozas: napja(20) };
    expect(kulcsok({ ajanlatok: [ajanlat({ ...regi, allapot: "piszkozat" })] })).toEqual([
      "ajanlatAllapot:warning",
    ]);
    expect(kulcsok({ ajanlatok: [ajanlat({ ...regi, allapot: "elutasitva" })] })).toEqual(
      [],
    );
    expect(
      kulcsok({
        hataridok: { ...ALAP_FIGYELES, ajanlatAllapot: 0 },
        ajanlatok: [ajanlat({ ...regi, allapot: "kesz" })],
      }),
    ).toEqual([]);
  });

  it("flags an accepted offer without project or payment plan", () => {
    const a = ajanlat({ allapot: "elfogadva", allapotValtozas: napja(8) });
    expect(run({ ajanlatok: [a] }).tetelek[0]!.cim).toContain(
      "projekt és fizetési ütemterv",
    );
    expect(
      kulcsok({
        ajanlatok: [a],
        projektek: [projekt({ ajanlatId: "a1" })],
        utemezesek: [{ forras: "projekt", forrasId: "p1", tetelek: [] }],
      }),
    ).toEqual([]);
  });
});

describe("leads", () => {
  it("flags a target nobody reacted to; a sent offer counts as a reaction", () => {
    const e = erdeklodo({ allapotValtozas: napja(4), ajanlatIds: ["a1"] });
    const piszkozat = ajanlat({ allapot: "piszkozat" });
    expect(kulcsok({ erdeklodok: [e], ajanlatok: [] })).toEqual([
      "erdeklodoReakcio:warning",
    ]);
    expect(
      run({ erdeklodok: [e], ajanlatok: [piszkozat] }).tetelek.map((t) => t.szabaly),
    ).toEqual(["erdeklodoReakcio"]);
    expect(
      run({ erdeklodok: [e], ajanlatok: [ajanlat({})] })
        .tetelek.filter((t) => t.modul === "erdeklodo")
        .map((t) => t.szabaly),
    ).toEqual([]);
    expect(kulcsok({ erdeklodok: [erdeklodo({ allapotValtozas: napja(3) })] })).toEqual(
      [],
    );
  });

  it("flags an overdue next step and a stale open status, not a won lead", () => {
    expect(
      kulcsok({
        erdeklodok: [
          erdeklodo({
            allapot: "targyalas",
            allapotValtozas: napja(31),
            kovetkezoLepesIdopont: napja(2),
          }),
        ],
      }),
    ).toEqual(["erdeklodoLepes:danger", "erdeklodoAllapot:warning"]);
    expect(
      kulcsok({
        erdeklodok: [erdeklodo({ allapot: "megnyert", allapotValtozas: napja(90) })],
      }),
    ).toEqual([]);
  });
});

describe("projects", () => {
  it("flags a passed deadline in red at once", () => {
    expect(kulcsok({ projektek: [projekt({ hatarido: "2027-01-20" })] })).toEqual([]);
    expect(kulcsok({ projektek: [projekt({ hatarido: "2027-01-19" })] })).toEqual([
      "projektHatarido:danger",
    ]);
  });

  it("flags stale, suspended and unplanned projects", () => {
    expect(
      kulcsok({
        projektek: [
          projekt({
            allapotValtozas: napja(31),
            modositva: napja(31),
            letrehozva: napja(31),
          }),
        ],
      }),
    ).toEqual(["projektUtemterv:danger", "projektMozgas:warning"]);
    expect(
      kulcsok({
        projektek: [projekt({ allapot: "felfuggesztett", allapotValtozas: napja(31) })],
      }),
    ).toEqual(["projektFelfuggesztve:warning"]);
  });

  it("flags a closed project without an invoice, and not once it is invoiced", () => {
    const p = projekt({ allapot: "lezart", lezarva: "2027-01-10", ajanlatId: "a1" });
    expect(kulcsok({ projektek: [p] })).toEqual(["projektSzamlazatlan:danger"]);
    const szamla = {
      id: "s1",
      azonosito: "SZ-1",
      partnerNev: "Acme",
      penznem: "HUF",
      osszeg: 100,
      piszkozat: true,
      ajanlatId: "a1",
    };
    expect(kulcsok({ projektek: [p], szamlak: [szamla] })).toEqual([]);
  });
});

describe("cash flow", () => {
  it("colours each month and finds the first shortfall and a stale balance", () => {
    const kep = run({
      cashflow: {
        ma: "2027-01-20",
        indulas: "2027-01-20",
        biztonsagiMinimum: 100,
        honapok: [
          { kezdet: "2027-01-01", vege: "2027-01-31" },
          { kezdet: "2027-02-01", vege: "2027-02-28" },
          { kezdet: "2027-03-01", vege: "2027-03-31" },
        ],
        penznemek: [
          {
            penznem: "HUF",
            alap: { nap: "2027-01-12" },
            honapok: [
              { nyito: 500, netto: 100, zaro: 600 },
              { nyito: 600, netto: -550, zaro: 50 },
              { nyito: 50, netto: 0, zaro: 50 },
            ],
            napok: [
              { nap: "2027-01-25", egyenleg: 600 },
              { nap: "2027-02-10", egyenleg: -20 },
              { nap: "2027-02-20", egyenleg: 50 },
            ],
          },
        ],
      },
    });
    const [c] = kep.cashflow;
    expect(c!.honapok.map((h) => [h.tone, h.legalacsonyabb])).toEqual([
      ["success", 500],
      ["danger", -20],
      ["warning", 50],
    ]);
    expect(c!.elsoHiany).toEqual({ nap: "2027-02-10", egyenleg: -20 });
    expect(c!.egyenlegElavult).toBe(true);
  });
});
