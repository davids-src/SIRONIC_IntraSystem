import mongoose, { Schema, type Document, type Types } from "mongoose";
import { FELMERES_ALLAPOTOK, type FelmeresAllapot } from "../constants";

export interface IFelmeres extends Document {
  _id: Types.ObjectId;
  /** The offer the survey belongs to (same module, so a plain id). */
  ajanlatId: string;
  /** Snapshots, so the calendar needs no offer lookup. */
  ajanlatAzonosito: string;
  ajanlatCim: string;
  partnerNev: string;
  /** `YYYY-MM-DD` — a wall-clock day, no timezone. */
  datum: string;
  /** `HH:mm`. */
  kezdetIdo: string;
  vegIdo?: string;
  felelosok: Array<{ userId: string; nev: string }>;
  helyszin?: string;
  megjegyzes?: string;
  allapot: FelmeresAllapot;
  createdAt: Date;
  updatedAt: Date;
}

const FelmeresSchema = new Schema<IFelmeres>(
  {
    ajanlatId: { type: String, required: true, index: true },
    ajanlatAzonosito: { type: String, required: true },
    ajanlatCim: { type: String, required: true },
    partnerNev: { type: String, required: true },
    datum: { type: String, required: true, index: true },
    kezdetIdo: { type: String, required: true },
    vegIdo: String,
    felelosok: {
      type: [new Schema({ userId: String, nev: String }, { _id: false })],
      default: [],
    },
    helyszin: String,
    megjegyzes: String,
    allapot: { type: String, enum: FELMERES_ALLAPOTOK, default: "tervezett" },
  },
  { timestamps: true, collection: "ertekesites_felmeresek" },
);
FelmeresSchema.index({ datum: 1, allapot: 1 });

export const Felmeres =
  (mongoose.models.Felmeres as mongoose.Model<IFelmeres>) ||
  mongoose.model<IFelmeres>("Felmeres", FelmeresSchema);
