import { SOR_TIPUS_LABELS } from "./constants";
import type { AjanlatDetail, AjanlatSor } from "./types";

/**
 * The printable offer as a pdfmake document definition: plain data, no I/O and no pdfmake import
 * (the app renders it on the server). Reads ONLY values embedded in the offer (lines, snapshot
 * prices, stored totals), so a later price-list change cannot alter it. A real PDF file carries
 * no browser print header, so the ERP's address never appears on it.
 */

export type CegAdatok = {
  nev: string;
  cim?: string;
  adoszam?: string;
  telefon?: string;
  email?: string;
  bankszamla?: string;
  cegjegyzekszam?: string;
  weboldal?: string;
  iban?: string;
  /** PNG/JPEG as a data URL, or SVG markup. */
  logo?: { image: string } | { svg: string };
};

export type AjanlatPdfAdat = Pick<
  AjanlatDetail,
  | "azonosito"
  | "cim"
  | "partnerNev"
  | "partnerCim"
  | "partnerAdoszam"
  | "penznem"
  | "ervenyesseg"
  | "megjegyzes"
  | "sorok"
  | "osszegek"
  | "createdAt"
>;

const SZIN = "#1f3a5f";
const HALVANY = "#6b7280";
const VONAL = "#d9dde3";

const SZAM = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 });
const datum = (iso: string) =>
  new Date(iso).toLocaleDateString("hu-HU", { timeZone: "Europe/Budapest" });

type Cella = Record<string, unknown>;

const jobbra = (text: string, extra: Cella = {}): Cella => ({
  text,
  alignment: "right",
  noWrap: true,
  ...extra,
});

export function ajanlatPdfDefinicio(ajanlat: AjanlatPdfAdat, ceg: CegAdatok) {
  const penz = (n: number) =>
    `${SZAM.format(n)}\u00a0${ajanlat.penznem === "HUF" ? "Ft" : ajanlat.penznem}`;
  // Bundle children are billed through their parent line.
  const lathato = ajanlat.sorok.filter((s) => !(s.csomagId && !s.csomagSzulo));
  const alap = lathato.filter((s) => !s.opcionalis);
  const opcionalis = lathato.filter((s) => s.opcionalis);
  const vanKedvezmeny = lathato.some((s) => s.kedvezmenySzazalek);
  const o = ajanlat.osszegek;

  const fejlecek = [
    "#",
    "Megnevezés",
    "Mennyiség",
    "Nettó egységár",
    ...(vanKedvezmeny ? ["Kedv."] : []),
    "ÁFA",
    "Nettó összesen",
  ];
  // A fresh row per table: pdfmake writes layout state into the nodes it renders.
  const fejSor = () =>
    fejlecek.map((text, i) => ({
      text,
      style: "oszlop",
      alignment: i < 2 ? "left" : "right",
    }));

  const tetelSor = (s: AjanlatSor, i: number): Cella[] => {
    const kedv = Math.max(0, Math.min(100, s.kedvezmenySzazalek ?? 0));
    return [
      { text: String(i + 1), color: HALVANY },
      {
        stack: [s.leiras, { text: SOR_TIPUS_LABELS[s.sorTipus], style: "kicsi" }],
      },
      jobbra(`${SZAM.format(s.mennyiseg)} ${s.egyseg}`),
      jobbra(penz(s.nettoEgysegar)),
      ...(vanKedvezmeny ? [jobbra(kedv ? `${kedv}%` : "")] : []),
      jobbra(`${s.afaKulcs}%`),
      jobbra(penz(s.mennyiseg * s.nettoEgysegar * (1 - kedv / 100))),
    ];
  };

  const vonalak = {
    hLineWidth: (i: number) => (i === 0 ? 0 : 0.5),
    vLineWidth: () => 0,
    hLineColor: () => VONAL,
    paddingTop: () => 5,
    paddingBottom: () => 5,
  };

  const reszosszegSor = (ertek: number): Cella[] => [
    {
      text: "Részösszeg (nettó)",
      bold: true,
      alignment: "right",
      colSpan: fejlecek.length - 1,
    },
    ...fejlecek.slice(2).map(() => ({})),
    jobbra(penz(ertek), { bold: true }),
  ];

  /** A line table whose header rows repeat on every page. */
  const tabla = (
    sorok: AjanlatSor[],
    kezdet: number,
    cimsor?: string,
    reszosszeg?: number,
  ) => {
    const fej = cimsor
      ? [
          [
            { text: cimsor, style: "szakasz", colSpan: fejlecek.length },
            ...fejlecek.slice(1).map(() => ({})),
          ],
          fejSor(),
        ]
      : [fejSor()];
    return {
      table: {
        headerRows: fej.length,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        widths: ["auto", "*", ...fejlecek.slice(2).map(() => "auto")],
        body: [
          ...fej,
          ...sorok.map((s, i) => tetelSor(s, kezdet + i)),
          ...(reszosszeg === undefined ? [] : [reszosszegSor(reszosszeg)]),
        ],
      },
      layout: vonalak,
    };
  };

  // Products and everything else (services, labour, fees) are listed apart so the customer
  // can tell them apart; the grand total below covers both.
  const termekek = alap.filter((s) => s.sorTipus === "termek");
  const dijak = alap.filter((s) => s.sorTipus !== "termek");
  let tetelek: unknown[] = alap.length ? [tabla(alap, 0)] : [];
  if (termekek.length && dijak.length) {
    const termekNetto = Math.round(
      termekek.reduce(
        (n, s) =>
          n +
          s.mennyiseg *
            s.nettoEgysegar *
            (1 - Math.max(0, Math.min(100, s.kedvezmenySzazalek ?? 0)) / 100),
        0,
      ),
    );
    tetelek = [
      tabla(termekek, 0, "Termékek", termekNetto),
      { text: "", margin: [0, 12, 0, 0] },
      // Derived from the total so the two printed subtotals always add up to it.
      tabla(
        dijak,
        termekek.length,
        "Szolgáltatások és díjak",
        o.nettoOsszeg - termekNetto,
      ),
    ];
  }

  const osszegTabla = (sorok: Cella[][]) => ({
    unbreakable: true,
    margin: [0, 10, 0, 0],
    columns: [
      { width: "*", text: "" },
      { width: "auto", table: { widths: [150, "auto"], body: sorok }, layout: vonalak },
    ],
  });
  const osszegSor = (cimke: string, ertek: number, kiemelt = false): Cella[] => {
    const stilus = kiemelt ? { bold: true, color: SZIN, fontSize: 12 } : {};
    return [{ text: cimke, ...stilus }, jobbra(penz(ertek), stilus)];
  };

  const cegSorok = [
    ceg.cim,
    ceg.adoszam && `Adószám: ${ceg.adoszam}`,
    ceg.cegjegyzekszam && `Cégjegyzékszám: ${ceg.cegjegyzekszam}`,
    ceg.bankszamla && `Bankszámla: ${ceg.bankszamla}`,
    ceg.iban && `IBAN: ${ceg.iban}`,
    ceg.telefon,
    ceg.email,
    ceg.weboldal,
  ].filter((s): s is string => Boolean(s));
  const vevoSorok = [
    ajanlat.partnerCim,
    ajanlat.partnerAdoszam && `Adószám: ${ajanlat.partnerAdoszam}`,
  ].filter((s): s is string => Boolean(s));

  return {
    pageSize: "A4",
    pageMargins: [40, 40, 40, 50],
    info: { title: `Árajánlat ${ajanlat.azonosito}`, author: ceg.nev },
    defaultStyle: { fontSize: 9, color: "#111827" },
    styles: {
      cim: { fontSize: 20, bold: true, color: SZIN },
      szakasz: { fontSize: 11, bold: true, color: SZIN },
      oszlop: { fontSize: 8, bold: true, color: HALVANY },
      kicsi: { fontSize: 7.5, color: HALVANY },
    },
    footer: (oldal: number, osszes: number) => ({
      margin: [40, 18, 40, 0],
      columns: [
        { text: `${ceg.nev} · ${ajanlat.azonosito}`, style: "kicsi" },
        { text: `${oldal} / ${osszes}. oldal`, style: "kicsi", alignment: "right" },
      ],
    }),
    content: [
      {
        columns: [
          {
            width: "*",
            stack: [
              ...(ceg.logo
                ? [{ ...ceg.logo, fit: [160, 50], margin: [0, 0, 0, 8] }]
                : []),
              { text: ceg.nev, fontSize: 12, bold: true },
              ...cegSorok,
            ],
          },
          {
            width: "auto",
            alignment: "right",
            stack: [
              { text: "ÁRAJÁNLAT", style: "cim" },
              { text: ajanlat.azonosito, fontSize: 12, margin: [0, 2, 0, 8] },
              `Kelt: ${datum(ajanlat.createdAt)}`,
              ...(ajanlat.ervenyesseg
                ? [{ text: `Érvényes: ${datum(ajanlat.ervenyesseg)}`, bold: true }]
                : []),
            ],
          },
        ],
      },
      {
        canvas: [
          { type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.5, lineColor: SZIN },
        ],
        margin: [0, 12, 0, 12],
      },
      { text: "Címzett", style: "oszlop" },
      { text: ajanlat.partnerNev, fontSize: 11, bold: true },
      ...vevoSorok,
      { text: ajanlat.cim, fontSize: 13, bold: true, margin: [0, 16, 0, 8] },
      ...tetelek,
      osszegTabla([
        osszegSor("Nettó összesen", o.nettoOsszeg),
        ...(o.globalisKedvezmenyOsszeg
          ? [
              osszegSor(
                `Kedvezmény (${o.globalisKedvezmenySzazalek}%)`,
                -o.globalisKedvezmenyOsszeg,
              ),
              osszegSor("Kedvezményes nettó", o.kedvezmenyesNetto),
            ]
          : []),
        ...o.afaBontas.map((b) => osszegSor(`ÁFA ${b.afaKulcs}%`, b.afa)),
        osszegSor("Bruttó végösszeg", o.bruttoOsszeg, true),
      ]),
      ...(opcionalis.length && o.opcionalis
        ? [
            { text: "", margin: [0, 16, 0, 0] },
            tabla(opcionalis, alap.length, "Opcionális tételek"),
            {
              text:
                "Az opcionális tételek külön kérhetők, a fenti végösszeg nem tartalmazza őket." +
                (o.globalisKedvezmenySzazalek
                  ? ` Az alábbi összegekből már levontuk a kedvezményt (${o.globalisKedvezmenySzazalek}%).`
                  : ""),
              style: "kicsi",
              margin: [0, 4, 0, 0],
            },
            osszegTabla([
              osszegSor("Opcionális nettó", o.opcionalis.netto),
              osszegSor("Opcionális ÁFA", o.opcionalis.afa),
              osszegSor("Opcionális bruttó", o.opcionalis.brutto, true),
            ]),
          ]
        : []),
      ...(ajanlat.megjegyzes
        ? [
            { text: "Megjegyzés", style: "oszlop", margin: [0, 18, 0, 2] },
            { text: ajanlat.megjegyzes },
          ]
        : []),
    ],
  };
}
