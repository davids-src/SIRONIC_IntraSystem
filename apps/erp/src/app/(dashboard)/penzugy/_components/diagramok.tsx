"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartExportProps } from "@erp/ui";

export type DiagramPont = {
  cimke: string;
  zaro: number;
  zaroFuggovel: number;
  be: number;
  ki: number;
};

const rovid = new Intl.NumberFormat("hu-HU", { notation: "compact" });
const teljes = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });
const buborek = {
  contentStyle: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--foreground)",
  },
  formatter: (v: number) => teljes.format(v),
};
const tengely = { stroke: "var(--muted-foreground)", fontSize: 12 };

export function EgyenlegDiagram({
  adat,
  minimum,
}: {
  adat: DiagramPont[];
  minimum: number;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={adat} margin={{ left: 8, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="cimke" {...tengely} />
          <YAxis tickFormatter={(v) => rovid.format(v)} {...tengely} />
          <Tooltip {...buborek} />
          <Legend />
          <ReferenceLine y={0} stroke="var(--destructive)" />
          {minimum > 0 && (
            <ReferenceLine
              y={minimum}
              stroke="var(--warning)"
              strokeDasharray="6 4"
              label={{
                value: "Biztonsági minimum",
                ...tengely,
                position: "insideTopLeft",
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="zaro"
            name="Záró egyenleg"
            stroke="var(--primary)"
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="zaroFuggovel"
            name="Ha a függő ajánlatok is befolynak"
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForgalomDiagram({ adat }: { adat: DiagramPont[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={adat} margin={{ left: 8, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="cimke" {...tengely} />
          <YAxis tickFormatter={(v) => rovid.format(v)} {...tengely} />
          <Tooltip {...buborek} />
          <Legend />
          <Bar dataKey="be" name="Bevétel" fill="var(--success)" />
          <Bar dataKey="ki" name="Kiadás" fill="var(--destructive)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type EredmenyPont = {
  cimke: string;
  arbevetel: number;
  kozvetlen: number;
  rezsi: number;
  uzemi: number;
};

/** Revenue and costs as bars, operating profit as a line (one axis, HUF). */
export function EredmenyDiagram({ adat }: { adat: EredmenyPont[] }) {
  return (
    <div
      className="h-72 w-full"
      {...chartExportProps(
        "Eredmény",
        ["Időszak", "Árbevétel", "Közvetlen költség", "Rezsi", "Üzemi eredmény"],
        adat.map((p) => [p.cimke, p.arbevetel, p.kozvetlen, p.rezsi, p.uzemi]),
      )}
    >
      <ResponsiveContainer>
        <ComposedChart data={adat} margin={{ left: 8, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="cimke" {...tengely} />
          <YAxis tickFormatter={(v) => rovid.format(v)} {...tengely} />
          <Tooltip {...buborek} />
          <Legend />
          <ReferenceLine y={0} stroke="var(--border)" />
          <Bar dataKey="arbevetel" name="Árbevétel" fill="var(--chart-1)" />
          <Bar dataKey="kozvetlen" name="Közvetlen költség" fill="var(--chart-2)" />
          <Bar dataKey="rezsi" name="Rezsi" fill="var(--chart-3)" />
          <Line
            type="monotone"
            dataKey="uzemi"
            name="Üzemi eredmény"
            stroke="var(--chart-4)"
            strokeWidth={2}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
