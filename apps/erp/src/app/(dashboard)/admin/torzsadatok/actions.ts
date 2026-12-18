"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import {
  mentTermekKategoriak,
  mentTorzslista,
  TORZSLISTAK,
  type TermekKategoria,
  type TorzslistaKulcs,
} from "@erp/db-core";
import {
  partnerCimkeListaSchema,
  termekKategoriaListaSchema,
  torzslistaSchema,
} from "@erp/admin/validation";

export type TorzsEredmeny = { ok: true } | { ok: false; message: string };

export async function mentTorzslistaAction(
  kulcs: TorzslistaKulcs,
  elemek: string[],
): Promise<TorzsEredmeny> {
  await requirePermission("admin:access");
  if (!TORZSLISTAK.some((l) => l.kulcs === kulcs))
    return { ok: false, message: "Ismeretlen lista." };
  const schema = kulcs === "partnerCimkek" ? partnerCimkeListaSchema : torzslistaSchema;
  const p = schema.safeParse(elemek);
  if (!p.success) return { ok: false, message: p.error.issues[0]!.message };
  await mentTorzslista(kulcs, p.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function mentTermekKategoriakAction(
  elemek: TermekKategoria[],
): Promise<TorzsEredmeny> {
  await requirePermission("admin:access");
  const p = termekKategoriaListaSchema.safeParse(elemek);
  if (!p.success) return { ok: false, message: p.error.issues[0]!.message };
  await mentTermekKategoriak(p.data);
  revalidatePath("/", "layout");
  return { ok: true };
}
