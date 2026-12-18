import mongoose, { Schema } from "mongoose";

/**
 * The single `ceg_adatok` record (`kulcs: "alap"`), carried over from the legacy CRM settings.
 * The pick lists are edited here; the company fields are only read, as the fallback for the
 * document data that now lives in branding.
 */
export interface ICegAdat {
  kulcs: string;
  nev?: string;
  cim?: string;
  adoszam?: string;
  cegjegyzekszam?: string;
  bankszamlaszam?: string;
  iban?: string;
  email?: string;
  telefon?: string;
  weboldal?: string;
  logoAdatUrl?: string;
  hibajegyKategoriak?: string[];
  munkalapKategoriak?: string[];
  projektKategoriak?: string[];
  szerzodesKategoriak?: string[];
  munkalapEgysegek?: string[];
  partnerCimkek?: string[];
  erdeklodoForrasok?: string[];
  termekKategoriak?: Array<{ nev: string; elotag?: string }>;
}

const szoveg = { type: String };
const lista = { type: [String], default: undefined };

const CegAdatSchema = new Schema<ICegAdat>(
  {
    kulcs: { type: String, required: true },
    nev: szoveg,
    cim: szoveg,
    adoszam: szoveg,
    cegjegyzekszam: szoveg,
    bankszamlaszam: szoveg,
    iban: szoveg,
    email: szoveg,
    telefon: szoveg,
    weboldal: szoveg,
    logoAdatUrl: szoveg,
    hibajegyKategoriak: lista,
    munkalapKategoriak: lista,
    projektKategoriak: lista,
    szerzodesKategoriak: lista,
    munkalapEgysegek: lista,
    partnerCimkek: lista,
    erdeklodoForrasok: lista,
    termekKategoriak: {
      type: [new Schema({ nev: String, elotag: String }, { _id: false })],
      default: undefined,
    },
  },
  { timestamps: true, collection: "ceg_adatok" },
);

export const CegAdat =
  (mongoose.models.CegAdat as mongoose.Model<ICegAdat>) ||
  mongoose.model<ICegAdat>("CegAdat", CegAdatSchema);
