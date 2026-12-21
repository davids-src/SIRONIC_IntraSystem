"use client";

import { DataTable } from "@erp/ui";
import type { DataTableQuery } from "@erp/ui";
import { ESZKOZ_LIST_COLUMNS, type EszkozListItem } from "@erp/eszkoz/client";

export function EszkozokTable({
  data,
  query,
  total,
  arLathato,
}: {
  data: EszkozListItem[];
  query: DataTableQuery;
  total: number;
  arLathato: boolean;
}) {
  return (
    <DataTable<EszkozListItem>
      tableId="eszkoz-eszkozok"
      data={data}
      columns={
        arLathato
          ? ESZKOZ_LIST_COLUMNS
          : ESZKOZ_LIST_COLUMNS.filter((c) => c.key !== "beszerzesNetto")
      }
      query={query}
      total={total}
      basePath="/eszkoz"
      rowHref={(row) => `/eszkoz/${row._id}`}
    />
  );
}
