"use server";

import { oldalAdminokHatterben } from "@/lib/oldal-adminok-hatter";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { partnerApi } from "@erp/partner";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import {
  invitePortalUser,
  sendPortalAccessInvite,
  setPortalUserActive,
  setPortalUserRoles,
} from "@erp/portal-auth";

export type PortalActionState = { success: boolean; message?: string };

const text = (f: FormData, key: string) => String(f.get(key) ?? "");

/** Without `PORTAL_URL` the link in the mail would point at the staff app. */
const NINCS_CIM: PortalActionState = {
  success: false,
  message: "A portál címe (PORTAL_URL) nincs beállítva, a meghívó nem küldhető el.",
};
const hianyzikCim = () =>
  process.env.NODE_ENV === "production" && !process.env.PORTAL_URL?.trim();

function frissit(partnerId: string) {
  revalidatePath("/partner/portal");
  revalidatePath(`/partner/${partnerId}`);
}

function levelEredmeny(r: { emailSent: boolean; devLink?: string }): PortalActionState {
  if (r.emailSent) return { success: true, message: "Meghívó elküldve." };
  return {
    success: false,
    message: r.devLink
      ? `A levélküldés nincs beállítva. Fejlesztői link: ${r.devLink}`
      : "A fiók aktív, de a meghívó levelet nem sikerült elküldeni. Próbálja újra.",
  };
}

export async function invitePortalUserAction(
  partnerId: string,
  _prev: PortalActionState,
  formData: FormData,
): Promise<PortalActionState> {
  const user = await requirePermission(PARTNER_PERMISSIONS.portalManage);
  if (hianyzikCim()) return NINCS_CIM;
  const partner = await partnerApi.getPartner(partnerId);
  if (!partner || partner.archivalt)
    return { success: false, message: "A partner nem található vagy archivált." };
  const r = await invitePortalUser({
    email: text(formData, "email"),
    name: text(formData, "name"),
    rolak: [text(formData, "szerepkor")],
    partnerId: partner.id,
    partnerNev: partner.nev,
    invitedBy: user.id,
    inviterName: user.name ?? "SIRONIC",
  });
  if (!r.ok) return { success: false, message: r.message };
  await partnerApi.jelolPortalHozzaferes(partner.id);
  oldalAdminokHatterben({ partnerId: partner.id }, user.id);
  frissit(partnerId);
  return levelEredmeny(r);
}

export async function sendPortalInviteAction(
  partnerId: string,
  userId: string,
): Promise<PortalActionState> {
  const user = await requirePermission(PARTNER_PERMISSIONS.portalManage);
  if (hianyzikCim()) return NINCS_CIM;
  const partner = await partnerApi.getPartner(partnerId);
  if (!partner || partner.archivalt)
    return { success: false, message: "A partner nem található vagy archivált." };
  const r = await sendPortalAccessInvite(partnerId, userId, user.name ?? "SIRONIC");
  if (!r.ok) return { success: false, message: r.message };
  await partnerApi.jelolPortalHozzaferes(partner.id);
  oldalAdminokHatterben({ partnerId: partner.id }, user.id);
  frissit(partnerId);
  return levelEredmeny(r);
}

export async function setPortalActiveAction(
  partnerId: string,
  userId: string,
  active: boolean,
): Promise<PortalActionState> {
  const user = await requirePermission(PARTNER_PERMISSIONS.portalManage);
  const r = await setPortalUserActive(partnerId, userId, active);
  if (!r.ok) return { success: false, message: r.message };
  oldalAdminokHatterben({ partnerId }, user.id);
  frissit(partnerId);
  return { success: true, message: active ? "Fiók aktiválva." : "Fiók letiltva." };
}

export async function setPortalRoleAction(
  partnerId: string,
  userId: string,
  role: string,
): Promise<PortalActionState> {
  await requirePermission(PARTNER_PERMISSIONS.portalManage);
  const r = await setPortalUserRoles(partnerId, userId, [role]);
  if (!r.ok) return { success: false, message: r.message };
  frissit(partnerId);
  return { success: true, message: "Szerepkör mentve." };
}
