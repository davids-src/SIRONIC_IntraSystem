/**
 * Health check of the business (`/`): pure rules over offers, leads, projects and the cash
 * flow. Each rule has a day count in the finance settings (0 = off); a row appears on the
 * day its age reaches the count and turns red at twice the count (deadlines: red at once).
 * Withdrawn offers (archived or rejected) are never flagged.
 */
import type { FigyeltAjanlat, Utemezes } from "@erp/ertekesites";
import type { ProjektKapcsolat } from "@erp/projekt";
import type { CashflowSzamla } from "@erp/bizonylat";
import {
  FIGYELES_SZABALYOK,
  type FigyelesKulcs,
  type FigyelesiHataridok,
} from "@erp/penzugy/client";
import { budapestNap } from "@erp/lib/utils";

export type FigyeltErdeklodo = {
  id: string;
  azonosito: string;
  cegNev: string;
  allapot: string;
  allapotValtozas: string;
  letrehozva: string;
  kovetkezoLepes?: string;
  kovetkezoLepesIdopont?: string;
  felelosId?: string;
  ajanlatIds: string[];
};

export const EGESZSEG_MODULOK = ["cashflow", "ajanlat", "erdeklodo", "projekt"] as const;
export type EgeszsegModul = (typeof EGESZSEG_MODULOK)[number];

export type EgeszsegTetel = {
  /** Stable: `eg:<rule>:<record id>` — the notification goes out once per key. */
  kulcs: string;
  modul: EgeszsegModul;
  szabaly: FigyelesKulcs;
  tone: "danger" | "warning";
  cim: string;
  szoveg: string;
  href: string;
  /** Age (or lateness) in days. */
  napok: number;
  felelosId?: string;
};

export type EgeszsegHonap = {
  kezdet: string;
  netto: number;
  zaro: number;
  /** Lowest expected balance inside the month. */
  legalacsonyabb: number;
  tone: "success" | "warning" | "danger";
};

export type EgeszsegCashflow = {
  penznem: string;
  honapok: EgeszsegHonap[];
  /** First day the expected balance goes below zero. */
  elsoHiany?: { nap: string; egyenleg: number };
  /** Day of the latest bank balance entry; missing: none recorded. */
  egyenlegNap?: string;
  egyenlegElavult: boolean;
};

/** The part of a calculated cash flow the health check reads. */
export type CashflowKivonat = {
  ma: string;
  indulas: string;
  honapok: Array<{ kezdet: string; vege: string }>;
  biztonsagiMinimum: number;
  penznemek: Array<{
    penznem: string;
    alap?: { nap: string };
    honapok: Array<{ nyito: number; netto: number; zaro: number }>;
    napok: Array<{ nap: string; egyenleg: number }>;
  }>;
};

export type EgeszsegBemenet = {
  most: Date;
  hataridok: FigyelesiHataridok;
  cashflow?: CashflowKivonat;
  ajanlatok?: FigyeltAjanlat[];
  erdeklodok?: FigyeltErdeklodo[];
  projektek?: ProjektKapcsolat[];
  utemezesek?: Utemezes[];
  szamlak?: CashflowSzamla[];
};

export type Egeszsegkep = {
  ma: string;
  tetelek: EgeszsegTetel[];
  cashflow: EgeszsegCashflow[];
};

/** Leads in these statuses are finished or parked: never stale. */
export const ERDEKLODO_NYUGVO = [
  "megnyert",
  "elveszett",
  "nincs_valasz",
  "nem_relevans",
  "kesobb",
];

const napKulonbseg = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export function egeszsegkep(b: EgeszsegBemenet): Egeszsegkep {
  const ma = budapestNap(b.most);
  const h = b.hataridok;
  const napja = (iso: string) => (iso.length === 10 ? iso : budapestNap(new Date(iso)));
  /** Days from `iso` to today. */
  const kor = (iso: string | undefined) => (iso ? napKulonbseg(napja(iso), ma) : -1);
  const tetelek: EgeszsegTetel[] = [];

  /**
   * Adds a row once the rule's count is passed (a due-day rule: reached); red at twice the
   * count, or at once with `piros`.
   */
  const szabaly = (
    k: FigyelesKulcs,
    napok: number,
    t: Omit<EgeszsegTetel, "kulcs" | "szabaly" | "tone" | "napok"> & {
      id: string;
      piros?: boolean;
    },
  ) => {
    const n = h[k];
    const utan = "utan" in FIGYELES_SZABALYOK[k];
    const eleri = (x: number) => (utan ? napok >= x : napok > x);
    if (!n || !eleri(n)) return false;
    const { id, piros, ...tobbi } = t;
    tetelek.push({
      ...tobbi,
      kulcs: `eg:${k}:${id}`,
      szabaly: k,
      tone: piros || eleri(2 * n) ? "danger" : "warning",
      napok,
    });
    return true;
  };

  // ── Offers ──
  const ajanlatok = b.ajanlatok ?? [];
  const projektek = b.projektek ?? [];
  const tervek = new Set((b.utemezesek ?? []).map((u) => `${u.forras}:${u.forrasId}`));
  const szamlazottAjanlat = new Set<string>();
  const szamlazottProjekt = new Set<string>();
  const projektAjanlata = new Map(projektek.map((p) => [p.id, p.ajanlatId]));
  for (const s of b.szamlak ?? []) {
    if (s.projektId) szamlazottProjekt.add(s.projektId);
    const a = s.ajanlatId ?? (s.projektId ? projektAjanlata.get(s.projektId) : undefined);
    if (a) szamlazottAjanlat.add(a);
  }
  for (const a of ajanlatok) {
    const href = `/ertekesites/ajanlatok/${a.id}`;
    const alap = {
      id: a.id,
      modul: "ajanlat" as const,
      href,
      felelosId: a.felelosId,
    };
    const nev = `${a.azonosito} · ${a.cim}`;
    if (a.allapot === "elkuldve") {
      const n = kor(a.elkuldve ?? a.allapotValtozas);
      szabaly("ajanlatValasz", n, {
        ...alap,
        cim: `Nincs válasz az ajánlatra: ${nev}`,
        szoveg: `${a.partnerNev} — ${n} napja elküldve, nem jött válasz.`,
      });
      if (a.utankovetes) {
        const kesik = kor(a.utankovetes);
        szabaly("ajanlatUtankovetes", kesik, {
          ...alap,
          cim: `Elmaradt utánkövetés: ${nev}`,
          szoveg: `${a.partnerNev} — az utánkövetés napja ${napja(a.utankovetes)} volt.`,
        });
      }
    }
    if (a.allapot === "piszkozat" || a.allapot === "kesz") {
      const n = kor(a.allapotValtozas);
      szabaly("ajanlatAllapot", n, {
        ...alap,
        cim: `${a.allapot === "piszkozat" ? "Piszkozat" : "Kész, de el nem küldött"} ajánlat: ${nev}`,
        szoveg: `${a.partnerNev} — ${n} napja ebben az állapotban.`,
      });
    }
    if (a.allapot === "elfogadva") {
      const sajat = projektek.filter((p) => p.ajanlatId === a.id);
      const terv =
        tervek.has(`ajanlat:${a.id}`) || sajat.some((p) => tervek.has(`projekt:${p.id}`));
      const hiany = [
        sajat.length ? "" : "projekt",
        terv || szamlazottAjanlat.has(a.id) ? "" : "fizetési ütemterv",
      ].filter(Boolean);
      if (hiany.length) {
        const n = kor(a.allapotValtozas);
        szabaly("ajanlatProjekt", n, {
          ...alap,
          cim: `Elfogadott ajánlat ${hiany.join(" és ")} nélkül: ${nev}`,
          szoveg: `${a.partnerNev} — ${n} napja elfogadva.`,
        });
      }
    }
  }

  // ── Leads ──
  const ajanlatAllapot = new Map(ajanlatok.map((a) => [a.id, a.allapot]));
  for (const e of b.erdeklodok ?? []) {
    if (ERDEKLODO_NYUGVO.includes(e.allapot)) continue;
    const alap = {
      id: e.id,
      modul: "erdeklodo" as const,
      href: `/partner/erdeklodok/${e.id}`,
      felelosId: e.felelosId,
    };
    const nev = `${e.azonosito} · ${e.cegNev}`;
    const valaszolt = e.ajanlatIds.some((id) => {
      const all = ajanlatAllapot.get(id);
      return all !== undefined && all !== "piszkozat";
    });
    const n = kor(e.allapotValtozas);
    const reakcio =
      e.allapot === "cel" &&
      !valaszolt &&
      szabaly("erdeklodoReakcio", n, {
        ...alap,
        cim: `Nem reagáltunk az érdeklődőre: ${nev}`,
        szoveg: `${n} napja felvéve, ${e.ajanlatIds.length ? "csak piszkozat ajánlat van" : "nincs ajánlat"}.`,
      });
    if (e.kovetkezoLepesIdopont) {
      const kesik = kor(e.kovetkezoLepesIdopont);
      szabaly("erdeklodoLepes", kesik, {
        ...alap,
        cim: `Elmaradt következő lépés: ${nev}`,
        szoveg: `${e.kovetkezoLepes ? `„${e.kovetkezoLepes}” — ` : ""}esedékes volt ${napja(e.kovetkezoLepesIdopont)}.`,
      });
    }
    if (!reakcio)
      szabaly("erdeklodoAllapot", n, {
        ...alap,
        cim: `Régóta változatlan érdeklődő: ${nev}`,
        szoveg: `${n} napja ugyanabban az állapotban.`,
      });
  }

  // ── Projects ──
  for (const p of projektek) {
    const alap = {
      id: p.id,
      modul: "projekt" as const,
      href: `/projekt/${p.id}`,
      felelosId: p.felelosId,
    };
    const nev = `${p.azonosito} · ${p.nev}`;
    const kiegeszites = p.partnerNev ? `${p.partnerNev} — ` : "";
    if (p.allapot !== "lezart" && p.hatarido) {
      const kesik = kor(p.hatarido);
      szabaly("projektHatarido", kesik, {
        ...alap,
        piros: true,
        cim: `Lejárt projekt határidő: ${nev}`,
        szoveg: `${kiegeszites}a határidő ${p.hatarido} volt (${kesik} napja).`,
      });
    }
    if (p.allapot === "nyitott") {
      const utolso = [p.allapotValtozas, p.modositva].filter(Boolean).sort().at(-1);
      const n = kor(utolso);
      szabaly("projektMozgas", n, {
        ...alap,
        cim: `Nem mozdul a projekt: ${nev}`,
        szoveg: `${kiegeszites}${n} napja nem módosult.`,
      });
      const terv =
        tervek.has(`projekt:${p.id}`) ||
        (p.ajanlatId && tervek.has(`ajanlat:${p.ajanlatId}`));
      if (!terv && !szamlazottProjekt.has(p.id)) {
        const k = kor(p.letrehozva);
        szabaly("projektUtemterv", k, {
          ...alap,
          cim: `Nincs fizetési ütemterv: ${nev}`,
          szoveg: `${kiegeszites}a projekt ${k} napja nyitott, a cash flow nem tudja, mikor fizetnek.`,
        });
      }
    }
    if (p.allapot === "felfuggesztett") {
      const n = kor(p.allapotValtozas);
      szabaly("projektFelfuggesztve", n, {
        ...alap,
        cim: `Régóta felfüggesztett projekt: ${nev}`,
        szoveg: `${kiegeszites}${n} napja felfüggesztve.`,
      });
    }
    if (p.allapot === "lezart") {
      const szamlazva =
        szamlazottProjekt.has(p.id) ||
        (p.ajanlatId && szamlazottAjanlat.has(p.ajanlatId));
      if (!szamlazva) {
        const n = kor(p.lezarva ?? p.allapotValtozas);
        szabaly("projektSzamlazatlan", n, {
          ...alap,
          piros: true,
          cim: `Lezárt, de nem számlázott projekt: ${nev}`,
          szoveg: `${kiegeszites}${n} napja lezárva, nincs hozzá kimenő számla.`,
        });
      }
    }
  }

  // ── Cash flow ──
  const cashflow: EgeszsegCashflow[] = [];
  const c = b.cashflow;
  if (c) {
    for (const p of c.penznemek) {
      const min = p.penznem === "HUF" ? c.biztonsagiMinimum : 0;
      const honapok = c.honapok.map((i, n): EgeszsegHonap => {
        const sor = p.honapok[n]!;
        const legalacsonyabb = p.napok
          .filter((d) => d.nap >= i.kezdet && d.nap <= i.vege && d.nap >= c.indulas)
          .reduce((m, d) => Math.min(m, d.egyenleg), Math.min(sor.nyito, sor.zaro));
        return {
          kezdet: i.kezdet,
          netto: sor.netto,
          zaro: sor.zaro,
          legalacsonyabb,
          tone:
            legalacsonyabb < 0
              ? "danger"
              : legalacsonyabb < min || sor.netto < 0
                ? "warning"
                : "success",
        };
      });
      const elsoHiany = p.napok.find((d) => d.nap >= c.indulas && d.egyenleg < 0);
      const frissesseg = h.egyenlegFrissesseg;
      const egyenlegElavult =
        frissesseg > 0 && (!p.alap || napKulonbseg(p.alap.nap, ma) > frissesseg);
      cashflow.push({
        penznem: p.penznem,
        honapok,
        elsoHiany,
        egyenlegNap: p.alap?.nap,
        egyenlegElavult,
      });
    }
  }

  const sorrend = (t: EgeszsegTetel) => (t.tone === "danger" ? 0 : 1);
  tetelek.sort((x, y) => sorrend(x) - sorrend(y) || y.napok - x.napok);
  return { ma, tetelek, cashflow };
}
