"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@erp/auth";
import { penzugyApi, type PenzugyResult } from "@erp/penzugy";
import {
  PENZUGY_PERMISSIONS as P,
  kategoriaIranya,
  type Kategoria,
} from "@erp/penzugy/client";
import { bejovoApi, bizonylatCashflowApi } from "@erp/bizonylat";
import { eszkozApi } from "@erp/eszkoz";
import { BIZONYLAT_PERMISSIONS as B } from "@erp/bizonylat/client";
import { betoltCashflow } from "@/lib/penzugy/betolt";
import { szamitottEgyenleg } from "@/lib/penzugy/cashflow";

export type PenzugyValasz = { success: boolean; message: string };

function valasz(
  r: PenzugyResult | { ok: boolean; message?: string },
  siker = "Mentve.",
): PenzugyValasz {
  if (!r.ok)
    return { success: false, message: ("message" in r && r.message) || "Hiba történt." };
  revalidatePath("/penzugy", "layout");
  return { success: true, message: siker };
}

/** Form fields as an object; an unchecked checkbox is simply missing. */
const mezok = (f: FormData) =>
  Object.fromEntries([...f.entries()].filter(([k]) => !k.startsWith("$")));
/** The category decides the direction, so the form does not ask for it. */
const tetelMezok = (f: FormData) => {
  const m = mezok(f);
  return { ...m, irany: kategoriaIranya(String(m.kategoria) as Kategoria) };
};
const irando = () => requirePermission(P.write);

export async function egyenlegAction(
  _e: PenzugyValasz | null,
  f: FormData,
): Promise<PenzugyValasz> {
  const user = await irando();
  const input = mezok(f) as { nap?: string; osszeg?: string; penznem?: string };
  const penznem = input.penznem || "HUF";
  // What was expected for that day, computed before the new entry settles those movements.
  const elozo = (await penzugyApi.listEgyenlegek())
    .filter((e) => e.penznem === penznem && e.nap < (input.nap ?? ""))
    .at(-1);
  const szamitott =
    elozo && szamitottEgyenleg((await betoltCashflow()).mozgasok, elozo, input.nap!);
  const r = await penzugyApi.mentEgyenleg(input, user.id, {
    szamitott,
    elorejelzes: [],
  });
  if (!r.ok) return valasz(r);
  // With the new entry in place: what is forecast from here.
  const c = await betoltCashflow();
  const p = c.penznemek.find((x) => x.penznem === penznem);
  await penzugyApi.mentEgyenleg(input, user.id, {
    szamitott,
    elorejelzes:
      p?.hetek.map((h, i) => ({ nap: c.hetek[i]!.vege, egyenleg: h.zaro })) ?? [],
  });
  return valasz(r, "Egyenleg rögzítve.");
}

export async function egyenlegTorlesAction(id: string) {
  await irando();
  return valasz(await penzugyApi.torolEgyenleg(id), "Törölve.");
}

export async function tetelAction(
  id: string | undefined,
  _e: PenzugyValasz | null,
  f: FormData,
) {
  const user = await irando();
  return valasz(await penzugyApi.mentTetel(tetelMezok(f), user.id, id));
}

export async function tetelFizetveAction(id: string, nap: string | null) {
  const user = await irando();
  return valasz(await penzugyApi.tetelFizetve(id, nap, user.id));
}

export async function szabalyAction(
  id: string | undefined,
  _e: PenzugyValasz | null,
  f: FormData,
) {
  const user = await irando();
  return valasz(await penzugyApi.mentSzabaly(tetelMezok(f), user.id, id));
}

export async function archivalAction(fajta: "tetel" | "szabaly", id: string) {
  const user = await irando();
  return valasz(await penzugyApi.archival(fajta, id, user.id), "Archiválva.");
}

export async function kivetelAction(
  id: string,
  nap: string,
  _e: PenzugyValasz | null,
  f: FormData,
) {
  const user = await irando();
  const m = mezok(f);
  return valasz(
    await penzugyApi.mentKivetel(
      id,
      { ...m, nap, kihagyva: m.kihagyva === "on" },
      user.id,
    ),
  );
}

export async function koltsegKapcsolasAction(
  _e: PenzugyValasz | null,
  f: FormData,
): Promise<PenzugyValasz> {
  await irando();
  const koltseg = String(f.get("projektKoltsegId") ?? "");
  const szamla = String(f.get("bejovoSzamlaId") ?? "");
  if (!koltseg || !szamla)
    return { success: false, message: "Válaszd ki a költséget és a számlát is." };
  return valasz(await penzugyApi.kapcsolKoltseg(koltseg, szamla), "Összekapcsolva.");
}

/** One click on a suggested pair. */
export async function koltsegParositasAction(
  projektKoltsegId: string,
  bejovoSzamlaId: string,
) {
  await irando();
  return valasz(
    await penzugyApi.kapcsolKoltseg(projektKoltsegId, bejovoSzamlaId),
    "Összekapcsolva.",
  );
}

export async function eszkozParositasAction(eszkozId: string, bejovoSzamlaId: string) {
  await irando();
  const { szamlak } = await bizonylatCashflowApi.listBejovo();
  const szamla = szamlak.find((s) => s.id === bejovoSzamlaId);
  if (!szamla) return { success: false, message: "A számla nem található." };
  const r = await eszkozApi.kapcsolSzamla(eszkozId, bejovoSzamlaId, {
    szamlaszam: szamla.szamlaszam,
    szallito: szamla.szallitoNev,
  });
  revalidatePath(`/eszkoz/${eszkozId}`);
  return valasz(r, "Összekapcsolva.");
}

export async function eszkozLevalasztasAction(eszkozId: string) {
  await irando();
  return valasz(await eszkozApi.kapcsolSzamla(eszkozId, null), "Leválasztva.");
}

export async function koltsegLevalasztasAction(projektKoltsegId: string) {
  await irando();
  return valasz(await penzugyApi.kapcsolKoltseg(projektKoltsegId, null), "Leválasztva.");
}

export async function bejovoFizetveAction(id: string, nap: string | null) {
  await irando();
  return valasz(await bejovoApi.fizetve(id, nap));
}

export async function bejovoRegiFizetveAction(
  _e: PenzugyValasz | null,
  f: FormData,
): Promise<PenzugyValasz> {
  await irando();
  const elotte = String(f.get("elotte") ?? "");
  const r = await bejovoApi.fizetveElotte(elotte);
  return valasz(r, r.ok ? `${r.db} számla jelölve fizetettnek.` : "");
}

export async function bejovoPotlasAction(): Promise<PenzugyValasz> {
  await requirePermission(B.bejovoWrite);
  const r = await bejovoApi.kiegeszit();
  return valasz(
    r,
    r.ok
      ? `${r.kesz} számla pótolva${r.hibas ? `, ${r.hibas} sikertelen` : ""}${r.maradt ? `, még ${r.maradt} hiányos — indítsd újra` : ""}.`
      : "",
  );
}

export async function beallitasAction(
  _e: PenzugyValasz | null,
  f: FormData,
): Promise<PenzugyValasz> {
  await requirePermission(P.settings);
  return valasz(
    await penzugyApi.mentBeallitas({
      ...mezok(f),
      cimzettIds: f.getAll("cimzettIds").map(String),
    }),
  );
}

export async function figyelesAction(
  _e: PenzugyValasz | null,
  f: FormData,
): Promise<PenzugyValasz> {
  await requirePermission(P.settings);
  const r = valasz(await penzugyApi.mentFigyeles(mezok(f)));
  if (r.success) revalidatePath("/");
  return r;
}
