"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@erp/lib";
import { PermissionGroupSections } from "@/components/admin/permission-group-sections";

export type RolePreviewRole = {
  id: string;
  key: string;
  name: string;
  /** Keys the role grants. */
  permissionKeys?: string[];
  /** Active users who currently hold the role. */
  activeMemberCount?: number;
};

export type RolePreviewPermission = { key: string; label: string; group: string };

/** "12 jog · 3 aktív felhasználó" — the one-line summary shown next to a role. */
export function roleSummary(role: RolePreviewRole): string {
  const jog = `${role.permissionKeys?.length ?? 0} jog`;
  return role.activeMemberCount === undefined
    ? jog
    : `${jog} · ${role.activeMemberCount} aktív felhasználó`;
}

/**
 * What a role grants, right where it is assigned: a toggle that expands to the role's permissions
 * grouped by module, plus a link to the role on the Szerepkörök page. Optional `directKeys` marks
 * the rights the user also has as a direct grant.
 */
export function RolePreview({
  role,
  permissions,
  directKeys,
  className,
}: {
  role: RolePreviewRole;
  permissions: RolePreviewPermission[];
  directKeys?: string[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const keys = new Set(role.permissionKeys ?? []);
  const grouped: Record<string, RolePreviewPermission[]> = {};
  for (const p of permissions) {
    if (!keys.has(p.key)) continue;
    (grouped[p.group] ??= []).push(p);
  }
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
      >
        <ChevronDownIcon
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
        />
        {roleSummary(role)}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {keys.size === 0 ? (
            <p className="text-muted-foreground text-xs">
              Ez a szerepkör jelenleg nem ad jogot.
            </p>
          ) : (
            <PermissionGroupSections
              grouped={grouped}
              renderPermission={(perm) => (
                <div key={perm.key} className="flex items-baseline gap-2 py-1 text-sm">
                  <span>{perm.label}</span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {perm.key}
                  </span>
                  {directKeys?.includes(perm.key) && (
                    <span className="text-muted-foreground text-xs">
                      (egyedileg is megvan)
                    </span>
                  )}
                </div>
              )}
            />
          )}
          <Link
            href={`/admin/permissions#role-${role.key}`}
            className="w-fit text-xs underline"
            target="_blank"
          >
            Szerepkör megnyitása
          </Link>
        </div>
      )}
    </div>
  );
}
