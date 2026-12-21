/**
 * T-28: gives every `portal_users` row its `partnerek` membership list (one account per e-mail,
 * many partners). Rows that already have one are left alone; the old `partnerId` / `partnerNev` /
 * `rolak` fields stay in place (the code reads them only while `partnerek` is empty).
 *
 *   pnpm tsx scripts/migrate/portal-partnerek.ts                    # dry run
 *   pnpm tsx scripts/migrate/portal-partnerek.ts --apply            # backs up the rows, then writes
 *   pnpm tsx scripts/migrate/portal-partnerek.ts --undo <dir>       # dry run of the reset
 *   pnpm tsx scripts/migrate/portal-partnerek.ts --undo <dir> --apply [--force]
 *
 * The reset unsets `partnerek` only on rows whose `partnerek` is still exactly what this script
 * wrote (a membership added later is kept); `--force` unsets it anyway. Target: TARGET_MONGODB_URI
 * (default `sironic_erp`), the same database rules as the other migration scripts.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import mongoose from "mongoose";
import { planMembershipMigration } from "../../packages/portal-auth/src/memberships";
import { TARGET_DB, resolveUris } from "./runner-lib";

const { ObjectId, MongoClient, BSON } = mongoose.mongo;
type Change = { id: string; email: string; partnerek: unknown[] };

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const force = process.argv.includes("--force");
  const u = process.argv.indexOf("--undo");
  const undoDir = u < 0 ? undefined : process.argv[u + 1];
  if (u >= 0 && !undoDir) throw new Error("--undo needs the backup folder");

  const { targetUri } = resolveUris(process.env);
  const client = new MongoClient(targetUri);
  try {
    const col = client.db(TARGET_DB).collection("portal_users");

    if (undoDir) {
      const rows = JSON.parse(
        readFileSync(join(resolve(undoDir), "changes.json"), "utf8"),
      ) as Change[];
      let n = 0;
      for (const c of rows) {
        const filter = {
          _id: new ObjectId(c.id),
          ...(force ? {} : { partnerek: c.partnerek }),
        };
        const hit = apply
          ? (await col.updateOne(filter, { $unset: { partnerek: "" } })).matchedCount
          : await col.countDocuments(filter);
        if (hit) n++;
        else console.log(`changed since, left alone: ${c.email}`);
      }
      console.log(`${apply ? "reset" : "would reset"} ${n}/${rows.length}`);
      return;
    }

    const rows = await col.find().toArray();
    const changes: Change[] = [];
    for (const r of rows) {
      const plan = planMembershipMigration({
        partnerek: r.partnerek,
        partnerId: r.partnerId,
        partnerNev: r.partnerNev,
        rolak: r.rolak,
        isActive: r.isActive,
      });
      if (plan) changes.push({ id: String(r._id), email: r.email, partnerek: plan });
    }
    for (const c of changes) console.log(`${c.email}: ${JSON.stringify(c.partnerek)}`);
    console.log(`${changes.length}/${rows.length} accounts to migrate`);
    if (!apply || !changes.length) return;

    const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    const dir = join(homedir(), ".db-safety", "sironic-infra", `${stamp}-portal-partnerek`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "changes.json"), JSON.stringify(changes, null, 2));
    const docs = await col
      .find({ _id: { $in: changes.map((c) => new ObjectId(c.id)) } })
      .toArray();
    writeFileSync(join(dir, "portal_users.ejson"), BSON.EJSON.stringify(docs));
    writeFileSync(
      join(dir, "README"),
      `Reset (from the repo root): pnpm tsx scripts/migrate/portal-partnerek.ts --undo "${dir}" --apply\n` +
        `Full rollback: restore portal_users.ejson (EJSON of the rows before the change).\n`,
    );
    console.log(`backup: ${dir}`);
    for (const c of changes)
      await col.updateOne(
        { _id: new ObjectId(c.id), "partnerek.0": { $exists: false } },
        { $set: { partnerek: c.partnerek } },
      );
    console.log(`migrated ${changes.length}`);
  } finally {
    await client.close();
  }
}

main().then(
  () => process.exit(process.exitCode ?? 0),
  (err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
