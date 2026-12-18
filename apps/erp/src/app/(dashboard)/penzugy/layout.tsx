import { requirePermission } from "@erp/auth";
import { ERTEKESITES_PERMISSIONS as P } from "@erp/ertekesites/client";

export default async function PenzugyLayout({ children }: { children: React.ReactNode }) {
  await requirePermission(P.cashflowRead);
  return <>{children}</>;
}
