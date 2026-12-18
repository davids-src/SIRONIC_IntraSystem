/** Client-safe vocabulary of the finance module. */

export const PENZUGY_PERMISSIONS = {
  /** Bank balances, expenses, salaries and every forecast. */
  read: "penzugy:cashflow:read",
  write: "penzugy:tetel:write",
  settings: "penzugy:beallitas:write",
} as const;

export const IRANYOK = ["bevetel", "kiadas"] as const;
export type Irany = (typeof IRANYOK)[number];
export const IRANY_LABELS: Record<Irany, string> = {
  bevetel: "Bevétel",
  kiadas: "Kiadás",
};

export const BEVETEL_KATEGORIAK = {
  eloleg: "Előleg",
  reszfizetes: "Részfizetés (előrehaladás szerint)",
  teljesites: "Teljesítés utáni fizetés",
  vevo: "Vevői befizetés",
  hitel: "Hitel, tagi kölcsön",
  egyeb_bevetel: "Egyéb bevétel",
} as const;

export const KIADAS_KATEGORIAK = {
  anyag: "Projekt anyag és alvállalkozó",
  szallito: "Szállítói számlák",
  ber: "Bér",
  ado: "Adók és járulékok",
  afa: "ÁFA",
  fix: "Fix költségek (bérlet, rezsi, előfizetés)",
  torlesztes: "Hitel törlesztés",
  egyeb_kiadas: "Egyéb kiadás",
} as const;

export type Kategoria = keyof typeof BEVETEL_KATEGORIAK | keyof typeof KIADAS_KATEGORIAK;
export const KATEGORIA_LABELS: Record<Kategoria, string> = {
  ...BEVETEL_KATEGORIAK,
  ...KIADAS_KATEGORIAK,
};
export const kategoriaIranya = (k: Kategoria): Irany =>
  k in BEVETEL_KATEGORIAK ? "bevetel" : "kiadas";

export const PENZNEMEK = ["HUF", "EUR", "USD"] as const;

export const GYAKORISAGOK = ["heti", "havi"] as const;
export type Gyakorisag = (typeof GYAKORISAGOK)[number];

export const AFA_IDOSZAKOK = ["havi", "negyedeves", "nincs"] as const;
export type AfaIdoszak = (typeof AFA_IDOSZAKOK)[number];
export const AFA_IDOSZAK_LABELS: Record<AfaIdoszak, string> = {
  havi: "Havi bevallás",
  negyedeves: "Negyedéves bevallás",
  nincs: "Ne becsüljön ÁFÁ-t",
};
