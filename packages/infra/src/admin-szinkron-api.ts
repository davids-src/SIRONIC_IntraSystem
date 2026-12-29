/**
 * The admin list of the sites (`GET/PUT /api/sironic/admins`, `@sironic/auth`). The ERP is the
 * truth for its own rows: a PUT replaces every ERP-managed admin of a site; admins added on the
 * site itself are never touched. The provisioning token is read from the stack (never stored).
 * Who belongs on a site is decided by the app. No permission checks here.
 */
import { parse } from "yaml";
import { connectDB } from "@erp/db-core";
import { InfraOldal, InfraStack } from "./models";
import { kliensek } from "./kontextus";
import { szuksegesKliens } from "./kliensek";
import { naplo } from "./esemeny";
import { validId, type Szereplo } from "./shared";

export type AdminCel = {
  oldalId: string;
  nev: string;
  host: string;
  stackId: string;
  partnerId?: string;
};

export type OldalAdmin = {
  email: string;
  displayName?: string | null;
  role: "admin" | "editor" | "viewer";
  platformUserId?: string | null;
  /** Can sign in, but is not listed on the site's own admin screen. */
  hidden?: boolean;
};

export type AdminKapcsolat = {
  cel: AdminCel;
  token: string;
  deploymentId: string;
  /** False: the site runs an older `@sironic/auth` that would list hidden admins. */
  rejtettTamogatott: boolean;
  /** The ERP-managed admins the site has now. */
  meglevok: OldalAdmin[];
};

const IDOKORLAT_MS = 10_000;

async function hivas(host: string, token: string, init?: RequestInit) {
  return fetch(`https://${host}/api/sironic/admins`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    // A redirect must never carry the token somewhere else.
    redirect: "error",
    signal: AbortSignal.timeout(IDOKORLAT_MS),
  });
}

/** Env of the stack, plus the literal / `${VAR}` values of the compose services. */
export function stackValtozok(
  env: Array<{ name: string; value: string }>,
  compose: string,
): Record<string, string> {
  const alap = Object.fromEntries(env.map((e) => [e.name, e.value]));
  const ki: Record<string, string> = {};
  const doc = parse(compose) as {
    services?: Record<string, { environment?: Record<string, unknown> | string[] }>;
  } | null;
  for (const s of Object.values(doc?.services ?? {})) {
    const e = s?.environment ?? {};
    const parok = Array.isArray(e)
      ? e.map((sor) => {
          const i = sor.indexOf("=");
          return i < 0 ? [sor, `\${${sor}}`] : [sor.slice(0, i), sor.slice(i + 1)];
        })
      : Object.entries(e);
    for (const [k, v] of parok as Array<[string, unknown]>) {
      const ertek = String(v ?? "").replace(
        /\$\{(\w+)(?::?-([^}]*))?\}/g,
        (_m, nev: string, alapertek?: string) => alap[nev] || (alapertek ?? ""),
      );
      if (ertek) ki[k] ??= ertek;
    }
  }
  return { ...ki, ...alap };
}

export const adminSzinkronApi = {
  /** Sites that run on a stack of ours, optionally of one partner or one site. */
  async adminCelok(
    szuro: { partnerId?: string; oldalId?: string } = {},
  ): Promise<AdminCel[]> {
    await connectDB();
    if (szuro.oldalId && !validId(szuro.oldalId)) return [];
    const oldalak = await InfraOldal.find(szuro.oldalId ? { _id: szuro.oldalId } : {})
      .sort({ nev: 1 })
      .exec();
    const stackek = await InfraStack.find({ elveszett: { $ne: true } }).exec();
    const byId = new Map(stackek.map((s) => [String(s._id), s]));
    return oldalak.flatMap((o) => {
      const stack = o.stackId ? byId.get(o.stackId) : undefined;
      const host = o.hostnevek[0];
      if (!stack || !host) return [];
      const partnerId = o.partnerId ?? stack.partnerId;
      if (szuro.partnerId && partnerId !== szuro.partnerId) return [];
      return [
        { oldalId: String(o._id), nev: o.nev, host, stackId: o.stackId!, partnerId },
      ];
    });
  },

  /** Null: this site takes no provisioning (no token, or not a SIRONIC site). Throws if unreachable. */
  async adminKapcsolat(cel: AdminCel): Promise<AdminKapcsolat | null> {
    await connectDB();
    const stack = await InfraStack.findById(cel.stackId).exec();
    if (!stack) return null;
    const portainer = szuksegesKliens(await kliensek(), "portainer");
    const adat = await portainer.getStack(stack.portainerStackId);
    const valtozok = stackValtozok(
      adat.Env ?? [],
      await portainer.getStackFile(stack.portainerStackId),
    );
    const token = valtozok.SIRONIC_PROVISION_TOKEN?.trim();
    if (!token) return null;
    const r = await hivas(cel.host, token);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const test = (await r.json()) as { supportsHidden?: boolean; admins?: OldalAdmin[] };
    return {
      cel,
      token,
      deploymentId: valtozok.DEPLOYMENT_ID?.trim() || `erp-${cel.oldalId}`,
      rejtettTamogatott: test.supportsHidden === true,
      meglevok: test.admins ?? [],
    };
  },

  async adminKuldes(
    k: AdminKapcsolat,
    admins: OldalAdmin[],
    szereplo: Szereplo,
  ): Promise<{ ok: boolean; uzenet: string }> {
    let eredmeny: { ok: boolean; uzenet: string };
    try {
      const r = await hivas(k.cel.host, k.token, {
        method: "PUT",
        body: JSON.stringify({
          deploymentId: k.deploymentId,
          admins: admins.map((a) => ({
            email: a.email,
            displayName: a.displayName ?? null,
            role: a.role,
            platformUserId: a.platformUserId ?? null,
            hidden: a.hidden ?? false,
          })),
        }),
      });
      if (!r.ok) eredmeny = { ok: false, uzenet: `HTTP ${r.status}` };
      else {
        const { skipped } = (await r.json()) as { skipped?: string[] };
        eredmeny = {
          ok: true,
          uzenet: skipped?.length
            ? `Az oldalon helyben felvett, ezért változatlan: ${skipped.join(", ")}`
            : "Frissítve.",
        };
      }
    } catch {
      eredmeny = { ok: false, uzenet: "Az oldal nem érhető el." };
    }
    await naplo({
      muvelet: "oldal.adminok",
      celTipus: "oldal",
      celId: k.cel.oldalId,
      celNev: k.cel.nev,
      ok: eredmeny.ok,
      uzenet: eredmeny.uzenet,
      reszletek: { db: admins.length },
      szereplo,
    });
    return eredmeny;
  },
};
