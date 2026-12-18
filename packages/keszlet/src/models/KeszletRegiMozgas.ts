import mongoose, { Schema, type Types } from "mongoose";

/**
 * Stock history carried over from the legacy CRM (`scripts/migrate/potlas.ts`). Display only:
 * it is not part of the movement log, so `keszlet`/`foglalt` never count it. It belongs to the
 * product, not to a stock row — the legacy transactions had no source location.
 */
export interface IKeszletRegiMozgas {
  _id: Types.ObjectId;
  arlistaTetelId?: string;
  /** Legacy type: `in`, `out`, `adjustment` or `transfer`. */
  tipus: string;
  /** Unsigned for `in`/`out`/`transfer`, signed for `adjustment`. */
  mennyiseg: number;
  hivatkozasTipus?: string;
  jegyzet?: string;
  idopont?: Date;
}

const KeszletRegiMozgasSchema = new Schema<IKeszletRegiMozgas>(
  {
    arlistaTetelId: String,
    tipus: String,
    mennyiseg: Number,
    hivatkozasTipus: String,
    jegyzet: String,
    idopont: Date,
  },
  { collection: "keszlet_regi_mozgasok", autoCreate: false },
);

export const KeszletRegiMozgas =
  (mongoose.models.KeszletRegiMozgas as mongoose.Model<IKeszletRegiMozgas>) ||
  mongoose.model<IKeszletRegiMozgas>("KeszletRegiMozgas", KeszletRegiMozgasSchema);
