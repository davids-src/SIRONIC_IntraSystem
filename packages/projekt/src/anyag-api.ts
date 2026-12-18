/**
 * Material list of a project (`szuksegesAnyagok`). `foglalt` is only the project's own counter:
 * the stock reservation itself lives in @erp/keszlet, and the app keeps the two in step.
 * Staff-only — portal viewers never see the list.
 */
import { Types } from "mongoose";
import { connectDB } from "@erp/db-core";
import { Projekt } from "./models/Projekt";
import { hiba, ok, oid, validId, type ProjektResult } from "./shared";

export type AnyagSor = {
  id: string;
  arlistaTetelId?: string;
  nev: string;
  egyseg: string;
  szukseges: number;
  foglalt: number;
  muveletKulcsok: string[];
};

type NyersAnyag = {
  _id?: Types.ObjectId;
  arlistaTetelId?: string;
  nev: string;
  egyseg: string;
  szukseges: number;
  foglalt?: number;
  muveletKulcsok?: string[];
};

const NINCS = "A tétel nem található a projekt anyaglistáján.";

/**
 * The raw stored list. Migrated entries were written without an `_id`; they get one here, guarded
 * on the list being unchanged so two concurrent readers cannot hand out different ids.
 */
async function nyersLista(projektId: string): Promise<NyersAnyag[] | null> {
  if (!validId(projektId)) return null;
  await connectDB();
  for (let proba = 0; proba < 3; proba++) {
    const doc = await Projekt.collection.findOne(
      { _id: oid(projektId) },
      { projection: { szuksegesAnyagok: 1 } },
    );
    if (!doc) return null;
    const lista = (doc.szuksegesAnyagok ?? []) as NyersAnyag[];
    if (lista.every((a) => a._id)) return lista;
    const potolt = lista.map((a) => (a._id ? a : { _id: new Types.ObjectId(), ...a }));
    const res = await Projekt.collection.updateOne(
      { _id: oid(projektId), szuksegesAnyagok: lista },
      { $set: { szuksegesAnyagok: potolt } },
    );
    if (res.matchedCount === 1) return potolt;
  }
  throw new Error("Az anyaglista közben megváltozott, töltsd be újra az oldalt.");
}

/** One conditional update on a non-archived project; explains a miss. */
async function modosit(
  projektId: string,
  feltetel: Record<string, unknown>,
  update: Record<string, unknown>,
  miss: string,
): Promise<ProjektResult> {
  if (!validId(projektId)) return hiba("A projekt nem található.");
  await connectDB();
  const res = await Projekt.updateOne(
    { _id: oid(projektId), archivalt: { $ne: true }, ...feltetel },
    update,
  ).exec();
  return res.matchedCount === 1 ? ok(projektId) : hiba(miss);
}

const pozitiv = (n: number) => Number.isFinite(n) && n > 0;

export const anyagFacade = {
  async listAnyagok(projektId: string): Promise<AnyagSor[]> {
    return ((await nyersLista(projektId)) ?? []).map((a) => ({
      id: String(a._id),
      arlistaTetelId: a.arlistaTetelId || undefined,
      nev: a.nev,
      egyseg: a.egyseg,
      szukseges: a.szukseges,
      foglalt: a.foglalt ?? 0,
      muveletKulcsok: a.muveletKulcsok ?? [],
    }));
  },

  async addAnyag(
    projektId: string,
    a: { arlistaTetelId: string; nev: string; egyseg: string; szukseges: number },
  ): Promise<ProjektResult> {
    if (!pozitiv(a.szukseges)) return hiba("A mennyiség legyen pozitív szám.");
    return modosit(
      projektId,
      { "szuksegesAnyagok.arlistaTetelId": { $ne: a.arlistaTetelId } },
      { $push: { szuksegesAnyagok: { ...a, foglalt: 0 } } },
      "Ez a tétel már szerepel a listán, vagy a projekt nem módosítható.",
    );
  },

  async setAnyagSzukseges(
    projektId: string,
    anyagId: string,
    szukseges: number,
  ): Promise<ProjektResult> {
    if (!pozitiv(szukseges)) return hiba("A mennyiség legyen pozitív szám.");
    if (!validId(anyagId)) return hiba(NINCS);
    await nyersLista(projektId);
    return modosit(
      projektId,
      {
        szuksegesAnyagok: {
          $elemMatch: { _id: oid(anyagId), foglalt: { $lte: szukseges } },
        },
      },
      { $set: { "szuksegesAnyagok.$.szukseges": szukseges } },
      "A szükséges mennyiség nem lehet kisebb a lefoglaltnál (előbb oldd fel a foglalást).",
    );
  },

  async removeAnyag(projektId: string, anyagId: string): Promise<ProjektResult> {
    if (!validId(anyagId)) return hiba(NINCS);
    await nyersLista(projektId);
    return modosit(
      projektId,
      {
        szuksegesAnyagok: { $elemMatch: { _id: oid(anyagId), foglalt: { $lte: 0 } } },
      },
      { $pull: { szuksegesAnyagok: { _id: oid(anyagId) } } },
      "Lefoglalt készlettel rendelkező tétel nem törölhető — előbb oldd fel a foglalást.",
    );
  },

  /**
   * Moves the `foglalt` counter by `delta`, once per `kulcs`. A reservation can never exceed the
   * needed quantity, a release never goes below zero. `visszavon` undoes an earlier call.
   */
  async modAnyagFoglalt(
    projektId: string,
    anyagId: string,
    delta: number,
    kulcs: string,
    visszavon = false,
  ): Promise<ProjektResult> {
    const sor = (await nyersLista(projektId))?.find((a) => String(a._id) === anyagId);
    if (!sor) return hiba(NINCS);
    const foglalt = sor.foglalt ?? 0;
    const uj = foglalt + delta;
    if (uj < 0 || (!visszavon && delta > 0 && uj > sor.szukseges))
      return hiba("A foglalás nem lehet negatív, és nem haladhatja meg a szükségeset.");
    return modosit(
      projektId,
      {
        szuksegesAnyagok: {
          $elemMatch: {
            _id: oid(anyagId),
            szukseges: sor.szukseges,
            foglalt,
            muveletKulcsok: visszavon ? kulcs : { $ne: kulcs },
          },
        },
      },
      {
        $inc: { "szuksegesAnyagok.$.foglalt": delta },
        ...(visszavon
          ? { $pull: { "szuksegesAnyagok.$.muveletKulcsok": kulcs } }
          : { $push: { "szuksegesAnyagok.$.muveletKulcsok": kulcs } }),
      },
      "Az anyaglista közben megváltozott — próbáld újra.",
    );
  },
};
