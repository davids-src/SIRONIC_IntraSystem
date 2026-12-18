/**
 * Pure 13-week cash flow: joins offers, projects, invoices and payment plans into dated income
 * items and weekly totals. Days are `YYYY-MM-DD` Budapest calendar days; currencies are never
 * added together.
 */
import type { CashflowAjanlat, Utemezes } from "@erp/ertekesites";
import type { ProjektKapcsolat } from "@erp/projekt";
import type { CashflowSzamla } from "@erp/bizonylat";
import { budapestNap } from "@erp/lib/utils";

export const HETEK_SZAMA = 13;
/** Estimated payment of an offer without a plan: this many days after it was accepted / sent. */
export const ALAP_FIZETESI_NAP = 30;

export const TETEL_FAJTAK = [
  "terv",
  "becsult",
  "szamla",
  "piszkozat",
  "beerkezett",
] as const;
export type TetelFajta = (typeof TETEL_FAJTAK)[number];
export const TETEL_FAJTA_LABELS: Record<TetelFajta, string> = {
  terv: "Ütemterv",
  becsult: "Becslés (nincs ütemterv)",
  szamla: "Számla",
  piszkozat: "Számlapiszkozat",
  beerkezett: "Beérkezett",
};

export type CashflowTetel = {
  nap: string;
  /** 0…12 */
  het: number;
  penznem: string;
  /** Gross money expected (or received). */
  osszeg: number;
  /** Margin share of the money; `null` when unknown. */
  fedezet: number | null;
  fajta: TetelFajta;
  lejart: boolean;
  /** Offer sent but not answered yet — never part of the expected totals. */
  fuggoben: boolean;
  partnerNev: string;
  megnevezes: string;
  href: string;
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

export type HetOsszeg = {
  varhato: number;
  varhatoFedezet: number;
  lejart: number;
  fuggo: number;
  fuggoFedezet: number;
  /** Part of `varhato` whose margin is unknown. */
  fedezetNelkul: number;
};

export type Cashflow = {
  hetek: Array<{ kezdet: string; vege: string }>;
  penznemek: Array<{ penznem: string; hetek: HetOsszeg[] }>;
  tetelek: CashflowTetel[];
  utemezetlen: Utemezetlen[];
  ajanlatok: AjanlatSor[];
};

export type CashflowBemenet = {
  ajanlatok: CashflowAjanlat[];
  projektek: ProjektKapcsolat[];
  szamlak: CashflowSzamla[];
  utemezesek: Utemezes[];
  most: Date;
};

export function napHozzaad(nap: string, n: number): string {
  const d = new Date(`${nap}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function hetfo(nap: string): string {
  const d = new Date(`${nap}T12:00:00Z`);
  return napHozzaad(nap, -((d.getUTCDay() + 6) % 7));
}

const napja = (iso: string) => budapestNap(new Date(iso));
const kerek = (n: number) => Math.round(n * 100) / 100;

export function cashflowSzamitas(b: CashflowBemenet): Cashflow {
  const ma = budapestNap(b.most);
  const elso = hetfo(ma);
  const hetek = Array.from({ length: HETEK_SZAMA }, (_, i) => ({
    kezdet: napHozzaad(elso, 7 * i),
    vege: napHozzaad(elso, 7 * i + 6),
  }));
  const vege = hetek[HETEK_SZAMA - 1]!.vege;
  const hetIndex = (nap: string) =>
    nap < elso ? 0 : hetek.findIndex((h) => nap >= h.kezdet && nap <= h.vege);

  const tetelek: CashflowTetel[] = [];
  const utemezetlen: Utemezetlen[] = [];
  const felvesz = (t: Omit<CashflowTetel, "het">) => {
    if (t.nap <= vege) tetelek.push({ ...t, het: hetIndex(t.nap) });
  };

  const projektek = new Map(b.projektek.map((p) => [p.id, p]));
  const ajanlatok = new Map(b.ajanlatok.map((a) => [a.id, a]));
  const terv = new Map(b.utemezesek.map((u) => [`${u.forras}:${u.forrasId}`, u.tetelek]));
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
      fedezet: resz(s.osszeg, arany(ajanlatId ? ajanlatok.get(ajanlatId) : undefined)),
      fuggoben: false,
      partnerNev: s.partnerNev,
      megnevezes: s.azonosito,
      href: `/bizonylat/szamlak/${s.id}`,
    };
    if (s.kifizetve) {
      const nap = napja(s.kifizetve);
      if (nap >= elso) felvesz({ ...kozos, nap, fajta: "beerkezett", lejart: false });
      continue;
    }
    const nap = s.esedekes ? napja(s.esedekes) : napHozzaad(ma, 8);
    felvesz({
      ...kozos,
      nap,
      fajta: s.piszkozat ? "piszkozat" : "szamla",
      lejart: !s.piszkozat && nap < ma,
    });
  }

  // ── What is not invoiced yet: the payment plan, or an estimate ──
  const tervbol = (x: {
    kulcs: string;
    reszletek: Array<{ esedekes: string; osszeg: number }> | undefined;
    /** Total to be paid; unknown for a project without an offer. */
    teljes?: number;
    becsultNap?: string;
    penznem: string;
    r: number | null;
    fuggoben: boolean;
    partnerNev: string;
    megnevezes: string;
    href: string;
  }) => {
    const { penznem, fuggoben, partnerNev, megnevezes, href } = x;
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
        nap: x.becsultNap,
        osszeg: kerek(hatra),
        fedezet: resz(hatra, x.r),
        fajta: "becsult",
        lejart: false,
      });
      return;
    }
    // Invoices consume the earliest instalments first.
    for (const t of x.reszletek) {
      const fedezve = Math.min(levonando, t.osszeg);
      levonando -= fedezve;
      const osszeg = Math.min(t.osszeg - fedezve, hatra);
      if (osszeg < 1) continue;
      hatra -= osszeg;
      felvesz({
        ...kozos,
        nap: t.esedekes,
        osszeg: kerek(osszeg),
        fedezet: resz(osszeg, x.r),
        fajta: "terv",
        lejart: !fuggoben && t.esedekes < ma,
      });
    }
    if (x.teljes !== undefined) hianyzik(hatra);
  };

  const projektjei = (ajanlatId: string) =>
    b.projektek.filter((p) => p.ajanlatId === ajanlatId);

  for (const a of b.ajanlatok) {
    if (a.allapot !== "elfogadva" && a.allapot !== "elkuldve") continue;
    const reszletek =
      terv.get(`ajanlat:${a.id}`) ??
      projektjei(a.id)
        .map((p) => terv.get(`projekt:${p.id}`))
        .find(Boolean);
    tervbol({
      kulcs: `ajanlat:${a.id}`,
      reszletek,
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
    });
  }

  for (const p of b.projektek) {
    if (p.ajanlatId) continue;
    const reszletek = terv.get(`projekt:${p.id}`);
    if (!reszletek) continue;
    tervbol({
      kulcs: `projekt:${p.id}`,
      reszletek,
      penznem: "HUF",
      r: null,
      fuggoben: false,
      partnerNev: p.partnerNev ?? "",
      megnevezes: `${p.azonosito} · ${p.nev}`,
      href: `/projekt/${p.id}`,
    });
  }

  tetelek.sort((a, b2) => a.nap.localeCompare(b2.nap));

  const penznemek = [...new Set(tetelek.map((t) => t.penznem))]
    .sort((a, b2) => (a === "HUF" ? -1 : b2 === "HUF" ? 1 : a.localeCompare(b2)))
    .map((penznem) => ({
      penznem,
      hetek: hetek.map((_, i) => {
        const o: HetOsszeg = {
          varhato: 0,
          varhatoFedezet: 0,
          lejart: 0,
          fuggo: 0,
          fuggoFedezet: 0,
          fedezetNelkul: 0,
        };
        for (const t of tetelek) {
          if (t.het !== i || t.penznem !== penznem) continue;
          if (t.fuggoben) {
            o.fuggo += t.osszeg;
            o.fuggoFedezet += t.fedezet ?? 0;
            continue;
          }
          o.varhato += t.osszeg;
          o.varhatoFedezet += t.fedezet ?? 0;
          if (t.fedezet === null) o.fedezetNelkul += t.osszeg;
          if (t.lejart) o.lejart += t.osszeg;
        }
        return o;
      }),
    }));

  return {
    hetek,
    penznemek,
    tetelek,
    utemezetlen,
    ajanlatok: b.ajanlatok.map((a) => ({
      ...a,
      projektek: projektjei(a.id),
      szamlazva: szamlazva.get(`ajanlat:${a.id}`) ?? 0,
      befolyt: befolyt.get(`ajanlat:${a.id}`) ?? 0,
    })),
  };
}
