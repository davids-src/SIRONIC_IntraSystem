/** Pure warnings of a calculated cash flow. The `kulcs` is stable, so each is sent once. */
import { KATEGORIA_LABELS, napHozzaad } from "@erp/penzugy/client";
import { budapestNap } from "@erp/lib/utils";
import type { Cashflow, CashflowTetel } from "./cashflow";

/** A balance entry older than this is stale. */
export const EGYENLEG_FRISSESSEG_NAP = 7;
/** Shortfall is looked for this far ahead. */
const ELORE_NAP = 91;

export type Figyelmeztetes = {
  kulcs: string;
  tone: "danger" | "warning";
  cim: string;
  szoveg: string;
  href: string;
};

export const penz = (n: number, penznem = "HUF") =>
  `${new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 }).format(n)} ${
    penznem === "HUF" ? "Ft" : penznem
  }`;

/** The largest expenses up to the day the balance drops — what causes it. */
function okok(tetelek: CashflowTetel[], tol: string, ig: string): string {
  return tetelek
    .filter((t) => t.irany === "kiadas" && !t.fizetve && t.hatas >= tol && t.hatas <= ig)
    .sort((a, b) => b.osszeg - a.osszeg)
    .slice(0, 3)
    .map(
      (t) =>
        `${t.megnevezes} (${KATEGORIA_LABELS[t.kategoria]}, ${penz(t.osszeg, t.penznem)})`,
    )
    .join("; ");
}

export function figyelmeztetesek(
  c: Cashflow,
  biztonsagiMinimum: number,
  /** Days after which a balance entry is stale; 0 = never. */
  frissesseg = EGYENLEG_FRISSESSEG_NAP,
): Figyelmeztetes[] {
  const ki: Figyelmeztetes[] = [];
  const hatar = napHozzaad(c.indulas, ELORE_NAP);

  for (const p of c.penznemek) {
    if (!p.alap) {
      ki.push({
        kulcs: `egyenleg:${p.penznem}:nincs`,
        tone: "warning",
        cim: `Nincs rögzített ${p.penznem} egyenleg`,
        szoveg: "Az előrejelzés nulláról indul, amíg meg nem adod a számla egyenlegét.",
        href: "/penzugy/egyenleg",
      });
    } else if (frissesseg > 0 && p.alap.nap < napHozzaad(c.ma, -frissesseg)) {
      ki.push({
        kulcs: `egyenleg:${p.penznem}:${p.alap.nap}`,
        tone: "warning",
        cim: `Elavult ${p.penznem} egyenleg`,
        szoveg: `Az utolsó rögzítés napja ${p.alap.nap}. Vidd fel a mai banki egyenleget.`,
        href: "/penzugy/egyenleg",
      });
    }

    // Without a balance a shortfall would be a guess.
    if (!p.alap) continue;
    const min = p.penznem === "HUF" ? biztonsagiMinimum : 0;
    const jovo = p.napok.filter((n) => n.nap >= c.indulas && n.nap <= hatar);
    const gond = (kuszob: number, fajta: string, cim: string) => {
      const elso =
        p.maiEgyenleg < kuszob
          ? { nap: c.indulas, egyenleg: p.maiEgyenleg }
          : jovo.find((n) => n.egyenleg < kuszob);
      if (!elso) return false;
      const het = c.hetek.find((h) => elso.nap >= h.kezdet && elso.nap <= h.vege);
      const okozo = okok(
        c.tetelek.filter((t) => t.penznem === p.penznem),
        c.indulas,
        elso.nap,
      );
      ki.push({
        // Already short today: one announcement, not a new one every week.
        kulcs: `${fajta}:${p.penznem}:${
          elso.nap === c.indulas ? "most" : (het?.kezdet ?? elso.nap)
        }`,
        tone: "danger",
        cim: `${cim}: ${elso.nap}`,
        szoveg: `A várható egyenleg ${penz(elso.egyenleg, p.penznem)}.${
          okozo ? ` Legnagyobb kiadások addig: ${okozo}.` : ""
        }`,
        href: "/penzugy/cashflow",
      });
      return true;
    };
    if (!gond(0, "hiany", "Fedezethiány várható") && min > 0)
      gond(min, "minimum", "Az egyenleg a biztonsági minimum alá megy");
  }

  for (const t of c.tetelek) {
    if (!t.lejart) continue;
    const be = t.irany === "bevetel";
    ki.push({
      kulcs: `lejart:${t.href}:${t.nap}:${t.kategoria}`,
      tone: "danger",
      cim: `${be ? "Lejárt kintlévőség" : "Lejárt fizetendő"}: ${t.megnevezes}`,
      szoveg: `${penz(t.osszeg, t.penznem)}, esedékes volt ${t.nap}${
        t.partnerNev ? ` — ${t.partnerNev}` : ""
      }.`,
      href: t.href,
    });
  }

  const tervvel = new Set(c.tetelek.filter((t) => t.fajta === "terv").map((t) => t.href));
  for (const a of c.ajanlatok) {
    const href = `/ertekesites/ajanlatok/${a.id}`;
    if (
      a.allapot === "elfogadva" &&
      a.szamlazva < a.brutto - 1 &&
      !tervvel.has(href) &&
      (c.tetelek.some((t) => t.href === href && t.fajta === "becsult") ||
        c.utemezetlen.some((u) => u.href === href))
    )
      ki.push({
        kulcs: `terv:${a.id}`,
        tone: "warning",
        cim: `Nincs használható fizetési ütemterv: ${a.azonosito}`,
        szoveg: `${a.cim} — ${a.partnerNev}. Az elfogadott ajánlat pénze nincs pontosan ütemezve.`,
        href,
      });
    const utankovetes = a.utankovetes && budapestNap(new Date(a.utankovetes));
    if (a.allapot === "elkuldve" && utankovetes && utankovetes <= c.ma)
      ki.push({
        kulcs: `utankovetes:${a.id}:${utankovetes}`,
        tone: "warning",
        cim: `Ajánlat utánkövetése esedékes: ${a.azonosito}`,
        szoveg: `${a.cim} — ${a.partnerNev}, ${utankovetes}.`,
        href,
      });
  }

  return ki.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "danger" ? -1 : 1));
}
