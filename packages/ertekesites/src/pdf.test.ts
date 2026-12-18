import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ajanlatPdf } from "./pdf";
import { ajanlatOsszesites, osszegAdat } from "./szamitas";
import type { AjanlatSor } from "./types";

vi.mock("@erp/db-core", () => ({
  dokumentumCegnev: (b: { companyName: string }) => b.companyName,
  getCegesBranding: async () => ({
    companyName: "SIRONIC Kft.",
    cegCim: "1111 Budapest, Fő utca 1.",
    cegAdoszam: "12345678-2-42",
    cegTelefon: "+36 1 234 5678",
    cegEmail: "iroda@pelda.hu",
  }),
  connectDB: async () => {},
  getUploadsBucket: () => null,
  Media: {},
}));

const sor = (i: number, opcionalis = false): AjanlatSor => ({
  forras: "kezi",
  sorTipus: opcionalis ? "szolgaltatas" : "termek",
  leiras: `${opcionalis ? "Opcionális őrzés" : "Kültéri IP kamera"} ${i}`,
  mennyiseg: 2,
  egyseg: "db",
  nettoEgysegar: 45000,
  afaKulcs: 27,
  opcionalis,
});

describe("ajanlatPdf", () => {
  it("többoldalas ajánlatból PDF készül", async () => {
    const sorok = [
      ...Array.from({ length: 30 }, (_, i) => sor(i + 1)),
      ...Array.from({ length: 4 }, (_, i) => sor(i + 1, true)),
    ];
    const pdf = await ajanlatPdf({
      azonosito: "AJ-000042",
      cim: "Kamerarendszer kiépítése",
      partnerNev: "Példa Vevő Zrt.",
      partnerCim: "9021 Győr, Árpád út 2.",
      penznem: "HUF",
      createdAt: "2026-12-18T10:00:00.000Z",
      ervenyesseg: "2027-01-18T00:00:00.000Z",
      megjegyzes: "A telepítés határideje 30 nap.",
      sorok,
      osszegek: osszegAdat(ajanlatOsszesites(sorok, 5)),
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    if (process.env.PDF_KI) writeFileSync(process.env.PDF_KI, pdf);
  });
});
