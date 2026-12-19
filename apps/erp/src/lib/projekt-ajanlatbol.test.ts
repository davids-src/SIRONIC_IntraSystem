import { describe, expect, it } from "vitest";
import type { AjanlatSor } from "@erp/ertekesites";
import { ajanlatbolProjekt } from "./projekt-ajanlatbol";

const sor = (o: Partial<AjanlatSor>): AjanlatSor => ({
  forras: "termek",
  sorTipus: "termek",
  leiras: "Kamera",
  mennyiseg: 1,
  egyseg: "db",
  nettoEgysegar: 100,
  afaKulcs: 27,
  ...o,
});

describe("project from an offer", () => {
  it("takes the basics, the labour hours and the price-list materials", () => {
    const p = ajanlatbolProjekt({
      azonosito: "AJ-1",
      cim: "Kamerarendszer",
      partnerId: "pa",
      partnerNev: "Acme",
      megjegyzes: "Két ütemben",
      uzletiEgyseg: "Biztonságtechnika",
      sorok: [
        sor({ arlistaTetelId: "k", mennyiseg: 4 }),
        sor({ arlistaTetelId: "k", mennyiseg: 2 }),
        sor({ arlistaTetelId: "csomag", csomagSzulo: true }),
        sor({ arlistaTetelId: "opc", opcionalis: true }),
        sor({ leiras: "Kézi tétel" }),
        sor({
          sorTipus: "munkadij",
          forras: "szolgaltatas",
          mennyiseg: 12,
          egyseg: "óra",
        }),
        sor({
          sorTipus: "munkadij",
          forras: "szolgaltatas",
          mennyiseg: 3.5,
          egyseg: "Óra",
        }),
        sor({
          sorTipus: "munkadij",
          forras: "szolgaltatas",
          mennyiseg: 1,
          egyseg: "alkalom",
        }),
      ],
    });
    expect(p).toEqual({
      nev: "Kamerarendszer",
      partnerId: "pa",
      partnerNev: "Acme",
      leiras: "Ajánlat: AJ-1 — Kamerarendszer\n\nKét ütemben",
      kategoria: "Biztonságtechnika",
      tervezettOrak: 15.5,
      anyagok: [{ arlistaTetelId: "k", nev: "Kamera", egyseg: "db", szukseges: 6 }],
    });
  });

  it("leaves the planned hours empty without labour lines", () => {
    expect(
      ajanlatbolProjekt({
        azonosito: "AJ-2",
        cim: "X",
        partnerId: "p",
        partnerNev: "P",
        sorok: [],
      }).tervezettOrak,
    ).toBeUndefined();
  });
});
