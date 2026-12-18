/** Vocabulary of the company pick lists (`ceg_adatok`). No server imports: forms use it too. */
export const TORZSLISTAK = [
  {
    kulcs: "hibajegyKategoriak",
    cim: "Hibajegy kategóriák",
    hol: "hibajegy és karbantartási terv",
  },
  { kulcs: "munkalapKategoriak", cim: "Munkalap kategóriák", hol: "munkalap" },
  {
    kulcs: "projektKategoriak",
    cim: "Projekt kategóriák",
    hol: "projekt és ellenőrzőlista-sablon",
  },
  {
    kulcs: "szerzodesKategoriak",
    cim: "Szerződés kategóriák",
    hol: "szerződés és szerződés-sablon",
  },
  { kulcs: "munkalapEgysegek", cim: "Mértékegységek", hol: "munkalap tételei" },
  { kulcs: "partnerCimkek", cim: "Partner címkék", hol: "partner adatlap" },
  {
    kulcs: "erdeklodoForrasok",
    cim: "Érdeklődő források",
    hol: "érdeklődő (honnan jött)",
  },
] as const;

export type TorzslistaKulcs = (typeof TORZSLISTAK)[number]["kulcs"];

export type TermekKategoria = { nev: string; elotag: string };

export type Torzslistak = Record<TorzslistaKulcs, string[]> & {
  termekKategoriak: TermekKategoria[];
};

export const URES_TORZSLISTAK: Torzslistak = {
  hibajegyKategoriak: [],
  munkalapKategoriak: [],
  projektKategoriak: [],
  szerzodesKategoriak: [],
  munkalapEgysegek: [],
  partnerCimkek: [],
  erdeklodoForrasok: [],
  termekKategoriak: [],
};
