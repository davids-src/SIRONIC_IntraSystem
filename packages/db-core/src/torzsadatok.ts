import { getBranding, type BrandingSettings } from "./branding";
import { connectDB } from "./connection";
import { CegAdat, type ICegAdat } from "./models/CegAdat";
import {
  TORZSLISTAK,
  URES_TORZSLISTAK,
  type TorzslistaKulcs,
  type TermekKategoria,
  type Torzslistak,
} from "./torzslista-kulcsok";

const ALAP = { kulcs: "alap" };

async function alapRekord(): Promise<ICegAdat | null> {
  await connectDB();
  return CegAdat.findOne(ALAP).lean<ICegAdat>().exec();
}

/** A database error must not take the forms down: they fall back to free text. */
export async function getTorzslistak(): Promise<Torzslistak> {
  try {
    const d = await alapRekord();
    const ki: Torzslistak = { ...URES_TORZSLISTAK };
    for (const { kulcs } of TORZSLISTAK) ki[kulcs] = [...(d?.[kulcs] ?? [])];
    ki.termekKategoriak = (d?.termekKategoriak ?? []).map((k) => ({
      nev: k.nev,
      elotag: k.elotag ?? "",
    }));
    return ki;
  } catch {
    return { ...URES_TORZSLISTAK };
  }
}

async function ment(set: Partial<ICegAdat>): Promise<void> {
  await connectDB();
  await CegAdat.updateOne(ALAP, { $set: set }, { upsert: true }).exec();
}

export async function mentTorzslista(
  kulcs: TorzslistaKulcs,
  elemek: string[],
): Promise<void> {
  await ment({ [kulcs]: elemek });
}

export async function mentTermekKategoriak(elemek: TermekKategoria[]): Promise<void> {
  await ment({ termekKategoriak: elemek });
}

/**
 * Branding with the company data that was never saved there filled in from `ceg_adatok`.
 * A field saved empty in Arculat stays empty.
 */
export async function getCegesBranding(): Promise<
  BrandingSettings & { regiLogoAdatUrl?: string }
> {
  const [b, d] = await Promise.all([getBranding(), alapRekord().catch(() => null)]);
  if (!d) return b;
  return {
    ...b,
    cegNev: b.cegNev ?? (d.nev || undefined),
    cegCim: b.cegCim ?? (d.cim || undefined),
    cegAdoszam: b.cegAdoszam ?? (d.adoszam || undefined),
    cegCegjegyzekszam: b.cegCegjegyzekszam ?? (d.cegjegyzekszam || undefined),
    cegTelefon: b.cegTelefon ?? (d.telefon || undefined),
    cegEmail: b.cegEmail ?? (d.email || undefined),
    cegWeboldal: b.cegWeboldal ?? (d.weboldal || undefined),
    cegBankszamla: b.cegBankszamla ?? (d.bankszamlaszam || undefined),
    cegIban: b.cegIban ?? (d.iban || undefined),
    regiLogoAdatUrl: d.logoAdatUrl || undefined,
  };
}

/** The name printed on documents: the legal name, else the sidebar's company line. */
export function dokumentumCegnev(b: { cegNev?: string; companyName: string }): string {
  return b.cegNev || b.companyName;
}
