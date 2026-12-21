/**
 * Own data of the finance view: bank balances, one-off items, recurring rules, settings.
 * No permission checks here (Server Actions do that); the actor is always a parameter.
 */
import { isValidObjectId } from "mongoose";
import type { z } from "zod";
import { connectDB } from "@erp/db-core";
import {
  BeallitasModel,
  EgyenlegModel,
  JelzettModel,
  KoltsegKapcsolatModel,
  SzabalyModel,
  TetelModel,
} from "./models";
import type { Szabaly } from "./szabaly";
import {
  ALAP_BEALLITAS,
  type Beallitas,
  type Egyenleg,
  type KeziTetel,
  type KoltsegKapcsolat,
} from "./types";
import { ALAP_FIGYELES } from "./constants";
import {
  beallitasSchema,
  egyenlegSchema,
  figyelesSchema,
  kivetelSchema,
  szabalySchema,
  tetelSchema,
} from "./validation";

export type PenzugyResult = { ok: true; id?: string } | { ok: false; message: string };
const hiba = (message: string) => ({ ok: false as const, message });
const NINCS = "A tétel nem található.";

function olvas<T extends z.ZodType>(
  sema: T,
  input: unknown,
): { ok: true; data: z.output<T> } | { ok: false; message: string } {
  const p = sema.safeParse(input);
  return p.success
    ? { ok: true, data: p.data }
    : hiba(p.error.issues[0]?.message ?? "Hibás adat");
}

const BELSO = ["_id", "__v", "createdAt", "updatedAt", "modositotta", "archivalt"];

/** Mongo documents → plain objects without internal fields and nulls. */
function sima<T>(d: { _id: unknown }): T {
  return {
    id: String(d._id),
    ...Object.fromEntries(
      Object.entries(d).filter(([k, v]) => !BELSO.includes(k) && v !== null),
    ),
  } as T;
}

/** Optional fields left empty in a form have to disappear from the stored document. */
function csere<T extends Record<string, unknown>>(
  adat: T,
  opcionalis: readonly string[],
) {
  const unset = Object.fromEntries(
    opcionalis.filter((k) => adat[k] === undefined).map((k) => [k, 1]),
  );
  const set = Object.fromEntries(Object.entries(adat).filter(([, v]) => v !== undefined));
  return { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) };
}

const KOZOS_OPC = ["partnerNev", "projektId", "megjegyzes", "afaKulcs"] as const;

export const penzugyApi = {
  async listEgyenlegek(): Promise<Egyenleg[]> {
    await connectDB();
    const rows = await EgyenlegModel.find().sort({ nap: 1 }).lean().exec();
    return rows.map((r) => sima<Egyenleg>(r));
  },

  /** One balance per currency and day: saving the same day again corrects it. */
  async mentEgyenleg(
    input: unknown,
    userId: string,
    szamitas: Pick<Egyenleg, "szamitott" | "elorejelzes"> = { elorejelzes: [] },
  ): Promise<PenzugyResult> {
    const p = olvas(egyenlegSchema, input);
    if (!p.ok) return p;
    await connectDB();
    const { nap, penznem } = p.data;
    await EgyenlegModel.updateOne(
      { nap, penznem },
      csere({ ...p.data, ...szamitas, modositotta: userId }, ["megjegyzes", "szamitott"]),
      { upsert: true },
    ).exec();
    return { ok: true };
  },

  async torolEgyenleg(id: string): Promise<PenzugyResult> {
    if (!isValidObjectId(id)) return hiba(NINCS);
    await connectDB();
    const r = await EgyenlegModel.deleteOne({ _id: id }).exec();
    return r.deletedCount ? { ok: true } : hiba(NINCS);
  },

  async listTetelek(): Promise<KeziTetel[]> {
    await connectDB();
    const rows = await TetelModel.find({ archivalt: { $ne: true } })
      .sort({ esedekes: 1 })
      .lean()
      .exec();
    return rows.map((r) => sima<KeziTetel>(r));
  },

  async mentTetel(input: unknown, userId: string, id?: string): Promise<PenzugyResult> {
    const p = olvas(tetelSchema, input);
    if (!p.ok) return p;
    await connectDB();
    const adat = { ...p.data, modositotta: userId };
    if (!id) {
      const d = await TetelModel.create(adat);
      return { ok: true, id: String(d._id) };
    }
    if (!isValidObjectId(id)) return hiba(NINCS);
    const r = await TetelModel.updateOne(
      { _id: id, archivalt: { $ne: true } },
      csere(adat, [...KOZOS_OPC, "fizetve", "bejovoSzamlaId"]),
    ).exec();
    return r.matchedCount ? { ok: true, id } : hiba(NINCS);
  },

  /** `null` takes the paid mark back. */
  async tetelFizetve(id: string, nap: string | null, userId: string) {
    if (!isValidObjectId(id) || (nap && !/^\d{4}-\d{2}-\d{2}$/.test(nap)))
      return hiba(NINCS);
    await connectDB();
    const r = await TetelModel.updateOne(
      { _id: id },
      nap
        ? { $set: { fizetve: nap, modositotta: userId } }
        : { $unset: { fizetve: 1 }, $set: { modositotta: userId } },
    ).exec();
    return r.matchedCount ? { ok: true as const } : hiba(NINCS);
  },

  /** Items and rules are archived, never deleted. */
  async archival(
    fajta: "tetel" | "szabaly",
    id: string,
    userId: string,
  ): Promise<PenzugyResult> {
    if (!isValidObjectId(id)) return hiba(NINCS);
    await connectDB();
    const modell = fajta === "tetel" ? TetelModel : SzabalyModel;
    const r = await (modell as typeof TetelModel)
      .updateOne({ _id: id }, { $set: { archivalt: true, modositotta: userId } })
      .exec();
    return r.matchedCount ? { ok: true } : hiba(NINCS);
  },

  async listSzabalyok(): Promise<Szabaly[]> {
    await connectDB();
    const rows = await SzabalyModel.find({ archivalt: { $ne: true } })
      .sort({ megnevezes: 1 })
      .lean()
      .exec();
    return rows.map((r) => {
      const s = sima<Szabaly>(r);
      return { ...s, kivetelek: s.kivetelek ?? [] };
    });
  },

  async mentSzabaly(input: unknown, userId: string, id?: string): Promise<PenzugyResult> {
    const p = olvas(szabalySchema, input);
    if (!p.ok) return p;
    await connectDB();
    const adat = { ...p.data, modositotta: userId };
    if (!id) {
      const d = await SzabalyModel.create(adat);
      return { ok: true, id: String(d._id) };
    }
    if (!isValidObjectId(id)) return hiba(NINCS);
    const r = await SzabalyModel.updateOne(
      { _id: id, archivalt: { $ne: true } },
      csere(adat, [...KOZOS_OPC, "vege", "napAHonapban", "szamlazoAdoszam", "tetelCim"]),
    ).exec();
    return r.matchedCount ? { ok: true, id } : hiba(NINCS);
  },

  /**
   * Replaces the exception of one occurrence; an exception that changes nothing removes it.
   */
  async mentKivetel(id: string, input: unknown, userId: string): Promise<PenzugyResult> {
    const p = olvas(kivetelSchema, input);
    if (!p.ok) return p;
    if (!isValidObjectId(id)) return hiba(NINCS);
    await connectDB();
    const k = Object.fromEntries(
      Object.entries(p.data).filter(([, v]) => v !== undefined && v !== false),
    );
    const r = await SzabalyModel.updateOne(
      { _id: id },
      { $pull: { kivetelek: { nap: p.data.nap } }, $set: { modositotta: userId } },
    ).exec();
    if (!r.matchedCount) return hiba(NINCS);
    if (Object.keys(k).length > 1)
      await SzabalyModel.updateOne({ _id: id }, { $push: { kivetelek: k } }).exec();
    return { ok: true };
  },

  async getBeallitas(): Promise<Beallitas> {
    await connectDB();
    const d = await BeallitasModel.findOne({ kulcs: "alap" }).lean().exec();
    return d
      ? {
          biztonsagiMinimum: d.biztonsagiMinimum,
          afaIdoszak: d.afaIdoszak,
          afaNap: d.afaNap,
          cimzettIds: [...(d.cimzettIds ?? [])],
          // Rules added later fall back to their default.
          figyeles: { ...ALAP_FIGYELES, ...(d.figyeles ?? {}) },
        }
      : ALAP_BEALLITAS;
  },

  /** Day counts of the health check; a missing one gets its default. */
  async mentFigyeles(input: unknown): Promise<PenzugyResult> {
    const p = olvas(figyelesSchema, input);
    if (!p.ok) return p;
    await connectDB();
    await BeallitasModel.updateOne(
      { kulcs: "alap" },
      { $set: { figyeles: p.data } },
      { upsert: true },
    ).exec();
    return { ok: true };
  },

  async mentBeallitas(input: unknown): Promise<PenzugyResult> {
    const p = olvas(beallitasSchema, input);
    if (!p.ok) return p;
    await connectDB();
    await BeallitasModel.updateOne(
      { kulcs: "alap" },
      { $set: p.data },
      { upsert: true },
    ).exec();
    return { ok: true };
  },

  async listKoltsegKapcsolatok(): Promise<KoltsegKapcsolat[]> {
    await connectDB();
    const rows = await KoltsegKapcsolatModel.find().lean().exec();
    return rows.map((r) => ({
      projektKoltsegId: r.projektKoltsegId,
      bejovoSzamlaId: r.bejovoSzamlaId,
    }));
  },

  /** `null` removes the link. */
  async kapcsolKoltseg(
    projektKoltsegId: string,
    bejovoSzamlaId: string | null,
  ): Promise<PenzugyResult> {
    if (!projektKoltsegId) return hiba(NINCS);
    await connectDB();
    if (!bejovoSzamlaId)
      await KoltsegKapcsolatModel.deleteOne({ projektKoltsegId }).exec();
    else
      await KoltsegKapcsolatModel.updateOne(
        { projektKoltsegId },
        { $set: { bejovoSzamlaId } },
        { upsert: true },
      ).exec();
    return { ok: true };
  },

  /**
   * Returns the keys not announced yet and forgets the ones that are gone, so a problem that
   * comes back is announced again.
   */
  async ujJelzesek(kulcsok: string[], elotag?: string): Promise<string[]> {
    await connectDB();
    // Each sender forgets only its own keys: the health check uses the `eg:` prefix.
    const sajat = elotag
      ? { $regex: `^${elotag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}` }
      : { $not: /^eg:/ };
    await JelzettModel.deleteMany({ kulcs: { $nin: kulcsok, ...sajat } }).exec();
    const uj: string[] = [];
    for (const kulcs of new Set(kulcsok)) {
      const r = await JelzettModel.updateOne(
        { kulcs },
        { $setOnInsert: { kulcs } },
        { upsert: true },
      ).exec();
      if (r.upsertedCount) uj.push(kulcs);
    }
    return uj;
  },
};
