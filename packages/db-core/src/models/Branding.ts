import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IBranding extends Document {
  _id: Types.ObjectId;
  appName: string;
  companyName: string;
  /** Company data printed on documents (offer PDF). */
  cegNev?: string;
  cegCegjegyzekszam?: string;
  cegWeboldal?: string;
  cegIban?: string;
  cegCim?: string;
  cegAdoszam?: string;
  cegTelefon?: string;
  cegEmail?: string;
  cegBankszamla?: string;
  faviconId?: Types.ObjectId;
  /** Home-screen / PWA icon; unset = the built-in SIRONIC mark. */
  pwaIconId?: Types.ObjectId;
  logoId?: Types.ObjectId;
  loginBackgroundId?: Types.ObjectId;
  loginTitle: string;
  loginSubtitle: string;
  footerText: string;
  /** Theme role colours as `#rrggbb`; validated by `@erp/core/theme` on save. */
  theme?: Partial<
    Record<"primary" | "secondary" | "accent" | "success" | "warning" | "danger", string>
  >;
  createdAt: Date;
  updatedAt: Date;
}

const BrandingSchema = new Schema<IBranding>(
  {
    appName: { type: String, required: true, default: "SIRONIC" },
    companyName: { type: String, required: true, default: "SIRONIC ERP" },
    cegNev: String,
    cegCegjegyzekszam: String,
    cegWeboldal: String,
    cegIban: String,
    cegCim: String,
    cegAdoszam: String,
    cegTelefon: String,
    cegEmail: String,
    cegBankszamla: String,
    faviconId: { type: Schema.Types.ObjectId, ref: "Media" },
    pwaIconId: { type: Schema.Types.ObjectId, ref: "Media" },
    logoId: { type: Schema.Types.ObjectId, ref: "Media" },
    loginBackgroundId: { type: Schema.Types.ObjectId, ref: "Media" },
    loginTitle: {
      type: String,
      required: true,
      default: "Bejelentkezés a SIRONIC rendszerbe",
    },
    loginSubtitle: {
      type: String,
      required: true,
      default: "Adja meg belépési adatait a rendszer eléréséhez",
    },
    footerText: {
      type: String,
      required: true,
      default: "© 2026 SIRONIC. Minden jog fenntartva.",
    },
    theme: {
      type: new Schema(
        {
          primary: String,
          secondary: String,
          accent: String,
          success: String,
          warning: String,
          danger: String,
        },
        { _id: false },
      ),
      default: undefined,
    },
  },
  { timestamps: true },
);

export const Branding =
  (mongoose.models.Branding as mongoose.Model<IBranding>) ||
  mongoose.model<IBranding>("Branding", BrandingSchema);
