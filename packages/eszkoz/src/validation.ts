/** Zod schemas of the Eszköz Server Actions — the facade validates again. */
import { z } from "zod";
import {
  BESZERZES_AFA_KULCSOK,
  BESZERZES_ALAP_AFA,
  BESZERZES_PENZNEMEK,
  ESZKOZ_JEGYZET_MAX,
  ESZKOZ_NEV_MAX,
  FIZIKAI_ALLAPOTOK,
} from "./constants";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Legfeljebb ${max} karakter`)
    .optional()
    .transform((v) => (v ? v : undefined));

const nap = (msg: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, msg)
    .refine((v) => !Number.isNaN(Date.parse(v)), msg);

/** What the tool cost and which invoice it came from; every part is optional. */
export const beszerzesSchema = z.object({
  nap: nap("Érvénytelen beszerzési nap").optional(),
  netto: z.number("Érvénytelen ár").min(0, "Az ár nem lehet negatív"),
  afaKulcs: z
    .number()
    .refine((v) => (BESZERZES_AFA_KULCSOK as readonly number[]).includes(v), "Érvénytelen ÁFA-kulcs")
    .default(BESZERZES_ALAP_AFA),
  penznem: z.enum(BESZERZES_PENZNEMEK, "Érvénytelen pénznem").default("HUF"),
  fizetve: nap("Érvénytelen fizetési nap").optional(),
  bejovoSzamlaId: z.string().trim().min(1).optional(),
  szamlaszam: optionalText(100),
  szallito: optionalText(200),
  bizonylatMediaId: z.string().trim().min(1).optional(),
});
export type BeszerzesInput = z.infer<typeof beszerzesSchema>;

export const eszkozSchema = z.object({
  megnevezes: z
    .string()
    .trim()
    .min(1, "A megnevezés kötelező")
    .max(ESZKOZ_NEV_MAX, `Legfeljebb ${ESZKOZ_NEV_MAX} karakter`),
  marka: optionalText(100),
  tipusszam: optionalText(100),
  gyariSzam: optionalText(100),
  fizikaiAllapot: z.enum(FIZIKAI_ALLAPOTOK, "Válassz fizikai állapotot"),
  jegyzet: optionalText(ESZKOZ_JEGYZET_MAX),
  /** Missing = no cost recorded (old, gifted or existing tools); on update it clears the data. */
  beszerzes: beszerzesSchema.optional(),
});
export type EszkozInput = z.infer<typeof eszkozSchema>;

export const kiadasSchema = z.object({
  celUserId: z.string().min(1, "Válaszd ki, kinek adod ki az eszközt"),
  jegyzet: optionalText(ESZKOZ_JEGYZET_MAX),
});

export const visszavetelSchema = z.object({
  fizikaiAllapot: z.enum(FIZIKAI_ALLAPOTOK, "Add meg az eszköz állapotát"),
  jegyzet: optionalText(ESZKOZ_JEGYZET_MAX),
});

export const jegyzetSchema = z.object({
  jegyzet: optionalText(ESZKOZ_JEGYZET_MAX),
});
