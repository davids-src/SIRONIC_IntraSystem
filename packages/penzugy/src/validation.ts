import { z } from "zod";
import {
  AFA_IDOSZAKOK,
  ALAP_FIGYELES,
  FIGYELES_KULCSOK,
  BEVETEL_KATEGORIAK,
  GYAKORISAGOK,
  IRANYOK,
  KIADAS_KATEGORIAK,
  PENZNEMEK,
  kategoriaIranya,
  type Kategoria,
} from "./constants";

/** Form values arrive as strings: an empty one means "not given". */
const ures = <T extends z.ZodType>(t: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), t.optional());

const nap = z.iso.date("Add meg a dátumot");
const szoveg = (max: number) => ures(z.string().trim().max(max));
const osszeg = z.coerce
  .number({ error: "Adj meg egy számot" })
  .positive("Az összeg legyen pozitív")
  .max(1e12, "Túl nagy összeg");
const kategoria = z.enum(
  [...Object.keys(BEVETEL_KATEGORIAK), ...Object.keys(KIADAS_KATEGORIAK)] as [
    Kategoria,
    ...Kategoria[],
  ],
  "Válassz kategóriát",
);
const illik = (d: { irany: string; kategoria: Kategoria }) =>
  kategoriaIranya(d.kategoria) === d.irany;
const ILLIK = { message: "A kategória nem illik az irányhoz", path: ["kategoria"] };

export const egyenlegSchema = z.object({
  nap,
  penznem: z.enum(PENZNEMEK).default("HUF"),
  /** An overdrawn account is a negative balance. */
  osszeg: z.coerce.number({ error: "Adj meg egy számot" }).min(-1e12).max(1e12),
  megjegyzes: szoveg(300),
});
export type EgyenlegInput = z.input<typeof egyenlegSchema>;

const kozos = {
  irany: z.enum(IRANYOK),
  megnevezes: z.string().trim().min(1, "Add meg a megnevezést").max(200),
  kategoria,
  osszeg,
  penznem: z.enum(PENZNEMEK).default("HUF"),
  partnerNev: szoveg(200),
  projektId: szoveg(60),
  megjegyzes: szoveg(500),
  afaKulcs: ures(
    z.coerce
      .number()
      .refine((v) => [27, 18, 5, 0].includes(v), { message: "Válassz ÁFA-kulcsot" }),
  ),
};

export const tetelSchema = z
  .object({ ...kozos, esedekes: nap, fizetve: ures(nap), bejovoSzamlaId: szoveg(60) })
  .refine(illik, ILLIK);
export type TetelInput = z.input<typeof tetelSchema>;

export const szabalySchema = z
  .object({
    ...kozos,
    kezdet: nap,
    vege: ures(nap),
    gyakorisag: z.enum(GYAKORISAGOK),
    minden: z.coerce.number().int().min(1, "Legalább 1").max(52).default(1),
    napAHonapban: ures(z.coerce.number().int().min(1).max(31)),
    szamlazoAdoszam: szoveg(20),
    tetelCim: szoveg(200),
  })
  .refine(illik, ILLIK)
  .refine((d) => !d.vege || d.vege >= d.kezdet, {
    message: "A vége nem lehet a kezdet előtt",
    path: ["vege"],
  });
export type SzabalyInput = z.input<typeof szabalySchema>;

export const kivetelSchema = z.object({
  nap,
  kihagyva: z.boolean().optional(),
  osszeg: ures(osszeg),
  ujNap: ures(nap),
  fizetve: ures(nap),
});
export type KivetelInput = z.input<typeof kivetelSchema>;

export const beallitasSchema = z.object({
  biztonsagiMinimum: z.coerce.number().min(0).max(1e12).default(0),
  afaIdoszak: z.enum(AFA_IDOSZAKOK),
  afaNap: z.coerce.number().int().min(1).max(28),
  cimzettIds: z.array(z.string()).max(50).default([]),
});
export type BeallitasInput = z.input<typeof beallitasSchema>;

const napSzam = z.coerce
  .number({ error: "Adj meg egy számot" })
  .int("Egész nap legyen")
  .min(0, "Legalább 0")
  .max(365, "Legfeljebb 365");
export const figyelesSchema = z.object(
  Object.fromEntries(
    FIGYELES_KULCSOK.map((k) => [k, napSzam.default(ALAP_FIGYELES[k])]),
  ) as Record<(typeof FIGYELES_KULCSOK)[number], z.ZodDefault<typeof napSzam>>,
);
export type FigyelesInput = z.input<typeof figyelesSchema>;
