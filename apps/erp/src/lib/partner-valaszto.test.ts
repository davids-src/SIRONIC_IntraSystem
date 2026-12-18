import { describe, expect, it } from "vitest";
import type { PartnerOpcio } from "@erp/partner/client";
import { szurtPartnerek } from "./partner-valaszto";

const partnerek: PartnerOpcio[] = [
  { id: "1", nev: "Hungária Kft.", tipus: "ceg", partnerSzerep: "ugyfel", varos: "Győr" },
  { id: "2", nev: "Kábel Bt.", tipus: "ceg", partnerSzerep: "beszallito" },
  { id: "3", nev: "Kiss Anna", tipus: "magansemely", partnerSzerep: "vegyes" },
  { id: "4", nev: "Régi Partner", tipus: "eseti", adoszam: "12345678-2-08" },
];

const idk = (szuro: Partial<Parameters<typeof szurtPartnerek>[1]>) =>
  szurtPartnerek(partnerek, { keres: "", szerep: "mind", tipus: "mind", ...szuro }).map(
    (p) => p.id,
  );

describe("szurtPartnerek", () => {
  it("searches name, town and tax number, ignoring accents and word order", () => {
    expect(idk({ keres: "gyor hungaria" })).toEqual(["1"]);
    expect(idk({ keres: "kabel" })).toEqual(["2"]);
    expect(idk({ keres: "12345678" })).toEqual(["4"]);
    expect(idk({ keres: "nincs ilyen" })).toEqual([]);
  });

  it("keeps mixed and unclassified partners under every role", () => {
    expect(idk({ szerep: "beszallito" })).toEqual(["2", "3", "4"]);
  });

  it("filters by partner type", () => {
    expect(idk({ tipus: "magansemely" })).toEqual(["3"]);
    expect(idk({ tipus: "ceg", szerep: "ugyfel" })).toEqual(["1"]);
  });

  it("lists only customers in a customer field, only suppliers in a supplier field", () => {
    // 2 is supplier-only, 3 is mixed, 4 has no role.
    expect(idk({ fajta: "vevo" })).toEqual(["1", "3", "4"]);
    expect(idk({ fajta: "beszallito" })).toEqual(["2", "3"]);
    expect(idk({ fajta: "vevo", keres: "kabel" })).toEqual([]);
  });
});
