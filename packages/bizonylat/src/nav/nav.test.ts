import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { olvasSzamlaAdat } from "./adat";
import { NavClient, keresAlairas, jelszoHash } from "./client";
import { olvasXml, ertek } from "./xml";

const minta = (nev: string) =>
  readFileSync(new URL(`./__fixtures__/${nev}.xml`, import.meta.url), "utf8");

const hitelesites = {
  login: "tech<user>",
  jelszo: "titok",
  alairokulcs: "ab-1234-kulcs",
  adoszam: "12345678",
  kornyezet: "teszt" as const,
  kapcsolatEmail: "it@example.com",
};

const valasz = (torzs: string, funcCode = "OK") =>
  `<?xml version="1.0"?><ns2:R xmlns:ns2="x" xmlns="y"><ns2:result><ns2:funcCode>${funcCode}</ns2:funcCode>${funcCode === "OK" ? "" : "<ns2:errorCode>INVALID_SECURITY_USER</ns2:errorCode><ns2:message>Hibás</ns2:message>"}</ns2:result>${torzs}</ns2:R>`;

function hamisNav(torzs: string, status = 200, funcCode = "OK") {
  const keresek: Array<{ url: string; body: string }> = [];
  const nav = new NavClient(hitelesites, {
    varakozasMs: 0,
    fetch: (async (url: string, init: RequestInit) => {
      keresek.push({ url, body: String(init.body) });
      return new Response(valasz(torzs, funcCode), { status });
    }) as typeof fetch,
  });
  return { nav, keresek };
}

describe("NAV invoice data (official NAV sample invoices)", () => {
  it("reads lines, amounts and units of a normal invoice", () => {
    const a = olvasSzamlaAdat(minta("termekertekesites"));
    expect(a.penznem).toBe("HUF");
    expect(a.teljesites).toBe("2021-05-10");
    expect(a.sorok[0]).toEqual({
      sorszam: 1,
      megnevezes: "Hűtött házi sertés (fél)",
      cikkszam: undefined, // a VTSZ code is a classification, not an item number
      mennyiseg: 1500,
      egyseg: "kg",
      netto: 600000,
      nettoHuf: 600000,
      afaKulcs: 0.05,
    });
  });

  it("recognises an advance invoice and the advance a final invoice settles", () => {
    const elolegSor = (extra: string) =>
      minta("termekertekesites").replace(
        /<lineNumber>(\d+)<\/lineNumber>/g,
        `<lineNumber>$1</lineNumber>${extra}`,
      );
    const normal = olvasSzamlaAdat(minta("termekertekesites"));
    expect(normal.elolegSzamla).toBe(false);
    expect(normal.elolegHivatkozasok).toEqual([]);
    const eloleg = olvasSzamlaAdat(
      elolegSor("<advanceData><advanceIndicator>true</advanceIndicator></advanceData>"),
    );
    expect(eloleg.elolegSzamla).toBe(true);
    const vegso = olvasSzamlaAdat(
      elolegSor(
        "<advanceData><advanceIndicator>false</advanceIndicator><advancePaymentData><advanceOriginalInvoice>E-2021/1</advanceOriginalInvoice></advancePaymentData></advanceData>",
      ),
    );
    expect(vegso.elolegSzamla).toBe(false);
    expect(vegso.elolegHivatkozasok).toEqual(["E-2021/1"]);
  });

  it("takes the supplier's item number and derives the net of a simplified invoice", () => {
    const [elso] = olvasSzamlaAdat(minta("egyszerusitett")).sorok;
    expect(elso).toMatchObject({
      cikkszam: "99999999",
      mennyiseg: 10,
      egyseg: "db",
      netto: 7874,
      nettoHuf: 7874,
    });
  });
});

describe("NAV client", () => {
  it("signs with requestId + UTC seconds + key", () => {
    const a = keresAlairas("RID1", new Date("2026-01-02T03:04:05.678Z"), "K");
    expect(a).toBe(keresAlairas("RID1", new Date("2026-01-02T03:04:05.000Z"), "K"));
    expect(a).toMatch(/^[0-9A-F]{128}$/);
    expect(a).not.toBe(keresAlairas("RID1", new Date("2026-01-02T03:04:06Z"), "K"));
    expect(jelszoHash("titok")).toMatch(/^[0-9A-F]{128}$/);
  });

  it("asks for incoming invoices and reads the digest", async () => {
    const { nav, keresek } = hamisNav(
      "<invoiceDigestResult><currentPage>1</currentPage><availablePage>2</availablePage><invoiceDigest><invoiceNumber>A&amp;1</invoiceNumber><invoiceOperation>CREATE</invoiceOperation><invoiceIssueDate>2026-12-01</invoiceIssueDate><supplierTaxNumber>87654321</supplierTaxNumber><supplierName>Szállító Kft.</supplierName><invoiceNetAmountHUF>1000</invoiceNetAmountHUF></invoiceDigest></invoiceDigestResult>",
    );
    const r = await nav.kivonat("2026-12-01", "2026-12-18", 1);
    expect(r.oldalak).toBe(2);
    expect(r.tetelek[0]).toMatchObject({ szamlaszam: "A&1", nettoHuf: 1000 });
    expect(keresek[0]!.url).toBe(
      "https://api-test.onlineszamla.nav.gov.hu/invoiceService/v3/queryInvoiceDigest",
    );
    const keres = olvasXml(keresek[0]!.body);
    expect(keres.gyerekek.map((g) => g.nev)).toEqual([
      "header",
      "user",
      "software",
      "page",
      "invoiceDirection",
      "invoiceQueryParams",
    ]);
    expect(ertek(keres, "user", "login")).toBe("tech<user>");
    expect(keresek[0]!.body).not.toContain("titok");
    expect(keresek[0]!.body).not.toContain("ab-1234-kulcs");
  });

  it("decodes compressed invoice data", async () => {
    const adat = gzipSync(minta("egyszerusitett")).toString("base64");
    const { nav } = hamisNav(
      `<invoiceDataResult><invoiceData>${adat}</invoiceData><compressedContentIndicator>true</compressedContentIndicator></invoiceDataResult>`,
    );
    const r = await nav.adat({
      szamlaszam: "EGY0001",
      muvelet: "CREATE",
      kiallitas: "2021-05-15",
      szallitoAdoszam: "99999999",
      szallitoNev: "x",
      penznem: "HUF",
    });
    expect(r.sorok).toHaveLength(4);
  });

  it("reports NAV errors with their code", async () => {
    const { nav } = hamisNav("", 400, "ERROR");
    await expect(nav.kivonat("2026-12-01", "2026-12-02", 1)).rejects.toMatchObject({
      safeMessage: "NAV hiba: INVALID_SECURITY_USER — Hibás",
    });
  });
});

describe("NAV invoice totals", () => {
  it("reads the gross, VAT, due date and method", () => {
    expect(olvasSzamlaAdat(minta("termekertekesites"))).toMatchObject({
      brutto: 6157040,
      afa: 1205040,
      fizetesiHatarido: "2021-05-30",
    });
    expect(olvasSzamlaAdat(minta("egyszerusitett"))).toMatchObject({
      brutto: 33000,
      fizetesiMod: "CARD",
    });
  });
});
