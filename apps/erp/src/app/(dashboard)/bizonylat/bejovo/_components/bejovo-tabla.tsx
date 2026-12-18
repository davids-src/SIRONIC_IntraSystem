"use client";

import { DataTable, type DataTableQuery } from "@erp/ui";
import { BEJOVO_LIST_COLUMNS, type BejovoListItem } from "@erp/bizonylat/client";

const FT = new Intl.NumberFormat("hu-HU");

export function BejovoTabla({
  data,
  query,
  total,
}: {
  data: BejovoListItem[];
  query: DataTableQuery;
  total: number;
}) {
  const columns = BEJOVO_LIST_COLUMNS.map((c) =>
    c.key === "nettoHuf"
      ? {
          ...c,
          render: (v: unknown) => (typeof v === "number" ? `${FT.format(v)} Ft` : ""),
          exportValue: (r: BejovoListItem) => r.nettoHuf,
        }
      : c,
  );
  return (
    <DataTable<BejovoListItem>
      tableId="bizonylat-bejovo"
      data={data}
      columns={columns}
      query={query}
      total={total}
      basePath="/bizonylat/bejovo"
      rowHref={(row) => `/bizonylat/bejovo/${row._id}`}
      rowIssues={(row) =>
        row.nyitott > 0
          ? [{ tone: "warning", message: `${row.nyitott} tétel nincs feldolgozva` }]
          : []
      }
    />
  );
}
