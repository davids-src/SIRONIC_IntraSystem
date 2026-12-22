import type { ActivityRef } from "@erp/core";
import type { BadgeTone, DataTableQuery } from "@erp/ui";
import { partnerApi } from "@erp/partner";
import { arlistaApi } from "@erp/arlista";
import { keszletApi, RMA_AKTIV_ALLAPOTOK } from "@erp/keszlet";
import { ertekesitesApi } from "@erp/ertekesites";
import { szervizApi, HIBAJEGY_NYITOTT_ALLAPOTOK } from "@erp/szerviz";
import { bizonylatApi } from "@erp/bizonylat";
import { projektApi } from "@erp/projekt";
import { eszkozApi } from "@erp/eszkoz";
import { infraApi } from "@erp/infra";
import { betoltCashflow } from "./penzugy/betolt";
import { penz, type Figyelmeztetes } from "./penzugy/figyelmeztetesek";
import { szuroUrl } from "./szuro-url";
import { sortByTone, worstTone } from "./tone";

/**
 * Dashboard contributions of the domain modules (docs/02 §5). The app asks every provider the
 * viewer may see for KPI tiles, recent activity and warnings — modules never import the
 * dashboard and the dashboard never imports a model. Add a provider per module here.
 */
/** The module a tile belongs to: its section on the dashboard and where the header links. */
export type DashboardModul = { key: string; title: string; href: string };

export type DashboardTile = {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  tone?: BadgeTone;
  /** Lucide icon name is resolved in the page; keep this serialisable. */
  icon:
    | "alert"
    | "package"
    | "file"
    | "users"
    | "wrench"
    | "check"
    | "folder"
    | "receipt"
    | "server"
    | "briefcase";
};

export type DashboardContribution = {
  tiles?: DashboardTile[];
  activity?: ActivityRef[];
  /** Listed in the dashboard's "Rád vár" band. */
  figyelmeztetesek?: Figyelmeztetes[];
};

export type DashboardSzekcio = DashboardModul & { tiles: DashboardTile[] };

export type DashboardProvider = {
  /** Visible only with this key (or any of them). */
  permission: string | string[];
  modul: DashboardModul;
  load(viewer: { userId: string; permissions: string[] }): Promise<DashboardContribution>;
};

type Viewer = { userId: string; permissions: string[] };

const lap = (filters: Record<string, string> = {}) =>
  ({ page: 1, pageSize: 1, filters }) as unknown as DataTableQuery;
const tone = (n: number, ha: BadgeTone): BadgeTone | undefined =>
  n > 0 ? ha : undefined;
const jog = (v: Viewer, kulcs: string) => v.permissions.includes(kulcs);

const modul = (key: string, title: string, href: string) => ({ key, title, href });

/** One or more providers per module, each gated on the read key of what it shows (docs/02 §5). */
export const DASHBOARD_PROVIDERS: DashboardProvider[] = [
  {
    permission: "partner:partner:read",
    modul: modul("partner", "Partner", "/partner"),
    async load() {
      const { total } = await partnerApi.listPartnerek(lap());
      return {
        tiles: [
          { label: "Partnerek", value: total, href: "/partner", icon: "users" as const },
        ],
      };
    },
  },
  {
    permission: "arlista:termek:read",
    modul: modul("arlista", "Árlista", "/arlista/termekek"),
    async load(v) {
      const { total } = await arlistaApi.listTermekek(v, lap({ aktiv: "true" }));
      return {
        tiles: [
          {
            label: "Aktív árlistatételek",
            value: total,
            href: szuroUrl("/arlista/termekek", { aktiv: true }),
            icon: "file" as const,
          },
        ],
      };
    },
  },
  {
    permission: "keszlet:keszlet:read",
    modul: modul("keszlet", "Készlet", "/keszlet"),
    async load(v) {
      const d = await keszletApi.getDashboard(v);
      return {
        tiles: [
          {
            label: "Minimum alatti készlet",
            value: d.alacsonyDb,
            hint: "A beállított minimum szintet elérő tételek",
            href: szuroUrl("/keszlet/lista", { alacsony: "igen" }),
            tone: tone(d.alacsonyDb, "warning"),
            icon: "package" as const,
          },
          ...(jog(v, "keszlet:rma:read")
            ? [
                {
                  label: "Nyitott RMA-ügyek",
                  value: d.aktivRma,
                  href: szuroUrl("/keszlet/rma", { allapot: [...RMA_AKTIV_ALLAPOTOK] }),
                  tone: tone(d.aktivRma, "warning"),
                  icon: "wrench" as const,
                },
              ]
            : []),
        ],
      };
    },
  },
  {
    permission: "ertekesites:ajanlat:read",
    modul: modul("ertekesites", "Értékesítés", "/ertekesites/ajanlatok"),
    async load() {
      const [kuldve, tevekenyseg] = await Promise.all([
        ertekesitesApi.listAjanlatok(lap({ allapot: "elkuldve" })),
        ertekesitesApi.getTevekenyseg(5),
      ]);
      return {
        tiles: [
          {
            label: "Elküldött, válaszra váró ajánlatok",
            value: kuldve.total,
            href: szuroUrl("/ertekesites/ajanlatok", { allapot: "elkuldve" }),
            icon: "briefcase" as const,
          },
        ],
        activity: tevekenyseg,
      };
    },
  },
  {
    permission: "szerviz:hibajegy:read",
    modul: modul("szerviz", "Szerviz", "/szerviz"),
    async load(v) {
      const [a, tevekenyseg] = await Promise.all([
        szervizApi.getAttekintes(),
        szervizApi.getTevekenyseg(5),
      ]);
      return {
        tiles: [
          {
            label: "Nyitott hibajegyek",
            value: a.hibajegy.nyitott,
            hint: a.hibajegy.uj > 0 ? `${a.hibajegy.uj} új` : undefined,
            href: szuroUrl("/szerviz/hibajegyek", {
              allapot: [...HIBAJEGY_NYITOTT_ALLAPOTOK],
            }),
            tone: tone(a.hibajegy.uj, "warning"),
            icon: "wrench" as const,
          },
          ...(a.hibajegy.kritikus > 0
            ? [
                {
                  label: "Kritikus hibajegyek",
                  value: a.hibajegy.kritikus,
                  href: szuroUrl("/szerviz/hibajegyek", {
                    allapot: [...HIBAJEGY_NYITOTT_ALLAPOTOK],
                    prioritas: "kritikus",
                  }),
                  tone: "danger" as const,
                  icon: "alert" as const,
                },
              ]
            : []),
          ...(a.munkalap.keszletHibas > 0 && jog(v, "szerviz:munkalap:read")
            ? [
                {
                  label: "Sikertelen készletkiadású munkalapok",
                  value: a.munkalap.keszletHibas,
                  href: szuroUrl("/szerviz/munkalapok", { keszletHiba: "igen" }),
                  tone: "danger" as const,
                  icon: "alert" as const,
                },
              ]
            : []),
        ],
        activity: tevekenyseg,
      };
    },
  },
  {
    permission: "bizonylat:szamla:read",
    modul: modul("bizonylat", "Bizonylatok", "/bizonylat/szamlak"),
    async load() {
      const [lejart, tevekenyseg] = await Promise.all([
        bizonylatApi.listSzamlak(lap({ allapot: "lejart" })),
        bizonylatApi.getTevekenyseg(5),
      ]);
      return {
        tiles: [
          {
            label: "Lejárt számlák",
            value: lejart.total,
            href: szuroUrl("/bizonylat/szamlak", { allapot: "lejart" }),
            tone: tone(lejart.total, "danger"),
            icon: "receipt" as const,
          },
        ],
        activity: tevekenyseg,
      };
    },
  },
  {
    permission: "bizonylat:igazolas:read",
    modul: modul("bizonylat", "Bizonylatok", "/bizonylat/igazolasok"),
    async load(v) {
      const o = await bizonylatApi.osszesitesIgazolas({
        kind: "staff",
        userId: v.userId,
      });
      return {
        tiles: [
          {
            label: "Aláírásra váró teljesítésigazolások",
            value: o.fuggoDb,
            href: szuroUrl("/bizonylat/igazolasok", { allapot: "elkuldve" }),
            tone: tone(o.fuggoDb, "warning"),
            icon: "check" as const,
          },
        ],
      };
    },
  },
  {
    permission: "projekt:projekt:read",
    modul: modul("projekt", "Projektek", "/projekt"),
    async load() {
      const o = await projektApi.getOsszegzes();
      return {
        tiles: [
          {
            label: "Nyitott projektek",
            value: o.nyitott,
            href: szuroUrl("/projekt", { allapot: "nyitott" }),
            icon: "folder" as const,
          },
          ...(o.keso > 0
            ? [
                {
                  label: "Lejárt határidejű projektek",
                  value: o.keso,
                  href: szuroUrl("/projekt", { keso: "igen" }),
                  tone: "danger" as const,
                  icon: "alert" as const,
                },
              ]
            : []),
        ],
      };
    },
  },
  {
    permission: "eszkoz:eszkoz:read",
    modul: modul("eszkoz", "Eszközök", "/eszkoz"),
    async load() {
      const o = await eszkozApi.getOsszegzes();
      return {
        tiles: [
          {
            label: "Kiadott eszközök",
            value: o.kiadva,
            href: szuroUrl("/eszkoz", { allapot: "kiadva" }),
            icon: "wrench" as const,
          },
          ...(o.szervizben > 0
            ? [
                {
                  label: "Szervizben lévő eszközök",
                  value: o.szervizben,
                  href: szuroUrl("/eszkoz", { allapot: "szervizben" }),
                  tone: "warning" as const,
                  icon: "wrench" as const,
                },
              ]
            : []),
          ...(o.elveszett > 0
            ? [
                {
                  label: "Elveszett eszközök",
                  value: o.elveszett,
                  href: szuroUrl("/eszkoz", { allapot: "elveszett" }),
                  tone: "danger" as const,
                  icon: "alert" as const,
                },
              ]
            : []),
        ],
      };
    },
  },
  {
    permission: "penzugy:cashflow:read",
    modul: modul("penzugy", "Pénzügy", "/penzugy"),
    async load() {
      const c = await betoltCashflow();
      const huf = c.penznemek.find((p) => p.penznem === "HUF");
      const surgos = c.figyelmeztetesek.filter((f) => f.tone === "danger").length;
      return {
        tiles: [
          ...(huf
            ? [
                {
                  label: "Legalacsonyabb várható egyenleg",
                  value: penz(huf.legalacsonyabb.egyenleg),
                  hint: huf.legalacsonyabb.nap,
                  href: "/penzugy/cashflow",
                  tone: tone(
                    huf.legalacsonyabb.egyenleg < c.biztonsagiMinimum ? 1 : 0,
                    "danger",
                  ),
                  icon: "receipt" as const,
                },
              ]
            : []),
          {
            label: "Pénzügyi figyelmeztetések",
            value: c.figyelmeztetesek.length,
            hint: surgos > 0 ? `${surgos} sürgős` : undefined,
            href: "/penzugy#figyelmeztetesek",
            tone: tone(surgos, "danger") ?? tone(c.figyelmeztetesek.length, "warning"),
            icon: "alert" as const,
          },
        ],
        figyelmeztetesek: c.figyelmeztetesek,
      };
    },
  },
  {
    permission: "infra:stack:read",
    modul: modul("infra", "Infrastruktúra", "/infra"),
    async load() {
      const o = await infraApi.getOsszegzes();
      return {
        tiles: [
          {
            label: "Stackek",
            value: o.stackek,
            hint: `${o.oldalak} oldal`,
            // The count leaves out stacks that disappeared from Portainer; so does the link.
            // Without a stack there may be no Portainer to list from: open the overview.
            href:
              o.stackek > 0
                ? szuroUrl("/infra/stackek", {
                    allapot: ["fut", "reszben", "leallitva", "hibas", "ures"],
                  })
                : "/infra",
            icon: "server" as const,
          },
        ],
      };
    },
  },
];

export type Dashboard = {
  tiles: Array<DashboardTile & { modul: DashboardModul }>;
  activity: ActivityRef[];
  figyelmeztetesek: Figyelmeztetes[];
};

export async function loadDashboard(viewer: {
  userId: string;
  permissions: string[];
}): Promise<Dashboard> {
  const out: Dashboard = { tiles: [], activity: [], figyelmeztetesek: [] };
  const allowed = DASHBOARD_PROVIDERS.filter((p) =>
    (Array.isArray(p.permission) ? p.permission : [p.permission]).some((k) =>
      viewer.permissions.includes(k),
    ),
  );
  const results = await Promise.all(
    allowed.map((p) =>
      p.load(viewer).catch((e) => {
        // One failing module must not blank the dashboard.
        console.error("[dashboard]", e);
        return {} as DashboardContribution;
      }),
    ),
  );
  results.forEach((r, i) => {
    out.tiles.push(...(r.tiles ?? []).map((t) => ({ ...t, modul: allowed[i]!.modul })));
    out.activity.push(...(r.activity ?? []));
    out.figyelmeztetesek.push(...(r.figyelmeztetesek ?? []));
  });
  out.activity.sort((a, b) => b.changedAt.localeCompare(a.changedAt));
  return out;
}

/**
 * One section per module: tiles sorted red → amber → blue → green, and the module with the
 * most urgent tile first. Equal tones keep the provider order.
 */
export function modulSzekciok(
  tiles: Dashboard["tiles"],
): Array<DashboardSzekcio & { tone: BadgeTone }> {
  const map = new Map<string, DashboardSzekcio>();
  for (const { modul: m, ...tile } of tiles) {
    const sz = map.get(m.key) ?? { ...m, tiles: [] };
    sz.tiles.push(tile);
    map.set(m.key, sz);
  }
  return sortByTone(
    [...map.values()].map((s) => ({
      ...s,
      tiles: sortByTone(s.tiles),
      tone: worstTone(s.tiles),
    })),
  );
}
