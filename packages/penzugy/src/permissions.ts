import type { PermissionModule } from "@erp/rbac";
import { PENZUGY_PERMISSIONS as P } from "./constants";

const group = "penzugy";

export const penzugyPermissions: PermissionModule = {
  moduleKey: "penzugy",
  permissions: [
    {
      key: P.read,
      label: "Pénzügy és cash flow megtekintése",
      group,
      description: "Bankegyenleg, bérek, kiadások, előrejelzés (bizalmas adat)",
      isSystem: true,
    },
    {
      key: P.write,
      label: "Pénzügyi tételek kezelése",
      group,
      description: "Egyenleg, kiadás és bevétel, ismétlődő tételek rögzítése",
      isSystem: true,
    },
    {
      key: P.settings,
      label: "Pénzügyi beállítások",
      group,
      description: "Biztonsági minimum, ÁFA időszak, figyelmeztetések címzettjei",
      isSystem: true,
    },
  ],
  roleTemplates: [
    {
      key: "penzugy-vezeto",
      name: "Pénzügyi vezető",
      description: "Cash flow, egyenleg, tételek és beállítások",
      permissionKeys: [P.read, P.write, P.settings],
      isSystem: false,
    },
  ],
};
