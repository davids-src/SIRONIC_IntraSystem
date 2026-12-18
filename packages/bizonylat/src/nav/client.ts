/**
 * NAV Online Számla 3.0 — the two read operations the ERP needs for incoming invoices.
 * The technical user signs every request; the replacement key ("cserekulcs") is only needed to
 * submit invoices, so it is not asked for.
 */
import { createHash, randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { olvasSzamlaAdat, type NavSzamlaAdat } from "./adat";
import { elso, ertek, escapeXml, mind, olvasXml, szam, type XmlElem } from "./xml";

export const NAV_KORNYEZET_URL = {
  teszt: "https://api-test.onlineszamla.nav.gov.hu/invoiceService/v3",
  eles: "https://api.onlineszamla.nav.gov.hu/invoiceService/v3",
} as const;
export type NavKornyezet = keyof typeof NAV_KORNYEZET_URL;

export type NavHitelesites = {
  login: string;
  jelszo: string;
  alairokulcs: string;
  /** First 8 digits of the company's tax number. */
  adoszam: string;
  kornyezet: NavKornyezet;
  kapcsolatEmail: string;
};

export type NavKivonat = {
  szamlaszam: string;
  batchIndex?: number;
  muvelet: "CREATE" | "MODIFY" | "STORNO";
  kiallitas: string;
  szallitoAdoszam: string;
  szallitoNev: string;
  penznem: string;
  netto?: number;
  nettoHuf?: number;
};

export type NavPort = {
  /** One page of the incoming invoices issued between the two days (at most 35 days apart). */
  kivonat(
    datumTol: string,
    datumIg: string,
    oldal: number,
  ): Promise<{ oldalak: number; tetelek: NavKivonat[] }>;
  adat(k: NavKivonat): Promise<NavSzamlaAdat>;
};

/** `safeMessage` is shown to the user — it never contains credentials or the request. */
export class NavHiba extends Error {
  constructor(public readonly safeMessage: string) {
    super(safeMessage);
    this.name = "NavHiba";
  }
}

export const jelszoHash = (jelszo: string) =>
  createHash("sha512").update(jelszo, "utf8").digest("hex").toUpperCase();

/** SHA3-512 of requestId + UTC timestamp as yyyyMMddHHmmss + signing key. */
export const keresAlairas = (requestId: string, ido: Date, alairokulcs: string) =>
  createHash("sha3-512")
    .update(
      requestId + ido.toISOString().slice(0, 19).replace(/\D/g, "") + alairokulcs,
      "utf8",
    )
    .digest("hex")
    .toUpperCase();

const tag = (nev: string, ertek: string | number) =>
  `<${nev}>${escapeXml(String(ertek))}</${nev}>`;

export function keresXml(
  muvelet: "QueryInvoiceDigestRequest" | "QueryInvoiceDataRequest",
  h: NavHitelesites,
  torzs: string,
  requestId = `ERP${randomBytes(10).toString("hex")}`,
  ido = new Date(),
): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<${muvelet} xmlns="http://schemas.nav.gov.hu/OSA/3.0/api" xmlns:common="http://schemas.nav.gov.hu/NTCA/1.0/common">` +
    "<common:header>" +
    tag("common:requestId", requestId) +
    tag("common:timestamp", ido.toISOString()) +
    tag("common:requestVersion", "3.0") +
    tag("common:headerVersion", "1.0") +
    "</common:header><common:user>" +
    tag("common:login", h.login) +
    `<common:passwordHash cryptoType="SHA-512">${jelszoHash(h.jelszo)}</common:passwordHash>` +
    tag("common:taxNumber", h.adoszam) +
    `<common:requestSignature cryptoType="SHA3-512">${keresAlairas(requestId, ido, h.alairokulcs)}</common:requestSignature>` +
    "</common:user><software>" +
    tag("softwareId", "HUSIRONICERP000001") +
    tag("softwareName", "SIRONIC ERP") +
    tag("softwareOperation", "ONLINE_SERVICE") +
    tag("softwareMainVersion", "1.0") +
    tag("softwareDevName", "SIRONIC") +
    tag("softwareDevContact", h.kapcsolatEmail) +
    tag("softwareDevCountryCode", "HU") +
    "</software>" +
    torzs +
    `</${muvelet}>`
  );
}

export const kivonatTorzs = (datumTol: string, datumIg: string, oldal: number) =>
  tag("page", oldal) +
  tag("invoiceDirection", "INBOUND") +
  "<invoiceQueryParams><mandatoryQueryParams><invoiceIssueDate>" +
  tag("dateFrom", datumTol) +
  tag("dateTo", datumIg) +
  "</invoiceIssueDate></mandatoryQueryParams></invoiceQueryParams>";

export const adatTorzs = (
  k: Pick<NavKivonat, "szamlaszam" | "batchIndex" | "szallitoAdoszam">,
) =>
  "<invoiceNumberQuery>" +
  tag("invoiceNumber", k.szamlaszam) +
  tag("invoiceDirection", "INBOUND") +
  (k.batchIndex === undefined ? "" : tag("batchIndex", k.batchIndex)) +
  tag("supplierTaxNumber", k.szallitoAdoszam) +
  "</invoiceNumberQuery>";

function kivonatSor(d: XmlElem): NavKivonat {
  return {
    szamlaszam: ertek(d, "invoiceNumber") ?? "",
    batchIndex: szam(d, "batchIndex"),
    muvelet: (ertek(d, "invoiceOperation") ?? "CREATE") as NavKivonat["muvelet"],
    kiallitas: ertek(d, "invoiceIssueDate") ?? "",
    szallitoAdoszam: ertek(d, "supplierTaxNumber") ?? "",
    szallitoNev: ertek(d, "supplierName") ?? "",
    penznem: ertek(d, "currency") ?? "HUF",
    netto: szam(d, "invoiceNetAmount"),
    nettoHuf: szam(d, "invoiceNetAmountHUF"),
  };
}

export class NavClient implements NavPort {
  private utolsoKeres = 0;

  constructor(
    private readonly h: NavHitelesites,
    private readonly opts: { fetch?: typeof fetch; varakozasMs?: number } = {},
  ) {}

  private async kuld(utvonal: string, xml: string): Promise<XmlElem> {
    // NAV allows one request per second from one address.
    const var_ = this.utolsoKeres + (this.opts.varakozasMs ?? 1100) - Date.now();
    if (var_ > 0) await new Promise((r) => setTimeout(r, var_));
    this.utolsoKeres = Date.now();
    let status: number;
    let valasz: string;
    try {
      const res = await (this.opts.fetch ?? fetch)(
        `${NAV_KORNYEZET_URL[this.h.kornyezet]}/${utvonal}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/xml", Accept: "application/xml" },
          body: xml,
          signal: AbortSignal.timeout(30_000),
        },
      );
      status = res.status;
      valasz = await res.text();
    } catch {
      throw new NavHiba("A NAV rendszere nem érhető el. Próbáld újra később.");
    }
    let gyoker: XmlElem;
    try {
      gyoker = olvasXml(valasz);
    } catch {
      throw new NavHiba(`A NAV értelmezhetetlen választ adott (HTTP ${status}).`);
    }
    // Errors arrive as GeneralErrorResponse (result/…) or GeneralExceptionResponse (root).
    const eredmeny = elso(gyoker, "result") ?? gyoker;
    if (status >= 400 || ertek(eredmeny, "funcCode") !== "OK") {
      const kod = ertek(eredmeny, "errorCode") ?? `HTTP ${status}`;
      const uzenet = ertek(eredmeny, "message") ?? "";
      throw new NavHiba(`NAV hiba: ${kod}${uzenet ? ` — ${uzenet}` : ""}`.slice(0, 300));
    }
    return gyoker;
  }

  async kivonat(datumTol: string, datumIg: string, oldal: number) {
    const valasz = await this.kuld(
      "queryInvoiceDigest",
      keresXml(
        "QueryInvoiceDigestRequest",
        this.h,
        kivonatTorzs(datumTol, datumIg, oldal),
      ),
    );
    const eredmeny = elso(valasz, "invoiceDigestResult");
    return {
      oldalak: szam(eredmeny, "availablePage") ?? 0,
      tetelek: mind(eredmeny, "invoiceDigest").map(kivonatSor),
    };
  }

  async adat(k: NavKivonat): Promise<NavSzamlaAdat> {
    const valasz = await this.kuld(
      "queryInvoiceData",
      keresXml("QueryInvoiceDataRequest", this.h, adatTorzs(k)),
    );
    const eredmeny = elso(valasz, "invoiceDataResult");
    const kodolt = ertek(eredmeny, "invoiceData");
    if (!kodolt)
      throw new NavHiba(`A NAV nem adott adatot a(z) ${k.szamlaszam} számlához.`);
    const nyers = Buffer.from(kodolt, "base64");
    const xml =
      ertek(eredmeny, "compressedContentIndicator") === "true"
        ? gunzipSync(nyers, { maxOutputLength: 20_000_000 })
        : nyers;
    return olvasSzamlaAdat(xml.toString("utf8"), k.batchIndex);
  }
}
