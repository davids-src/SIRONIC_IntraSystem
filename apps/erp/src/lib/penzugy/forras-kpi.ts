/** Lead source KPIs: pure aggregation of leads and the offers that came from them. */
import type { CashflowAjanlat } from "@erp/ertekesites";

export type ForrasErdeklodo = {
  forras?: string;
  allapot: string;
  letrehozva: string;
  dontes?: string;
  ajanlatIds: string[];
};

export type ForrasSor = {
  forras: string;
  erdeklodok: number;
  /** Leads that got at least one offer. */
  ajanlatos: number;
  megnyert: number;
  elveszett: number;
  /** Won out of the decided leads, 0…1; `null` while nothing is decided. */
  nyeresiArany: number | null;
  /** Net value and margin of the accepted offers (HUF). */
  bevetel: number;
  fedezet: number;
  /** Average days from the lead to the decision. */
  dontesNap: number | null;
};

export function forrasKpi(
  erdeklodok: ForrasErdeklodo[],
  ajanlatok: CashflowAjanlat[],
): ForrasSor[] {
  const byId = new Map(ajanlatok.map((a) => [a.id, a]));
  const csoportok = new Map<string, ForrasSor & { napok: number[] }>();
  for (const e of erdeklodok) {
    const forras = e.forras?.trim() || "Nincs megadva";
    const s = csoportok.get(forras) ?? {
      forras,
      erdeklodok: 0,
      ajanlatos: 0,
      megnyert: 0,
      elveszett: 0,
      nyeresiArany: null,
      bevetel: 0,
      fedezet: 0,
      dontesNap: null,
      napok: [],
    };
    csoportok.set(forras, s);
    const sajat = e.ajanlatIds.flatMap((id) => byId.get(id) ?? []);
    const elfogadott = sajat.filter((a) => a.allapot === "elfogadva");
    const megnyert = e.allapot === "megnyert" || elfogadott.length > 0;
    const elveszett = !megnyert && e.allapot === "elveszett";
    s.erdeklodok++;
    if (e.ajanlatIds.length) s.ajanlatos++;
    if (megnyert) s.megnyert++;
    if (elveszett) s.elveszett++;
    for (const a of elfogadott.filter((a) => a.penznem === "HUF")) {
      s.bevetel += a.netto;
      s.fedezet += a.fedezet ?? 0;
    }
    const dontes = elfogadott[0]?.elfogadva ?? e.dontes;
    if ((megnyert || elveszett) && dontes)
      s.napok.push(
        Math.max(0, (Date.parse(dontes) - Date.parse(e.letrehozva)) / 86_400_000),
      );
  }
  return [...csoportok.values()]
    .map(({ napok, ...s }) => ({
      ...s,
      nyeresiArany:
        s.megnyert + s.elveszett ? s.megnyert / (s.megnyert + s.elveszett) : null,
      dontesNap: napok.length
        ? Math.round(napok.reduce((o, n) => o + n, 0) / napok.length)
        : null,
    }))
    .sort((a, b) => b.bevetel - a.bevetel || b.erdeklodok - a.erdeklodok);
}
