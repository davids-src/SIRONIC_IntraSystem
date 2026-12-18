import Link from "next/link";
import { Badge } from "@erp/ui";
import type { RegiTelepitesSor } from "@erp/infra";
import { REGI_ALLAPOT_LABELS, REGI_ALLAPOT_TONES } from "@erp/infra/client";

/** Compact list of old deployments for the stack, site and partner pages. */
export function RegiTelepitesLista({ rows }: { rows: RegiTelepitesSor[] }) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-2">
          <Badge variant={REGI_ALLAPOT_TONES[r.allapot]}>
            {REGI_ALLAPOT_LABELS[r.allapot]}
          </Badge>
          <Link href={`/infra/elozmenyek/${r.id}`} className="underline">
            {r.domain ?? r.nev}
          </Link>
          <span className="text-muted-foreground text-xs">{r.azonosito}</span>
          <span className="text-muted-foreground ml-auto text-xs">
            {[
              r.stackNev && `stack: ${r.stackNev}`,
              r.letrehozva && new Date(r.letrehozva).toLocaleDateString("hu-HU"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}
