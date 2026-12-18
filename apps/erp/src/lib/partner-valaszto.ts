import { matchesSearch } from "@erp/ui";
import {
  partnerFajtaban,
  type PartnerFajta,
  type PartnerOpcio,
  type PartnerSzerep,
  type PartnerTipus,
} from "@erp/partner/client";

export type SzerepSzuro = Exclude<PartnerSzerep, "vegyes"> | "mind";
export type TipusSzuro = PartnerTipus | "mind";

/**
 * The picker's filtering. A field bound to customers or suppliers (`fajta`) lists only those
 * (see `partnerFajtaban`). Within a neutral field's role filter a partner with no role set, or a mixed one, shows under every role
 * filter (as in the former CRM), so missing data never hides a partner.
 */
export function szurtPartnerek(
  partnerek: PartnerOpcio[],
  szuro: {
    keres: string;
    szerep: SzerepSzuro;
    tipus: TipusSzuro;
    fajta?: PartnerFajta;
  },
): PartnerOpcio[] {
  return partnerek.filter(
    (p) =>
      (!szuro.fajta || partnerFajtaban(p.partnerSzerep, szuro.fajta)) &&
      (szuro.szerep === "mind" ||
        !p.partnerSzerep ||
        p.partnerSzerep === "vegyes" ||
        p.partnerSzerep === szuro.szerep) &&
      (szuro.tipus === "mind" || p.tipus === szuro.tipus) &&
      matchesSearch(
        [p.nev, p.rovidNev, p.adoszam, p.varos].filter(Boolean).join(" "),
        szuro.keres,
      ),
  );
}
