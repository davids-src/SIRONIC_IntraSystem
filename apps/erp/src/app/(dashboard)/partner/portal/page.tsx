import { requirePermission } from "@erp/auth";
import { Container } from "@erp/ui";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { listPortalRoles, listPortalUsers } from "@erp/portal-auth";
import { PageHeader, Section } from "../_components/form-ui";
import { PortalTabla } from "../_components/portal-tabla";

export default async function PortalFelhasznalokPage() {
  await requirePermission(PARTNER_PERMISSIONS.portalManage);
  const [users, roles] = await Promise.all([listPortalUsers(), listPortalRoles()]);
  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <PageHeader
        title="Portál felhasználók"
        subtitle="Az ügyfelek partnerportál-fiókjai. Új felhasználót a partner adatlapján hívhat meg."
      />
      <Section title={`Fiókok (${users.length})`}>
        {users.length === 0 ? (
          <p className="text-muted-foreground text-sm">Még nincs portál felhasználó.</p>
        ) : (
          <PortalTabla users={users} roles={roles} partnerOszlop />
        )}
      </Section>
    </Container>
  );
}
