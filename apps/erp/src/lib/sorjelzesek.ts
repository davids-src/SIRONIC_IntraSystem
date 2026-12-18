import type { RowIssue } from "@erp/ui";

const NAP = 86_400_000;
/** Template colour rule: a deadline at most this many days away is a warning. */
const FIGYELMEZTETO_NAP = 3;

/** Row issue of a deadline: red once the day has passed, amber on the last three days. */
export function hataridoJelzes(
  hatarido: string | Date | undefined,
  targy: string,
  most: Date = new Date(),
): RowIssue[] {
  if (!hatarido) return [];
  const nap = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const hatra = Math.round((nap(new Date(hatarido)) - nap(most)) / NAP);
  if (hatra < 0) return [{ tone: "danger", message: `${targy} lejárt` }];
  if (hatra <= FIGYELMEZTETO_NAP)
    return [
      {
        tone: "warning",
        message: hatra === 0 ? `${targy} ma jár le` : `${targy} ${hatra} nap múlva lejár`,
      },
    ];
  return [];
}
