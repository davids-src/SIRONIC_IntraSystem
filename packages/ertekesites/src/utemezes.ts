/** Client-safe shape and validation of a payment plan. */
import { z } from "zod";

export type UtemezesForras = "ajanlat" | "projekt";

/** One instalment; `esedekes` is a `YYYY-MM-DD` day, `osszeg` is gross. */
export type UtemezesTetel = { esedekes: string; osszeg: number; megjegyzes?: string };

export const utemezesSchema = z
  .array(
    z.object({
      esedekes: z.iso.date("Add meg az esedékesség dátumát"),
      osszeg: z.coerce.number().positive("Az összeg legyen pozitív"),
      megjegyzes: z.string().trim().max(200).optional(),
    }),
  )
  .max(36, "Legfeljebb 36 részlet adható meg");
