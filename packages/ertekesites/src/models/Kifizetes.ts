import mongoose, { Schema, type Document } from "mongoose";

/** An offer (or a project without one) marked as paid, keyed like the payment plan. */
export interface IKifizetes extends Document {
  forras: "ajanlat" | "projekt";
  forrasId: string;
  nap: Date;
  osszeg?: number;
  modositotta: string;
}

const KifizetesSchema = new Schema<IKifizetes>(
  {
    forras: { type: String, enum: ["ajanlat", "projekt"], required: true },
    forrasId: { type: String, required: true },
    nap: { type: Date, required: true },
    osszeg: Number,
    modositotta: { type: String, required: true },
  },
  { timestamps: true, collection: "ertekesites_kifizetesek" },
);
KifizetesSchema.index({ forras: 1, forrasId: 1 }, { unique: true });

export const KifizetesJeloles =
  (mongoose.models.KifizetesJeloles as mongoose.Model<IKifizetes>) ||
  mongoose.model<IKifizetes>("KifizetesJeloles", KifizetesSchema);
