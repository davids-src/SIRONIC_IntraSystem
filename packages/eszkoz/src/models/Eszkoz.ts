import mongoose, { Schema, type Document, type Types } from "mongoose";
import { withStatusTracking, type StatusTrackingFields } from "@erp/db-core";
import { FIZIKAI_ALLAPOTOK, type FizikaiAllapot } from "../constants";

export type Beszerzes = {
  /** Purchase day (`YYYY-MM-DD`). */
  nap?: string;
  /** Net price in `penznem`. */
  netto: number;
  afaKulcs: number;
  penznem: string;
  /** Day it was paid (`YYYY-MM-DD`); empty = paid on the purchase day. */
  fizetve?: string;
  /** Opaque id of the incoming (NAV) invoice this cost belongs to. */
  bejovoSzamlaId?: string;
  szamlaszam?: string;
  szallito?: string;
  /** A paper / foreign invoice attached as a file. */
  bizonylatMediaId?: string;
};

/**
 * A tracked tool. The lifecycle state is `status.key` (an `EszkozAllapot`, written by
 * `withStatusTracking`); the current holder is `assignee.userId`, set only while `kiadva`.
 */
export interface IEszkoz extends Document, StatusTrackingFields {
  _id: Types.ObjectId;
  megnevezes: string;
  marka?: string;
  tipusszam?: string;
  gyariSzam?: string;
  fizikaiAllapot: FizikaiAllapot;
  jegyzet?: string;
  /** Set when created from a document line — makes that booking idempotent. */
  forrasKulcs?: string;
  /** What it cost and the invoice it came from; absent for tools without a recorded cost. */
  beszerzes?: Beszerzes;
  /** Denormalized display name of the holder — avoids a User join on the list. */
  birtokosNev?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EszkozSchema = withStatusTracking(
  new Schema<IEszkoz>(
    {
      megnevezes: { type: String, required: true, trim: true },
      marka: { type: String, trim: true },
      tipusszam: { type: String, trim: true },
      gyariSzam: { type: String, trim: true },
      fizikaiAllapot: { type: String, enum: FIZIKAI_ALLAPOTOK, required: true },
      jegyzet: { type: String },
      forrasKulcs: { type: String },
      beszerzes: {
        type: new Schema<Beszerzes>(
          {
            nap: String,
            netto: { type: Number, required: true },
            afaKulcs: { type: Number, required: true },
            penznem: { type: String, required: true },
            fizetve: String,
            bejovoSzamlaId: String,
            szamlaszam: String,
            szallito: String,
            bizonylatMediaId: String,
          },
          { _id: false },
        ),
      },
      birtokosNev: { type: String },
    },
    { timestamps: true, collection: "eszkoz_eszkozok" },
  ),
);
EszkozSchema.index({ forrasKulcs: 1 }, { unique: true, sparse: true });
EszkozSchema.index({ "status.key": 1, createdAt: -1 });
EszkozSchema.index({ "beszerzes.bejovoSzamlaId": 1 }, { sparse: true });
EszkozSchema.index({ "assignee.userId": 1, "status.key": 1 });

export const Eszkoz =
  (mongoose.models.Eszkoz as mongoose.Model<IEszkoz>) ||
  mongoose.model<IEszkoz>("Eszkoz", EszkozSchema);
