/**
 * Who can sign in to which site: every ERP admin (hidden from the site's admin list) and the
 * site partner's active portal users. Each of them gets an SSO account on `apps/auth` first.
 */
import { connectDB, Role, User } from "@erp/db-core";
import { infraApi, type AdminKapcsolat, type OldalAdmin } from "@erp/infra";
import { listPortalUsers } from "@erp/portal-auth";

type Szemely = { email: string; displayName: string };

export type OldalAdminEredmeny =
  | { beallitva: false }
  | {
      beallitva: true;
      /** Sites updated. */
      kesz: number;
      /** Accounts invited now to set a password. */
      meghivott: number;
      /** Sites where ERP admins could not be added without being listed. */
      regi: string[];
      hibak: string[];
    };

const beallitas = () => {
  const url = (process.env.SSO_URL || process.env.OIDC_ISSUER || "").replace(/\/+$/, "");
  const token = process.env.AUTH_PROVISION_TOKEN?.trim();
  return url && token ? { url, token } : null;
};

async function erpAdminok(): Promise<Szemely[]> {
  await connectDB();
  const role = await Role.findOne({ key: "admin" }).select("_id").exec();
  if (!role) return [];
  const users = await User.find({ isActive: true, roleIds: role._id })
    .select("email name")
    .exec();
  return users.map((u) => ({ email: u.email.toLowerCase(), displayName: u.name }));
}

async function partnerEmberek(partnerId?: string): Promise<Szemely[]> {
  if (!partnerId) return [];
  return (await listPortalUsers(partnerId))
    .filter((u) => u.status !== "letiltva")
    .map((u) => ({ email: u.email.toLowerCase(), displayName: u.name }));
}

export function oldalAdminLista(
  staff: Szemely[],
  partner: Szemely[],
  k: Pick<AdminKapcsolat, "rejtettTamogatott" | "meglevok">,
): OldalAdmin[] {
  const lista = new Map<string, OldalAdmin>(
    partner.map((p) => [p.email, { ...p, role: "admin", hidden: false }]),
  );
  const megvan = new Set(k.meglevok.map((a) => a.email));
  for (const s of staff) {
    if (lista.has(s.email)) continue;
    // An older site would list them: keep who is already there, add nobody.
    if (!k.rejtettTamogatott && !megvan.has(s.email)) continue;
    lista.set(s.email, { ...s, role: "admin", hidden: true });
  }
  return [...lista.values()];
}

async function fiokok(
  cfg: { url: string; token: string },
  emberek: OldalAdmin[],
): Promise<{ idk: Map<string, string>; meghivott: number; sikertelen: string[] }> {
  const r = await fetch(`${cfg.url}/api/provision/users`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${cfg.token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      users: emberek.map((e) => ({ email: e.email, displayName: e.displayName })),
    }),
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) throw new Error(`Az auth szolgáltatás hibát adott (HTTP ${r.status}).`);
  const { users } = (await r.json()) as {
    users: Array<{ email: string; id: string; invited: boolean; inviteFailed: boolean }>;
  };
  return {
    idk: new Map(users.map((u) => [u.email, u.id])),
    meghivott: users.filter((u) => u.invited).length,
    sikertelen: users.filter((u) => u.inviteFailed).map((u) => u.email),
  };
}

export async function szinkronizalOldalAdminok(
  szuro: { partnerId?: string; oldalId?: string },
  szereplo: string,
): Promise<OldalAdminEredmeny> {
  const cfg = beallitas();
  if (!cfg) return { beallitva: false };
  const ki = {
    beallitva: true as const,
    kesz: 0,
    meghivott: 0,
    regi: [] as string[],
    hibak: [] as string[],
  };
  const celok = await infraApi.adminCelok(szuro);
  if (celok.length === 0) return ki;
  const staff = await erpAdminok();
  // Without any ERP admin something is wrong: do not wipe the sites' lists.
  if (staff.length === 0) return { ...ki, hibak: ["Nincs aktív ERP adminisztrátor."] };

  // Only sites that take provisioning get accounts and invitations.
  const tervek = (
    await Promise.all(
      celok.map(async (cel) => {
        try {
          const k = await infraApi.adminKapcsolat(cel);
          if (!k) return null;
          if (!k.rejtettTamogatott) ki.regi.push(cel.nev);
          const admins = oldalAdminLista(staff, await partnerEmberek(cel.partnerId), k);
          return { k, admins };
        } catch (e) {
          console.error("[oldal-adminok]", cel.nev, e);
          ki.hibak.push(`${cel.nev}: nem érhető el.`);
          return null;
        }
      }),
    )
  ).filter((t) => t !== null);
  if (tervek.length === 0) return ki;

  // ERP admins need an SSO account even where the site cannot list them hidden yet.
  const mindenki = new Map(
    [
      ...staff.map((s) => ({ ...s, role: "admin" as const })),
      ...tervek.flatMap((t) => t.admins),
    ].map((a) => [a.email, a]),
  );
  const fiok = await fiokok(cfg, [...mindenki.values()]);
  ki.meghivott = fiok.meghivott;
  ki.hibak.push(...fiok.sikertelen.map((e) => `${e}: a meghívó levél nem ment el.`));

  await Promise.all(
    tervek.map(async ({ k, admins }) => {
      const r = await infraApi.adminKuldes(
        k,
        admins.map((a) => ({ ...a, platformUserId: fiok.idk.get(a.email) })),
        szereplo,
      );
      if (r.ok) ki.kesz++;
      else ki.hibak.push(`${k.cel.nev}: ${r.uzenet}`);
    }),
  );
  return ki;
}
