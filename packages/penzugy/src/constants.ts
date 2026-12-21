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
  utazas: "Utazás (üzemanyag, parkolás, autópálya, szállás)",
  szallito: "Szállítói számlák",
  eszkoz: "Eszközbeszerzés",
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

export const AFA_IDOSZAKOK = ["havi", "negyedeves", "eves", "nincs"] as const;
export type AfaIdoszak = (typeof AFA_IDOSZAKOK)[number];
export const AFA_IDOSZAK_LABELS: Record<AfaIdoszak, string> = {
  havi: "Havi bevallás",
  negyedeves: "Negyedéves bevallás",
  eves: "Éves bevallás (befizetés február 25.)",
  nincs: "Ne becsüljön ÁFÁ-t",
};

/** Hungarian VAT rates (Áfa tv. 82. §); 0 = exempt, outside the scope or reverse charge. */
export const AFA_KULCSOK = [27, 18, 5, 0] as const;
/** Rate assumed for a project expense recorded before the rate was asked. */
export const ALAP_AFA_KULCS = 27;

/**
 * Rules of the health check (`/`): one day count each, 0 switches the rule off. A rule with
 * `utan` counts days past a due day (flagged from day N on), the others days spent unchanged
 * (flagged when older than N days).
 */
export const FIGYELES_SZABALYOK = {
  egyenlegFrissesseg: {
    csoport: "Cash flow",
    cimke: "A banki egyenleg elavult, ha ennél régebbi",
    alap: 7,
  },
  ajanlatValasz: {
    csoport: "Ajánlatok",
    cimke: "Elküldött ajánlatra nem jött válasz",
    alap: 7,
  },
  ajanlatUtankovetes: {
    csoport: "Ajánlatok",
    cimke: "Az utánkövetés napja után ennyivel",
    alap: 1,
    utan: true,
  },
  ajanlatAllapot: {
    csoport: "Ajánlatok",
    cimke: "Piszkozat vagy kész ajánlat nem mozdult",
    alap: 14,
  },
  ajanlatProjekt: {
    csoport: "Ajánlatok",
    cimke: "Elfogadott ajánlatnak nincs projektje vagy fizetési ütemterve",
    alap: 7,
  },
  erdeklodoReakcio: {
    csoport: "Érdeklődők",
    cimke: "Célpont érdeklődőre nem reagáltunk (nincs ajánlat, vagy csak piszkozat)",
    alap: 3,
  },
  erdeklodoLepes: {
    csoport: "Érdeklődők",
    cimke: "A következő lépés napja után ennyivel",
    alap: 1,
    utan: true,
  },
  erdeklodoAllapot: {
    csoport: "Érdeklődők",
    cimke: "Nyitott érdeklődő állapota nem változott",
    alap: 30,
  },
  projektHatarido: {
    csoport: "Projektek",
    cimke: "A projekt határideje után ennyivel (nincs lezárva)",
    alap: 1,
    utan: true,
  },
  projektMozgas: {
    csoport: "Projektek",
    cimke: "Nyitott projekt nem módosult",
    alap: 30,
  },
  projektFelfuggesztve: {
    csoport: "Projektek",
    cimke: "A projekt felfüggesztve",
    alap: 30,
  },
  projektSzamlazatlan: {
    csoport: "Projektek",
    cimke: "Lezárt projektről nincs kimenő számla",
    alap: 7,
  },
  projektUtemterv: {
    csoport: "Projektek",
    cimke: "Nyitott projektnek nincs fizetési ütemterve",
    alap: 14,
  },
} as const;
export type FigyelesKulcs = keyof typeof FIGYELES_SZABALYOK;
export const FIGYELES_KULCSOK = Object.keys(FIGYELES_SZABALYOK) as FigyelesKulcs[];
export type FigyelesiHataridok = Record<FigyelesKulcs, number>;
export const ALAP_FIGYELES = Object.fromEntries(
  FIGYELES_KULCSOK.map((k) => [k, FIGYELES_SZABALYOK[k].alap]),
) as FigyelesiHataridok;
