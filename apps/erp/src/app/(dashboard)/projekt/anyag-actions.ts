"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { arlistaApi } from "@erp/arlista";
import { ERTEKESITES_PERMISSIONS } from "@erp/ertekesites/client";
import { projektApi, type ProjektResult } from "@erp/projekt";
import { PROJEKT_PERMISSIONS as P } from "@erp/projekt/client";
import {
  anyagFeloldas,
  anyagFoglalas,
  anyagMegrendelok,
  type Eredmeny,
} from "@/lib/projekt-anyagok";
import type { MuveletState } from "./actions";

const FOGLALAS = "keszlet:foglalas:write";

function lezar(projektId: string, r: Eredmeny | ProjektResult, siker?: string) {
  revalidatePath(`/projekt/${projektId}`);
  if (!r.ok) return { success: false, message: r.message };
  return { success: true, message: siker ?? ("message" in r ? r.message : undefined) };
}

export async function addAnyagAction(
  projektId: string,
  arlistaTetelId: string,
  szukseges: number,
): Promise<MuveletState> {
  const user = await requirePermission(P.projektWrite);
  await requirePermission("arlista:termek:read");
  const t = await arlistaApi.getTermek(
    { userId: user.id, permissions: user.permissions },
    arlistaTetelId,
  );
  if (!t || t.archivalt) return { success: false, message: "A tétel nem található." };
  return lezar(
    projektId,
    await projektApi.addAnyag(projektId, {
      arlistaTetelId: t._id,
      nev: t.nev,
      egyseg: t.egyseg,
      szukseges,
    }),
    "Tétel a listára került.",
  );
}

export async function setAnyagSzuksegesAction(
  projektId: string,
  anyagId: string,
  szukseges: number,
): Promise<MuveletState> {
  await requirePermission(P.projektWrite);
  return lezar(
    projektId,
    await projektApi.setAnyagSzukseges(projektId, anyagId, szukseges),
    "Mennyiség mentve.",
  );
}

export async function removeAnyagAction(
  projektId: string,
  anyagId: string,
): Promise<MuveletState> {
  await requirePermission(P.projektWrite);
  return lezar(
    projektId,
    await projektApi.removeAnyag(projektId, anyagId),
    "Tétel törölve.",
  );
}

export async function foglalAnyagAction(
  projektId: string,
  anyagId: string,
  mennyiseg: number,
  muveletId: string,
): Promise<MuveletState> {
  const user = await requirePermission(FOGLALAS);
  await requirePermission(P.projektRead);
  return lezar(
    projektId,
    await anyagFoglalas(projektId, anyagId, mennyiseg, muveletId, user.id),
  );
}

export async function feloldAnyagAction(
  projektId: string,
  anyagId: string,
  mennyiseg: number,
  muveletId: string,
): Promise<MuveletState> {
  const user = await requirePermission(FOGLALAS);
  await requirePermission(P.projektRead);
  return lezar(
    projektId,
    await anyagFeloldas(projektId, anyagId, mennyiseg, muveletId, user.id),
  );
}

export async function anyagMegrendelokAction(
  projektId: string,
  valasztas: Array<{ anyagId: string; beszallitoId: string }>,
): Promise<MuveletState> {
  const user = await requirePermission(ERTEKESITES_PERMISSIONS.megrendeloWrite);
  await requirePermission(P.projektRead);
  const r = await anyagMegrendelok(
    projektId,
    valasztas,
    { id: user.id, nev: user.name || "Ismeretlen" },
    { userId: user.id, permissions: user.permissions },
  );
  revalidatePath("/ertekesites/megrendelok");
  return lezar(projektId, r);
}
