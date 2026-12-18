/** Client-safe shape and validation of a payment plan. */
import { z } from "zod";

export type UtemezesForras = "ajanlat" | "projekt";

export const UTEMEZES_TIPUSOK = ["datum", "eloleg", "fazis", "teljesites"] as const;
export type UtemezesTipus = (typeof UTEMEZES_TIPUSOK)[number];
export const UTEMEZES_TIPUS_LABELS: Record<UtemezesTipus, string> = {
  datum: "Fix napon",
  eloleg: "Előleg (elfogadás után)",
  fazis: "Projekt fázis után",
  teljesites: "Teljesítés után",
};

/**
 * One instalment; `osszeg` is gross. A `datum` one (the default) has a fixed `esedekes`
 * day, the others are `napok` days after the event, so they move when the project moves.
 */
export type UtemezesTetel = {
  tipus?: UtemezesTipus;
  /** `YYYY-MM-DD`; only for `datum`. */
  esedekes?: string;
  napok?: number;
  /** Project phase; only for `fazis`. */
  fazisId?: string;
  osszeg: number;
  megjegyzes?: string;
};

const ures = <T extends z.ZodType>(t: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), t.optional());

export const utemezesSchema = z
  .array(
    z
      .object({
        tipus: z.enum(UTEMEZES_TIPUSOK).default("datum"),
        esedekes: ures(z.iso.date("Add meg az esedékesség dátumát")),
        napok: ures(z.coerce.number().int().min(0).max(365)),
        fazisId: ures(z.string().max(60)),
        osszeg: z.coerce.number().positive("Az összeg legyen pozitív"),
        megjegyzes: z.string().trim().max(200).optional(),
      })
      .refine((t) => t.tipus !== "datum" || t.esedekes, {
        message: "Add meg az esedékesség dátumát",
      })
      .refine((t) => t.tipus !== "fazis" || t.fazisId, {
        message: "Válaszd ki a projekt fázisát",
      }),
  )
  .max(36, "Legfeljebb 36 részlet adható meg");
