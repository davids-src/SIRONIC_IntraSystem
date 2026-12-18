/**
 * Backfill of the legacy data the first migration had no place for (T-1). `crm` is only read.
 *
 *   pnpm tsx scripts/migrate/potlas.ts                    # dry run
 *   pnpm tsx scripts/migrate/potlas.ts --apply            # backs up, then writes sironic_erp
 *   pnpm tsx scripts/migrate/potlas.ts --undo <dir>       # dry run of the reset
 *   pnpm tsx scripts/migrate/potlas.ts --undo <dir> --apply [--force]
 *
 * The reset removes a filled field only while it still holds the filled value, and an inserted
 * record only while it was not changed since; `--force` removes them regardless.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import mongoose from "mongoose";
import { Projekt } from "../../packages/projekt/src/models/Projekt";
import { tervezPotlast, type Row } from "./potlas-lib";
import {
  LEGACY_DB,
  TARGET_DB,
  assertWritableCollections,
  resolveUris,
} from "./runner-lib";

const { ObjectId, MongoClient, BSON } = mongoose.mongo;

const CRM = [
  "settings",
  "offers",
  "completioncertificates",
  "deliverynotes",
  "warrantycards",
  "projects",
  "contacts",
  "stocktransactions",
  "portalusers",
  "deployments",
  "deploymentevents",
  "stacktemplates",
];
const ERP = [
  "_migration_idmap",
  "users",
  "partnerek",
  "arlista_tetelek",
  "projekt_projektek",
  "ertekesites_ajanlatok",
  "bizonylat_teljesitesigazolasok",
  "bizonylat_szallitolevelek",
  "bizonylat_jotallasi_jegyek",
  "brandings",
  "ceg_adatok",
  "keszlet_regi_mozgasok",
  "portal_users",
  "infra_regi_telepitesek",
  "infra_regi_esemenyek",
  "infra_regi_sablonok",
];

type Naplo = {
  potlasok: Array<{ kollekcio: string; id: unknown; set: Row }>;
  beszurasok: Array<{ kollekcio: string; id: unknown; updatedAt?: Date }>;
};

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const force = process.argv.includes("--force");
  const u = process.argv.indexOf("--undo");
  const undoDir = u < 0 ? undefined : process.argv[u + 1];
  if (u >= 0 && !undoDir) throw new Error("--undo needs the backup folder");

  const { legacyUri, targetUri } = resolveUris(process.env);
  const legacyClient = new MongoClient(legacyUri);
  const targetClient = new MongoClient(targetUri);
  try {
    const crmDb = legacyClient.db(LEGACY_DB);
    const erpDb = targetClient.db(TARGET_DB);

    if (undoDir) {
      const naplo = BSON.EJSON.parse(
        readFileSync(join(resolve(undoDir), "changes.ejson"), "utf8"),
        { relaxed: true },
      ) as Naplo;
      let n = 0;
      const all = [
        ...naplo.potlasok.map((p) => ({
          col: p.kollekcio,
          filter: { _id: p.id, ...(force ? {} : p.set) } as Row,
          unset: Object.fromEntries(Object.keys(p.set).map((k) => [k, ""])),
        })),
        ...naplo.beszurasok.map((b) => ({
          col: b.kollekcio,
          filter: {
            _id: b.id,
            ...(force || !b.updatedAt ? {} : { updatedAt: b.updatedAt }),
          } as Row,
          unset: undefined,
        })),
      ];
      for (const x of all) {
        const col = erpDb.collection(x.col);
        let hit: number;
        if (!apply) hit = await col.countDocuments(x.filter);
        else if (x.unset)
          hit = (await col.updateOne(x.filter, { $unset: x.unset })).matchedCount;
        else hit = (await col.deleteOne(x.filter)).deletedCount;
        if (hit) n++;
        else console.log(`changed since, left alone: ${x.col} ${String(x.filter._id)}`);
      }
      console.log(`${apply ? "reset" : "would reset"} ${n}/${all.length}`);
      return;
    }

    const load = async (db: mongoose.mongo.Db, names: string[]) =>
      Object.fromEntries(
        await Promise.all(
          names.map(async (c) => [c, await db.collection(c).find().toArray()]),
        ),
      ) as Record<string, Row[]>;
    const plan = tervezPotlast({
      crm: await load(crmDb, CRM),
      erp: await load(erpDb, ERP),
    });
    const beszurasok = plan.beszurasok.map((b) => {
      let doc: Row = JSON.parse(JSON.stringify(b.doc), (_k, v) =>
        typeof v === "string" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? new Date(v) : v,
      );
      if (b.kollekcio === "projekt_projektek") {
        const p = new Projekt(doc);
        const hiba = p.validateSync();
        if (hiba) throw hiba;
        doc = { ...p.toObject(), updatedAt: doc.createdAt };
      }
      return { ...b, doc: { _id: new ObjectId(), ...doc } };
    });
    assertWritableCollections([
      ...plan.potlasok.map((p) => p.kollekcio),
      ...beszurasok.map((b) => b.kollekcio),
    ]);

    const szamlal = (xs: Array<{ kollekcio: string }>) =>
      xs.reduce<Record<string, number>>(
        (a, x) => ((a[x.kollekcio] = (a[x.kollekcio] ?? 0) + 1), a),
        {},
      );
    console.log("fill missing fields:", szamlal(plan.potlasok));
    console.log("insert records:", szamlal(beszurasok));
    for (const w of plan.figyelmeztetesek) console.log(`[warn] ${w}`);
    if (!apply || !(plan.potlasok.length + beszurasok.length)) return;

    const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    const dir = join(
      homedir(),
      ".db-safety",
      "sironic-infra",
      `${stamp}-migracio-potlas`,
    );
    mkdirSync(dir, { recursive: true });
    const naplo: Naplo = {
      potlasok: plan.potlasok,
      beszurasok: beszurasok.map((b) => ({
        kollekcio: b.kollekcio,
        id: b.doc._id,
        updatedAt: (b.doc as Row).updatedAt,
      })),
    };
    writeFileSync(
      join(dir, "changes.ejson"),
      BSON.EJSON.stringify(naplo, undefined, 2, { relaxed: false }),
    );
    for (const c of new Set(plan.potlasok.map((p) => p.kollekcio))) {
      const ids = plan.potlasok.filter((p) => p.kollekcio === c).map((p) => p.id);
      const docs = await erpDb
        .collection(c)
        .find({ _id: { $in: ids as never[] } })
        .toArray();
      writeFileSync(
        join(dir, `${c}.ejson`),
        BSON.EJSON.stringify(docs, { relaxed: false }),
      );
    }
    writeFileSync(
      join(dir, "README"),
      `Reset (from the repo root): pnpm tsx scripts/migrate/potlas.ts --undo "${dir}" --apply\n`,
    );
    console.log(`backup: ${dir}`);

    let filled = 0;
    for (const p of plan.potlasok) {
      const r = await erpDb
        .collection(p.kollekcio)
        .updateOne({ _id: p.id as never }, { $set: p.set });
      filled += r.modifiedCount;
    }
    let inserted = 0;
    for (const b of beszurasok) {
      const r = await erpDb
        .collection(b.kollekcio)
        .updateOne(b.kulcs, { $setOnInsert: b.doc }, { upsert: true });
      inserted += r.upsertedCount;
    }
    console.log(
      `filled ${filled}/${plan.potlasok.length}, inserted ${inserted}/${beszurasok.length}`,
    );
  } finally {
    await legacyClient.close();
    await targetClient.close();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
