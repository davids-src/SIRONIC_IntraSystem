"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { ertekesitesApi, ertekesitesCashflowApi } from "@erp/ertekesites";
import {
  ERTEKESITES_PERMISSIONS as E,
  type UtemezesForras,
  type UtemezesTetel,
} from "@erp/ertekesites/client";
import { projektApi, projektKapcsolatApi } from "@erp/projekt";
import { PROJEKT_PERMISSIONS as P } from "@erp/projekt/client";

export type PenzugyEredmeny = { success: boolean; message: string };

function frissit(ajanlatId?: string, projektId?: string) {
  revalidatePath("/penzugy", "layout");
  if (ajanlatId) revalidatePath(`/ertekesites/ajanlatok/${ajanlatId}`);
  if (projektId) revalidatePath(`/projekt/${projektId}`);
}

export async function utemezesMentesAction(
  forras: UtemezesForras,
  forrasId: string,
  tetelek: UtemezesTetel[],
): Promise<PenzugyEredmeny> {
  const user = await requirePermission(
    forras === "ajanlat" ? E.ajanlatWrite : P.projektWrite,
  );
  const r = await ertekesitesCashflowApi.mentUtemezes(forras, forrasId, tetelek, user.id);
  if (!r.ok) return { success: false, message: r.message };
  if (forras === "ajanlat") frissit(forrasId);
  else frissit(undefined, forrasId);
  return { success: true, message: "Fizetési ütemterv mentve." };
}

export async function projektKapcsolasAction(
  ajanlatId: string,
  projektId: string,
  kapcsol: boolean,
): Promise<PenzugyEredmeny> {
  await requirePermission(P.projektWrite);
  const ok = await projektKapcsolatApi.setAjanlat(
    projektId,
    kapcsol ? ajanlatId : null,
    ajanlatId,
  );
  if (!ok) return { success: false, message: "A projekt nem kapcsolható." };
  frissit(ajanlatId, projektId);
  return {
    success: true,
    message: kapcsol ? "Projekt kapcsolva." : "Kapcsolat törölve.",
  };
}

/** A new project from an accepted offer, linked to it; the caller is the responsible one. */
export async function projektAjanlatbolAction(
  ajanlatId: string,
): Promise<PenzugyEredmeny> {
  const user = await requirePermission(P.projektWrite);
  await requirePermission(E.ajanlatRead);
  const a = await ertekesitesApi.getAjanlat(
    { userId: user.id, permissions: user.permissions },
    ajanlatId,
  );
  if (!a || a.allapot !== "elfogadva")
    return {
      success: false,
      message: "Csak elfogadott ajánlatból hozható létre projekt.",
    };
  const r = await projektApi.createProjekt(
    {
      nev: a.cim,
      partnerId: a.partnerId,
      partnerNev: a.partnerNev,
      felelosId: user.id,
    },
    { id: user.id, nev: user.name },
  );
  if (!r.ok || !r.id)
    return { success: false, message: "A projektet nem sikerült létrehozni." };
  await projektKapcsolatApi.setAjanlat(r.id, ajanlatId);
  frissit(ajanlatId, r.id);
  return { success: true, message: "Projekt létrehozva és kapcsolva." };
}
