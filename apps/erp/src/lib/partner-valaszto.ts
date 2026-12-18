import { matchesSearch } from "@erp/ui";
import type { PartnerOpcio, PartnerSzerep, PartnerTipus } from "@erp/partner/client";

export type SzerepSzuro = Exclude<PartnerSzerep, "vegyes"> | "mind";
export type TipusSzuro = PartnerTipus | "mind";

/**
 * The picker's filtering. A partner with no role set, or a mixed one, shows under every role
 * filter (as in the former CRM), so missing data never hides a partner.
 */
export function szurtPartnerek(
  partnerek: PartnerOpcio[],
  szuro: { keres: string; szerep: SzerepSzuro; tipus: TipusSzuro },
): PartnerOpcio[] {
  return partnerek.filter(
    (p) =>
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
