import { z } from "zod";
import { LETOLTES_MAX_NAP, SOR_CELOK } from "./bejovo-shared";

const nap = z.iso.date("Adj meg dátumot");

export const letoltesSchema = z
  .object({ datumTol: nap, datumIg: nap })
  .refine((v) => v.datumTol <= v.datumIg, "A kezdő dátum későbbi, mint a záró")
  .refine(
    (v) => Date.parse(v.datumIg) - Date.parse(v.datumTol) < LETOLTES_MAX_NAP * 86_400_000,
    "Egyszerre legfeljebb egy év tölthető le",
  );

/** Blank secrets keep the stored value. */
export const navKapcsolatSchema = z.object({
  adoszam: z
    .string()
    .trim()
    .regex(/^\d{8}(-?\d-?\d{2})?$/, "Az adószám első 8 számjegye kell")
    .transform((v) => v.slice(0, 8)),
  kornyezet: z.enum(["teszt", "eles"]),
  kapcsolatEmail: z.email("Adj meg e-mail címet"),
  login: z.string().trim().max(100).default(""),
  jelszo: z.string().max(200).default(""),
  alairokulcs: z.string().trim().max(100).default(""),
  napiLetoltes: z.boolean().default(false),
});
export type NavKapcsolatInput = z.input<typeof navKapcsolatSchema>;

export const konyvelesSchema = z
  .object({
    cel: z.enum(SOR_CELOK),
    termekId: z.string().trim().optional(),
    raktarhelyKod: z.string().trim().max(60).optional(),
    marka: z.string().trim().max(100).optional(),
    automatikus: z.boolean().optional(),
  })
  .refine(
    (v) => v.cel !== "keszlet" || Boolean(v.termekId),
    "Válaszd ki az árlista termékét",
  );
