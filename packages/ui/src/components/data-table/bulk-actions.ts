import type React from "react";
import type {
  BulkActionOption,
  BulkActionResult,
  ColumnDef,
  DataTableBulkAction,
} from "./types";

export interface ResolvedBulkAction {
  key: string;
  label: string;
  icon?: React.ReactNode;
  options?: BulkActionOption[];
  confirm?: string;
  run: (keys: string[], value?: string) => Promise<BulkActionResult>;
}

/**
 * The bulk bar's actions for the selected rows: the explicit `bulkActions` (their `options`
 * resolved against the selected rows) plus one "<label> módosítása" action per `bulkEditable`
 * enum column when `onBulkSet` is given. Actions whose option list ends up empty are dropped.
 */
export function resolveBulkActions<T>(
  columns: Array<ColumnDef<T>>,
  bulkActions: Array<DataTableBulkAction<T>> | undefined,
  onBulkSet:
    | ((columnKey: string, keys: string[], value: string) => Promise<BulkActionResult>)
    | undefined,
  selectedRows: T[],
): ResolvedBulkAction[] {
  const out: ResolvedBulkAction[] = [];
  for (const a of bulkActions ?? []) {
    const options = typeof a.options === "function" ? a.options(selectedRows) : a.options;
    if (options && options.length === 0) continue;
    out.push({
      key: a.key,
      label: a.label,
      icon: a.icon,
      options,
      confirm: a.confirm,
      run: a.run,
    });
  }
  if (onBulkSet) {
    for (const col of columns) {
      if (!col.bulkEditable || !col.enumValues?.length) continue;
      out.push({
        key: `set:${col.key}`,
        label: `${col.label} módosítása`,
        options: col.enumValues,
        run: (keys, value) => onBulkSet(col.key, keys, value ?? ""),
      });
    }
  }
  return out;
}

/** "3 sor" confirmation text with `{n}` replaced. */
export function bulkConfirmText(
  template: string | undefined,
  n: number,
  label: string,
  optionLabel?: string,
): string {
  if (template) return template.replaceAll("{n}", String(n));
  return `${n} kijelölt sor: ${label}${optionLabel ? ` — ${optionLabel}` : ""}. Folytatod?`;
}
