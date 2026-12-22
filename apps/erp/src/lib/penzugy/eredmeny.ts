/**
 * Pure management report: net, accrual based profit per period, per project, and the usual
 * financial KPIs. HUF only. Not bookkeeping: no stock valuation (a purchase is a cost when
 * performed), no depreciation, no accruals beyond the performance / due day.
 *
 * Against double counting: a project expense linked to a supplier invoice and a manual item
 * replaced by one are left out (the invoice counts); VAT payments and loan movements are not
 * profit items.
 */
import type { CashflowAjanlat } from "@erp/ertekesites";
import type { ProjektKapcsolat, ProjektKoltsegSor } from "@erp/projekt";
import type { CashflowBejovo, CashflowSzamla } from "@erp/bizonylat";
import type { EszkozBeszerzesSor } from "@erp/eszkoz";
import {
  elofordulasok,
  kategoriaIranya,
  napHozzaad,
  type Kategoria,
  type KeziTetel,
  type KoltsegKapcsolat,
  type Szabaly,
} from "@erp/penzugy/client";
import { budapestNap } from "@erp/lib/utils";
import { KOLTSEG_KATEGORIA, type Mozgas } from "./cashflow";
import { elolegLevonas } from "./eloleg";
import { ismetlodoIllesztes, parResz } from "./illesztes";
import { eszkozNetto, eszkozResz, onalloEszkozok } from "./eszkoz-koltseg";

export const EREDMENY_IDOSZAKOK = ["honap", "negyedev", "ev"] as const;
export type EredmenyIdoszak = (typeof EREDMENY_IDOSZAKOK)[number];

/** Cost groups of the report. */
export const KOLTSEG_CSOPORTOK = {
  anyag: "Anyag, alvállalkozó",
  utazas: "Utazás",
  szallito: "Szállítói számlák",
  eszkoz: "Eszközbeszerzés",
  ber: "Bér",
  ado: "Adók és járulékok",
  fix: "Fix költségek",
  egyeb_kiadas: "Egyéb kiadás",
} as const;
export type KoltsegCsoport = keyof typeof KOLTSEG_CSOPORTOK;

/** Not profit items: VAT is passed on, a loan is financing. */
const NEM_EREDMENY: Kategoria[] = ["afa", "torlesztes", "hitel"];

export type EredmenyTetel = {
  nap: string;
  osszeg: number;
  /** Direct cost of / revenue from this project. */
  projektId?: string;
  csoport: KoltsegCsoport;
};

export type EredmenySor = {
  kezdet: string;
  vege: string;
  /** Net outgoing invoices. */
  arbevetel: number;
  egyebBevetel: number;
  kozvetlen: Partial<Record<KoltsegCsoport, number>>;
  kozvetlenOsszes: number;
  /** Revenue − direct cost. */
  fedezet: number;
  fedezetSzazalek: number | null;
  rezsi: Partial<Record<KoltsegCsoport, number>>;
  rezsiOsszes: number;
  /** Revenue + other income − every cost. */
  uzemiEredmeny: number;
  /** Labour lines of the offers accepted in the period (offer based). */
  munkadij: number;
  /** Salary and contributions of the period. */
  berKoltseg: number;
};

export type ProjektEredmeny = {
  projektId: string;
  azonosito: string;
  nev: string;
  partnerNev?: string;
  arbevetel: number;
  koltseg: Partial<Record<KoltsegCsoport, number>>;
  koltsegOsszes: number;
  eredmeny: number;
  margin: number | null;
  /** From the linked offer: net value and planned cost (net − margin). */
  tervBevetel?: number;
  tervKoltseg?: number;
};

export type Kpi = {
  arbevetel12: number;
  /** Sent, unanswered offers (net). */
  pipeline: { db: number; netto: number };
  /** Accepted offers not invoiced yet (net). */
  backlog: number;
  /** Decided in the last 12 months: won / (won + lost). */
  nyeresiArany: number | null;
  /** Average days from sending to the decision (last 12 months). */
  dontesNap: number | null;
  kintlevoseg: { osszeg: number; lejart: number };
  tartozas: { osszeg: number; lejart: number };
  /** Days sales outstanding: receivables / gross revenue of 90 days × 90. */
  dso: number | null;
  /** Days payable outstanding: payables / gross purchases of 90 days × 90. */
  dpo: number | null;
  /** Average paid out per month over the last 3 months. */
  haviKiadas: number;
  /** Months the current balance covers at that spend. */
  runway: number | null;
};

export type EredmenyBemenet = {
  most: Date;
  szamlak: CashflowSzamla[];
  bejovo: CashflowBejovo[];
  koltsegek: ProjektKoltsegSor[];
  koltsegKapcsolatok: KoltsegKapcsolat[];
  eszkozok?: EszkozBeszerzesSor[];
  keziTetelek: KeziTetel[];
  szabalyok: Szabaly[];
  ajanlatok: CashflowAjanlat[];
  projektek: ProjektKapcsolat[];
  /** Cash flow movements: the ones with `netto` are revenue without an invoice. */
  mozgasok?: Mozgas[];
};

const csoportja = (k: Kategoria) =>
  (k in KOLTSEG_CSOPORTOK ? k : "egyeb_kiadas") as KoltsegCsoport;
const kerek = (n: number) => Math.round(n * 100) / 100;
const napja = (iso: string) => (iso.length === 10 ? iso : budapestNap(new Date(iso)));
const netto = (brutto: number, kulcs?: number) =>
  kulcs ? kerek(brutto / (1 + kulcs / 100)) : brutto;
const osszeg = <T>(lista: T[], f: (x: T) => number) =>
  kerek(lista.reduce((o, x) => o + f(x), 0));

/** Reverse charge purchases are 27 % (construction). */
const FORDITOTT = 0.27;

/** Periods of a year: 12 months, 4 quarters, or the year and the two before it. */
export function eredmenyIdoszakok(fajta: EredmenyIdoszak, ev: number) {
  const nap = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d, 12)).toISOString().slice(0, 10);
  if (fajta === "ev")
    return [ev - 2, ev - 1, ev].map((y) => ({
      kezdet: `${y}-01-01`,
      vege: `${y}-12-31`,
    }));
  const hossz = fajta === "honap" ? 1 : 3;
  return Array.from({ length: 12 / hossz }, (_, i) => ({
    kezdet: nap(ev, i * hossz, 1),
    vege: nap(ev, (i + 1) * hossz, 0),
  }));
}

/**
 * Every profit item up to today: revenue (positive) and costs (positive, `koltseg`), each
 * with its day and project.
 */
export function eredmenyTetelek(b: EredmenyBemenet) {
  const ma = budapestNap(b.most);
  const projektAjanlat = new Map<string, string>();
  for (const p of b.projektek)
    if (p.ajanlatId && !projektAjanlat.has(p.ajanlatId))
      projektAjanlat.set(p.ajanlatId, p.id);
  const projektek = new Set(b.projektek.map((p) => p.id));
  const sajat = (id?: string) => (id && projektek.has(id) ? id : undefined);

  const bevetel: Array<{
    nap: string;
    osszeg: number;
    projektId?: string;
    egyeb?: boolean;
  }> = [];
  const koltseg: EredmenyTetel[] = [];

  for (const s of b.szamlak) {
    if (s.piszkozat || s.penznem !== "HUF" || s.netto === undefined) continue;
    const nap = napja(s.teljesites ?? s.kiallitva ?? s.esedekes ?? "");
    if (!nap || nap > ma) continue;
    bevetel.push({
      nap,
      osszeg: s.netto,
      projektId:
        sajat(s.projektId) ?? (s.ajanlatId ? projektAjanlat.get(s.ajanlatId) : undefined),
    });
  }

  for (const m of b.mozgasok ?? []) {
    if (m.netto === undefined || m.penznem !== "HUF" || m.nap > ma) continue;
    bevetel.push({ nap: m.nap, osszeg: m.netto, projektId: sajat(m.projektId) });
  }

  const eszkozok = b.eszkozok ?? [];
  const bejovoIdk = new Set(b.bejovo.map((s) => s.id));
  const szamlaProjekt = new Map<string, string>();
  const kapcsolt = new Map(
    b.koltsegKapcsolatok.map((k) => [k.projektKoltsegId, k.bejovoSzamlaId]),
  );
  for (const k of b.koltsegek) {
    const szamla = kapcsolt.get(k.id);
    if (szamla && bejovoIdk.has(szamla)) {
      szamlaProjekt.set(szamla, k.projektId);
      continue;
    }
    if (k.penznem !== "HUF" || k.nap > ma) continue;
    const kat = KOLTSEG_KATEGORIA[k.tipus] ?? "anyag";
    koltseg.push({
      nap: k.nap,
      osszeg: k.osszeg,
      projektId: sajat(k.projektId),
      csoport: kat === "utazas" ? "utazas" : kat === "anyag" ? "anyag" : "egyeb_kiadas",
    });
  }

  const kezi = (
    t: { kategoria: Kategoria; afaKulcs?: number; projektId?: string },
    nap: string,
    brutto: number,
  ) => {
    if (nap > ma || NEM_EREDMENY.includes(t.kategoria)) return;
    const n = netto(brutto, t.afaKulcs);
    if (kategoriaIranya(t.kategoria) === "bevetel") {
      bevetel.push({ nap, osszeg: n, projektId: sajat(t.projektId), egyeb: true });
      return;
    }
    koltseg.push({
      nap,
      osszeg: n,
      projektId: sajat(t.projektId),
      csoport: csoportja(t.kategoria),
    });
  };
  for (const t of b.keziTetelek) {
    if (t.penznem !== "HUF") continue;
    if (t.bejovoSzamlaId && bejovoIdk.has(t.bejovoSzamlaId)) {
      if (t.projektId) szamlaProjekt.set(t.bejovoSzamlaId, t.projektId);
      continue;
    }
    kezi(t, t.esedekes, t.osszeg);
  }
  const illesztes = ismetlodoIllesztes(b.szabalyok, b.bejovo);
  for (const s of b.szabalyok) {
    if (s.penznem !== "HUF") continue;
    for (const e of elofordulasok(s, ma))
      if (!illesztes.kivaltva(s.id, e.eredetiNap)) kezi(s, e.nap, e.osszeg);
  }

  const rendezett = elolegLevonas(b.bejovo);
  const elolegek = new Map(rendezett.filter((s) => s.eloleg).map((s) => [s.id, s]));
  // VAT that cannot be deducted is a cost too.
  const nemLevonhato = (s: CashflowBejovo) =>
    !s.afaNemLevonhato ? 0 : s.forditottAdozas ? kerek(s.netto * FORDITOTT) : s.afa;
  for (const s of rendezett) {
    // An advance is paid on account; the final invoice carries the cost at full price.
    if (s.penznem !== "HUF" || s.eloleg) continue;
    const nap = s.teljesites ?? s.kiallitas;
    if (nap > ma) continue;
    const levont = (s.elolegIdk ?? []).flatMap((id) => {
      const e = elolegek.get(id);
      return e && e.penznem === s.penznem ? [e] : [];
    });
    const projektId =
      [s, ...levont]
        .map((x) => sajat(x.projektId) ?? sajat(szamlaProjekt.get(x.id)))
        .find(Boolean) ?? undefined;
    const osszes = kerek(
      [s, ...levont].reduce((o, x) => o + x.netto + nemLevonhato(x), 0),
    );
    // The asset lines are split off by net share; the two parts add up to the invoice.
    const reszek = eszkozResz(osszes, s.teljesNetto ?? s.netto, eszkozNetto(s, eszkozok));
    if (reszek.eszkoz !== 0)
      koltseg.push({ nap, osszeg: reszek.eszkoz, projektId, csoport: "eszkoz" });
    let maradek = reszek.egyeb;
    const parok = illesztes.szamlankent.get(s.id) ?? [];
    for (const p of parok) {
      // A matched part takes the item's cost group; loan and VAT items stay as they were.
      if (NEM_EREDMENY.includes(p.szabaly.kategoria) || !s.netto) continue;
      const resz = parResz(maradek, (osszes * p.netto) / s.netto, p.teljes);
      if (resz === 0) continue;
      maradek = kerek(maradek - resz);
      koltseg.push({
        nap,
        osszeg: resz,
        projektId: sajat(p.szabaly.projektId) ?? projektId,
        csoport: csoportja(p.szabaly.kategoria),
      });
    }
    if (maradek !== 0 || (reszek.eszkoz === 0 && !parok.length))
      koltseg.push({
        nap,
        osszeg: maradek,
        projektId,
        csoport: projektId ? "anyag" : "szallito",
      });
  }

  // A hand-added tool with a price: net on its purchase day (the whole price is a cost).
  for (const e of onalloEszkozok(eszkozok, b.bejovo)) {
    if (e.beszerzes.penznem !== "HUF") continue;
    const nap = e.beszerzes.nap ?? e.beszerzes.fizetve ?? e.felveve;
    if (nap > ma) continue;
    koltseg.push({ nap, osszeg: kerek(e.beszerzes.netto), csoport: "eszkoz" });
  }
  return { bevetel, koltseg };
}

export function eredmenySorok(
  b: EredmenyBemenet,
  idoszakok: Array<{ kezdet: string; vege: string }>,
): EredmenySor[] {
  const { bevetel, koltseg } = eredmenyTetelek(b);
  return idoszakok.map((i) => {
    const benne = (n: string) => n >= i.kezdet && n <= i.vege;
    const be = bevetel.filter((x) => benne(x.nap));
    const ki = koltseg.filter((x) => benne(x.nap));
    const csoportok = (lista: EredmenyTetel[]) => {
      const o: Partial<Record<KoltsegCsoport, number>> = {};
      for (const x of lista) o[x.csoport] = kerek((o[x.csoport] ?? 0) + x.osszeg);
      return o;
    };
    const kozvetlen = ki.filter((x) => x.projektId);
    const rezsi = ki.filter((x) => !x.projektId);
    const arbevetel = osszeg(
      be.filter((x) => !x.egyeb),
      (x) => x.osszeg,
    );
    const egyebBevetel = osszeg(
      be.filter((x) => x.egyeb),
      (x) => x.osszeg,
    );
    const kozvetlenOsszes = osszeg(kozvetlen, (x) => x.osszeg);
    const rezsiOsszes = osszeg(rezsi, (x) => x.osszeg);
    const fedezet = kerek(arbevetel - kozvetlenOsszes);
    return {
      ...i,
      arbevetel,
      egyebBevetel,
      kozvetlen: csoportok(kozvetlen),
      kozvetlenOsszes,
      fedezet,
      fedezetSzazalek: arbevetel > 0 ? fedezet / arbevetel : null,
      rezsi: csoportok(rezsi),
      rezsiOsszes,
      uzemiEredmeny: kerek(arbevetel + egyebBevetel - kozvetlenOsszes - rezsiOsszes),
      munkadij: osszeg(
        b.ajanlatok.filter(
          (a) =>
            a.allapot === "elfogadva" &&
            a.penznem === "HUF" &&
            a.elfogadva &&
            benne(napja(a.elfogadva)),
        ),
        (a) => a.munkadij,
      ),
      berKoltseg: osszeg(
        ki.filter((x) => x.csoport === "ber" || x.csoport === "ado"),
        (x) => x.osszeg,
      ),
    };
  });
}

export function projektEredmenyek(b: EredmenyBemenet): ProjektEredmeny[] {
  const { bevetel, koltseg } = eredmenyTetelek(b);
  const ajanlatok = new Map(b.ajanlatok.map((a) => [a.id, a]));
  const elsoProjekt = new Map<string, string>();
  for (const p of b.projektek)
    if (p.ajanlatId && !elsoProjekt.has(p.ajanlatId)) elsoProjekt.set(p.ajanlatId, p.id);
  return b.projektek
    .map((p): ProjektEredmeny => {
      const be = bevetel.filter((x) => x.projektId === p.id);
      const ki = koltseg.filter((x) => x.projektId === p.id);
      const koltsegek: Partial<Record<KoltsegCsoport, number>> = {};
      for (const x of ki)
        koltsegek[x.csoport] = kerek((koltsegek[x.csoport] ?? 0) + x.osszeg);
      const arbevetel = osszeg(be, (x) => x.osszeg);
      const koltsegOsszes = osszeg(ki, (x) => x.osszeg);
      const eredmeny = kerek(arbevetel - koltsegOsszes);
      // The plan of an offer with several projects belongs to the first one.
      const a =
        p.ajanlatId && elsoProjekt.get(p.ajanlatId) === p.id
          ? ajanlatok.get(p.ajanlatId)
          : undefined;
      const terv = a && a.penznem === "HUF" ? a : undefined;
      return {
        projektId: p.id,
        azonosito: p.azonosito,
        nev: p.nev,
        partnerNev: p.partnerNev,
        arbevetel,
        koltseg: koltsegek,
        koltsegOsszes,
        eredmeny,
        margin: arbevetel > 0 ? eredmeny / arbevetel : null,
        tervBevetel: terv?.netto,
        tervKoltseg:
          terv && terv.fedezet !== null ? kerek(terv.netto - terv.fedezet) : undefined,
      };
    })
    .filter((p) => p.arbevetel || p.koltsegOsszes || p.tervBevetel)
    .sort((x, y) => y.arbevetel - x.arbevetel || y.koltsegOsszes - x.koltsegOsszes);
}

export function kpik(
  b: EredmenyBemenet & { mozgasok: Mozgas[]; maiEgyenleg: number | null },
): Kpi {
  const ma = budapestNap(b.most);
  const ev = napHozzaad(ma, -365);
  const negyedev = napHozzaad(ma, -90);
  const huf = b.szamlak.filter((s) => s.penznem === "HUF" && !s.piszkozat);
  const { bevetel } = eredmenyTetelek(b);

  const szamlazott = new Map<string, number>();
  const projektAjanlat = new Map(b.projektek.map((p) => [p.id, p.ajanlatId]));
  for (const s of huf) {
    const a = s.ajanlatId ?? (s.projektId ? projektAjanlat.get(s.projektId) : undefined);
    if (a && s.netto !== undefined) szamlazott.set(a, (szamlazott.get(a) ?? 0) + s.netto);
  }
  // Paid without an invoice: nothing is left to bill.
  for (const m of b.mozgasok)
    if (m.ajanlatId && m.netto !== undefined)
      szamlazott.set(m.ajanlatId, (szamlazott.get(m.ajanlatId) ?? 0) + m.netto);
  const ajanlatok = b.ajanlatok.filter((a) => a.penznem === "HUF");
  const elkuldve = ajanlatok.filter((a) => a.allapot === "elkuldve");
  const dontott = ajanlatok.filter(
    (a) =>
      (a.allapot === "elfogadva" || a.allapot === "elutasitva") &&
      a.dontes &&
      napja(a.dontes) >= ev,
  );
  const nyert = dontott.filter((a) => a.allapot === "elfogadva").length;
  const dontesNapok = dontott.flatMap((a) =>
    a.elkuldve && a.dontes
      ? [Math.max(0, (Date.parse(a.dontes) - Date.parse(a.elkuldve)) / 86_400_000)]
      : [],
  );

  const nyitott = huf.filter((s) => !s.kifizetve);
  const kintlevoseg = {
    osszeg: osszeg(nyitott, (s) => s.osszeg),
    lejart: osszeg(
      nyitott.filter((s) => s.esedekes && napja(s.esedekes) < ma),
      (s) => s.osszeg,
    ),
  };
  const bejovo = elolegLevonas(b.bejovo).filter((s) => s.penznem === "HUF");
  const fizetetlen = bejovo.filter((s) => !s.fizetve);
  const tartozas = {
    osszeg: osszeg(fizetetlen, (s) => s.brutto),
    lejart: osszeg(
      fizetetlen.filter((s) => (s.hatarido ?? napHozzaad(s.kiallitas, 8)) < ma),
      (s) => s.brutto,
    ),
  };
  const forgalom90 = osszeg(
    huf.filter((s) => s.kiallitva && napja(s.kiallitva) >= negyedev),
    (s) => s.osszeg,
  );
  const beszerzes90 = osszeg(
    bejovo.filter((s) => s.kiallitas >= negyedev && s.kiallitas <= ma),
    (s) => s.brutto,
  );
  const kifizetve = osszeg(
    b.mozgasok.filter(
      (m) =>
        m.penznem === "HUF" &&
        m.fizetve &&
        m.irany === "kiadas" &&
        m.nap >= negyedev &&
        m.nap <= ma,
    ),
    (m) => m.osszeg,
  );
  const haviKiadas = kerek(kifizetve / 3);

  return {
    arbevetel12: osszeg(
      bevetel.filter((x) => !x.egyeb && x.nap >= ev),
      (x) => x.osszeg,
    ),
    pipeline: { db: elkuldve.length, netto: osszeg(elkuldve, (a) => a.netto) },
    backlog: osszeg(
      ajanlatok.filter((a) => a.allapot === "elfogadva"),
      (a) => Math.max(0, a.netto - (szamlazott.get(a.id) ?? 0)),
    ),
    nyeresiArany: dontott.length ? nyert / dontott.length : null,
    dontesNap: dontesNapok.length
      ? Math.round(dontesNapok.reduce((o, n) => o + n, 0) / dontesNapok.length)
      : null,
    kintlevoseg,
    tartozas,
    dso: forgalom90 > 0 ? Math.round((kintlevoseg.osszeg / forgalom90) * 90) : null,
    dpo: beszerzes90 > 0 ? Math.round((tartozas.osszeg / beszerzes90) * 90) : null,
    haviKiadas,
    runway:
      b.maiEgyenleg !== null && haviKiadas > 0
        ? Math.round((b.maiEgyenleg / haviKiadas) * 10) / 10
        : null,
  };
}
