import { requirePermission } from "@erp/auth";
import { PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";

export default async function PenzugyLayout({ children }: { children: React.ReactNode }) {
  await requirePermission(P.read);
  return <>{children}</>;
}
