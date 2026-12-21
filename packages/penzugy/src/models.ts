import mongoose, { Schema, type Model } from "mongoose";
import { AFA_IDOSZAKOK, GYAKORISAGOK, IRANYOK } from "./constants";
import type { Beallitas, Egyenleg, KeziTetel, KoltsegKapcsolat } from "./types";
import type { Szabaly } from "./szabaly";

const modell = <T>(nev: string, sema: Schema): Model<T> =>
  (mongoose.models[nev] as Model<T>) || mongoose.model<T>(nev, sema as Schema<T>);

type Rogzitett = { modositotta: string; archivalt: boolean };

const kozos = {
  irany: { type: String, enum: IRANYOK, required: true },
  megnevezes: { type: String, required: true },
  kategoria: { type: String, required: true },
  osszeg: { type: Number, required: true },
  penznem: { type: String, required: true },
  partnerNev: String,
  projektId: String,
  megjegyzes: String,
  afaKulcs: Number,
  modositotta: { type: String, required: true },
  archivalt: { type: Boolean, default: false },
};

const egyenlegSema = new Schema(
  {
    nap: { type: String, required: true },
    penznem: { type: String, required: true },
    osszeg: { type: Number, required: true },
    megjegyzes: String,
    szamitott: Number,
    elorejelzes: [{ _id: false, nap: String, egyenleg: Number }],
    modositotta: { type: String, required: true },
  },
  { timestamps: true, collection: "penzugy_egyenlegek" },
);
egyenlegSema.index({ penznem: 1, nap: 1 }, { unique: true });

/** Dates are `YYYY-MM-DD` calendar days, so they sort and compare as strings. */
export const EgyenlegModel = modell<Omit<Egyenleg, "id"> & { modositotta: string }>(
  "PenzugyEgyenleg",
  egyenlegSema,
);

export const TetelModel = modell<Omit<KeziTetel, "id"> & Rogzitett>(
  "PenzugyTetel",
  new Schema(
    {
      ...kozos,
      esedekes: { type: String, required: true },
      fizetve: String,
      bejovoSzamlaId: String,
    },
    { timestamps: true, collection: "penzugy_tetelek" },
  ),
);

export const SzabalyModel = modell<Omit<Szabaly, "id"> & Rogzitett>(
  "PenzugySzabaly",
  new Schema(
    {
      ...kozos,
      kezdet: { type: String, required: true },
      vege: String,
      gyakorisag: { type: String, enum: GYAKORISAGOK, required: true },
      minden: { type: Number, default: 1 },
      napAHonapban: Number,
      szamlazoAdoszam: String,
      tetelCim: String,
      kivetelek: [
        {
          _id: false,
          nap: { type: String, required: true },
          kihagyva: Boolean,
          osszeg: Number,
          ujNap: String,
          fizetve: String,
        },
      ],
    },
    { timestamps: true, collection: "penzugy_szabalyok" },
  ),
);

export const BeallitasModel = modell<Beallitas & { kulcs: string }>(
  "PenzugyBeallitas",
  new Schema(
    {
      kulcs: { type: String, required: true, unique: true },
      biztonsagiMinimum: { type: Number, default: 0 },
      afaIdoszak: { type: String, enum: AFA_IDOSZAKOK, default: "havi" },
      afaNap: { type: Number, default: 20 },
      cimzettIds: [String],
      figyeles: { type: Schema.Types.Mixed },
    },
    { timestamps: true, collection: "penzugy_beallitasok" },
  ),
);

export const KoltsegKapcsolatModel = modell<KoltsegKapcsolat>(
  "PenzugyKoltsegKapcsolat",
  new Schema(
    {
      projektKoltsegId: { type: String, required: true, unique: true },
      bejovoSzamlaId: { type: String, required: true },
    },
    { timestamps: true, collection: "penzugy_koltseg_kapcsolatok" },
  ),
);

/** Problems already announced, so each one is sent only once. */
export const JelzettModel = modell<{ kulcs: string }>(
  "PenzugyJelzett",
  new Schema(
    { kulcs: { type: String, required: true, unique: true } },
    { timestamps: true, collection: "penzugy_jelzett" },
  ),
);
