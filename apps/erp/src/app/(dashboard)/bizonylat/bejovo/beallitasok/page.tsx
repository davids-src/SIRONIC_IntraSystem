import { requirePermission } from "@erp/auth";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P } from "@erp/bizonylat/client";
import { FormPage } from "../../../eszkoz/_components/form/form-layout";
import { KapcsolatForm } from "../_components/kapcsolat-form";

export const dynamic = "force-dynamic";

export default async function NavKapcsolatPage() {
  await requirePermission(P.bejovoBeallitas);
  return (
    <FormPage
      title="NAV kapcsolat"
      subtitle="A bejövő számlák letöltéséhez használt technikai felhasználó."
      backHref="/bizonylat/bejovo"
      backLabel="Vissza a bejövő számlákhoz"
      width="max-w-3xl"
    >
      <KapcsolatForm kapcsolat={await bejovoApi.getKapcsolat()} />
    </FormPage>
  );
}
