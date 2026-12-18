/**
 * Pure planner of the backfill (`potlas.ts`): legacy data the first migration had no field for.
 * Add-only: a field is filled only while the ERP document does not have it, a record is inserted
 * only while its key is not there, so nothing entered since the migration is overwritten.
 */
import { initialStatus } from "./runner-lib";
import { migraljProjekt } from "./projekt";

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type Potlas = { kollekcio: string; id: unknown; set: Row };
/** `kulcs` identifies the record: it is inserted only when nothing matches it. */
export type Beszuras = { kollekcio: string; kulcs: Row; doc: Row };

export type PotlasForras = {
  crm: Record<string, Row[]>;
  erp: Record<string, Row[]>;
};

const URES = (v: unknown) =>
  v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
const datum = (v: unknown) => (v ? new Date(v as string) : undefined);

export function tervezPotlast({ crm, erp }: PotlasForras) {
  const potlasok: Potlas[] = [];
  const beszurasok: Beszuras[] = [];
  const figyelmeztetesek: string[] = [];
  const rows = (s: Record<string, Row[]>, c: string) => s[c] ?? [];

  const idk = new Map<string, string>();
  for (const m of rows(erp, "_migration_idmap"))
    idk.set(`${m.kind}:${m.legacyId}`, String(m.newId));
  const id = (kind: string, legacy: unknown) =>
    legacy ? idk.get(`${kind}:${String(legacy)}`) : undefined;
  const tetel = (legacy: unknown) =>
    id("arlista_tetelek", legacy) ?? id("arlista_szolgaltatas_tetelek", legacy);
  const partner = (legacy: unknown) => id("partner:contact", legacy);
  const user = (legacy: unknown) => id("user", legacy);

  const potol = (kollekcio: string, d: Row, mezok: Row) => {
    const set = Object.fromEntries(
      Object.entries(mezok).filter(([k, v]) => !URES(v) && URES(d[k])),
    );
    if (Object.keys(set).length) potlasok.push({ kollekcio, id: d._id, set });
  };

  /** Product link per line, only while the lines are still the migrated ones. */
  const sorLinkek = (kulcs: string, regi: Row[] = [], d: Row): Row => {
    const uj: Row[] = d.sorok ?? [];
    const azonos =
      regi.length === uj.length &&
      regi.every(
        (l, i) => l.description === uj[i]!.leiras && l.quantity === uj[i]!.mennyiseg,
      );
    if (!azonos) {
      if (regi.length)
        figyelmeztetesek.push(`${kulcs}: a sorok módosultak, a tételhivatkozás kimaradt`);
      return {};
    }
    const set: Row = {};
    regi.forEach((l, i) => {
      const t = tetel(l.service_price_list_item_id ?? l.price_list_item_id);
      if (t && !uj[i]!.arlistaTetelId) set[`sorok.${i}.arlistaTetelId`] = t;
    });
    return set;
  };

  /** ERP document of a legacy row: by `regiId`, else by the document number. */
  const parja = (col: string, l: Row, szam?: string) =>
    rows(erp, col).find(
      (d) => d.regiId === String(l._id) || (szam !== undefined && d.azonosito === szam),
    );

  for (const l of rows(crm, "offers")) {
    const d = parja("ertekesites_ajanlatok", l);
    if (!d) continue;
    potol("ertekesites_ajanlatok", d, {
      publikusToken: l.public_token,
      ...sorLinkek(l.offer_number, l.lines, d),
    });
  }

  for (const [regiCol, ujCol] of [
    ["completioncertificates", "bizonylat_teljesitesigazolasok"],
    ["deliverynotes", "bizonylat_szallitolevelek"],
    ["warrantycards", "bizonylat_jotallasi_jegyek"],
  ] as const)
    for (const l of rows(crm, regiCol)) {
      const d = parja(ujCol, l);
      if (!d) continue;
      potol(ujCol, d, {
        letrehozoId: user(l.created_by),
        archivalasIdopont: datum(l.archived_at),
        ...(regiCol === "completioncertificates"
          ? sorLinkek(l.certificate_number, l.lines, d)
          : {}),
      });
    }

  for (const l of rows(crm, "projects")) {
    const d = rows(erp, "projekt_projektek").find(
      (p) => p.azonosito === l.project_number,
    );
    const anyagok = (l.required_items ?? []).map((a: Row) => ({
      arlistaTetelId: tetel(a.price_list_item_id),
      nev: a.name,
      egyseg: a.unit,
      szukseges: a.required_quantity,
      foglalt: a.reserved_quantity ?? 0,
    }));
    const extra = {
      szuksegesAnyagok: anyagok,
      szerzodesTipus: l.contract_type,
      letrehozoId: user(l.created_by),
    };
    if (d) potol("projekt_projektek", d, extra);
    else {
      const doc = hianyzoProjekt(l, extra, { id, partner, user, erp });
      if (doc)
        beszurasok.push({
          kollekcio: "projekt_projektek",
          kulcs: { azonosito: l.project_number },
          doc,
        });
      else figyelmeztetesek.push(`${l.project_number}: nem állítható vissza`);
    }
  }

  for (const l of rows(crm, "contacts")) {
    const d = rows(erp, "partnerek").find(
      (p) => p.regiForras === "contact" && p.regiId === String(l._id),
    );
    if (!d) continue;
    potol("partnerek", d, {
      aktivSzolgaltatasok: l.active_services,
      szerzodesTipus: l.contract_type,
      portalJogosultsagok: l.portal_permissions
        ? { hozzaferes: Boolean(l.has_portal_access), menuk: l.portal_permissions }
        : undefined,
    });
  }

  // ── records the ERP had no collection for ───────────────────────────────────────────────
  const uj = (kollekcio: string, kulcs: Row, doc: Row) => {
    const van = rows(erp, kollekcio).some((d) =>
      Object.entries(kulcs).every(([k, v]) => d[k] === v),
    );
    if (!van) beszurasok.push({ kollekcio, kulcs, doc: { ...kulcs, ...doc } });
  };

  const beallitas = rows(crm, "settings").find((s) => s.item_categories?.length);
  if (beallitas) {
    const c = beallitas.company_details ?? {};
    // The company data printed on documents (Admin > Arculat).
    const arculat = rows(erp, "brandings")[0];
    if (arculat)
      potol("brandings", arculat, {
        cegCim: c.headquarters,
        cegAdoszam: c.tax_number,
        cegTelefon: c.phone,
        cegEmail: c.email,
        cegBankszamla: c.bank_account,
      });
    uj(
      "ceg_adatok",
      { kulcs: "alap" },
      {
        nev: c.name,
        cim: c.headquarters,
        adoszam: c.tax_number,
        cegjegyzekszam: c.registration_number ?? undefined,
        bankszamlaszam: c.bank_account ?? undefined,
        iban: c.iban ?? undefined,
        email: c.email,
        telefon: c.phone,
        weboldal: c.website,
        logoAdatUrl: c.logo_url,
        hibajegyKategoriak: beallitas.ticket_categories,
        munkalapKategoriak: beallitas.worklog_categories,
        projektKategoriak: beallitas.project_categories,
        szerzodesKategoriak: beallitas.contract_categories,
        arlistaKategoriak: beallitas.price_list_categories,
        munkalapEgysegek: beallitas.worklog_units,
        partnerCimkek: beallitas.contact_tags,
        termekKategoriak: beallitas.item_categories.map((k: Row) => ({
          nev: k.name,
          elotag: k.prefix,
        })),
      },
    );
  }

  for (const l of rows(crm, "stocktransactions")) {
    const arlistaTetelId = tetel(l.price_list_item_id);
    const t = rows(erp, "arlista_tetelek").find((x) => String(x._id) === arlistaTetelId);
    uj(
      "keszlet_regi_mozgasok",
      { regiId: String(l._id) },
      {
        arlistaTetelId,
        kod: t?.kod,
        nev: t?.nev,
        tipus: l.type,
        mennyiseg: l.quantity,
        hivatkozasTipus: l.reference_type,
        hivatkozasRegiId: l.reference_id ? String(l.reference_id) : undefined,
        jegyzet: l.notes ?? undefined,
        rogzitoId: user(l.created_by),
        idopont: datum(l.created_at),
      },
    );
  }

  for (const l of rows(crm, "portalusers")) {
    const partnerId = partner(l.contact_id);
    const p = rows(erp, "partnerek").find((x) => String(x._id) === partnerId);
    if (!partnerId || !p) {
      figyelmeztetesek.push(`portál felhasználó ${l._id}: ismeretlen partner`);
      continue;
    }
    const email = String(l.email).trim().toLowerCase();
    uj(
      "portal_users",
      { email },
      {
        name: l.display_name ?? email,
        partnerId,
        partnerNev: p.nev,
        rolak: (l.roleKeys ?? []).includes("partner.admin")
          ? ["partner-admin"]
          : ["partner-viewer"],
        passwordHash: l.password_hash,
        // Inactive on purpose: carrying the account over must not open the portal by itself.
        isActive: false,
        failedLoginCount: 0,
        createdAt: datum(l.created_at),
        updatedAt: datum(l.updated_at),
      },
    );
  }

  // Deployment history: kept as it was, with the links translated to the new ids.
  for (const [regiCol, ujCol] of [
    ["deployments", "infra_regi_telepitesek"],
    ["deploymentevents", "infra_regi_esemenyek"],
    ["stacktemplates", "infra_regi_sablonok"],
  ] as const)
    for (const l of rows(crm, regiCol)) {
      const { _id, tenantId: _tenant, ...adat } = l;
      uj(ujCol, { regiId: String(_id) }, { ...adat, partnerId: partner(l.contact_id) });
    }

  return { potlasok, beszurasok, figyelmeztetesek };
}

/** A project the migration wrote (it has an id mapping) that is not in the ERP any more. */
function hianyzoProjekt(
  l: Row,
  extra: Row,
  k: {
    id: (kind: string, legacy: unknown) => string | undefined;
    partner: (legacy: unknown) => string | undefined;
    user: (legacy: unknown) => string | undefined;
    erp: Record<string, Row[]>;
  },
): Row | undefined {
  const _id = k.id("projekt", l._id);
  const letrehozo = k.user(l.created_by);
  if (!_id || !letrehozo) return undefined;
  const partnerId = k.partner(l.contact_id);
  const felelos = (k.erp.users ?? []).find((u) => u.name === l.assigned_to);
  const [p] = migraljProjekt(
    {
      projects: [l as never],
      expenses: [],
      weeklyPlans: [],
      templates: [],
      floorplans: [],
    },
    {
      userIds: new Map(felelos ? [[l.assigned_to, String(felelos._id)]] : []),
      partnerIds: new Map(partnerId ? [[String(l.contact_id), partnerId]] : []),
    },
  ).projektek;
  // Projects with phases or a checklist need the full runner mapping: report them instead.
  if (!p || p.fazisok.length || p.checklist.length) return undefined;
  const {
    legacyId: _l,
    allapot,
    felelosUserId,
    ajanlatLegacyId: _a,
    stagingLinkek: _s,
    ...mezok
  } = p;
  const letrehozva = datum(l.created_at);
  return {
    ...mezok,
    _id,
    partnerNev: (k.erp.partnerek ?? []).find((x) => String(x._id) === partnerId)?.nev,
    felelosNev: felelos?.name,
    szazalek: 0,
    stagingLinkek: [],
    createdAt: letrehozva,
    ...initialStatus(allapot, letrehozva, letrehozo, felelosUserId),
    ...Object.fromEntries(Object.entries(extra).filter(([, v]) => !URES(v))),
  };
}
