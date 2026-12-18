import { describe, expect, it } from "vitest";
import {
  kapcsolatNelkul,
  kapcsolatValtas,
  koltsegNelkul,
} from "./tetel-kapcsolat-szabalyok";

describe("árlista item link rules", () => {
  it("tells linking, replacing and removing apart", () => {
    expect(kapcsolatValtas({}, "")).toBe("nincs");
    expect(kapcsolatValtas({ arlistaTetelId: "a" }, "a")).toBe("nincs");
    expect(kapcsolatValtas({}, "a")).toBe("kapcsolas");
    expect(kapcsolatValtas({ arlistaTetelId: "a" }, "b")).toBe("csere");
    expect(kapcsolatValtas({ arlistaTetelId: "a" }, "")).toBe("bontas");
  });

  it("removing the link drops the snapshot and makes the line manual", () => {
    const sor = {
      arlistaTetelId: "a",
      arSnapshot: {},
      forras: "termek",
      leiras: "Kábel",
      beszerzesiEgysegar: 5,
    };
    expect(kapcsolatNelkul(sor)).toEqual({
      forras: "kezi",
      leiras: "Kábel",
      beszerzesiEgysegar: 5,
    });
    expect(kapcsolatNelkul({ arlistaTetelId: "a" })).toEqual({});
  });

  it("a replaced item takes its internal costs with it", () => {
    expect(koltsegNelkul({ beszerzesiEgysegar: 1, belsoKoltseg: 2 })).toEqual({});
  });
});
