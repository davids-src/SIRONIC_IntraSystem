/** Client-safe shapes returned by the finance facade. */
import type { AfaIdoszak, Irany, Kategoria } from "./constants";

export type Egyenleg = {
  id: string;
  nap: string;
  penznem: string;
  osszeg: number;
  megjegyzes?: string;
  /** What the system expected for that day before this entry. */
  szamitott?: number;
  /** Weekly closing balances forecast when the entry was saved. */
  elorejelzes: Array<{ nap: string; egyenleg: number }>;
};

export type KeziTetel = {
  id: string;
  irany: Irany;
  megnevezes: string;
  kategoria: Kategoria;
  osszeg: number;
  penznem: string;
  esedekes: string;
  fizetve?: string;
  partnerNev?: string;
  projektId?: string;
  megjegyzes?: string;
  bejovoSzamlaId?: string;
};

export type Beallitas = {
  biztonsagiMinimum: number;
  afaIdoszak: AfaIdoszak;
  /** Day of the month after the period when VAT is paid. */
  afaNap: number;
  cimzettIds: string[];
};

export const ALAP_BEALLITAS: Beallitas = {
  biztonsagiMinimum: 0,
  afaIdoszak: "havi",
  afaNap: 20,
  cimzettIds: [],
};

/** A project expense that is the same money as a supplier invoice. */
export type KoltsegKapcsolat = { projektKoltsegId: string; bejovoSzamlaId: string };
