/**
 * Read-only view of the former Telepítések module, carried over into `infra_regi_*` as it was
 * (snake_case fields, legacy string ids). Env values and compose text are secrets: only
 * `getRegiTelepitesTitkok` and `listRegiSablonok({ titkok: true })` return them, and the caller
 * gates those on the stack write permission. No permission checks here.
 */
import mongoose, { Schema } from "mongoose";
import { connectDB } from "@erp/db-core";
import { REGI_ALLAPOTOK, type RegiAllapot } from "./constants";
import { InfraOldal, InfraStack } from "./models";
import { regiKapcsolas, type EloOldal, type EloStack } from "./regi-szabalyok";
import { iso, validId } from "./shared";
import type { PartnerNevek } from "./stack-api";
import type { RegiSablonSor, RegiTelepitesDetail, RegiTelepitesSor } from "./tipusok";

type Env = Array<{ name: string; value: string }>;

type Telepites = {
  _id: mongoose.Types.ObjectId;
  regiId: string;
  deployment_number?: string;
  name?: string;
  domain?: string;
  status?: string;
  notes?: string | null;
  partnerId?: string;
  dns?: { record_type?: string; name?: string; target?: string | null };
  proxy?: {
    forward_scheme?: string;
    forward_host?: string | null;
    forward_port?: number | null;
  };
  image?: { repository?: string | null; tag?: string | null };
  stack?: {
    stack_name?: string | null;
    template_id?: string | null;
    compose_yaml?: string | null;
    env?: Env;
  };
  external_ids?: { portainer_stack_id?: number | null };
  steps?: Array<{
    key: string;
    status: string;
    message?: string | null;
    finished_at?: Date | null;
  }>;
  created_at?: Date;
};

type Esemeny = {
  _id: mongoose.Types.ObjectId;
  deployment_id: string;
  kind: string;
  step_key?: string | null;
  message?: string;
  created_at?: Date;
};

type Sablon = {
  _id: mongoose.Types.ObjectId;
  regiId: string;
  name?: string;
  description?: string | null;
  compose_yaml?: string;
  required_networks?: string[];
  placeholders?: Array<{
    key: string;
    label?: string;
    required?: boolean;
    secret?: boolean;
  }>;
};

function modell<T>(nev: string, collection: string) {
  return (
    (mongoose.models[nev] as mongoose.Model<T>) ||
    mongoose.model<T>(
      nev,
      new Schema({}, { strict: false, collection }) as unknown as Schema<T>,
    )
  );
}
const Telepitesek = modell<Telepites>("InfraRegiTelepites", "infra_regi_telepitesek");
const Esemenyek = modell<Esemeny>("InfraRegiEsemeny", "infra_regi_esemenyek");
const Sablonok = modell<Sablon>("InfraRegiSablon", "infra_regi_sablonok");

async function eloAdatok(): Promise<{ stackek: EloStack[]; oldalak: EloOldal[] }> {
  const [stackek, oldalak] = await Promise.all([
    InfraStack.find().select("nev portainerStackId partnerId").lean().exec(),
    InfraOldal.find().select("hostnevek partnerId").lean().exec(),
  ]);
  return {
    stackek: stackek.map((s) => ({ ...s, id: String(s._id) })),
    oldalak: oldalak.map((o) => ({ ...o, id: String(o._id) })),
  };
}

function sor(
  t: Telepites,
  elo: { stackek: EloStack[]; oldalak: EloOldal[] },
  partnerNevek?: PartnerNevek,
): RegiTelepitesSor {
  const { stack, oldal, partnerId } = regiKapcsolas(
    {
      domain: t.domain,
      stackNev: t.stack?.stack_name ?? undefined,
      portainerStackId: t.external_ids?.portainer_stack_id ?? undefined,
      partnerId: t.partnerId,
    },
    elo.stackek,
    elo.oldalak,
  );
  return {
    id: String(t._id),
    azonosito: t.deployment_number ?? "",
    nev: t.name ?? t.domain ?? "",
    domain: t.domain,
    allapot: REGI_ALLAPOTOK.includes(t.status as RegiAllapot)
      ? (t.status as RegiAllapot)
      : "draft",
    stackId: stack?.id,
    stackNev: stack?.nev,
    regiStackNev: t.stack?.stack_name ?? undefined,
    oldalId: oldal?.id,
    oldalHost: oldal?.hostnevek[0],
    partnerId,
    partnerNev: partnerId ? partnerNevek?.get(partnerId) : undefined,
    letrehozva: iso(t.created_at),
  };
}

export const regiApi = {
  /** Old deployments, optionally only those tied to a live stack, site or partner. */
  async listRegiTelepitesek(
    szuro: {
      stackId?: string;
      oldalId?: string;
      partnerId?: string;
      partnerNevek?: PartnerNevek;
    } = {},
  ): Promise<RegiTelepitesSor[]> {
    await connectDB();
    const [docs, elo] = await Promise.all([
      Telepitesek.find().sort({ deployment_number: 1 }).lean<Telepites[]>().exec(),
      eloAdatok(),
    ]);
    return docs
      .map((t) => sor(t, elo, szuro.partnerNevek))
      .filter(
        (r) =>
          (!szuro.stackId || r.stackId === szuro.stackId) &&
          (!szuro.oldalId || r.oldalId === szuro.oldalId) &&
          (!szuro.partnerId || r.partnerId === szuro.partnerId),
      );
  },

  async getRegiTelepites(
    id: string,
    opts: { partnerNevek?: PartnerNevek } = {},
  ): Promise<RegiTelepitesDetail | null> {
    if (!validId(id)) return null;
    await connectDB();
    const t = await Telepitesek.findById(id).lean<Telepites>().exec();
    if (!t) return null;
    const [elo, esemenyek, sablon] = await Promise.all([
      eloAdatok(),
      Esemenyek.find({ deployment_id: t.regiId })
        .sort({ created_at: -1 })
        .lean<Esemeny[]>()
        .exec(),
      t.stack?.template_id
        ? Sablonok.findOne({ regiId: t.stack.template_id }).lean<Sablon>().exec()
        : null,
    ]);
    const { dns, proxy, image } = t;
    return {
      ...sor(t, elo, opts.partnerNevek),
      megjegyzes: t.notes ?? undefined,
      dns: dns?.target
        ? `${dns.record_type ?? "A"} ${dns.name ?? "@"} → ${dns.target}`
        : undefined,
      proxy: proxy?.forward_host
        ? `${proxy.forward_scheme ?? "http"}://${proxy.forward_host}:${proxy.forward_port ?? ""}`
        : undefined,
      image: image?.repository
        ? `${image.repository}${image.tag ? `:${image.tag}` : ""}`
        : undefined,
      sablonNev: sablon?.name,
      envNevek: (t.stack?.env ?? []).map((e) => e.name),
      vanCompose: Boolean(t.stack?.compose_yaml),
      lepesek: (t.steps ?? []).map((l) => ({
        kulcs: l.key,
        allapot: l.status,
        uzenet: l.message ?? undefined,
        befejezve: iso(l.finished_at),
      })),
      esemenyek: esemenyek.map((e) => ({
        id: String(e._id),
        fajta: e.kind,
        lepes: e.step_key ?? undefined,
        uzenet: e.message,
        idopont: iso(e.created_at),
      })),
    };
  },

  /** Compose text + env values — secrets; gate it on the stack write permission. */
  async getRegiTelepitesTitkok(id: string): Promise<{ compose?: string; env: Env }> {
    if (!validId(id)) return { env: [] };
    await connectDB();
    const t = await Telepitesek.findById(id).lean<Telepites>().exec();
    return {
      compose: t?.stack?.compose_yaml ?? undefined,
      env: (t?.stack?.env ?? []).map((e) => ({ name: e.name, value: e.value })),
    };
  },

  /** `titkok` adds the compose text: pass the result of the stack write permission check. */
  async listRegiSablonok(opts: { titkok?: boolean } = {}): Promise<RegiSablonSor[]> {
    await connectDB();
    const docs = await Sablonok.find().sort({ name: 1 }).lean<Sablon[]>().exec();
    return docs.map((s) => ({
      id: String(s._id),
      nev: s.name ?? "",
      leiras: s.description ?? undefined,
      halozatok: s.required_networks ?? [],
      valtozok: (s.placeholders ?? []).map((p) => ({
        kulcs: p.key,
        cimke: p.label ?? p.key,
        kotelezo: Boolean(p.required),
        titkos: Boolean(p.secret),
      })),
      compose: opts.titkok ? s.compose_yaml : undefined,
    }));
  },
};
