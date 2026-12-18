import { hasPermission } from "@erp/auth";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { listPortalRoles, listPortalUsers, PORTAL_ROLE_ADMIN, PORTAL_ROLE_VIEWER } from "@erp/portal-auth";
import { Section } from "./form-ui";
import { PortalMeghivoForm } from "./portal-muveletek";
import { PortalTabla } from "./portal-tabla";

/** Portal accounts on the partner page; renders nothing without the portal permission. */
export async function PortalSzekcio({
  partnerId,
  partnerNev,
  email,
  archivalt,
}: {
  partnerId: string;
  partnerNev: string;
  email?: string;
  archivalt: boolean;
}) {
  if (!(await hasPermission(PARTNER_PERMISSIONS.portalManage))) return null;
  const [users, roles] = await Promise.all([
    listPortalUsers(partnerId),
    listPortalRoles(),
  ]);
  return (
    <Section
      title="Portál felhasználók"
      description={`Akik ${partnerNev} nevében beléphetnek a partnerportálra.`}
    >
      {users.length === 0 ? (
        <p className="text-muted-foreground text-sm">Még nincs portál felhasználó.</p>
      ) : (
        <PortalTabla users={users} roles={roles} />
      )}
      {!archivalt && (
        <PortalMeghivoForm
          partnerId={partnerId}
          roles={roles}
          // The first account of a partner has to be able to manage its colleagues.
          defaultRole={users.length === 0 ? PORTAL_ROLE_ADMIN : PORTAL_ROLE_VIEWER}
          defaultEmail={users.length === 0 ? email : undefined}
        />
      )}
    </Section>
  );
}
