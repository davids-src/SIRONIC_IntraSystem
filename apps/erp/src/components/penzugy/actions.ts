"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { ertekesitesCashflowApi } from "@erp/ertekesites";
import {
  ERTEKESITES_PERMISSIONS as E,
  type UtemezesForras,
  type UtemezesTetel,
} from "@erp/ertekesites/client";
import { projektKapcsolatApi } from "@erp/projekt";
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
