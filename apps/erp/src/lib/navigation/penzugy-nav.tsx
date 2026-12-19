import {
  CalendarDaysIcon,
  CalendarRangeIcon,
  ChartColumnIcon,
  FolderKanbanIcon,
  GaugeIcon,
  LandmarkIcon,
  RepeatIcon,
  ScaleIcon,
  SettingsIcon,
} from "lucide-react";
import { PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import type { ModuleNavGroup } from "./modules";

const elem = (
  href: string,
  label: string,
  Icon: typeof GaugeIcon,
  permission: string = P.read,
) => ({
  permission,
  item: { href, label, icon: <Icon className="h-4 w-4" /> },
});

/** Sidebar group of the finance module. */
export const penzugyNav: ModuleNavGroup = {
  label: "Pénzügy",
  tourId: "nav-penzugy",
  items: [
    elem("/penzugy", "Pénzügyi áttekintés", GaugeIcon),
    elem("/penzugy/cashflow", "Cash flow táblázat", CalendarRangeIcon),
    elem("/penzugy/naptar", "Cash flow naptár", CalendarDaysIcon),
    elem("/penzugy/tetelek", "Kiadások és tételek", RepeatIcon),
    elem("/penzugy/egyenleg", "Bankegyenleg", LandmarkIcon),
    elem("/penzugy/projektek", "Projektek pénzügye", FolderKanbanIcon),
    elem("/penzugy/terv-teny", "Terv és tény", ScaleIcon),
    elem("/penzugy/eredmeny", "Eredmény és mutatók", ChartColumnIcon),
    elem("/penzugy/beallitasok", "Pénzügyi beállítások", SettingsIcon, P.settings),
  ],
};
