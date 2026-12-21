import mongoose, { Schema, type Document, type Types } from "mongoose";
import { SOR_ALLAPOTOK, type Konyveles, type SorAllapot } from "../bejovo-shared";

export type BejovoSor = {
  index: number;
  megnevezes: string;
  cikkszam?: string;
  mennyiseg: number;
  egyseg?: string;
  netto?: number;
  nettoHuf?: number;
  afaKulcs?: number;
  /** NAV `advanceData`: the line is an advance payment or its deduction. */
  eloleg?: boolean;
  allapot: SorAllapot;
  /** The booking being executed; kept so a broken one is replayed exactly. */
  szandek?: Konyveles;
  foglalva?: Date;
  konyveles?: Konyveles & {
    cimke?: string;
    eszkozIdk?: string[];
    automatikus: boolean;
    by: Types.ObjectId;
    at: Date;
  };
};

export interface IBejovoSzamla extends Document {
  _id: Types.ObjectId;
  /** `supplier tax number | invoice number | batch index` — makes the download idempotent. */
  kulcs: string;
  szamlaszam: string;
  batchIndex?: number;
  muvelet: "CREATE" | "MODIFY" | "STORNO";
  eredetiSzamlaszam?: string;
  szallitoAdoszam: string;
  szallitoNev: string;
  kiallitas: string;
  teljesites?: string;
  penznem: string;
  netto?: number;
  nettoHuf?: number;
  /** Invoice totals in the invoice currency; missing on early downloads. */
  brutto?: number;
  afa?: number;
  fizetesiHatarido?: string;
  fizetesiMod?: string;
  /** Day it was paid; cash and card invoices are paid when issued. */
  fizetve?: string;
  sorok: BejovoSor[];
  /** Number of lines still to be booked. */
  nyitott: number;
  /** True once the automatic rules were run on it (they run once). */
  autoFeldolgozva: boolean;
  /** Opaque project id: the whole invoice is a cost of that project. */
  projektId?: string;
  /** Its VAT may not be deducted (Áfa tv. 124–125. §, e.g. passenger car fuel). */
  afaNemLevonhato?: boolean;
  /** Reverse charge (Áfa tv. 142. §): we self-assess the VAT on its net. */
  forditottAdozas?: boolean;
  /** An advance (előleg) invoice: a payment on account, not a cost by itself. */
  eloleg?: boolean;
  /** Advance invoice numbers this (final) invoice's lines refer to, as NAV gives them. */
  elolegHivatkozasok?: string[];
  /** Advance invoices (opaque ids) deducted from this final invoice's total. */
  elolegSzamlaIdk?: string[];
  createdAt: Date;
}

const SorSchema = new Schema<BejovoSor>(
  {
    index: { type: Number, required: true },
    megnevezes: { type: String, required: true },
    cikkszam: String,
    mennyiseg: { type: Number, required: true },
    egyseg: String,
    netto: Number,
    nettoHuf: Number,
    afaKulcs: Number,
    eloleg: Boolean,
    allapot: { type: String, enum: SOR_ALLAPOTOK, default: "nyitott" },
    szandek: { type: Schema.Types.Mixed },
    foglalva: Date,
    konyveles: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const BejovoSzamlaSchema = new Schema<IBejovoSzamla>(
  {
    kulcs: { type: String, required: true, unique: true },
    szamlaszam: { type: String, required: true },
    batchIndex: Number,
    muvelet: { type: String, enum: ["CREATE", "MODIFY", "STORNO"], required: true },
    eredetiSzamlaszam: String,
    szallitoAdoszam: { type: String, required: true },
    szallitoNev: { type: String, required: true },
    kiallitas: { type: String, required: true },
    teljesites: String,
    penznem: { type: String, default: "HUF" },
    netto: Number,
    nettoHuf: Number,
    brutto: Number,
    afa: Number,
    fizetesiHatarido: String,
    fizetesiMod: String,
    fizetve: String,
    sorok: { type: [SorSchema], default: [] },
    nyitott: { type: Number, default: 0 },
    autoFeldolgozva: { type: Boolean, default: false },
    projektId: String,
    afaNemLevonhato: Boolean,
    forditottAdozas: Boolean,
    eloleg: Boolean,
    elolegHivatkozasok: { type: [String], default: undefined },
    elolegSzamlaIdk: { type: [String], default: undefined },
  },
  { timestamps: true, collection: "bizonylat_bejovo_szamlak" },
);
BejovoSzamlaSchema.index({ kiallitas: -1 });
BejovoSzamlaSchema.index({ szallitoAdoszam: 1, eredetiSzamlaszam: 1 });

export const BejovoSzamla =
  (mongoose.models.BejovoSzamla as mongoose.Model<IBejovoSzamla>) ||
  mongoose.model<IBejovoSzamla>("BejovoSzamla", BejovoSzamlaSchema);
