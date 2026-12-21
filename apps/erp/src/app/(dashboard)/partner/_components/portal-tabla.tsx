import Link from "next/link";
import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@erp/ui";
import type { PortalStaffUser } from "@erp/portal-auth";
import { PortalSorMuveletek } from "./portal-muveletek";

const STATUSZ = {
  aktiv: { label: "Aktív", tone: "success" },
  meghivott: { label: "Meghívva", tone: "info" },
  letiltva: { label: "Inaktív", tone: "neutral" },
} as const;

const idopont = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("hu-HU", { timeZone: "Europe/Budapest" })
    : "Még nem lépett be";

export function PortalTabla({
  users,
  roles,
  partnerOszlop = false,
}: {
  users: PortalStaffUser[];
  roles: Array<{ key: string; nev: string }>;
  partnerOszlop?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Név</TableHead>
            {partnerOszlop && <TableHead>Partner</TableHead>}
            <TableHead>Szerepkör</TableHead>
            <TableHead>Állapot</TableHead>
            <TableHead>Utolsó belépés</TableHead>
            <TableHead>Műveletek</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={`${u.id}:${u.partnerId}`}>
              <TableCell>
                <div className="font-medium">{u.name}</div>
                <div className="text-muted-foreground text-xs">{u.email}</div>
                {u.tobbiPartner.length > 0 && (
                  <div className="text-muted-foreground text-xs" data-testid="tobbi-partner">
                    További partnerei:{" "}
                    {u.tobbiPartner.map((p, i) => (
                      <span key={p.partnerId}>
                        {i > 0 && ", "}
                        <Link href={`/partner/${p.partnerId}`} className="underline">
                          {p.partnerNev}
                        </Link>
                      </span>
                    ))}
                  </div>
                )}
              </TableCell>
              {partnerOszlop && (
                <TableCell>
                  <Link href={`/partner/${u.partnerId}`} className="underline">
                    {u.partnerNev}
                  </Link>
                </TableCell>
              )}
              <TableCell>
                {u.rolak.map((k) => roles.find((r) => r.key === k)?.nev ?? k).join(", ")}
              </TableCell>
              <TableCell>
                <Badge variant={STATUSZ[u.status].tone}>{STATUSZ[u.status].label}</Badge>
              </TableCell>
              <TableCell>{idopont(u.lastLoginAt)}</TableCell>
              <TableCell>
                <PortalSorMuveletek
                  partnerId={u.partnerId}
                  userId={u.id}
                  isActive={u.isActive}
                  hasPassword={u.hasPassword}
                  rolak={u.rolak}
                  roles={roles}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
