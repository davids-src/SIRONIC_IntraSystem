/** Client-safe shapes returned by the finance facade. */
import {
  ALAP_FIGYELES,
  type AfaIdoszak,
  type FigyelesiHataridok,
  type Irany,
  type Kategoria,
} from "./constants";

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
  /** VAT rate inside the gross amount, to net it for the profit report; none = no VAT. */
  afaKulcs?: number;
};

export type Beallitas = {
  biztonsagiMinimum: number;
  afaIdoszak: AfaIdoszak;
  /** Day of the month after the period when VAT is paid. */
  afaNap: number;
  cimzettIds: string[];
  /** Day counts of the health check rules; 0 = off. */
  figyeles: FigyelesiHataridok;
};

export const ALAP_BEALLITAS: Beallitas = {
  biztonsagiMinimum: 0,
  afaIdoszak: "havi",
  afaNap: 20,
  cimzettIds: [],
  figyeles: ALAP_FIGYELES,
};

/** A project expense that is the same money as a supplier invoice. */
export type KoltsegKapcsolat = { projektKoltsegId: string; bejovoSzamlaId: string };
