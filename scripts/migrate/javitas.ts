/**
 * One-off repair of what the migration carried over as raw ids / keys (T-1). `crm` is only read.
 *
 *   pnpm tsx scripts/migrate/javitas.ts                    # dry run
 *   pnpm tsx scripts/migrate/javitas.ts --apply            # backs up, then writes sironic_erp
 *   pnpm tsx scripts/migrate/javitas.ts --undo <dir>       # dry run of the reset
 *   pnpm tsx scripts/migrate/javitas.ts --undo <dir> --apply [--force]
 *
 * The reset puts back only fields that still hold the repaired value; `--force` puts back all.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import mongoose from "mongoose";
import { tervezJavitas, type Javitas } from "./javitas-lib";
import { LEGACY_DB, TARGET_DB, resolveUris } from "./runner-lib";

const { ObjectId, MongoClient, BSON } = mongoose.mongo;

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
    const crm = legacyClient.db(LEGACY_DB);
    const erp = targetClient.db(TARGET_DB);

    if (undoDir) {
      const file = join(resolve(undoDir), "changes.json");
      const rows = JSON.parse(readFileSync(file, "utf8")) as Javitas[];
      let n = 0;
      for (const j of rows) {
        const filter = { _id: new ObjectId(j.id), ...(force ? {} : j.uj) };
        const col = erp.collection(j.kollekcio);
        const hit = apply
          ? (await col.updateOne(filter, { $set: j.regi })).matchedCount
          : await col.countDocuments(filter);
        if (hit) n++;
        else console.log(`changed since, left alone: ${j.kollekcio} ${j.cimke}`);
      }
      console.log(`${apply ? "restored" : "would restore"} ${n}/${rows.length}`);
      return;
    }

    const all = (db: mongoose.mongo.Db, c: string) => db.collection(c).find().toArray();
    const settings = await all(crm, "settings");
    const { javitasok, figyelmeztetesek } = tervezJavitas({
      itemCategories: settings.flatMap((s) => s.item_categories ?? []),
      priceListItems: await all(crm, "pricelistitems"),
      projects: await all(crm, "projects"),
      offers: await all(crm, "offers"),
      worklogs: await all(crm, "worklogs"),
      certificates: await all(crm, "completioncertificates"),
      tetelek: await all(erp, "arlista_tetelek"),
      projektek: await all(erp, "projekt_projektek"),
      igazolasok: await all(erp, "bizonylat_teljesitesigazolasok"),
      partnerek: await all(erp, "partnerek"),
    });

    for (const j of javitasok)
      console.log(
        `${j.kollekcio} ${j.cimke}: ${Object.keys(j.uj)
          .map((k) => `${k} "${j.regi[k]}" -> "${j.uj[k]}"`)
          .join(", ")}`,
      );
    for (const w of figyelmeztetesek) console.log(`[warn] ${w}`);
    console.log(`${javitasok.length} changes planned`);
    if (!apply || !javitasok.length) return;

    const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    const dir = join(
      homedir(),
      ".db-safety",
      "sironic-infra",
      `${stamp}-migracio-javitas`,
    );
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "changes.json"), JSON.stringify(javitasok, null, 2));
    for (const c of new Set(javitasok.map((j) => j.kollekcio))) {
      const ids = javitasok
        .filter((j) => j.kollekcio === c)
        .map((j) => new ObjectId(j.id));
      const docs = await erp
        .collection(c)
        .find({ _id: { $in: ids } })
        .toArray();
      writeFileSync(join(dir, `${c}.ejson`), BSON.EJSON.stringify(docs));
    }
    writeFileSync(
      join(dir, "README"),
      `Reset (from the repo root): pnpm tsx scripts/migrate/javitas.ts --undo "${dir}" --apply\n`,
    );
    console.log(`backup: ${dir}`);

    let n = 0;
    for (const j of javitasok) {
      const r = await erp
        .collection(j.kollekcio)
        .updateOne({ _id: new ObjectId(j.id), ...j.regi }, { $set: j.uj });
      n += r.modifiedCount;
    }
    console.log(`applied ${n}/${javitasok.length}`);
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
