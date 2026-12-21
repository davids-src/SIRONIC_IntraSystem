import { getCurrentUser } from "@erp/auth";
import { NincsJogosultsag } from "@/components/nincs-jogosultsag";

export default async function NotFound() {
  const user = await getCurrentUser().catch(() => null);
  return <NincsJogosultsag email={user?.email} />;
}
