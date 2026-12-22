/**
 * Pure cash flow (direct method): joins offers, projects, invoices, payment plans, supplier
 * invoices, one-off items and recurring rules into dated movements, then weekly and monthly
 * totals with opening and closing balance. Days are `YYYY-MM-DD` Budapest calendar days;
 * currencies are never added together.
 *
 * Against double counting:
 *  - only money moving after the latest balance entry changes the balance;
 *  - invoiced money consumes the payment plan;
 *  - an item linked to a supplier invoice is replaced by the invoice;
 *  - recurring occurrences up to the balance date count as settled;
 *  - work marked as paid, or closed without a payment plan, is settled, not expected.
 * An unpaid item whose day has passed stays in the first week.
 */
import type {
  CashflowAjanlat,
  KifizetesSor,
  Utemezes,
  UtemezesTetel,
} from "@erp/ertekesites";
import type { KoltsegTipus, ProjektKapcsolat, ProjektKoltsegSor } from "@erp/projekt";
import type { CashflowBejovo, CashflowSzamla } from "@erp/bizonylat";
import type { EszkozBeszerzesSor } from "@erp/eszkoz";
import { elolegLevonas } from "./eloleg";
import { ismetlodoIllesztes, parResz } from "./illesztes";
import { eszkozBrutto, eszkozNetto, eszkozResz, onalloEszkozok } from "./eszkoz-koltseg";
import {
  ALAP_AFA_KULCS,
  ALAP_BEALLITAS,
  elofordulasok,
  kategoriaIranya,
  munkanap,
  napHozzaad,
  type Beallitas,
  type Egyenleg,
  type Irany,
  type Kategoria,
  type KeziTetel,
  type KoltsegKapcsolat,
  type Szabaly,
} from "@erp/penzugy/client";
import { budapestNap } from "@erp/lib/utils";

export { napHozzaad };

export const HETEK_SZAMA = 13;
export const HONAPOK_SZAMA = 12;
/** Estimated payment of an offer without a plan: this many days after it was accepted / sent. */
export const ALAP_FIZETESI_NAP = 30;
/** Default delay after the triggering event, when the instalment gives none. */
export const ALAP_NAPOK = { eloleg: 8, fazis: 8, teljesites: 30 } as const;

export const TETEL_FAJTAK = [
  "terv",
  "becsult",
  "szamla",
  "piszkozat",
  "beerkezett",
  "bejovo",
  "kezi",
  "ismetlodo",
  "koltseg",
  "eszkoz",
  "afa",
] as const;
export type TetelFajta = (typeof TETEL_FAJTAK)[number];
export const TETEL_FAJTA_LABELS: Record<TetelFajta, string> = {
  terv: "Ütemterv",
  becsult: "Becslés (nincs ütemterv)",
  szamla: "Számla",
  piszkozat: "Számlapiszkozat",
  beerkezett: "Beérkezett",
  bejovo: "Szállítói számla",
  kezi: "Egyedi tétel",
  ismetlodo: "Ismétlődő tétel",
  koltseg: "Projekt költség",
  eszkoz: "Eszközbeszerzés",
  afa: "ÁFA becslés",
};

export type Mozgas = {
  /** Planned or actual day. */
  nap: string;
  penznem: string;
  /** Gross, positive for a normal movement of its direction. */
  osszeg: number;
  irany: Irany;
  kategoria: Kategoria;
  fajta: TetelFajta;
  /** The money has moved. */
  fizetve: boolean;
  lejart: boolean;
  /** Offer sent but not answered yet — never part of the expected totals. */
  fuggoben: boolean;
  /** Margin share of incoming money; `null` when unknown. */
  fedezet: number | null;
  partnerNev: string;
  megnevezes: string;
  href: string;
  projektId?: string;
  /** Net of money settled without an invoice of ours: revenue of the profit report. */
  netto?: number;
  /** The accepted offer of such money. */
  ajanlatId?: string;
  /** Assumed from incomplete data (VAT rate, payment or its day). */
  feltetelezett?: boolean;
};

export type CashflowTetel = Mozgas & {
  /** Week index from the first week (0…); overdue items are in week 0. */
  het: number;
  /** The day the balance counts it: an overdue item counts today. */
  hatas: string;
};

/** Money that cannot be put on a week: the plan is missing, too old or does not cover it. */
export type Utemezetlen = {
  penznem: string;
  osszeg: number;
  fuggoben: boolean;
  partnerNev: string;
  megnevezes: string;
  href: string;
};

export type AjanlatSor = CashflowAjanlat & {
  projektek: ProjektKapcsolat[];
  szamlazva: number;
  befolyt: number;
};

export type Idoszak = { kezdet: string; vege: string };

export type HetOsszeg = {
  nyito: number;
  varhato: number;
  varhatoFedezet: number;
  lejart: number;
  fuggo: number;
  fuggoFedezet: number;
  /** Part of `varhato` that is only an estimate (no payment plan). */
  becsult: number;
  /** Part of `varhato` whose margin is unknown. */
  fedezetNelkul: number;
  kiadas: number;
  lejartKiadas: number;
  netto: number;
  zaro: number;
  /** Closing balance if every unanswered offer were paid too. */
  zaroFuggovel: number;
  kategoriak: Partial<Record<Kategoria, number>>;
};

export type PenznemOsszesito = {
  penznem: string;
  /** Latest balance entry the calculation starts from. */
  alap?: { nap: string; osszeg: number };
  /** Calculated balance on the start day, before anything unpaid. */
  maiEgyenleg: number;
  legalacsonyabb: { nap: string; egyenleg: number };
  kovetkezo30: { be: number; ki: number };
  hetek: HetOsszeg[];
  honapok: HetOsszeg[];
  /** Closing balance after each day that has a movement. */
  napok: Array<{ nap: string; egyenleg: number }>;
};

export type AfaBecsles = {
  idoszak: string;
  /** Output VAT of the period (performance day), reverse charge included. */
  fizetendoAfa: number;
  /** Deductible input VAT of the period. */
  levonhato: number;
  /** Payable after the carried-over credit; 0 when the period ends in credit. */
  fizetendo: number;
  /** Credit carried to the next period (Áfa tv. 131. §), positive. */
  atvitel: number;
  esedekes: string;
};

export type Cashflow = {
  ma: string;
  /** First day of the forecast: today, or a future opening balance day. */
  indulas: string;
  hetek: Idoszak[];
  honapok: Idoszak[];
  penznemek: PenznemOsszesito[];
  /** Movements of the table (from the first week to the horizon). */
  tetelek: CashflowTetel[];
  /** Every known movement, history included. */
  mozgasok: Mozgas[];
  utemezetlen: Utemezetlen[];
  ajanlatok: AjanlatSor[];
  afa: AfaBecsles[];
};

export type CashflowBemenet = {
  ajanlatok: CashflowAjanlat[];
  projektek: ProjektKapcsolat[];
  szamlak: CashflowSzamla[];
  utemezesek: Utemezes[];
  kifizetesek?: KifizetesSor[];
  most: Date;
  egyenlegek?: Egyenleg[];
  keziTetelek?: KeziTetel[];
  szabalyok?: Szabaly[];
  bejovo?: CashflowBejovo[];
  koltsegek?: ProjektKoltsegSor[];
  /** Tools with a recorded cost. */
  eszkozok?: EszkozBeszerzesSor[];
  koltsegKapcsolatok?: KoltsegKapcsolat[];
  beallitas?: Beallitas;
};

export function hetfo(nap: string): string {
  const d = new Date(`${nap}T12:00:00Z`);
  return napHozzaad(nap, -((d.getUTCDay() + 6) % 7));
}

const napKulonbseg = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** Month `n` after the month of `nap`, as `YYYY-MM-DD` with the given day. */
const honapNap = (nap: string, n: number, d: number) =>
  new Date(Date.UTC(Number(nap.slice(0, 4)), Number(nap.slice(5, 7)) - 1 + n, d, 12))
    .toISOString()
    .slice(0, 10);

const napja = (iso: string) => budapestNap(new Date(iso));
const kerek = (n: number) => Math.round(n * 100) / 100;
const elojeles = (m: Pick<Mozgas, "irany" | "osszeg">) =>
  m.irany === "bevetel" ? m.osszeg : -m.osszeg;

/** Category of a project expense type. */
export const KOLTSEG_KATEGORIA: Record<KoltsegTipus, Kategoria> = {
  anyag: "anyag",
  uzemanyag: "utazas",
  parkolas: "utazas",
  autopalya: "utazas",
  szallas: "utazas",
  egyeb: "egyeb_kiadas",
};

/** Gross of a project expense; older records without a rate get the default one. */
export const koltsegBrutto = (k: Pick<ProjektKoltsegSor, "osszeg" | "afaKulcs">) =>
  kerek(k.osszeg * (1 + (k.afaKulcs ?? ALAP_AFA_KULCS) / 100));

/** VAT rate assumed for reverse-charge purchases (construction work is 27 %). */
const FORDITOTT_KULCS = 0.27;

const KATEGORIA_TIPUSBOL = {
  datum: "vevo",
  eloleg: "eloleg",
  fazis: "reszfizetes",
  teljesites: "teljesites",
} as const;

type Reszlet = { nap?: string; osszeg: number; kategoria: Kategoria };

/**
 * The day an instalment is expected. No day: the event it depends on is unknown, or should
 * have happened already but did not — such money cannot be counted on.
 */
function reszletNapja(
  t: UtemezesTetel,
  x: { elfogadas?: string; projektek: ProjektKapcsolat[]; ma: string },
): string | undefined {
  const tipus = t.tipus ?? "datum";
  if (tipus === "datum") return t.esedekes;
  const kesobb = (alap: string | undefined) =>
    alap === undefined ? undefined : napHozzaad(alap, t.napok ?? ALAP_NAPOK[tipus]);
  if (tipus === "eloleg") return kesobb(x.elfogadas);
  const esemeny = (kesz?: string, hatarido?: string) => {
    if (kesz) return kesobb(kesz);
    const nap = kesobb(hatarido);
    return nap && hatarido! >= x.ma ? nap : undefined;
  };
  if (tipus === "fazis") {
    const f = x.projektek.flatMap((p) => p.fazisok ?? []).find((f) => f.id === t.fazisId);
    return esemeny(f?.befejezve, f?.hatarido);
  }
  if (!x.projektek.length) return undefined;
  // Several projects: the whole work is done when the last one is.
  const legkesobbi = (v: string[]) => v.sort().at(-1);
  return x.projektek.every((p) => p.lezarva)
    ? esemeny(legkesobbi(x.projektek.map((p) => p.lezarva!)))
    : esemeny(undefined, legkesobbi(x.projektek.flatMap((p) => p.hatarido ?? [])));
}

export function cashflowSzamitas(bemenet: CashflowBemenet): Cashflow {
  // A final invoice is paid for what the advances left.
  const b = { ...bemenet, bejovo: elolegLevonas(bemenet.bejovo ?? []) };
  const ma = budapestNap(b.most);
  const beallitas = b.beallitas ?? ALAP_BEALLITAS;
  const egyenlegek = [...(b.egyenlegek ?? [])].sort((x, y) => x.nap.localeCompare(y.nap));
  /** Latest entry up to today, else the first future one (the 1 January balance). */
  const alapja = (penznem: string) => {
    const sajat = egyenlegek.filter((e) => e.penznem === penznem);
    return sajat.filter((e) => e.nap <= ma).at(-1) ?? sajat[0];
  };
  const hufAlap = alapja("HUF");
  const indulas = hufAlap && hufAlap.nap > ma ? hufAlap.nap : ma;
  const elso = hetfo(indulas);
  const hetek = Array.from({ length: HETEK_SZAMA }, (_, i) => ({
    kezdet: napHozzaad(elso, 7 * i),
    vege: napHozzaad(elso, 7 * i + 6),
  }));
  const honapok = Array.from({ length: HONAPOK_SZAMA }, (_, i) => ({
    kezdet: honapNap(indulas, i, 1),
    vege: honapNap(indulas, i + 1, 0),
  }));
  const horizont = honapok[HONAPOK_SZAMA - 1]!.vege;
  /** Money up to this day is inside the balance. */
  const lezart = (penznem: string) => alapja(penznem)?.nap;

  const mozgasok: Mozgas[] = [];
  const utemezetlen: Utemezetlen[] = [];
  const felvesz = (
    m: Omit<Mozgas, "irany" | "fuggoben" | "lejart" | "fedezet"> &
      Partial<Pick<Mozgas, "fuggoben" | "lejart" | "fedezet">>,
  ) =>
    mozgasok.push({
      fuggoben: false,
      fedezet: null,
      lejart: !m.fizetve && !m.fuggoben && m.nap < ma,
      irany: kategoriaIranya(m.kategoria),
      ...m,
    });

  const projektek = new Map(b.projektek.map((p) => [p.id, p]));
  const ajanlatok = new Map(b.ajanlatok.map((a) => [a.id, a]));
  const terv = new Map(b.utemezesek.map((u) => [`${u.forras}:${u.forrasId}`, u.tetelek]));
  const projektjei = (ajanlatId: string) =>
    b.projektek.filter((p) => p.ajanlatId === ajanlatId);
  const arany = (a?: CashflowAjanlat) =>
    a && a.fedezet !== null && a.brutto > 0 ? a.fedezet / a.brutto : null;
  const resz = (osszeg: number, r: number | null) =>
    r === null ? null : kerek(osszeg * r);

  // ── Invoices: real money, grouped by the offer / offer-less project they bill ──
  const szamlazva = new Map<string, number>();
  const befolyt = new Map<string, number>();
  for (const s of b.szamlak) {
    const projekt = s.projektId ? projektek.get(s.projektId) : undefined;
    const ajanlatId = s.ajanlatId ?? projekt?.ajanlatId;
    const kulcs = ajanlatId
      ? `ajanlat:${ajanlatId}`
      : s.projektId
        ? `projekt:${s.projektId}`
        : undefined;
    if (kulcs) {
      szamlazva.set(kulcs, (szamlazva.get(kulcs) ?? 0) + s.osszeg);
      if (s.kifizetve) befolyt.set(kulcs, (befolyt.get(kulcs) ?? 0) + s.osszeg);
    }
    const kozos = {
      penznem: s.penznem,
      osszeg: s.osszeg,
      kategoria: "vevo" as const,
      fedezet: resz(s.osszeg, arany(ajanlatId ? ajanlatok.get(ajanlatId) : undefined)),
      partnerNev: s.partnerNev,
      megnevezes: s.azonosito,
      href: `/bizonylat/szamlak/${s.id}`,
      projektId: s.projektId ?? (ajanlatId ? projektjei(ajanlatId)[0]?.id : undefined),
    };
    if (s.kifizetve) {
      felvesz({ ...kozos, nap: napja(s.kifizetve), fajta: "beerkezett", fizetve: true });
      continue;
    }
    const nap = s.esedekes ? napja(s.esedekes) : napHozzaad(ma, 8);
    felvesz({
      ...kozos,
      nap,
      fajta: s.piszkozat ? "piszkozat" : "szamla",
      fizetve: false,
      lejart: !s.piszkozat && nap < ma,
    });
  }

  // ── What is not invoiced yet: the payment plan, or an estimate ──
  const tervbol = (x: {
    kulcs: string;
    reszletek: Reszlet[] | undefined;
    /** Total to be paid; unknown for a project without an offer. */
    teljes?: number;
    becsultNap?: string;
    penznem: string;
    r: number | null;
    fuggoben: boolean;
    partnerNev: string;
    megnevezes: string;
    href: string;
    projektId?: string;
  }) => {
    const { penznem, fuggoben, partnerNev, megnevezes, href, projektId } = x;
    const kozos = { penznem, fuggoben, partnerNev, megnevezes, href };
    let levonando = szamlazva.get(x.kulcs) ?? 0;
    let hatra = x.teljes === undefined ? Infinity : Math.max(0, x.teljes - levonando);
    const hianyzik = (osszeg: number) => {
      if (osszeg >= 1) utemezetlen.push({ ...kozos, osszeg: kerek(osszeg) });
    };
    if (!x.reszletek?.length) {
      if (x.teljes === undefined || hatra < 1) return;
      // A guess that is already in the past is not money we can count on.
      if (!x.becsultNap || x.becsultNap < ma) return hianyzik(hatra);
      felvesz({
        ...kozos,
        projektId,
        nap: x.becsultNap,
        osszeg: kerek(hatra),
        kategoria: "vevo",
        fedezet: resz(hatra, x.r),
        fajta: "becsult",
        fizetve: false,
      });
      return;
    }
    // Invoices consume the earliest instalments first.
    const sorban = [...x.reszletek].sort((a, b2) =>
      (a.nap ?? "9").localeCompare(b2.nap ?? "9"),
    );
    let bizonytalan = 0;
    for (const t of sorban) {
      const fedezve = Math.min(levonando, t.osszeg);
      levonando -= fedezve;
      const osszeg = Math.min(t.osszeg - fedezve, hatra);
      if (osszeg < 1) continue;
      hatra -= osszeg;
      if (!t.nap) {
        bizonytalan += osszeg;
        continue;
      }
      felvesz({
        ...kozos,
        projektId,
        nap: t.nap,
        osszeg: kerek(osszeg),
        kategoria: t.kategoria,
        fedezet: resz(osszeg, x.r),
        fajta: "terv",
        fizetve: false,
      });
    }
    hianyzik(bizonytalan + (x.teljes === undefined ? 0 : hatra));
  };

  const feloldva = (
    tetelek: UtemezesTetel[] | undefined,
    x: { elfogadas?: string; projektek: ProjektKapcsolat[] },
  ): Reszlet[] | undefined =>
    tetelek?.map((t) => ({
      nap: reszletNapja(t, { ...x, ma }),
      osszeg: t.osszeg,
      kategoria: KATEGORIA_TIPUSBOL[t.tipus ?? "datum"],
    }));

  const jelolesek = new Map(
    (b.kifizetesek ?? []).map((k) => [`${k.forras}:${k.forrasId}`, k]),
  );
  /** The uninvoiced rest of `teljes`, received without an invoice of ours. */
  const rendezett = (
    x: Pick<
      Mozgas,
      "nap" | "penznem" | "partnerNev" | "megnevezes" | "href" | "projektId"
    > & {
      kulcs: string;
      teljes: number;
      /** Net share of the gross amount. */
      nettoArany: number;
      r: number | null;
      ajanlatId?: string;
      feltetelezett?: boolean;
    },
  ) => {
    const { kulcs, teljes, nettoArany, r, ...m } = x;
    const osszeg = kerek(teljes - (szamlazva.get(kulcs) ?? 0));
    if (osszeg < 1) return;
    befolyt.set(kulcs, (befolyt.get(kulcs) ?? 0) + osszeg);
    felvesz({
      ...m,
      osszeg,
      netto: kerek(osszeg * nettoArany),
      kategoria: "vevo",
      fedezet: resz(osszeg, r),
      fajta: "beerkezett",
      fizetve: true,
    });
  };

  for (const a of b.ajanlatok) {
    if (a.allapot !== "elfogadva" && a.allapot !== "elkuldve") continue;
    const sajat = projektjei(a.id);
    const tetelek =
      terv.get(`ajanlat:${a.id}`) ??
      sajat.map((p) => terv.get(`projekt:${p.id}`)).find(Boolean);
    const jeloles =
      a.allapot === "elfogadva" ? jelolesek.get(`ajanlat:${a.id}`) : undefined;
    // Closed work without a payment plan was settled in full on the day of closing.
    const lezarva =
      a.allapot === "elfogadva" &&
      !tetelek?.length &&
      sajat.length &&
      sajat.every((p) => p.lezarva)
        ? sajat
            .map((p) => p.lezarva!)
            .sort()
            .at(-1)
        : undefined;
    const nap = jeloles?.nap ?? lezarva;
    if (nap) {
      rendezett({
        kulcs: `ajanlat:${a.id}`,
        nap,
        teljes: a.brutto,
        nettoArany: a.brutto > 0 ? a.netto / a.brutto : 1,
        r: arany(a),
        penznem: a.penznem,
        partnerNev: a.partnerNev,
        megnevezes: `${a.azonosito} · ${a.cim}`,
        href: `/ertekesites/ajanlatok/${a.id}`,
        projektId: sajat[0]?.id,
        ajanlatId: a.id,
        ...(jeloles ? {} : { feltetelezett: true }),
      });
      continue;
    }
    // An unanswered offer can be accepted today at the earliest.
    const elfogadas = a.elfogadva ? napja(a.elfogadva) : ma;
    tervbol({
      kulcs: `ajanlat:${a.id}`,
      reszletek: feloldva(tetelek, { elfogadas, projektek: sajat }),
      teljes: a.brutto,
      becsultNap: napHozzaad(
        napja(a.elfogadva ?? a.elkuldve ?? a.letrehozva),
        ALAP_FIZETESI_NAP,
      ),
      penznem: a.penznem,
      r: arany(a),
      fuggoben: a.allapot === "elkuldve",
      partnerNev: a.partnerNev,
      megnevezes: `${a.azonosito} · ${a.cim}`,
      href: `/ertekesites/ajanlatok/${a.id}`,
      projektId: sajat[0]?.id,
    });
  }

  for (const p of b.projektek) {
    if (p.ajanlatId) continue;
    const jeloles = jelolesek.get(`projekt:${p.id}`);
    if (jeloles?.osszeg !== undefined) {
      rendezett({
        kulcs: `projekt:${p.id}`,
        nap: jeloles.nap,
        teljes: jeloles.osszeg,
        // Without an offer the VAT rate is not known.
        nettoArany: 1 / (1 + ALAP_AFA_KULCS / 100),
        r: null,
        penznem: "HUF",
        partnerNev: p.partnerNev ?? "",
        megnevezes: `${p.azonosito} · ${p.nev}`,
        href: `/projekt/${p.id}`,
        projektId: p.id,
      });
      continue;
    }
    const tetelek = terv.get(`projekt:${p.id}`);
    if (!tetelek) continue;
    tervbol({
      kulcs: `projekt:${p.id}`,
      reszletek: feloldva(tetelek, { projektek: [p] }),
      penznem: "HUF",
      r: null,
      fuggoben: false,
      partnerNev: p.partnerNev ?? "",
      megnevezes: `${p.azonosito} · ${p.nev}`,
      href: `/projekt/${p.id}`,
      projektId: p.id,
    });
  }

  // ── Money going out, and the manual items ──
  const bejovoIdk = new Set((b.bejovo ?? []).map((s) => s.id));
  const szamlaProjekt = new Map<string, string>();
  const koltsegSzamla = new Map(
    (b.koltsegKapcsolatok ?? []).map((k) => [k.projektKoltsegId, k.bejovoSzamlaId]),
  );
  for (const k of b.koltsegek ?? []) {
    const szamlaId = koltsegSzamla.get(k.id);
    if (szamlaId && bejovoIdk.has(szamlaId)) {
      szamlaProjekt.set(szamlaId, k.projektId);
      continue;
    }
    // Older records never asked for the rate or the payment: paid on their day.
    const regi = k.afaKulcs === undefined;
    felvesz({
      nap: k.fizetve ?? k.nap,
      penznem: k.penznem,
      osszeg: koltsegBrutto(k),
      kategoria: KOLTSEG_KATEGORIA[k.tipus] ?? "anyag",
      fajta: "koltseg",
      fizetve: Boolean(k.fizetve) || (regi && k.nap <= ma),
      partnerNev: projektek.get(k.projektId)?.partnerNev ?? "",
      megnevezes: k.leiras,
      href: `/projekt/koltsegek/${k.id}`,
      projektId: k.projektId,
      ...(regi ? { feltetelezett: true } : {}),
    });
  }

  for (const t of b.keziTetelek ?? []) {
    if (t.bejovoSzamlaId && bejovoIdk.has(t.bejovoSzamlaId)) {
      if (t.projektId) szamlaProjekt.set(t.bejovoSzamlaId, t.projektId);
      continue;
    }
    felvesz({
      nap: t.fizetve ?? t.esedekes,
      penznem: t.penznem,
      osszeg: t.osszeg,
      kategoria: t.kategoria,
      fajta: "kezi",
      fizetve: Boolean(t.fizetve),
      partnerNev: t.partnerNev ?? "",
      megnevezes: t.megnevezes,
      href: `/penzugy/tetelek?tetel=${t.id}`,
      projektId: t.projektId,
    });
  }

  // An invoice that arrived stands in for its occurrence of a recurring item.
  const illesztes = ismetlodoIllesztes(b.szabalyok ?? [], b.bejovo ?? []);
  for (const s of b.szabalyok ?? []) {
    const hatar = lezart(s.penznem) ?? napHozzaad(ma, -1);
    for (const e of elofordulasok(s, horizont)) {
      if (illesztes.kivaltva(s.id, e.eredetiNap)) continue;
      const rendezve = Boolean(e.fizetve) || e.nap <= hatar;
      felvesz({
        nap: e.fizetve ?? e.nap,
        penznem: s.penznem,
        osszeg: e.osszeg,
        kategoria: s.kategoria,
        fajta: "ismetlodo",
        fizetve: rendezve,
        partnerNev: "",
        megnevezes: s.megnevezes,
        href: `/penzugy/tetelek?szabaly=${s.id}`,
        projektId: s.projektId,
      });
    }
  }

  const eszkozok = b.eszkozok ?? [];
  // An advance follows its final invoice: same project and asset share.
  const vegszamlaja = new Map(
    (b.bejovo ?? []).flatMap((s) => (s.elolegIdk ?? []).map((id) => [id, s] as const)),
  );
  for (const s of b.bejovo ?? []) {
    const vegso = s.eloleg ? vegszamlaja.get(s.id) : undefined;
    const alap = vegso ?? s;
    const reszek = eszkozResz(
      s.brutto,
      alap.teljesNetto ?? alap.netto,
      eszkozNetto(alap, eszkozok),
    );
    const kozos = {
      nap: s.fizetve ?? s.hatarido ?? napHozzaad(s.kiallitas, 8),
      penznem: s.penznem,
      fajta: "bejovo" as const,
      fizetve: Boolean(s.fizetve),
      partnerNev: s.szallitoNev,
      megnevezes: s.eloleg
        ? `${s.szamlaszam} · előleg`
        : s.teljesNetto === undefined
          ? s.szamlaszam
          : `${s.szamlaszam} · végszámla (előleg levonva)`,
      href: `/bizonylat/bejovo/${s.id}`,
      projektId:
        s.projektId ??
        szamlaProjekt.get(s.id) ??
        vegso?.projektId ??
        (vegso && szamlaProjekt.get(vegso.id)),
    };
    if (reszek.eszkoz !== 0)
      felvesz({ ...kozos, osszeg: reszek.eszkoz, kategoria: "eszkoz" });
    let maradek = reszek.egyeb;
    const parok = illesztes.szamlankent.get(s.id) ?? [];
    for (const p of parok) {
      const osszeg = parResz(maradek, p.brutto, p.teljes);
      if (osszeg === 0) continue;
      maradek = kerek(maradek - osszeg);
      const fizetve = s.fizetve ?? p.fizetve;
      felvesz({
        ...kozos,
        ...(fizetve ? { nap: fizetve, fizetve: true } : {}),
        megnevezes: `${s.szamlaszam} · ${p.szabaly.megnevezes}`,
        projektId: p.szabaly.projektId ?? kozos.projektId,
        osszeg,
        kategoria: p.szabaly.kategoria,
      });
    }
    if (maradek !== 0 || (reszek.eszkoz === 0 && !parok.length))
      felvesz({
        ...kozos,
        osszeg: maradek,
        kategoria: alap.keszlet ? "anyag" : "szallito",
      });
  }

  // A hand-added tool with a price is an expense of its own, on the day it was paid.
  for (const e of onalloEszkozok(eszkozok, b.bejovo ?? [])) {
    const nap = e.beszerzes.fizetve ?? e.beszerzes.nap ?? e.felveve;
    felvesz({
      nap,
      penznem: e.beszerzes.penznem,
      osszeg: eszkozBrutto(e.beszerzes),
      kategoria: "eszkoz",
      fajta: "eszkoz",
      fizetve: Boolean(e.beszerzes.fizetve) || nap <= ma,
      partnerNev: e.beszerzes.szallito ?? "",
      megnevezes: e.megnevezes,
      href: `/eszkoz/${e.id}`,
      ...(e.beszerzes.fizetve ? {} : { feltetelezett: true }),
    });
  }

  // ── VAT estimate from the invoices (HUF) ──
  const afa = afaBecsles(b.szamlak, b.bejovo ?? [], beallitas);
  {
    const hatar = lezart("HUF") ?? napHozzaad(ma, -1);
    // A VAT payment typed in by hand replaces the estimate of that month.
    const kezi = new Set(
      mozgasok.filter((m) => m.kategoria === "afa").map((m) => m.nap.slice(0, 7)),
    );
    for (const a of afa) {
      if (a.fizetendo < 1 || a.esedekes <= hatar || kezi.has(a.esedekes.slice(0, 7)))
        continue;
      felvesz({
        nap: a.esedekes,
        penznem: "HUF",
        osszeg: a.fizetendo,
        kategoria: "afa",
        fajta: "afa",
        fizetve: false,
        partnerNev: "NAV",
        megnevezes: `ÁFA ${afaIdoszakNev(a.idoszak, beallitas.afaIdoszak)}`,
        href: "/penzugy/tetelek",
      });
    }
  }

  mozgasok.sort((a, b2) => a.nap.localeCompare(b2.nap));

  // ── The table: what is not yet inside the balance ──
  const tetelek: CashflowTetel[] = mozgasok.flatMap((m) => {
    if (m.fizetve) {
      const hatar = lezart(m.penznem);
      if (m.nap < elso || (hatar && m.nap <= hatar)) return [];
    }
    const hatas = !m.fizetve && m.nap < indulas ? indulas : m.nap;
    if (hatas > horizont) return [];
    return [{ ...m, hatas, het: Math.floor(napKulonbseg(elso, hatas) / 7) }];
  });

  const penznevek = [
    ...new Set([...tetelek.map((t) => t.penznem), ...egyenlegek.map((e) => e.penznem)]),
  ].sort((a, b2) => (a === "HUF" ? -1 : b2 === "HUF" ? 1 : a.localeCompare(b2)));

  const penznemek = penznevek.map((penznem): PenznemOsszesito => {
    const alap = alapja(penznem);
    const sajat = tetelek.filter((t) => t.penznem === penznem);
    // Opening of the first week: the entry plus what was paid between it and that week.
    const nyito = kerek(
      mozgasok
        .filter(
          (m) =>
            m.penznem === penznem &&
            m.fizetve &&
            alap !== undefined &&
            m.nap > alap.nap &&
            m.nap < elso,
        )
        .reduce((o, m) => o + elojeles(m), alap?.osszeg ?? 0),
    );
    const sorok = (idoszakok: Idoszak[]): HetOsszeg[] => {
      let egyenleg = nyito;
      let fuggovel = 0;
      return idoszakok.map((i, n) => {
        const o: HetOsszeg = {
          nyito: egyenleg,
          varhato: 0,
          varhatoFedezet: 0,
          lejart: 0,
          becsult: 0,
          fuggo: 0,
          fuggoFedezet: 0,
          fedezetNelkul: 0,
          kiadas: 0,
          lejartKiadas: 0,
          netto: 0,
          zaro: 0,
          zaroFuggovel: 0,
          kategoriak: {},
        };
        for (const t of sajat) {
          // The first period also takes anything dated before it.
          if (t.hatas > i.vege || (n > 0 && t.hatas < i.kezdet)) continue;
          if (t.fuggoben) {
            o.fuggo += t.osszeg;
            o.fuggoFedezet += t.fedezet ?? 0;
            continue;
          }
          o.kategoriak[t.kategoria] = (o.kategoriak[t.kategoria] ?? 0) + t.osszeg;
          if (t.irany === "kiadas") {
            o.kiadas += t.osszeg;
            if (t.lejart) o.lejartKiadas += t.osszeg;
            continue;
          }
          o.varhato += t.osszeg;
          o.varhatoFedezet += t.fedezet ?? 0;
          if (t.fedezet === null) o.fedezetNelkul += t.osszeg;
          if (t.lejart) o.lejart += t.osszeg;
          if (t.fajta === "becsult") o.becsult += t.osszeg;
        }
        o.netto = kerek(o.varhato - o.kiadas);
        egyenleg = kerek(egyenleg + o.netto);
        fuggovel += o.fuggo;
        o.zaro = egyenleg;
        o.zaroFuggovel = kerek(egyenleg + fuggovel);
        return o;
      });
    };

    const napiNetto = new Map<string, number>();
    for (const t of [...sajat].sort((x, y) => x.hatas.localeCompare(y.hatas)))
      if (!t.fuggoben)
        napiNetto.set(t.hatas, (napiNetto.get(t.hatas) ?? 0) + elojeles(t));
    let egyenleg = nyito;
    const napok = [...napiNetto].map(([nap, n]) => {
      egyenleg = kerek(egyenleg + n);
      return { nap, egyenleg };
    });
    const maiEgyenleg = kerek(
      sajat
        .filter((t) => t.fizetve && t.hatas <= indulas)
        .reduce((o, t) => o + elojeles(t), nyito),
    );
    const legalacsonyabb = napok
      .filter((n) => n.nap >= indulas)
      .reduce((min, n) => (n.egyenleg < min.egyenleg ? n : min), {
        nap: indulas,
        egyenleg: napok.filter((n) => n.nap <= indulas).at(-1)?.egyenleg ?? nyito,
      });
    const harminc = napHozzaad(indulas, 30);
    const kozel = sajat.filter((t) => !t.fizetve && !t.fuggoben && t.hatas <= harminc);
    const osszeg = (irany: Irany) =>
      kerek(kozel.filter((t) => t.irany === irany).reduce((o, t) => o + t.osszeg, 0));

    return {
      penznem,
      alap: alap && { nap: alap.nap, osszeg: alap.osszeg },
      maiEgyenleg,
      legalacsonyabb,
      kovetkezo30: { be: osszeg("bevetel"), ki: osszeg("kiadas") },
      hetek: sorok(hetek),
      honapok: sorok(honapok),
      napok,
    };
  });

  return {
    ma,
    indulas,
    hetek,
    honapok,
    penznemek,
    tetelek,
    mozgasok,
    utemezetlen,
    afa,
    ajanlatok: b.ajanlatok.map((a) => ({
      ...a,
      projektek: projektjei(a.id),
      szamlazva: szamlazva.get(`ajanlat:${a.id}`) ?? 0,
      befolyt: befolyt.get(`ajanlat:${a.id}`) ?? 0,
    })),
  };
}

/** What the books say the balance should be on `nap`, from an earlier entry. */
export function szamitottEgyenleg(
  mozgasok: Mozgas[],
  elozo: { nap: string; osszeg: number; penznem: string },
  nap: string,
): number {
  return kerek(
    mozgasok
      .filter(
        (m) =>
          m.penznem === elozo.penznem && !m.fuggoben && m.nap > elozo.nap && m.nap <= nap,
      )
      .reduce((o, m) => o + elojeles(m), elozo.osszeg),
  );
}

export type ProjektPenz = {
  projektId: string;
  /** Paid out so far. */
  kiadva: number;
  /** Received so far. */
  befolyt: number;
  tervezettKiadas: number;
  tervezettBevetel: number;
  /** Most of our own money tied up at any point, history and plan together. */
  maxLekotes: number;
  maxLekotesNap?: string;
};

/** Per project view of the HUF movements. */
export function projektPenzek(mozgasok: Mozgas[], ma: string): ProjektPenz[] {
  const ki = new Map<string, ProjektPenz & { allas: number }>();
  const sorban = mozgasok
    .filter((m) => m.projektId && m.penznem === "HUF" && !m.fuggoben)
    // An unpaid item of the past can happen today at the earliest.
    .map((m) => ({ ...m, hatas: !m.fizetve && m.nap < ma ? ma : m.nap }))
    .sort(
      (a, b) =>
        a.hatas.localeCompare(b.hatas) ||
        // Same day: pay first, so the tied-up money is not understated.
        (a.irany === "kiadas" ? -1 : 1) - (b.irany === "kiadas" ? -1 : 1),
    );
  for (const m of sorban) {
    const p = ki.get(m.projektId!) ?? {
      projektId: m.projektId!,
      kiadva: 0,
      befolyt: 0,
      tervezettKiadas: 0,
      tervezettBevetel: 0,
      maxLekotes: 0,
      allas: 0,
    };
    ki.set(p.projektId, p);
    if (m.irany === "kiadas") p[m.fizetve ? "kiadva" : "tervezettKiadas"] += m.osszeg;
    else p[m.fizetve ? "befolyt" : "tervezettBevetel"] += m.osszeg;
    p.allas += elojeles(m);
    if (-p.allas > p.maxLekotes) {
      p.maxLekotes = kerek(-p.allas);
      p.maxLekotesNap = m.hatas;
    }
  }
  return [...ki.values()].map(({ allas: _allas, ...p }) => p);
}

const AFA_HOSSZ = { havi: 1, negyedeves: 3, eves: 12 } as const;

export function afaIdoszakNev(kezdet: string, idoszak: Beallitas["afaIdoszak"]): string {
  if (idoszak === "eves") return `${kezdet.slice(0, 4)} év`;
  if (idoszak === "negyedeves")
    return `${kezdet.slice(0, 4)} Q${Math.floor(Number(kezdet.slice(5, 7)) / 3) + 1}`;
  return kezdet.slice(0, 7);
}

/**
 * Estimated VAT per return period (HUF invoices only). Output VAT goes by the performance
 * day of our invoices, input VAT by the performance day of the supplier invoices. Reverse
 * charge adds the self-assessed tax on both sides; a non-deductible invoice adds none.
 * A credit is carried to the next period, never refunded. An estimate, not a return.
 */
export function afaBecsles(
  szamlak: CashflowSzamla[],
  bejovo: CashflowBejovo[],
  beallitas: Beallitas,
): AfaBecsles[] {
  if (beallitas.afaIdoszak === "nincs") return [];
  const hossz = AFA_HOSSZ[beallitas.afaIdoszak];
  /** First day of the VAT period of a day. */
  const idoszak = (nap: string) => {
    const honap = Number(nap.slice(5, 7)) - 1;
    return honapNap(nap, -(honap % hossz), 1);
  };
  const ki = new Map<string, number>();
  const be = new Map<string, number>();
  const hozzaad = (m: Map<string, number>, nap: string, n: number) =>
    m.set(idoszak(nap), (m.get(idoszak(nap)) ?? 0) + n);
  for (const s of szamlak) {
    if (s.piszkozat || s.penznem !== "HUF" || s.netto === undefined) continue;
    const nap = s.teljesites ?? s.kiallitva;
    if (!nap) continue;
    hozzaad(ki, napja(nap), s.osszeg - s.netto);
  }
  for (const s of bejovo) {
    if (s.penznem !== "HUF") continue;
    const nap = s.teljesites ?? s.kiallitas;
    const ado = s.forditottAdozas ? kerek(s.netto * FORDITOTT_KULCS) : s.afa;
    if (s.forditottAdozas) hozzaad(ki, nap, ado);
    hozzaad(be, nap, s.afaNemLevonhato ? 0 : ado);
  }
  let atvitt = 0;
  return [...new Set([...ki.keys(), ...be.keys()])].sort().map((kezdet) => {
    const fizetendoAfa = kerek(ki.get(kezdet) ?? 0);
    const levonhato = kerek(be.get(kezdet) ?? 0);
    const egyenleg = kerek(fizetendoAfa - levonhato - atvitt);
    atvitt = egyenleg < 0 ? -egyenleg : 0;
    const esedekes =
      beallitas.afaIdoszak === "eves"
        ? munkanap(`${Number(kezdet.slice(0, 4)) + 1}-02-25`)
        : munkanap(honapNap(kezdet, hossz, beallitas.afaNap));
    return {
      idoszak: kezdet,
      fizetendoAfa,
      levonhato,
      fizetendo: Math.max(0, egyenleg),
      atvitel: atvitt,
      esedekes,
    };
  });
}
