import { connectDB } from "./connection";
import { Branding } from "./models/Branding";

export type BrandingSettings = {
  appName: string;
  companyName: string;
  /** Company data printed on documents. `cegNev` is the legal name. */
  cegNev?: string;
  cegCegjegyzekszam?: string;
  cegWeboldal?: string;
  cegIban?: string;
  cegCim?: string;
  cegAdoszam?: string;
  cegTelefon?: string;
  cegEmail?: string;
  cegBankszamla?: string;
  faviconId?: string;
  /** Home-screen / PWA icon; unset = the built-in SIRONIC mark. */
  pwaIconId?: string;
  logoId?: string;
  loginBackgroundId?: string;
  loginTitle: string;
  loginSubtitle: string;
  footerText: string;
  /** Stored theme role colours; missing / invalid ones fall back to the default theme. */
  theme?: Partial<
    Record<"primary" | "secondary" | "accent" | "success" | "warning" | "danger", string>
  >;
};

export const DEFAULT_BRANDING: BrandingSettings = {
  appName: "SIRONIC",
  companyName: "SIRONIC ERP",
  loginTitle: "Bejelentkezés a SIRONIC rendszerbe",
  loginSubtitle: "Adja meg belépési adatait a rendszer eléréséhez",
  footerText: "© 2026 SIRONIC. Minden jog fenntartva.",
};

function toBrandingSettings(doc: {
  appName: string;
  companyName: string;
  cegNev?: string;
  cegCegjegyzekszam?: string;
  cegWeboldal?: string;
  cegIban?: string;
  cegCim?: string;
  cegAdoszam?: string;
  cegTelefon?: string;
  cegEmail?: string;
  cegBankszamla?: string;
  faviconId?: { toString(): string };
  pwaIconId?: { toString(): string };
  logoId?: { toString(): string };
  loginBackgroundId?: { toString(): string };
  loginTitle: string;
  loginSubtitle: string;
  footerText: string;
  theme?: BrandingSettings["theme"];
}): BrandingSettings {
  return {
    appName: doc.appName,
    companyName: doc.companyName,
    cegNev: doc.cegNev ?? undefined,
    cegCegjegyzekszam: doc.cegCegjegyzekszam ?? undefined,
    cegWeboldal: doc.cegWeboldal ?? undefined,
    cegIban: doc.cegIban ?? undefined,
    cegCim: doc.cegCim,
    cegAdoszam: doc.cegAdoszam,
    cegTelefon: doc.cegTelefon,
    cegEmail: doc.cegEmail,
    cegBankszamla: doc.cegBankszamla,
    faviconId: doc.faviconId ? doc.faviconId.toString() : undefined,
    pwaIconId: doc.pwaIconId ? doc.pwaIconId.toString() : undefined,
    logoId: doc.logoId ? doc.logoId.toString() : undefined,
    loginBackgroundId: doc.loginBackgroundId
      ? doc.loginBackgroundId.toString()
      : undefined,
    loginTitle: doc.loginTitle,
    loginSubtitle: doc.loginSubtitle,
    footerText: doc.footerText,
    theme: doc.theme ? { ...doc.theme } : undefined,
  };
}

export async function getBranding(): Promise<BrandingSettings> {
  try {
    await connectDB();
    const doc = await Branding.findOne().lean().exec();
    if (!doc) return { ...DEFAULT_BRANDING };
    return toBrandingSettings(doc);
  } catch {
    return { ...DEFAULT_BRANDING };
  }
}

export type UpdateBrandingInput = Partial<
  Omit<
    BrandingSettings,
    "faviconId" | "pwaIconId" | "logoId" | "loginBackgroundId" | "theme"
  > & {
    faviconId?: string | null;
    pwaIconId?: string | null;
    logoId?: string | null;
    loginBackgroundId?: string | null;
    /** `null` resets to the default theme. */
    theme?: BrandingSettings["theme"] | null;
  }
>;

export async function updateBranding(
  data: UpdateBrandingInput,
): Promise<BrandingSettings> {
  await connectDB();

  const update: Record<string, unknown> = {};
  if (data.appName !== undefined) update.appName = data.appName;
  if (data.companyName !== undefined) update.companyName = data.companyName;
  if (data.cegNev !== undefined) update.cegNev = data.cegNev;
  if (data.cegCegjegyzekszam !== undefined)
    update.cegCegjegyzekszam = data.cegCegjegyzekszam;
  if (data.cegWeboldal !== undefined) update.cegWeboldal = data.cegWeboldal;
  if (data.cegIban !== undefined) update.cegIban = data.cegIban;
  if (data.cegCim !== undefined) update.cegCim = data.cegCim;
  if (data.cegAdoszam !== undefined) update.cegAdoszam = data.cegAdoszam;
  if (data.cegTelefon !== undefined) update.cegTelefon = data.cegTelefon;
  if (data.cegEmail !== undefined) update.cegEmail = data.cegEmail;
  if (data.cegBankszamla !== undefined) update.cegBankszamla = data.cegBankszamla;
  if (data.loginTitle !== undefined) update.loginTitle = data.loginTitle;
  if (data.loginSubtitle !== undefined) update.loginSubtitle = data.loginSubtitle;
  if (data.footerText !== undefined) update.footerText = data.footerText;
  if (data.faviconId !== undefined) update.faviconId = data.faviconId ?? null;
  if (data.pwaIconId !== undefined) update.pwaIconId = data.pwaIconId ?? null;
  if (data.logoId !== undefined) update.logoId = data.logoId ?? null;
  if (data.theme !== undefined) update.theme = data.theme ?? null;
  if (data.loginBackgroundId !== undefined)
    update.loginBackgroundId = data.loginBackgroundId ?? null;

  const doc = await Branding.findOneAndUpdate(
    {},
    { $set: update },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
    .lean()
    .exec();

  if (!doc) return { ...DEFAULT_BRANDING };
  return toBrandingSettings(doc);
}

export function brandingMediaUrl(mediaId: string | undefined): string | undefined {
  if (!mediaId) return undefined;
  return `/api/media/${mediaId}/file`;
}
