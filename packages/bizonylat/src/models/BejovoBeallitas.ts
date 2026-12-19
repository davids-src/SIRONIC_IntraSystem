import mongoose, { Schema, type Document, type Types } from "mongoose";
import { SOR_CELOK, type SorCel } from "../bejovo-shared";

/** The NAV technical user (singleton). Login, password and signing key are one encrypted blob. */
export interface INavKapcsolat extends Document {
  kulcs: string;
  adoszam: string;
  kornyezet: "teszt" | "eles";
  kapcsolatEmail: string;
  hitelesitoTitkositott: string;
  utolsoLetoltes?: Date;
  /** The scheduled job downloads every day (without automatic booking). */
  napiLetoltes?: boolean;
  /** Result of the last scheduled download. */
  utolsoAutomatikus?: { at: Date; uj: number; hiba?: string };
}

const NavKapcsolatSchema = new Schema<INavKapcsolat>(
  {
    kulcs: { type: String, required: true, unique: true },
    adoszam: { type: String, required: true },
    kornyezet: { type: String, enum: ["teszt", "eles"], required: true },
    kapcsolatEmail: { type: String, required: true },
    hitelesitoTitkositott: { type: String, required: true },
    utolsoLetoltes: Date,
    napiLetoltes: Boolean,
    utolsoAutomatikus: { _id: false, at: Date, uj: Number, hiba: String },
  },
  { timestamps: true, collection: "bizonylat_nav_kapcsolat" },
);

export const NavKapcsolat =
  (mongoose.models.NavKapcsolat as mongoose.Model<INavKapcsolat>) ||
  mongoose.model<INavKapcsolat>("NavKapcsolat", NavKapcsolatSchema);

/** The remembered choice for one supplier's item. */
export interface IBejovoSzabaly extends Document {
  _id: Types.ObjectId;
  /** `supplier tax number | item number`, or `… | name:<normalized description>`. */
  kulcs: string;
  cel: SorCel;
  termekId?: string;
  raktarhelyKod?: string;
  marka?: string;
  egyseg?: string;
  automatikus: boolean;
}

const BejovoSzabalySchema = new Schema<IBejovoSzabaly>(
  {
    kulcs: { type: String, required: true, unique: true },
    cel: { type: String, enum: SOR_CELOK, required: true },
    termekId: String,
    raktarhelyKod: String,
    marka: String,
    egyseg: String,
    automatikus: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "bizonylat_bejovo_szabalyok" },
);

export const BejovoSzabaly =
  (mongoose.models.BejovoSzabaly as mongoose.Model<IBejovoSzabaly>) ||
  mongoose.model<IBejovoSzabaly>("BejovoSzabaly", BejovoSzabalySchema);
