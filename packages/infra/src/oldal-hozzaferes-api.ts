/**
 * Who of a partner may open the partner's own sites. People are opaque portal user ids: the
 * caller checks that they belong to the partner, and the admin sync checks it again. No
 * permission checks here; portal methods are scoped by the viewer's partner.
 */
import { connectDB } from "@erp/db-core";
import { InfraOldal, InfraOldalHozzaferes, InfraStack } from "./models";
import { OLDAL_SZEREPEK, type OldalSzerep } from "./constants";
import { hiba, ok, validId, type InfraResult } from "./shared";

type PortalNezo = { kind: string; partnerId?: string; portalUserId?: string };

export type OldalHozzaferes = { portalUserId: string; szerep: OldalSzerep };

export type PortalOldalHozzaferes = {
  oldalId: string;
  nev: string;
  host: string;
  /** A change has not reached the site yet. */
  fuggoben: boolean;
  hiba?: string;
  hozzaferesek: OldalHozzaferes[];
};

/** A site is the partner's by its own partner, else by its stack's partner. */
export async function partnerOldalSzuro(partnerId: string) {
  await connectDB();
  const stackek = await InfraStack.find({ partnerId }).select("_id").lean().exec();
  return {
    $or: [
      { partnerId },
      {
        partnerId: { $in: [null, undefined, ""] },
        stackId: { $in: stackek.map((s) => String(s._id)) },
      },
    ],
  };
}

const partnerOf = (nezo: PortalNezo) =>
  nezo.kind === "portal" && nezo.partnerId ? nezo.partnerId : null;

async function sajatOldal(oldalId: string, partnerId: string) {
  if (!validId(oldalId)) return null;
  const szuro = await partnerOldalSzuro(partnerId);
  return InfraOldal.findOne({ _id: oldalId, ...szuro, sso: true })
    .lean()
    .exec();
}

const megjelol = (oldalId: string) =>
  InfraOldal.updateOne(
    { _id: oldalId },
    { $set: { hozzaferesValtozott: new Date() } },
    { timestamps: false },
  ).exec();

const sor = (h: { portalUserId: string; szerep: OldalSzerep }): OldalHozzaferes => ({
  portalUserId: h.portalUserId,
  szerep: h.szerep,
});

export const oldalHozzaferesApi = {
  /** The viewer's sites that take SSO, with the grants and whether they are applied. */
  async portalOldalHozzaferesek(nezo: PortalNezo): Promise<PortalOldalHozzaferes[]> {
    const partnerId = partnerOf(nezo);
    if (!partnerId) return [];
    const oldalak = await InfraOldal.find({
      ...(await partnerOldalSzuro(partnerId)),
      sso: true,
    })
      .sort({ nev: 1 })
      .lean()
      .exec();
    const jogok = await InfraOldalHozzaferes.find({
      partnerId,
      oldalId: { $in: oldalak.map((o) => String(o._id)) },
    })
      .lean()
      .exec();
    return oldalak.map((o) => ({
      oldalId: String(o._id),
      nev: o.nev,
      host: o.hostnevek[0] ?? "",
      fuggoben:
        !!o.hozzaferesValtozott &&
        !(o.adminSzinkron?.sikeres && o.adminSzinkron.sikeres >= o.hozzaferesValtozott),
      hiba: o.adminSzinkron?.hiba || undefined,
      hozzaferesek: jogok.filter((j) => j.oldalId === String(o._id)).map(sor),
    }));
  },

  async portalHozzaferesAd(
    oldalId: string,
    portalUserId: string,
    szerep: OldalSzerep,
    nezo: PortalNezo,
  ): Promise<InfraResult> {
    const partnerId = partnerOf(nezo);
    if (!partnerId || !(await sajatOldal(oldalId, partnerId)))
      return hiba("Az oldal nem található.");
    if (!OLDAL_SZEREPEK.includes(szerep)) return hiba("Ismeretlen szerepkör.");
    await InfraOldalHozzaferes.updateOne(
      { oldalId, portalUserId },
      { $set: { partnerId, szerep, grantedBy: nezo.portalUserId ?? "" } },
      { upsert: true },
    ).exec();
    await megjelol(oldalId);
    return ok(oldalId);
  },

  async portalHozzaferesVisszavon(
    oldalId: string,
    portalUserId: string,
    nezo: PortalNezo,
  ): Promise<InfraResult> {
    const partnerId = partnerOf(nezo);
    if (!partnerId || !(await sajatOldal(oldalId, partnerId)))
      return hiba("Az oldal nem található.");
    await InfraOldalHozzaferes.deleteOne({ oldalId, portalUserId, partnerId }).exec();
    await megjelol(oldalId);
    return ok(oldalId);
  },

  /** The partner's people changed: its sites wait for the next sync. */
  async portalHozzaferesValtozott(nezo: PortalNezo): Promise<void> {
    const partnerId = partnerOf(nezo);
    if (!partnerId) return;
    await InfraOldal.updateMany(
      { ...(await partnerOldalSzuro(partnerId)), sso: true },
      { $set: { hozzaferesValtozott: new Date() } },
      { timestamps: false },
    ).exec();
  },

  /** Grants in force on a site: only those of the partner that has the site now. */
  async oldalHozzaferesek(
    oldalId: string,
    partnerId: string,
  ): Promise<OldalHozzaferes[]> {
    await connectDB();
    const sorok = await InfraOldalHozzaferes.find({ oldalId, partnerId }).lean().exec();
    return sorok.map(sor);
  },

  async oldalSzinkronAllapot(oldalId: string) {
    await connectDB();
    if (!validId(oldalId)) return null;
    const o = await InfraOldal.findById(oldalId).lean().exec();
    if (!o) return null;
    return {
      sso: o.sso,
      sikeres: o.adminSzinkron?.sikeres?.toISOString(),
      hiba: o.adminSzinkron?.hiba || undefined,
    };
  },

  /** `kezdet`: when the list was read, so a change made meanwhile stays pending. */
  async oldalSzinkronRogzit(
    oldalId: string,
    eredmeny: { sso?: boolean; kezdet?: Date; hiba?: string },
  ): Promise<void> {
    await connectDB();
    await InfraOldal.updateOne(
      { _id: oldalId },
      {
        $set: {
          ...(eredmeny.sso === undefined ? {} : { sso: eredmeny.sso }),
          ...(eredmeny.kezdet ? { "adminSzinkron.sikeres": eredmeny.kezdet } : {}),
          "adminSzinkron.hiba": eredmeny.hiba ?? "",
        },
      },
      { timestamps: false },
    ).exec();
  },

  /** Staff removal of one grant (the caller checks the staff permission). */
  async hozzaferesTorol(oldalId: string, portalUserId: string): Promise<void> {
    await connectDB();
    await InfraOldalHozzaferes.deleteOne({ oldalId, portalUserId }).exec();
    await megjelol(oldalId);
  },
};
