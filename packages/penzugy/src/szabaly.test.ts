import { describe, expect, it } from "vitest";
import { elofordulasok, munkanap, unnepnap, type Szabaly } from "./szabaly";

const szabaly = (o: Partial<Szabaly>): Szabaly => ({
  id: "s",
  irany: "kiadas",
  megnevezes: "Bér",
  kategoria: "ber",
  osszeg: 100,
  penznem: "HUF",
  kezdet: "2027-01-01",
  gyakorisag: "havi",
  minden: 1,
  kivetelek: [],
  ...o,
});
const napok = (s: Szabaly, ig: string) => elofordulasok(s, ig).map((e) => e.nap);

describe("recurrence", () => {
  it("moves weekends to Monday", () => {
    expect(munkanap("2027-01-09")).toBe("2027-01-11");
    expect(munkanap("2027-01-10")).toBe("2027-01-11");
    expect(munkanap("2027-01-08")).toBe("2027-01-08");
  });

  it("clamps the day to the month end without drifting", () => {
    // 2027-01-31 and 02-28 are Sundays.
    expect(napok(szabaly({ napAHonapban: 31 }), "2027-04-30")).toEqual([
      "2027-02-01",
      "2027-03-01",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("starts in the next month when the day already passed", () => {
    expect(
      napok(szabaly({ kezdet: "2027-01-15", napAHonapban: 10 }), "2027-03-31"),
    ).toEqual(["2027-02-10", "2027-03-10"]);
  });

  it("repeats every N weeks until the end date", () => {
    const s = szabaly({
      gyakorisag: "heti",
      minden: 2,
      kezdet: "2027-01-04",
      vege: "2027-02-01",
    });
    expect(napok(s, "2027-12-31")).toEqual(["2027-01-04", "2027-01-18", "2027-02-01"]);
  });

  it("skips, changes, moves and marks single occurrences", () => {
    const s = szabaly({
      napAHonapban: 5,
      kivetelek: [
        { nap: "2027-01-05", kihagyva: true },
        { nap: "2027-02-05", osszeg: 250, fizetve: "2027-02-04" },
        { nap: "2027-04-05", ujNap: "2027-03-15" },
      ],
    });
    expect(elofordulasok(s, "2027-03-31")).toEqual([
      {
        eredetiNap: "2027-02-05",
        nap: "2027-02-05",
        osszeg: 250,
        fizetve: "2027-02-04",
      },
      { eredetiNap: "2027-03-05", nap: "2027-03-05", osszeg: 100, fizetve: undefined },
      { eredetiNap: "2027-04-05", nap: "2027-03-15", osszeg: 100, fizetve: undefined },
    ]);
  });
});

describe("Hungarian public holidays", () => {
  it("knows the fixed and the Easter based days", () => {
    // Easter 2027 is 28 March: Good Friday 26 March, Easter Monday 29 March, Whit Monday 17 May.
    for (const n of [
      "2027-01-01",
      "2027-03-15",
      "2027-03-26",
      "2027-03-29",
      "2027-05-17",
      "2027-12-24",
    ])
      expect(unnepnap(n)).toBe(true);
    expect(unnepnap("2027-03-25")).toBe(false);
  });

  it("moves a payment off holidays and the weekend after them", () => {
    expect(munkanap("2027-03-15")).toBe("2027-03-16");
    // Friday 26 March (Good Friday) → Saturday, Sunday, Easter Monday → Tuesday 30 March.
    expect(munkanap("2027-03-26")).toBe("2027-03-30");
    expect(munkanap("2026-12-24")).toBe("2026-12-28");
  });
});
