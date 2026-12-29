/**
 * Portal action layer: every function takes the viewer (`nezo`) as its FIRST argument and passes
 * it to the domain facade. The server actions in `actions.ts` obtain it from `getPortalNezo()`;
 * the integration test calls these functions directly with two partners' viewers.
 *
 * `scripts/verify-portal-isolation.mjs` fails CI if a facade call here lacks a `nezo` argument.
 */
import { bizonylatApi } from "@erp/bizonylat";
import { infraApi, type OldalHozzaferes } from "@erp/infra";
import { projektApi } from "@erp/projekt";
import { szervizApi } from "@erp/szerviz";
import type { HibajegyPortalInput } from "@erp/szerviz/validation";
import {
  PORTAL_PERMISSIONS,
  getPortalColleague,
  invitePortalUser,
  listPortalColleagues,
  setPortalColleagueActive,
  setPortalColleagueRoles,
  type PortalColleague,
} from "@erp/portal-auth";
import { can, type PortalNezo } from "./nezo";

const PAGE = { page: 1, pageSize: 100 };
export type PortalFail = { ok: false; message: string };
const NINCS_JOG: PortalFail = { ok: false, message: "Ehhez nincs jogosultsága." };

// ── Dashboard ───────────────────────────────────────────────────────────────────

export async function portalMuszerfal(nezo: PortalNezo) {
  const [hibajegyek, munkalapok, igazolasok, szamlak, oldalak, projektek] =
    await Promise.all([
      szervizApi.listHibajegyek(PAGE, nezo),
      szervizApi.listMunkalapok(PAGE, nezo),
      bizonylatApi.osszesitesIgazolas(nezo),
      bizonylatApi.listSzamlakPortal(PAGE, nezo),
      infraApi.portalOldalak(nezo),
      projektApi.listProjektek(PAGE, nezo),
    ]);
  return {
    nyitottHibajegy: hibajegyek.data.filter((h) => h.allapot !== "lezart").length,
    munkalapDb: munkalapok.total,
    fuggoIgazolas: igazolasok.fuggoDb,
    lejartSzamla: szamlak.data.filter((s) => s.allapot === "lejart").length,
    oldalDb: oldalak.length,
    nyitottProjekt: projektek.data.filter((p) => p.allapot === "nyitott").length,
  };
}

// ── Hibajegyek ──────────────────────────────────────────────────────────────────

/** Lists are re-projected to the few columns the portal shows (defence in depth). */
export async function portalHibajegyek(nezo: PortalNezo) {
  const { data, total } = await szervizApi.listHibajegyek(PAGE, nezo);
  return {
    total,
    data: data.map((h) => ({
      _id: h._id,
      azonosito: h.azonosito,
      targy: h.targy,
      allapot: h.allapot,
      prioritas: h.prioritas,
      createdAt: h.createdAt,
    })),
  };
}

export const portalHibajegy = (nezo: PortalNezo, id: string) =>
  szervizApi.getHibajegy(id, nezo);

export async function portalHibajegyLetrehoz(
  nezo: PortalNezo,
  input: { targy: string; leiras: string; prioritas?: string; helyszin?: string },
) {
  if (!can(nezo, PORTAL_PERMISSIONS.ticketCreate)) return NINCS_JOG;
  return szervizApi.createHibajegyPortal(
    input as HibajegyPortalInput,
    nezo,
    { partnerNev: nezo.partnerNev },
    { id: nezo.portalUserId, nev: nezo.nev },
  );
}

/** Portal comments are never internal: `belso` is forced to false here and again in the facade. */
export async function portalHibajegyHozzaszol(
  nezo: PortalNezo,
  id: string,
  uzenet: string,
) {
  if (!can(nezo, PORTAL_PERMISSIONS.ticketComment)) return NINCS_JOG;
  return szervizApi.addMegjegyzes(
    id,
    { uzenet, belso: false },
    { id: nezo.portalUserId, nev: nezo.nev },
    nezo,
  );
}

// ── Munkalapok, projektek ───────────────────────────────────────────────────────

export async function portalMunkalapok(nezo: PortalNezo) {
  const { data, total } = await szervizApi.listMunkalapok(PAGE, nezo);
  return {
    total,
    data: data.map((m) => ({
      _id: m._id,
      azonosito: m.azonosito,
      munkaDatum: m.munkaDatum,
      kategoria: m.kategoria,
      munkaOra: m.munkaOra,
    })),
  };
}
export const portalMunkalap = (nezo: PortalNezo, id: string) =>
  szervizApi.getMunkalap(id, nezo);
export async function portalProjektek(nezo: PortalNezo) {
  const { data, total } = await projektApi.listProjektek(PAGE, nezo);
  return {
    total,
    data: data.map((p) => ({
      _id: p._id,
      azonosito: p.azonosito,
      nev: p.nev,
      allapot: p.allapot,
      hatarido: p.hatarido,
      szazalek: p.szazalek,
    })),
  };
}
export const portalProjekt = (nezo: PortalNezo, id: string) =>
  projektApi.getProjekt(id, nezo);

// ── Teljesítésigazolások ────────────────────────────────────────────────────────

export const portalIgazolasok = (nezo: PortalNezo) =>
  bizonylatApi.listIgazolasok(PAGE, nezo);
export const portalIgazolas = (nezo: PortalNezo, id: string) =>
  bizonylatApi.getIgazolas(id, nezo);

export async function portalIgazolasElfogad(
  nezo: PortalNezo,
  id: string,
  adat: { nev: string; beosztas: string; kep: string },
) {
  if (!can(nezo, PORTAL_PERMISSIONS.certificateDecide)) return NINCS_JOG;
  return bizonylatApi.elfogadIgazolas(id, nezo, adat);
}

export async function portalIgazolasElutasit(
  nezo: PortalNezo,
  id: string,
  adat: { ok: string },
) {
  if (!can(nezo, PORTAL_PERMISSIONS.certificateDecide)) return NINCS_JOG;
  return bizonylatApi.elutasitIgazolas(id, nezo, adat);
}

// ── Weboldalak ──────────────────────────────────────────────────────────────────

/** The partner's own sites (hostnames only — no infrastructure detail). */
export const portalOldalak = (nezo: PortalNezo) => infraApi.portalOldalak(nezo);

// ── Oldal-hozzáférések ──────────────────────────────────────────────────────────

/** Admin address of each SSO site the VIEWER can open, by site id. */
export async function portalSajatAdminCimek(
  nezo: PortalNezo,
): Promise<Map<string, string>> {
  const oldalak = await infraApi.portalOldalHozzaferesek(nezo);
  return new Map(
    oldalak
      .filter(
        (o) =>
          nezo.partnerAdmin ||
          o.hozzaferesek.some((h) => h.portalUserId === nezo.portalUserId),
      )
      .map((o) => [o.oldalId, `https://${o.host}/admin`]),
  );
}

/** For managing access: the SSO sites and the colleagues. Null without the permission. */
export async function portalHozzaferesek(nezo: PortalNezo) {
  if (!can(nezo, PORTAL_PERMISSIONS.accessManage)) return null;
  const [oldalak, tagok] = await Promise.all([
    infraApi.portalOldalHozzaferesek(nezo),
    listPortalColleagues(nezo.partnerId),
  ]);
  return { oldalak, tagok };
}

export async function portalHozzaferesAd(
  nezo: PortalNezo,
  oldalId: string,
  userId: string,
  szerep: string,
) {
  if (!can(nezo, PORTAL_PERMISSIONS.accessManage)) return NINCS_JOG;
  const tag = await getPortalColleague(nezo.partnerId, userId);
  if (!tag?.isActive) return { ok: false, message: "A felhasználó nem található." };
  return infraApi.portalHozzaferesAd(
    oldalId,
    userId,
    szerep as OldalHozzaferes["szerep"],
    nezo,
  );
}

export async function portalHozzaferesVisszavon(
  nezo: PortalNezo,
  oldalId: string,
  userId: string,
) {
  if (!can(nezo, PORTAL_PERMISSIONS.accessManage)) return NINCS_JOG;
  return infraApi.portalHozzaferesVisszavon(oldalId, userId, nezo);
}

// ── Számlák, jótállások (csak olvasás) ──────────────────────────────────────────

export const portalSzamlak = (nezo: PortalNezo) =>
  bizonylatApi.listSzamlakPortal(PAGE, nezo);
export const portalSzamla = (nezo: PortalNezo, id: string) =>
  bizonylatApi.getSzamlaPortal(id, nezo);
export const portalJotallasok = (nezo: PortalNezo) =>
  bizonylatApi.listJotallasokPortal(PAGE, nezo);
export const portalJotallas = (nezo: PortalNezo, id: string) =>
  bizonylatApi.getJotallasPortal(id, nezo);

// ── Csapat (partner-admin) ──────────────────────────────────────────────────────

export async function portalCsapat(nezo: PortalNezo): Promise<PortalColleague[]> {
  if (!can(nezo, PORTAL_PERMISSIONS.usersManage)) return [];
  return listPortalColleagues(nezo.partnerId);
}

export async function portalMeghiv(
  nezo: PortalNezo,
  input: { email: string; name: string; rolak: string[] },
) {
  if (!can(nezo, PORTAL_PERMISSIONS.usersManage)) return NINCS_JOG;
  // partnerId comes from the viewer: an admin can only ever invite into its own partner.
  return invitePortalUser({
    ...input,
    partnerId: nezo.partnerId,
    partnerNev: nezo.partnerNev,
    invitedBy: nezo.portalUserId,
    inviterName: nezo.nev,
  });
}

export async function portalCsapattagAktiv(
  nezo: PortalNezo,
  userId: string,
  active: boolean,
) {
  if (!can(nezo, PORTAL_PERMISSIONS.usersManage)) return NINCS_JOG;
  const r = await setPortalColleagueActive(
    nezo.partnerId,
    nezo.portalUserId,
    userId,
    active,
  );
  if (r.ok) await infraApi.portalHozzaferesValtozott(nezo);
  return r;
}

export async function portalCsapattagSzerepkor(
  nezo: PortalNezo,
  userId: string,
  rolak: string[],
) {
  if (!can(nezo, PORTAL_PERMISSIONS.usersManage)) return NINCS_JOG;
  const r = await setPortalColleagueRoles(
    nezo.partnerId,
    nezo.portalUserId,
    userId,
    rolak,
  );
  if (r.ok) await infraApi.portalHozzaferesValtozott(nezo);
  return r;
}

export async function portalCsapattag(nezo: PortalNezo, userId: string) {
  if (!can(nezo, PORTAL_PERMISSIONS.usersManage)) return null;
  return getPortalColleague(nezo.partnerId, userId);
}
