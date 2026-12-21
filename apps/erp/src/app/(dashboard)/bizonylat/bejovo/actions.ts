"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { arlistaApi } from "@erp/arlista";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P, type SorCel } from "@erp/bizonylat/client";
import { konyvelesPortok, szabadCelok } from "@/lib/bejovo-portok";

export type Allapot = { success: boolean; message: string };

const frissit = (id?: string) => {
  revalidatePath("/bizonylat/bejovo");
  if (id) revalidatePath(`/bizonylat/bejovo/${id}`);
  revalidatePath("/keszlet/lista");
  revalidatePath("/eszkoz");
};

export async function letoltesAction(
  datumTol: string,
  datumIg: string,
): Promise<Allapot> {
  const user = await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.letolt(
    { datumTol, datumIg },
    user.id,
    konyvelesPortok(user.id),
    szabadCelok(user.permissions),
  );
  if (!r.ok) return { success: false, message: r.message };
  frissit();
  const reszek = [
    `${r.uj} új számla`,
    r.automatikus ? `${r.automatikus} tétel automatikusan könyvelve` : "",
    r.hibas ? `${r.hibas} számla nem olvasható (${r.elsoHiba})` : "",
    r.maradt ? "még van hátra: indítsd el újra" : "",
  ];
  return { success: !r.hibas, message: `${reszek.filter(Boolean).join(", ")}.` };
}

export async function konyvelesAction(
  szamlaId: string,
  index: number,
  dontes: {
    cel: SorCel;
    termekId?: string;
    raktarhelyKod?: string;
    marka?: string;
    automatikus?: boolean;
  },
): Promise<Allapot> {
  const user = await requirePermission(P.bejovoWrite);
  if (!szabadCelok(user.permissions).includes(dontes.cel))
    return {
      success: false,
      message:
        "Ehhez a célmodulban is jogosultság kell (bevételezés vagy eszközkezelés).",
    };
  try {
    const r = await bejovoApi.konyvel(
      szamlaId,
      index,
      dontes,
      user.id,
      konyvelesPortok(user.id),
    );
    frissit(szamlaId);
    return r.ok
      ? { success: true, message: "A tétel könyvelve." }
      : { success: false, message: r.message };
  } catch (e) {
    console.error("[bejovo] könyvelés", e);
    frissit(szamlaId);
    return {
      success: false,
      message: "A könyvelés megszakadt. Pár perc múlva a tételnél megismételhető.",
    };
  }
}

export async function visszanyitAction(
  szamlaId: string,
  index: number,
): Promise<Allapot> {
  await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.visszanyit(szamlaId, index);
  frissit(szamlaId);
  return r.ok
    ? { success: true, message: "A tétel visszanyitva." }
    : { success: false, message: r.message };
}

export async function automatikaKiAction(
  szamlaId: string,
  index: number,
): Promise<Allapot> {
  await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.automatikaKi(szamlaId, index);
  frissit(szamlaId);
  return r.ok
    ? { success: true, message: "Az automatikus könyvelés kikapcsolva." }
    : { success: false, message: r.message };
}

export type TermekTalalat = { id: string; nev: string; kod: string; egyseg: string };

/** Price-list product search for the stock target — no purchase data. */
export async function termekTalalatokAction(q: string): Promise<TermekTalalat[]> {
  const user = await requirePermission(P.bejovoWrite);
  const { data } = await arlistaApi.listTermekek(
    { userId: user.id, permissions: [] },
    { search: q.trim(), pageSize: 12, page: 1, filters: { tipus: "termek" } },
  );
  return data.map((t) => ({ id: t._id, nev: t.nev, kod: t.kod, egyseg: t.egyseg }));
}

export async function navKapcsolatAction(
  _prev: Allapot | null,
  fd: FormData,
): Promise<Allapot> {
  await requirePermission(P.bejovoBeallitas);
  const mezo = (k: string) => String(fd.get(k) ?? "");
  const r = await bejovoApi.mentKapcsolat({
    adoszam: mezo("adoszam"),
    kornyezet: mezo("kornyezet") as "teszt" | "eles",
    kapcsolatEmail: mezo("kapcsolatEmail"),
    login: mezo("login"),
    jelszo: mezo("jelszo"),
    alairokulcs: mezo("alairokulcs"),
    napiLetoltes: fd.get("napiLetoltes") === "on",
  });
  if (!r.ok) return { success: false, message: r.message };
  revalidatePath("/bizonylat/bejovo");
  revalidatePath("/bizonylat/bejovo/beallitasok");
  revalidatePath("/penzugy");
  return { success: true, message: "A NAV kapcsolat mentve." };
}

/** Checks the saved credentials with a read-only NAV call. */
export async function navTesztAction(): Promise<Allapot> {
  await requirePermission(P.bejovoBeallitas);
  const r = await bejovoApi.kapcsolatTeszt();
  return r.ok
    ? {
        success: true,
        message: `A kapcsolat működik: a NAV válaszolt (mai kelettel ${r.db} számla).`,
      }
    : { success: false, message: r.message };
}

/** Project of the whole invoice and its VAT treatment (finance view, VAT estimate). */
export async function penzugyiAdatokAction(
  id: string,
  _e: Allapot | null,
  f: FormData,
): Promise<Allapot> {
  await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.penzugyiAdatok(id, {
    projektId: String(f.get("projektId") ?? "") || undefined,
    afaNemLevonhato: f.get("afaNemLevonhato") === "on",
    forditottAdozas: f.get("forditottAdozas") === "on",
  });
  if (!r.ok) return { success: false, message: r.message };
  frissit(id);
  revalidatePath("/penzugy", "layout");
  return { success: true, message: "Mentve." };
}

export async function elolegJelolAction(id: string, eloleg: boolean): Promise<Allapot> {
  await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.elolegJelol(id, eloleg);
  if (!r.ok) return { success: false, message: r.message };
  frissit(id);
  revalidatePath("/penzugy", "layout");
  return {
    success: true,
    message: eloleg ? "Előlegnek jelölve." : "Jelölés visszavonva.",
  };
}

export async function elolegKapcsolAction(
  vegsoId: string,
  elolegId: string,
  be: boolean,
): Promise<Allapot> {
  await requirePermission(P.bejovoWrite);
  const r = await bejovoApi.elolegKapcsol(vegsoId, elolegId, be);
  if (!r.ok) return { success: false, message: r.message };
  frissit(vegsoId);
  frissit(elolegId);
  revalidatePath("/penzugy", "layout");
  return { success: true, message: be ? "Előleg levonva." : "Levonás visszavonva." };
}
