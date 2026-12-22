/** Client-safe vocabulary and types of the incoming (NAV) invoices. */
import type { BadgeTone } from "@erp/ui";
import type { ColumnDef } from "@erp/ui";

export const SOR_CELOK = ["keszlet", "eszkoz", "koltseg"] as const;
export type SorCel = (typeof SOR_CELOK)[number];
export const SOR_ALLAPOTOK = ["nyitott", "folyamatban", ...SOR_CELOK] as const;
export type SorAllapot = (typeof SOR_ALLAPOTOK)[number];
export const SOR_ALLAPOT_LABELS: Record<SorAllapot, string> = {
  nyitott: "Feldolgozandó",
  folyamatban: "Könyvelés megszakadt",
  keszlet: "Készletbe véve",
  eszkoz: "Eszközként felvéve",
  koltseg: "Csak költség",
};
export const SOR_ALLAPOT_TONES: Record<SorAllapot, BadgeTone> = {
  nyitott: "warning",
  folyamatban: "danger",
  keszlet: "success",
  eszkoz: "success",
  koltseg: "neutral",
};

export const NAV_MUVELET_LABELS = {
  CREATE: "Számla",
  MODIFY: "Módosító",
  STORNO: "Sztornó",
} as const;
export const NAV_MUVELET_TONES: Record<keyof typeof NAV_MUVELET_LABELS, BadgeTone> = {
  CREATE: "neutral",
  MODIFY: "warning",
  STORNO: "danger",
};

/** One receipt creates at most this many asset records. */
export const ESZKOZ_DARAB_MAX = 50;
/** A "stuck" booking may be replayed after this long. */
export const MEGSZAKADT_MS = 2 * 60_000;
export const LETOLTES_MAX_NAP = 366;

export type Konyveles = {
  cel: SorCel;
  /** Stock: the price-list product and the location ("" = none). */
  termekId?: string;
  raktarhelyKod?: string;
  /** Asset: the brand written on the new records. */
  marka?: string;
  /** Book this item without asking on the next downloads. */
  automatikus?: boolean;
};

export type BejovoSorDto = {
  index: number;
  megnevezes: string;
  cikkszam?: string;
  mennyiseg: number;
  egyseg?: string;
  netto?: number;
  nettoHuf?: number;
  afaKulcs?: number;
  allapot: SorAllapot;
  /** How the line was booked. */
  konyveles?: Konyveles & {
    cimke?: string;
    eszkozIdk: string[];
    automatikus: boolean;
    at: string;
  };
  /** The remembered choice for this supplier + item. */
  javaslat?: Konyveles & { termekNev?: string };
  /** The item is booked automatically from now on. */
  automatika: boolean;
};

export type BejovoSzamlaDetail = {
  id: string;
  szamlaszam: string;
  szallitoNev: string;
  szallitoAdoszam: string;
  muvelet: keyof typeof NAV_MUVELET_LABELS;
  eredetiSzamlaszam?: string;
  /** Numbers of later modification / cancellation invoices of this one. */
  modositok: Array<{ id: string; szamlaszam: string; muvelet: string }>;
  kiallitas: string;
  teljesites?: string;
  brutto?: number;
  fizetesiHatarido?: string;
  /** Day it was paid. */
  fizetve?: string;
  penznem: string;
  netto?: number;
  nettoHuf?: number;
  afa?: number;
  /** The project the whole invoice is a cost of. */
  projektId?: string;
  afaNemLevonhato: boolean;
  forditottAdozas: boolean;
  /** An advance (előleg) invoice: a payment on account, not a cost by itself. */
  eloleg: boolean;
  /** Advance invoices deducted from this (final) invoice. */
  elolegek: ElolegSor[];
  /** The final invoice that deducts this advance, if any. */
  vegszamla?: ElolegSor;
  /** Unlinked advances of the same supplier that could be deducted here. */
  levonhatoElolegek: ElolegSor[];
  sorok: BejovoSorDto[];
};

export type ElolegSor = {
  id: string;
  szamlaszam: string;
  brutto?: number;
  afa?: number;
  kiallitas: string;
  penznem: string;
};

export type BejovoListItem = {
  _id: string;
  szamlaszam: string;
  szallitoNev: string;
  kiallitas: string;
  muvelet: string;
  nettoHuf?: number;
  nyitott: number;
};

export const BEJOVO_LIST_COLUMNS: Array<ColumnDef<BejovoListItem>> = [
  {
    key: "szamlaszam",
    label: "Számlaszám",
    type: "string",
    sortable: true,
    searchable: true,
  },
  {
    key: "szallitoNev",
    label: "Szállító",
    type: "string",
    sortable: true,
    searchable: true,
  },
  { key: "kiallitas", label: "Kiállítva", type: "string", sortable: true },
  {
    key: "muvelet",
    label: "Fajta",
    type: "enum",
    filterable: true,
    enumValues: Object.entries(NAV_MUVELET_LABELS).map(([value, label]) => ({
      value,
      label,
    })),
    badgeTones: NAV_MUVELET_TONES,
  },
  {
    key: "nettoHuf",
    label: "Nettó (Ft)",
    type: "number",
    align: "right",
    sortable: true,
  },
  {
    key: "nyitott",
    label: "Feldolgozandó tétel",
    type: "number",
    align: "right",
    sortable: true,
  },
];

export type NavKapcsolatDto = {
  adoszam: string;
  kornyezet: "teszt" | "eles";
  kapcsolatEmail: string;
  utolsoLetoltes?: string;
  napiLetoltes: boolean;
  utolsoAutomatikus?: { at: string; uj: number; hiba?: string };
};

/** What the finance overview shows about the NAV link. */
export type NavAllapot = {
  kapcsolat: NavKapcsolatDto | null;
  szamlak: number;
  /** Invoices with lines still to be booked. */
  konyvelendo: number;
  /** Invoices without a downloaded total (left out of the cash flow). */
  hianyos: number;
  fizetetlen: number;
  /** Latest issue day among the downloaded invoices. */
  legujabb?: string;
};

export type LetoltesEredmeny = {
  uj: number;
  automatikus: number;
  /** Invoices whose data could not be read; they are retried by the next download. */
  hibas: number;
  elsoHiba?: string;
  /** True when the per-run limit was hit — run it again. */
  maradt: boolean;
};

/** Purchase data a booked invoice line hands to the asset it creates (net per piece). */
export type EszkozBeszerzesAdat = {
  nap?: string;
  netto: number;
  afaKulcs: number;
  penznem: string;
  fizetve?: string;
  bejovoSzamlaId: string;
  szamlaszam: string;
  szallito: string;
};

/** Ports implemented by the app: this package imports neither stock nor asset code. */
export type KonyvelesPortok = {
  keszlet(be: {
    termekId: string;
    mennyiseg: number;
    raktarhelyKod: string;
    egysegarHuf?: number;
    jegyzet: string;
    referencia: string;
    actorId: string;
  }): Promise<{ ok: true; cimke: string } | { ok: false; message: string }>;
  eszkoz(be: {
    megnevezes: string;
    marka?: string;
    jegyzet: string;
    forrasKulcs: string;
    actorId: string;
    /** The cost of this one piece, from the invoice line. */
    beszerzes?: EszkozBeszerzesAdat;
  }): Promise<{ ok: true; id: string } | { ok: false; message: string }>;
  /** Unit of a price-list product — automatic booking refuses a mismatch. */
  termek(id: string): Promise<{ nev: string; egyseg: string } | null>;
};
