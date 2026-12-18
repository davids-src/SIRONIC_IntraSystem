import mongoose, { Schema, type Document } from "mongoose";
import { UTEMEZES_TIPUSOK, type UtemezesTipus } from "../utemezes";

/**
 * Planned instalments of an offer (or of a project that has no offer). Own collection, keyed by
 * an opaque source id, so the plan stays editable after the offer itself is frozen.
 */
export interface IFizetesiUtemezes extends Document {
  forras: "ajanlat" | "projekt";
  forrasId: string;
  /** `osszeg` is gross, in the currency of the source. */
  tetelek: Array<{
    tipus?: UtemezesTipus;
    esedekes?: Date;
    napok?: number;
    fazisId?: string;
    osszeg: number;
    megjegyzes?: string;
  }>;
  modositotta: string;
}

const FizetesiUtemezesSchema = new Schema<IFizetesiUtemezes>(
  {
    forras: { type: String, enum: ["ajanlat", "projekt"], required: true },
    forrasId: { type: String, required: true },
    tetelek: [
      {
        _id: false,
        tipus: { type: String, enum: UTEMEZES_TIPUSOK },
        esedekes: Date,
        napok: Number,
        fazisId: String,
        osszeg: { type: Number, required: true },
        megjegyzes: String,
      },
    ],
    modositotta: { type: String, required: true },
  },
  { timestamps: true, collection: "ertekesites_fizetesi_utemezesek" },
);
FizetesiUtemezesSchema.index({ forras: 1, forrasId: 1 }, { unique: true });

export const FizetesiUtemezes =
  (mongoose.models.FizetesiUtemezes as mongoose.Model<IFizetesiUtemezes>) ||
  mongoose.model<IFizetesiUtemezes>("FizetesiUtemezes", FizetesiUtemezesSchema);
