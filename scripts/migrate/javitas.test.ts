import { describe, expect, it } from "vitest";
import { igazolasKontakt } from "./bizonylat";
import { ISMERETLEN_PARTNER_NEV, tervezJavitas, type JavitasForras } from "./javitas-lib";

const forras: JavitasForras = {
  itemCategories: [{ id: "uuid-1", name: "IT - Vezeték" }],
  priceListItems: [
    { item_number: "A", category: "uuid-1" },
    { item_number: "B", category: "uuid-1" },
    { item_number: "C", category: "service" },
    { item_number: "D", category: "ismeretlen" },
  ],
  projects: [
    { _id: "p1", project_number: "PR-1", category: "network", contact_id: "c1" },
  ],
  offers: [],
  worklogs: [{ _id: "w1", contact_id: "c2" }],
  certificates: [
    { _id: "k1", certificate_number: "CC-1", project_id: "p1" },
    { _id: "k2", certificate_number: "CC-2", project_id: "p1", worklog_ids: ["w1"] },
  ],
  tetelek: [
    { _id: "1", kod: "A", kategoria: "uuid-1" },
    { _id: "2", kod: "B", kategoria: "Kézzel átírva" },
    { _id: "3", kod: "C", kategoria: "service" },
    { _id: "4", kod: "D", kategoria: "ismeretlen" },
  ],
  projektek: [{ _id: "5", azonosito: "PR-1", kategoria: "network" }],
  igazolasok: [
    { _id: "6", regiId: "k1", partnerId: "x", partnerNev: ISMERETLEN_PARTNER_NEV },
    { _id: "7", regiId: "k2", partnerId: "x", partnerNev: ISMERETLEN_PARTNER_NEV },
  ],
  partnerek: [{ _id: "P1", regiForras: "contact", regiId: "c1", nev: "Teszt Kft." }],
};

describe("tervezJavitas", () => {
  it("repairs only untouched values and reports what it can not resolve", () => {
    const { javitasok, figyelmeztetesek } = tervezJavitas(forras);
    expect(
      javitasok.map((j) => [j.cimke === "undefined" ? j.id : j.cimke, j.uj]),
    ).toEqual([
      ["A", { kategoria: "IT - Vezeték" }],
      ["C", { kategoria: "Szolgáltatás" }],
      ["PR-1", { kategoria: "Hálózatépítés" }],
      ["6", { partnerId: "P1", partnerNev: "Teszt Kft." }],
    ]);
    expect(figyelmeztetesek).toHaveLength(2);
  });
});

describe("igazolasKontakt", () => {
  it("gives up when the linked records point to different contacts", () => {
    expect(igazolasKontakt(forras.certificates[1]!, forras)).toBeUndefined();
  });
});
