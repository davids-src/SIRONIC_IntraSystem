/** Client-safe shape and validation of "paid without an invoice of ours". */
import { z } from "zod";

export type Kifizetes = {
  /** `YYYY-MM-DD`, the day the money arrived. */
  nap: string;
  /** Gross total received; only for a project without an offer (an offer has its own). */
  osszeg?: number;
};

export const kifizetesSchema = z.object({
  nap: z.iso.date("Add meg a fizetés napját"),
  osszeg: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.coerce.number().positive("Az összeg legyen pozitív").optional(),
  ),
});
