/**
 * Who can sign in to which site: every ERP admin (hidden from the site's admin list), the site
 * partner's portal administrators, and the colleagues they granted access to on the portal.
 * Each of them gets an SSO account on `apps/auth` first. This is the only place the list is
 * built: the site PUT replaces it as a whole.
 */
import { connectDB, Role, User } from "@erp/db-core";
import {
  infraApi,
  type AdminKapcsolat,
  type OldalAdmin,
  type OldalHozzaferes,
} from "@erp/infra";
import {
  PORTAL_ROLE_ADMIN,
  getPortalPasswordHashes,
  listPortalUsers,
} from "@erp/portal-auth";

type Szemely = { email: string; displayName: string };
type PartnerSzemely = Szemely & { role: OldalAdmin["role"] };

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

/** Partner administrators always; anyone else only with a grant for this site. */
export function partnerJogosultak(
  users: Array<{
    id: string;
    email: string;
    name: string;
    rolak: string[];
    status: string;
  }>,
  jogok: OldalHozzaferes[],
): PartnerSzemely[] {
  const adott = new Map(jogok.map((j) => [j.portalUserId, j.szerep]));
  return users.flatMap((u) => {
    if (u.status === "letiltva") return [];
    const role = u.rolak.includes(PORTAL_ROLE_ADMIN) ? "admin" : adott.get(u.id);
    return role ? [{ email: u.email.toLowerCase(), displayName: u.name, role }] : [];
  });
}

async function partnerEmberek(
  oldalId: string,
  partnerId?: string,
): Promise<PartnerSzemely[]> {
  if (!partnerId) return [];
  const [users, jogok] = await Promise.all([
    listPortalUsers(partnerId),
    infraApi.oldalHozzaferesek(oldalId, partnerId),
  ]);
  return partnerJogosultak(users, jogok);
}

export function oldalAdminLista(
  staff: Szemely[],
  partner: PartnerSzemely[],
  k: Pick<AdminKapcsolat, "rejtettTamogatott" | "meglevok">,
): OldalAdmin[] {
  const lista = new Map<string, OldalAdmin>(
    partner.map((p) => [p.email, { ...p, hidden: false }]),
  );
  const megvan = new Set(k.meglevok.map((a) => a.email));
  for (const s of staff) {
    const tag = lista.get(s.email);
    if (tag) {
      // A partner's choice never lowers what an ERP admin can do.
      tag.role = "admin";
      continue;
    }
    // An older site would list them: keep who is already there, add nobody.
    if (!k.rejtettTamogatott && !megvan.has(s.email)) continue;
    lista.set(s.email, { ...s, role: "admin", hidden: true });
  }
  return [...lista.values()];
}

type FiokKeres = Szemely & { passwordHash?: string; invite?: boolean };

async function fiokok(
  cfg: { url: string; token: string },
  emberek: FiokKeres[],
): Promise<{ idk: Map<string, string>; meghivott: number; sikertelen: string[] }> {
  const r = await fetch(`${cfg.url}/api/provision/users`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${cfg.token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      users: emberek.map((e) => ({
        email: e.email,
        displayName: e.displayName,
        passwordHash: e.passwordHash,
        invite: e.invite,
      })),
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

  const kezdet = new Date();
  // Only sites that take provisioning get accounts and invitations.
  const tervek = (
    await Promise.all(
      celok.map(async (cel) => {
        try {
          const k = await infraApi.adminKapcsolat(cel);
          await infraApi.oldalSzinkronRogzit(cel.oldalId, {
            sso: !!k,
            kezdet: k ? undefined : kezdet,
          });
          if (!k) return null;
          if (!k.rejtettTamogatott) ki.regi.push(cel.nev);
          const partner = await partnerEmberek(cel.oldalId, cel.partnerId);
          return {
            k,
            partnerId: cel.partnerId,
            partner,
            admins: oldalAdminLista(staff, partner, k),
          };
        } catch (e) {
          console.error("[oldal-adminok]", cel.nev, e);
          ki.hibak.push(`${cel.nev}: nem érhető el.`);
          await infraApi.oldalSzinkronRogzit(cel.oldalId, {
            hiba: "Az oldal nem érhető el.",
          });
          return null;
        }
      }),
    )
  ).filter((t) => t !== null);
  if (tervek.length === 0) return ki;

  // Partner people sign in with their portal password: it goes to the SSO account, and no
  // second set-password mail is sent. Never for anyone who has an ERP account.
  const jelszavak = new Map<string, string>();
  for (const id of new Set(tervek.flatMap((t) => (t.partnerId ? [t.partnerId] : [])))) {
    for (const [email, hash] of await getPortalPasswordHashes(id))
      jelszavak.set(email, hash);
  }
  const erpFiokok = await User.find({ email: { $in: [...jelszavak.keys()] } })
    .select("email")
    .exec();
  for (const u of erpFiokok) jelszavak.delete(u.email.toLowerCase());
  const mindenki = new Map<string, FiokKeres>();
  for (const p of tervek.flatMap((t) => t.partner))
    mindenki.set(p.email, {
      email: p.email,
      displayName: p.displayName,
      passwordHash: jelszavak.get(p.email),
      invite: false,
    });
  // ERP admins need an SSO account even where the site cannot list them hidden yet.
  for (const s of staff) mindenki.set(s.email, s);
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
      await infraApi.oldalSzinkronRogzit(k.cel.oldalId, {
        kezdet: r.ok ? kezdet : undefined,
        hiba: r.ok ? undefined : r.uzenet,
      });
    }),
  );
  return ki;
}
